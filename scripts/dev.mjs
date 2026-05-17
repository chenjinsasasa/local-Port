import { spawn } from 'node:child_process'
import process from 'node:process'
import { createServer } from 'vite'

const host = '127.0.0.1'
const preferredPort = 4173
const agentHost = process.env.PORT_ATLAS_SERVER_HOST || host
const agentProcess = spawn(process.execPath, ['server/index.mjs'], {
  stdio: ['inherit', 'pipe', 'inherit'],
  env: {
    ...process.env,
    PORT_ATLAS_SERVER_HOST: agentHost,
  },
})

const apiBase = await waitForAgentBaseUrl(agentProcess, agentHost)

const viteServer = await createServer({
  server: {
    host,
    port: preferredPort,
    strictPort: false,
  },
  define: {
    'import.meta.env.VITE_PORT_ATLAS_API_BASE': JSON.stringify(apiBase),
  },
})

await viteServer.listen()

const addressInfo = viteServer.httpServer?.address()

if (!addressInfo || typeof addressInfo === 'string') {
  throw new Error('Unable to determine Vite dev server address')
}

console.log(`[port-atlas] web client ready at http://${host}:${addressInfo.port}`)

const shutdown = async (code = 0) => {
  try {
    agentProcess.kill('SIGTERM')
  } catch {
    // no-op
  }

  await viteServer.close()
  process.exit(code)
}

agentProcess.on('exit', async (code) => {
  await shutdown(code ?? 0)
})

process.on('SIGINT', async () => {
  await shutdown(0)
})

process.on('SIGTERM', async () => {
  await shutdown(0)
})

function waitForAgentBaseUrl(agentProcess, agentHost) {
  return new Promise((resolve, reject) => {
    let stdoutBuffer = ''

    const cleanup = () => {
      agentProcess.stdout?.off('data', onData)
      agentProcess.off('exit', onExit)
      agentProcess.off('error', onError)
    }

    const onData = (chunk) => {
      const text = chunk.toString()
      stdoutBuffer += text
      process.stdout.write(text)

      const match = stdoutBuffer.match(
        /\[port-atlas\] local agent ready at http:\/\/[^\s:]+:(\d+)(?:\s|$)/,
      )

      if (!match) {
        return
      }

      cleanup()
      resolve(`http://${agentHost}:${match[1]}`)
    }

    const onExit = (code) => {
      cleanup()
      reject(new Error(`Local agent exited before becoming ready (code: ${code ?? 'unknown'})`))
    }

    const onError = (error) => {
      cleanup()
      reject(error)
    }

    agentProcess.stdout?.on('data', onData)
    agentProcess.once('exit', onExit)
    agentProcess.once('error', onError)
  })
}
