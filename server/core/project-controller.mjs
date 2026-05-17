import { spawn } from 'node:child_process'
import {
  inferLaunchCommand,
  normalizePath,
  readProjectDescriptor,
} from './project-descriptor.mjs'

export async function terminateProcessByPid({ pid, force = false }) {
  process.kill(pid, force ? 'SIGKILL' : 'SIGTERM')

  return {
    ok: true,
    message: `${force ? '强制结束' : '结束'}进程 ${pid} 成功`,
  }
}

export async function controlProject({ action, project }) {
  if (!project?.rootPath) {
    throw new Error('project.rootPath is required')
  }

  const pids = Array.isArray(project.pids) ? project.pids : []

  if (action === 'stop' || action === 'restart') {
    for (const pid of pids) {
      try {
        process.kill(pid, 'SIGTERM')
      } catch (error) {
        if (error?.code !== 'ESRCH') {
          throw error
        }
      }
    }

    await sleep(900)
  }

  if (action === 'start' || action === 'restart') {
    const launchCommand =
      project.launchCommand?.trim() ||
      inferLaunchCommand({
        rootPath: normalizePath(project.rootPath),
        descriptor: readProjectDescriptor(project.rootPath),
        representativeCommand: project.commands?.[0] ?? '',
      })
    const launchCwd = normalizePath(project.launchCwd || project.rootPath)

    if (!launchCommand) {
      throw new Error('当前项目还没有可用的启动命令，请先在项目详情中补充 launchCommand')
    }

    const child = spawn(launchCommand, {
      cwd: launchCwd,
      detached: true,
      shell: true,
      stdio: 'ignore',
      env: {
        ...process.env,
        PORT_ATLAS_LAUNCHED: '1',
      },
    })

    child.unref()
  }

  const labelMap = {
    start: '启动',
    stop: '停止',
    restart: '重启',
  }

  return {
    ok: true,
    message: `${labelMap[action]}项目成功`,
  }
}

function sleep(duration) {
  return new Promise((resolve) => {
    setTimeout(resolve, duration)
  })
}
