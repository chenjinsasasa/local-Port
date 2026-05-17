import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { normalizePath } from './project-descriptor.mjs'

const execFileAsync = promisify(execFile)
const LISTENING_QUERY = ['-nP', '-iTCP', '-sTCP:LISTEN', '-FpcLn']

export async function readListeningPorts() {
  const { stdout } = await execFileAsync('lsof', LISTENING_QUERY, {
    maxBuffer: 8 * 1024 * 1024,
  })

  const entries = new Map()
  let current = null

  for (const row of stdout.split('\n')) {
    if (!row) {
      continue
    }

    const prefix = row[0]
    const value = row.slice(1)

    if (prefix === 'p') {
      current = {
        pid: Number(value),
        command: '',
        user: '',
        endpoints: [],
      }
      entries.set(current.pid, current)
      continue
    }

    if (!current) {
      continue
    }

    if (prefix === 'c') {
      current.command = value
      continue
    }

    if (prefix === 'L') {
      current.user = value
      continue
    }

    if (prefix === 'n') {
      const parsed = parseEndpoint(value)

      if (!parsed) {
        continue
      }

      const duplicate = current.endpoints.some(
        (item) => item.port === parsed.port && item.host === parsed.host,
      )

      if (!duplicate) {
        current.endpoints.push(parsed)
      }
    }
  }

  return [...entries.values()].filter((item) => item.endpoints.length > 0)
}

export async function readProcessCommands(pids) {
  if (pids.length === 0) {
    return new Map()
  }

  const { stdout } = await execFileAsync(
    'ps',
    ['-p', pids.join(','), '-o', 'pid=,ppid=,command=', '-ww'],
    {
      maxBuffer: 8 * 1024 * 1024,
    },
  )

  const output = new Map()

  for (const line of stdout.split('\n')) {
    const match = line.match(/^\s*(\d+)\s+(\d+)\s+(.*)$/)

    if (!match) {
      continue
    }

    output.set(Number(match[1]), `${match[2]} ${match[3]}`)
  }

  return output
}

export async function readProcessWorkingDirectories(pids) {
  if (pids.length === 0) {
    return new Map()
  }

  const { stdout } = await execFileAsync(
    'lsof',
    ['-nP', '-a', '-d', 'cwd', '-p', pids.join(','), '-Fn'],
    {
      maxBuffer: 8 * 1024 * 1024,
    },
  )

  const output = new Map()
  let currentPid = null

  for (const line of stdout.split('\n')) {
    if (!line) {
      continue
    }

    if (line[0] === 'p') {
      currentPid = Number(line.slice(1))
      continue
    }

    if (line[0] === 'n' && currentPid) {
      output.set(currentPid, normalizePath(line.slice(1)))
    }
  }

  return output
}

export function classifyExposure(host) {
  if (host === '*' || host === '0.0.0.0' || host === '::') {
    return 'public'
  }

  if (host === '127.0.0.1' || host === 'localhost' || host === '::1') {
    return 'local'
  }

  return 'lan'
}

export function parseProcessParentPid(commandLine) {
  const pidPart = commandLine.trim().split(/\s+/)[0]
  const parsed = Number(pidPart)

  return Number.isFinite(parsed) ? parsed : null
}

function parseEndpoint(endpoint) {
  const index = endpoint.lastIndexOf(':')

  if (index < 0) {
    return null
  }

  const host = endpoint.slice(0, index)
  const port = Number(endpoint.slice(index + 1))

  if (!Number.isFinite(port)) {
    return null
  }

  return {
    endpoint,
    host,
    port,
  }
}
