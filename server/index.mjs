import { createServer } from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { configurePortAtlasStore } from './core/config-store.mjs'
import {
  analyzeProjectConfig,
  deleteProjectConfig,
  scanWorkspace,
  saveProjectConfig,
} from './core/port-center.mjs'
import { pickDirectory, readCommonProjectRoots } from './core/path-picker.mjs'
import { controlProject, terminateProcessByPid } from './core/project-controller.mjs'
import { revealPath } from './core/reveal-path.mjs'

const host = process.env.PORT_ATLAS_SERVER_HOST || '127.0.0.1'
const preferredPort = Number(process.env.PORT_ATLAS_SERVER_PORT || 4863)
const maxPortAttempts = 20

configurePortAtlasStore(path.join(os.homedir(), '.port-atlas'))

const server = createServer(async (request, response) => {
  try {
    const url = new URL(
      request.url || '/',
      `http://${request.headers.host || `${host}:${preferredPort}`}`,
    )

    if (request.method === 'OPTIONS') {
      return writeJson(response, 204, null)
    }

    if (request.method === 'GET' && url.pathname === '/health') {
      return writeJson(response, 200, {
        ok: true,
        mode: 'local-agent',
      })
    }

    if (request.method === 'GET' && url.pathname === '/scan') {
      const snapshot = await scanWorkspace()
      return writeJson(response, 200, snapshot)
    }

    if (request.method === 'POST' && url.pathname === '/project/save') {
      const payload = await readJsonBody(request)
      const result = await saveProjectConfig(payload)
      return writeJson(response, 200, result)
    }

    if (request.method === 'POST' && url.pathname === '/project/analyze') {
      const payload = await readJsonBody(request)
      const result = await analyzeProjectConfig(payload.rootPath)
      return writeJson(response, 200, result)
    }

    if (request.method === 'POST' && url.pathname === '/project/pick-root') {
      const result = await pickDirectory()
      return writeJson(response, 200, result)
    }

    if (request.method === 'GET' && url.pathname === '/project/common-roots') {
      return writeJson(response, 200, {
        roots: readCommonProjectRoots(),
      })
    }

    if (request.method === 'POST' && url.pathname === '/project/delete') {
      const payload = await readJsonBody(request)
      const result = await deleteProjectConfig(payload.rootPath)
      return writeJson(response, 200, result)
    }

    if (request.method === 'POST' && url.pathname === '/process/terminate') {
      const payload = await readJsonBody(request)
      const result = await terminateProcessByPid(payload)
      return writeJson(response, 200, result)
    }

    if (request.method === 'POST' && url.pathname === '/project/control') {
      const payload = await readJsonBody(request)
      const result = await controlProject(payload)
      return writeJson(response, 200, result)
    }

    if (request.method === 'POST' && url.pathname === '/path/reveal') {
      const payload = await readJsonBody(request)
      const result = await revealPath(payload.rootPath)
      return writeJson(response, 200, result)
    }

    return writeJson(response, 404, {
      ok: false,
      message: `Route not found: ${request.method} ${url.pathname}`,
    })
  } catch (error) {
    return writeJson(response, 500, {
      ok: false,
      message: resolveErrorMessage(error),
    })
  }
})

startServer()

process.on('SIGINT', () => {
  server.close(() => process.exit(0))
})

process.on('SIGTERM', () => {
  server.close(() => process.exit(0))
})

async function readJsonBody(request) {
  const chunks = []

  for await (const chunk of request) {
    chunks.push(chunk)
  }

  if (chunks.length === 0) {
    return {}
  }

  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? JSON.parse(raw) : {}
}

function writeJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  })
  response.end(payload === null ? '' : JSON.stringify(payload))
}

function resolveErrorMessage(error) {
  if (error instanceof Error && error.message) {
    return error.message
  }

  return 'Unexpected server error'
}

function startServer(port = preferredPort, attempts = 0) {
  server.once('error', (error) => {
    if (error?.code === 'EADDRINUSE' && attempts < maxPortAttempts - 1) {
      startServer(port + 1, attempts + 1)
      return
    }

    throw error
  })

  server.listen(port, host, () => {
    const address = server.address()

    if (!address || typeof address === 'string') {
      console.log(`[port-atlas] local agent ready`)
      return
    }

    const suffix = address.port !== preferredPort ? ` (fallback from ${preferredPort})` : ''
    console.log(`[port-atlas] local agent ready at http://${host}:${address.port}${suffix}`)
  })
}
