import {
  configurePortAtlasStore,
  deleteProjectConfigRecord,
  readProjectConfigs,
  saveProjectConfigRecord,
} from './config-store.mjs'
import {
  analyzeProject,
  buildProjectRecord,
  findProjectRoot,
  normalizePath,
  readProjectDescriptor,
} from './project-descriptor.mjs'
import { controlProject, terminateProcessByPid } from './project-controller.mjs'
import {
  classifyExposure,
  parseProcessParentPid,
  readListeningPorts,
  readProcessCommands,
  readProcessWorkingDirectories,
} from './process-scanner.mjs'

export async function scanWorkspace() {
  const listening = await readListeningPorts()
  const pids = listening.map((entry) => entry.pid)
  const [commandsByPid, cwdByPid] = await Promise.all([
    readProcessCommands(pids),
    readProcessWorkingDirectories(pids),
  ])

  const projectBuckets = new Map()
  const orphanPorts = []

  for (const processRecord of listening) {
    const commandLine = commandsByPid.get(processRecord.pid) ?? ''
    const cwd = cwdByPid.get(processRecord.pid) ?? ''
    const rootPath = findProjectRoot(cwd)

    const enrichedPorts = processRecord.endpoints.map((endpoint) => {
      const portRecord = {
        id: `${processRecord.pid}:${endpoint.port}`,
        pid: processRecord.pid,
        ppid: parseProcessParentPid(commandLine),
        user: processRecord.user,
        command: processRecord.command,
        commandLine,
        cwd,
        rootPath,
        port: endpoint.port,
        host: endpoint.host,
        endpoint: endpoint.endpoint,
        exposure: classifyExposure(endpoint.host),
      }

      if (!rootPath) {
        orphanPorts.push(portRecord)
      }

      return portRecord
    })

    if (!rootPath) {
      continue
    }

    const bucket =
      projectBuckets.get(rootPath) ??
      {
        rootPath,
        pids: new Set(),
        ports: new Map(),
        commands: new Set(),
        users: new Set(),
        cwdSet: new Set(),
        portRows: [],
      }

    bucket.pids.add(processRecord.pid)
    bucket.commands.add(commandLine || processRecord.command)
    bucket.users.add(processRecord.user)
    if (cwd) {
      bucket.cwdSet.add(cwd)
    }

    for (const portRecord of enrichedPorts) {
      bucket.ports.set(portRecord.port, portRecord)
      bucket.portRows.push(portRecord)
    }

    projectBuckets.set(rootPath, bucket)
  }

  const savedConfigs = readProjectConfigs()
  const mergedProjects = []

  for (const [rootPath, bucket] of projectBuckets) {
    const descriptor = readProjectDescriptor(rootPath)
    const saved = savedConfigs.find((item) => normalizePath(item.rootPath) === rootPath)
    const project = buildProjectRecord({
      rootPath,
      bucket,
      saved,
      descriptor,
      running: true,
    })

    mergedProjects.push(project)
  }

  for (const saved of savedConfigs) {
    const rootPath = normalizePath(saved.rootPath)

    if (projectBuckets.has(rootPath)) {
      continue
    }

    const descriptor = readProjectDescriptor(rootPath)

    mergedProjects.push(
      buildProjectRecord({
        rootPath,
        bucket: null,
        saved,
        descriptor,
        running: false,
      }),
    )
  }

  const projects = mergedProjects.sort((left, right) => {
    if (left.status !== right.status) {
      return left.status === 'running' ? -1 : 1
    }

    return left.name.localeCompare(right.name, 'zh-Hans-CN')
  })

  const projectIndex = new Map(projects.map((project) => [project.rootPath, project]))
  const ports = []

  for (const project of projects) {
    for (const port of project.portRows) {
      ports.push({
        ...port,
        projectId: project.id,
        projectName: project.name,
      })
    }
  }

  for (const port of orphanPorts) {
    ports.push(port)
  }

  ports.sort((left, right) => left.port - right.port || left.pid - right.pid)

  const mappedPorts = ports.map((port) => {
    const project = port.rootPath ? projectIndex.get(port.rootPath) : null

    return {
      ...port,
      projectId: project?.id ?? port.projectId ?? null,
      projectName: project?.name ?? port.projectName ?? null,
    }
  })

  return {
    timestamp: new Date().toISOString(),
    previewMode: false,
    metrics: {
      listeningPortCount: mappedPorts.length,
      runningProjectCount: projects.filter((item) => item.status === 'running').length,
      orphanPortCount: mappedPorts.filter((item) => !item.projectId).length,
      manualProjectCount: projects.filter((item) => item.origin !== 'auto').length,
    },
    ports: mappedPorts,
    projects,
  }
}

export async function saveProjectConfig(input) {
  saveProjectConfigRecord(input)

  return {
    ok: true,
    message: '项目配置已保存',
  }
}

export async function deleteProjectConfig(rootPath) {
  deleteProjectConfigRecord(rootPath)

  return {
    ok: true,
    message: '项目配置已删除',
  }
}

export async function analyzeProjectConfig(rootPath) {
  const normalizedRoot = normalizePath(rootPath)

  if (!normalizedRoot) {
    throw new Error('rootPath is required')
  }

  return analyzeProject(normalizedRoot)
}
