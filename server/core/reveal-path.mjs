import { existsSync } from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

export async function revealPath(rootPath) {
  const normalizedRoot = rootPath ? path.resolve(rootPath) : ''

  if (!normalizedRoot) {
    throw new Error('rootPath is required')
  }

  if (!existsSync(normalizedRoot)) {
    throw new Error('目标目录不存在，无法在 Finder 中定位')
  }

  await new Promise((resolve, reject) => {
    const child = spawn('open', ['-R', normalizedRoot], {
      stdio: 'ignore',
    })

    child.on('error', reject)
    child.on('exit', (code) => {
      if (code === 0) {
        resolve(undefined)
        return
      }

      reject(new Error(`open -R exited with code ${code ?? 'unknown'}`))
    })
  })

  return {
    ok: true,
    message: '已在 Finder 中定位项目目录',
  }
}
