import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  startTransition,
  type CSSProperties,
  useDeferredValue,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import './App.css'
import brandLogoUrl from './assets/localport-logo.png'
import { createPortAtlasClient, type PortAtlasClientMode } from './portAtlasClient'
import type {
  ProjectCommonRoot,
  PortAtlasProject,
  PortAtlasProjectDraft,
  PortAtlasSnapshot,
  PortRecord,
} from './types'

type ActiveView = 'ports' | 'projects' | 'risk'

const PORTS_PANEL_WIDTH_KEY = 'port-atlas:ports-panel-width'
const AUTO_REFRESH_INTERVAL_KEY = 'port-atlas:auto-refresh-interval'
const PORTS_PANEL_WIDTH_MIN = 320
const PORTS_PANEL_WIDTH_DEFAULT = 428
const PORTS_PANEL_WIDTH_MAX = 720
const RESIZER_HITBOX = 14
const MANUAL_SCAN_FEEDBACK_MIN_MS = 5000
const DEFAULT_AUTO_REFRESH_INTERVAL_MS = 10000
const AUTO_REFRESH_OPTIONS = [
  { value: 0, label: '手动更新' },
  { value: 10000, label: '每 10 秒' },
  { value: 30000, label: '每 30 秒' },
  { value: 60000, label: '每 1 分钟' },
  { value: 300000, label: '每 5 分钟' },
]

const NAV_ITEMS: Array<{
  id: ActiveView
  label: string
}> = [
  { id: 'ports', label: '监听端口' },
  { id: 'projects', label: '项目配置' },
  { id: 'risk', label: '风险处理' },
]

const PREVIEW_SNAPSHOT: PortAtlasSnapshot = {
  timestamp: new Date().toISOString(),
  previewMode: true,
  metrics: {
    listeningPortCount: 9,
    runningProjectCount: 3,
    orphanPortCount: 2,
    manualProjectCount: 1,
  },
  ports: [
    buildPreviewPort({
      pid: 7811,
      port: 3000,
      host: '127.0.0.1',
      projectId: '/Users/user/workspace/atlas-web',
      projectName: 'atlas-web',
      command: 'node',
      commandLine: 'node /usr/local/bin/vite',
      cwd: '/Users/user/workspace/atlas-web/apps/web',
      rootPath: '/Users/user/workspace/atlas-web',
      exposure: 'local',
    }),
    buildPreviewPort({
      pid: 7811,
      port: 24678,
      host: '127.0.0.1',
      projectId: '/Users/user/workspace/atlas-web',
      projectName: 'atlas-web',
      command: 'node',
      commandLine: 'node /usr/local/bin/vite',
      cwd: '/Users/user/workspace/atlas-web/apps/web',
      rootPath: '/Users/user/workspace/atlas-web',
      exposure: 'local',
    }),
    buildPreviewPort({
      pid: 8021,
      port: 8080,
      host: '*',
      projectId: '/Users/user/workspace/order-core',
      projectName: 'order-core',
      command: 'java',
      commandLine: './gradlew bootRun',
      cwd: '/Users/user/workspace/order-core',
      rootPath: '/Users/user/workspace/order-core',
      exposure: 'public',
    }),
    buildPreviewPort({
      pid: 9120,
      port: 5173,
      host: '127.0.0.1',
      projectId: '/Users/user/workspace/port-atlas',
      projectName: '端口监听BD',
      command: 'node',
      commandLine: 'npm run dev',
      cwd: '/Users/user/workspace/port-atlas',
      rootPath: '/Users/user/workspace/port-atlas',
      exposure: 'local',
    }),
    buildPreviewPort({
      pid: 9121,
      port: 4173,
      host: '127.0.0.1',
      projectId: '/Users/user/workspace/port-atlas',
      projectName: '端口监听BD',
      command: 'node',
      commandLine: 'node server/index.mjs',
      cwd: '/Users/user/workspace/port-atlas',
      rootPath: '/Users/user/workspace/port-atlas',
      exposure: 'local',
    }),
    buildPreviewPort({
      pid: 4612,
      port: 6379,
      host: '127.0.0.1',
      command: 'redis-server',
      commandLine: 'redis-server 127.0.0.1:6379',
      cwd: '',
      rootPath: '',
      exposure: 'local',
    }),
    buildPreviewPort({
      pid: 5210,
      port: 9000,
      host: '*',
      command: 'python',
      commandLine: 'python ad-hoc.py',
      cwd: '/tmp',
      rootPath: '',
      exposure: 'public',
    }),
  ],
  projects: [
    {
      id: '/Users/user/workspace/atlas-web',
      name: 'atlas-web',
      rootPath: '/Users/user/workspace/atlas-web',
      kind: 'node',
      origin: 'auto',
      status: 'running',
      launchCommand: 'pnpm run dev',
      launchCwd: '/Users/user/workspace/atlas-web/apps/web',
      notes: '',
      primaryPort: 3000,
      ports: [3000, 24678],
      pids: [7811],
      commands: ['node /usr/local/bin/vite'],
      users: ['user'],
      cwdHints: ['/Users/user/workspace/atlas-web/apps/web'],
      launchScenarios: [
        {
          id: 'apps/web:dev',
          label: 'apps/web · dev',
          cwd: '/Users/user/workspace/atlas-web/apps/web',
          manifestPath: '/Users/user/workspace/atlas-web/apps/web/package.json',
          packageManager: 'pnpm',
          command: 'pnpm run dev',
          scriptName: 'dev',
          source: 'package',
        },
      ],
      confidence: 'high',
      portRows: [],
    },
    {
      id: '/Users/user/workspace/order-core',
      name: 'order-core',
      rootPath: '/Users/user/workspace/order-core',
      kind: 'java',
      origin: 'hybrid',
      status: 'running',
      launchCommand: './gradlew bootRun',
      launchCwd: '/Users/user/workspace/order-core',
      notes: '线上联调时固定占用 8080，建议保留。',
      primaryPort: 8080,
      ports: [8080],
      pids: [8021],
      commands: ['./gradlew bootRun'],
      users: ['user'],
      cwdHints: ['/Users/user/workspace/order-core'],
      launchScenarios: [],
      confidence: 'high',
      portRows: [],
    },
    {
      id: '/Users/user/workspace/port-atlas',
      name: '端口监听BD',
      rootPath: '/Users/user/workspace/port-atlas',
      kind: 'node',
      origin: 'manual',
      status: 'stopped',
      launchCommand: 'npm run dev',
      launchCwd: '/Users/user/workspace/port-atlas',
      notes: '原型工作区，允许浏览器预览模式。',
      primaryPort: 4173,
      ports: [4173, 5173],
      pids: [],
      commands: ['npm run dev'],
      users: ['user'],
      cwdHints: ['/Users/user/workspace/port-atlas'],
      launchScenarios: [
        {
          id: '.:dev',
          label: '端口监听BD · dev',
          cwd: '/Users/user/workspace/port-atlas',
          manifestPath: '/Users/user/workspace/port-atlas/package.json',
          packageManager: 'npm',
          command: 'npm run dev',
          scriptName: 'dev',
          source: 'package',
        },
      ],
      confidence: 'medium',
      portRows: [],
    },
  ],
}

function clampWidth(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function readStoredWidth(storageKey: string, fallback: number, min: number, max: number) {
  if (typeof window === 'undefined') {
    return clampWidth(fallback, min, max)
  }

  const rawValue = window.localStorage.getItem(storageKey)
  const width = Number(rawValue)

  return Number.isFinite(width) ? clampWidth(width, min, max) : clampWidth(fallback, min, max)
}

function readStoredNumber(storageKey: string, fallback: number) {
  if (typeof window === 'undefined') {
    return fallback
  }

  const rawValue = window.localStorage.getItem(storageKey)
  const value = Number(rawValue)

  return Number.isFinite(value) ? value : fallback
}

function App() {
  const client = useMemo(() => createPortAtlasClient(), [])
  const bridge = client.bridge
  const [snapshot, setSnapshot] = useState<PortAtlasSnapshot>(PREVIEW_SNAPSHOT)
  const [portQuery, setPortQuery] = useState('')
  const [projectQuery, setProjectQuery] = useState('')
  const [riskQuery, setRiskQuery] = useState('')
  const [autoRefreshInterval, setAutoRefreshInterval] = useState(() =>
    readStoredNumber(
      AUTO_REFRESH_INTERVAL_KEY,
      bridge ? DEFAULT_AUTO_REFRESH_INTERVAL_MS : 0,
    ),
  )
  const [busyKey, setBusyKey] = useState('')
  const [isScanning, setIsScanning] = useState(false)
  const [clockNow, setClockNow] = useState(() => new Date())
  const [statusMessage, setStatusMessage] = useState(
    bridge ? '等待首次扫描…' : '当前是浏览器预览模式，操作按钮会模拟结果。',
  )
  const [selectedProjectId, setSelectedProjectId] = useState(
    PREVIEW_SNAPSHOT.projects[0]?.id ?? '',
  )
  const [selectedPortId, setSelectedPortId] = useState(PREVIEW_SNAPSHOT.ports[0]?.id ?? '')
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false)
  const [commonProjectRoots, setCommonProjectRoots] = useState<ProjectCommonRoot[]>([])
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState<{
    rootPath: string
    name: string
  } | null>(null)
  const [draft, setDraft] = useState<PortAtlasProjectDraft | null>(
    PREVIEW_SNAPSHOT.projects[0]
      ? buildDraftFromProject(PREVIEW_SNAPSHOT.projects[0])
      : buildEmptyDraft(),
  )
  const [activeView, setActiveView] = useState<ActiveView>(() => readViewFromLocation())
  const [portsPanelWidth, setPortsPanelWidth] = useState(() =>
    readStoredWidth(
      PORTS_PANEL_WIDTH_KEY,
      PORTS_PANEL_WIDTH_DEFAULT,
      PORTS_PANEL_WIDTH_MIN,
      PORTS_PANEL_WIDTH_MAX,
    ),
  )
  const deferredPortQuery = useDeferredValue(portQuery)
  const deferredProjectQuery = useDeferredValue(projectQuery)
  const deferredRiskQuery = useDeferredValue(riskQuery)
  const selectedProjectIdRef = useRef(selectedProjectId)
  const selectedPortIdRef = useRef(selectedPortId)
  const isScanningRef = useRef(false)
  const portsWorkspaceRef = useRef<HTMLDivElement | null>(null)
  const dragCleanupRef = useRef<(() => void) | null>(null)

  const visibleProjects = snapshot.projects.filter((project) =>
    matchesProject(project, deferredProjectQuery),
  )
  const visiblePorts = snapshot.ports.filter((port) => matchesPort(port, deferredPortQuery))
  const allOrphanPorts = snapshot.ports.filter((port) => !port.projectId)
  const allRiskPorts = snapshot.ports.filter(isRiskPort)
  const visibleRiskPorts = allRiskPorts.filter((port) => matchesPort(port, deferredRiskQuery))
  const riskOrphanPorts = visibleRiskPorts.filter((port) => !port.projectId)
  const riskPublicPorts = visibleRiskPorts.filter((port) => port.exposure === 'public')
  const hotPorts = [...snapshot.ports]
    .sort((left, right) => right.port - left.port)
    .slice(0, 6)
  const selectedProject =
    snapshot.projects.find((project) => project.id === selectedProjectId) ??
    snapshot.projects[0] ??
    null
  const selectedPort =
    snapshot.ports.find((port) => port.id === selectedPortId) ??
    snapshot.ports[0] ??
    null
  const editingProject = selectedProject
  const isDraftDirty = hasProjectDraftChanged(draft, editingProject)

  const confidenceMix = useMemo(() => {
    const high = snapshot.projects.filter((project) => project.confidence === 'high').length
    const low = snapshot.projects.filter((project) => project.confidence === 'low').length

    return { high, low }
  }, [snapshot.projects])
  const runningProjectCount = snapshot.projects.filter((project) => project.status === 'running').length
  const manualProjectCount = snapshot.projects.filter((project) => project.origin === 'manual').length
  const connectionModeLabel = renderConnectionModeLabel(client.mode)
  const currentTimeLabel = formatTimestamp(clockNow)
  const activeViewMeta = NAV_ITEMS.find((item) => item.id === activeView) ?? NAV_ITEMS[0]
  const navCounts: Record<ActiveView, number> = {
    ports: snapshot.ports.length,
    projects: snapshot.projects.length,
    risk: allRiskPorts.length + confidenceMix.low,
  }

  const switchView = useCallback((nextView: ActiveView) => {
    setActiveView(() => {
      const params = new URLSearchParams(window.location.search)

      params.set('view', nextView)
      window.history.replaceState({}, '', `${window.location.pathname}?${params.toString()}`)

      return nextView
    })
  }, [])

  const syncDraftWithProject = useCallback((project: PortAtlasProject | null) => {
    setDraft(project ? buildDraftFromProject(project) : buildEmptyDraft())
  }, [])

  const handleSelectProject = useCallback(
    (projectId: string) => {
      setSelectedProjectId(projectId)
      syncDraftWithProject(snapshot.projects.find((item) => item.id === projectId) ?? null)
    },
    [snapshot.projects, syncDraftWithProject],
  )

  const handleSelectPort = useCallback(
    (portId: string) => {
      const nextPort = snapshot.ports.find((item) => item.id === portId) ?? null

      setSelectedPortId(portId)

      if (!nextPort?.projectId) {
        return
      }

      const nextProject = snapshot.projects.find((project) => project.id === nextPort.projectId) ?? null

      if (nextProject) {
        setSelectedProjectId(nextProject.id)
        syncDraftWithProject(nextProject)
      }
    },
    [snapshot.ports, snapshot.projects, syncDraftWithProject],
  )

  const performScan = useCallback(
    async (reason: 'manual' | 'auto' | 'action') => {
      if (!bridge || isScanningRef.current) {
        return
      }

      const shouldShowScanningState = reason !== 'auto'
      const scanStartedAt = Date.now()

      isScanningRef.current = true
      if (shouldShowScanningState) {
        setIsScanning(true)
      }

      try {
        if (reason !== 'auto') {
          setStatusMessage('正在获取最新端口数据…')
        }

        const nextSnapshot = await bridge.scan()
        const nextProjectId = nextSnapshot.projects.some(
          (item) => item.id === selectedProjectIdRef.current,
        )
          ? selectedProjectIdRef.current
          : nextSnapshot.projects[0]?.id ?? ''
        const nextPortId = nextSnapshot.ports.some((item) => item.id === selectedPortIdRef.current)
          ? selectedPortIdRef.current
          : nextSnapshot.ports[0]?.id ?? ''

        startTransition(() => {
          setSnapshot(nextSnapshot)
          setSelectedProjectId(nextProjectId)
          setSelectedPortId(nextPortId)
        })

        if (nextProjectId !== selectedProjectIdRef.current) {
          syncDraftWithProject(
            nextSnapshot.projects.find((item) => item.id === nextProjectId) ?? null,
          )
        }

        if (reason !== 'auto') {
          setStatusMessage(`最新扫描完成，采样时间 ${formatTimestamp(nextSnapshot.timestamp)}`)
        }
      } catch (error) {
        setStatusMessage(resolveErrorMessage(error, '扫描失败，请检查本机系统命令权限。'))
      } finally {
        if (shouldShowScanningState) {
          const elapsed = Date.now() - scanStartedAt

          if (elapsed < MANUAL_SCAN_FEEDBACK_MIN_MS) {
            await new Promise((resolve) => {
              window.setTimeout(resolve, MANUAL_SCAN_FEEDBACK_MIN_MS - elapsed)
            })
          }
        }

        isScanningRef.current = false
        if (shouldShowScanningState) {
          setIsScanning(false)
        }
      }
    },
    [bridge, syncDraftWithProject],
  )

  useEffect(() => {
    selectedProjectIdRef.current = selectedProjectId
  }, [selectedProjectId])

  useEffect(() => {
    selectedPortIdRef.current = selectedPortId
  }, [selectedPortId])

  useEffect(() => {
    window.localStorage.setItem(PORTS_PANEL_WIDTH_KEY, String(portsPanelWidth))
  }, [portsPanelWidth])

  useEffect(() => {
    window.localStorage.setItem(AUTO_REFRESH_INTERVAL_KEY, String(autoRefreshInterval))
  }, [autoRefreshInterval])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockNow(new Date())
    }, 1000)

    return () => {
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    if (!bridge) {
      return
    }

    const timer = window.setTimeout(() => {
      void performScan('manual')
    }, 0)

    return () => {
      window.clearTimeout(timer)
    }
  }, [bridge, performScan])

  useEffect(() => {
    if (!bridge) {
      return
    }

    bridge
      .getCommonProjectRoots()
      .then((result) => {
        setCommonProjectRoots(Array.isArray(result.roots) ? result.roots : [])
      })
      .catch(() => {
        setCommonProjectRoots([])
      })
  }, [bridge])

  useEffect(() => {
    if (!bridge || autoRefreshInterval <= 0) {
      return
    }

    const timer = window.setInterval(() => {
      void performScan('auto')
    }, autoRefreshInterval)

    return () => {
      window.clearInterval(timer)
    }
  }, [autoRefreshInterval, bridge, performScan])

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.()
    }
  }, [])

  const beginHorizontalResize = useCallback(
    (
      event: ReactPointerEvent<HTMLDivElement>,
      options: {
        getMaxWidth: () => number
        getWidth: () => number
        minWidth: number
        setWidth: (width: number) => void
      },
    ) => {
      if (window.innerWidth <= 920) {
        return
      }

      event.preventDefault()

      const startX = event.clientX
      const startWidth = options.getWidth()
      const maxWidth = options.getMaxWidth()
      const body = document.body
      const previousCursor = body.style.cursor
      const previousUserSelect = body.style.userSelect

      body.style.cursor = 'col-resize'
      body.style.userSelect = 'none'

      const cleanup = () => {
        window.removeEventListener('pointermove', handlePointerMove)
        window.removeEventListener('pointerup', handlePointerUp)
        body.style.cursor = previousCursor
        body.style.userSelect = previousUserSelect
        dragCleanupRef.current = null
      }

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const nextWidth = clampWidth(
          startWidth + moveEvent.clientX - startX,
          options.minWidth,
          maxWidth,
        )

        options.setWidth(nextWidth)
      }

      const handlePointerUp = () => {
        cleanup()
      }

      dragCleanupRef.current?.()
      dragCleanupRef.current = cleanup
      window.addEventListener('pointermove', handlePointerMove)
      window.addEventListener('pointerup', handlePointerUp, { once: true })
    },
    [],
  )

  const handlePortsPanelResizeStart = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      beginHorizontalResize(event, {
        getWidth: () => portsPanelWidth,
        minWidth: PORTS_PANEL_WIDTH_MIN,
        getMaxWidth: () => {
          const containerWidth = portsWorkspaceRef.current?.clientWidth ?? window.innerWidth

          return clampWidth(
            containerWidth - 360,
            PORTS_PANEL_WIDTH_DEFAULT,
            PORTS_PANEL_WIDTH_MAX,
          )
        },
        setWidth: setPortsPanelWidth,
      })
    },
    [beginHorizontalResize, portsPanelWidth],
  )

  const portsWorkspaceStyle = useMemo(
    () =>
      ({
        '--ports-panel-width': `${portsPanelWidth}px`,
        '--resizer-hitbox': `${RESIZER_HITBOX}px`,
      }) as CSSProperties,
    [portsPanelWidth],
  )

  async function runAction(key: string, work: () => Promise<{ message?: string }>) {
    setBusyKey(key)

    try {
      const result = await work()
      setStatusMessage(result.message || '操作已完成')

      if (bridge) {
        await performScan('action')
      }
    } catch (error) {
      setStatusMessage(resolveErrorMessage(error, '操作失败，请稍后重试。'))
    } finally {
      setBusyKey('')
    }
  }

  async function handleKillPort(port: PortRecord, force: boolean) {
    if (!bridge) {
      setStatusMessage(`预览模式：已模拟${force ? '强制结束' : '结束'} PID ${port.pid}`)
      return
    }

    await runAction(`${force ? 'kill-force' : 'kill'}:${port.id}`, async () =>
      bridge.terminateProcess({ pid: port.pid, force }),
    )
  }

  async function handleProjectAction(project: PortAtlasProject, action: 'start' | 'stop' | 'restart') {
    if (!bridge) {
      setStatusMessage(`预览模式：已模拟${actionLabel(action)}项目 ${project.name}`)
      return
    }

    await runAction(`${action}:${project.id}`, async () =>
      bridge.controlProject({
        action,
        project: {
          rootPath: project.rootPath,
          pids: project.pids,
          launchCommand: draft?.rootPath === project.rootPath ? draft.launchCommand : project.launchCommand,
          launchCwd: draft?.rootPath === project.rootPath ? draft.launchCwd : project.launchCwd,
          commands: project.commands,
        },
      }),
    )
  }

  async function handleRevealProject(project: PortAtlasProject) {
    if (!bridge) {
      setStatusMessage(`预览模式：会打开 ${project.rootPath}`)
      return
    }

    await runAction(`reveal:${project.id}`, async () => bridge.revealPath(project.rootPath))
  }

  async function handleSaveProjectDraft() {
    if (!draft?.rootPath.trim()) {
      setStatusMessage('请先填写项目根目录。')
      return
    }

    if (!draft.launchCommand.trim()) {
      setStatusMessage('请先选择或填写启动命令。')
      return
    }

    if (!bridge) {
      setIsProjectModalOpen(false)
      setStatusMessage(`预览模式：已模拟保存项目 ${draft.name || draft.rootPath}`)
      return
    }

    setBusyKey('project:save')

    try {
      await bridge.saveProjectConfig(draft)
      setIsProjectModalOpen(false)
      setSelectedProjectId(draft.rootPath)
      selectedProjectIdRef.current = draft.rootPath
      await performScan('action')
      setStatusMessage('项目配置已保存')
    } catch (error) {
      setStatusMessage(resolveErrorMessage(error, '保存项目失败，请稍后重试。'))
    } finally {
      setBusyKey('')
    }
  }

  function handleRequestDeleteProjectDraft() {
    const targetRootPath = editingProject?.rootPath || draft?.rootPath || ''
    const targetName = editingProject?.name || draft?.name || '当前项目'

    if (!targetRootPath) {
      setStatusMessage('当前没有可移除的项目配置。')
      return
    }

    setDeleteConfirmTarget({
      rootPath: targetRootPath,
      name: targetName,
    })
  }

  async function handleDeleteProjectDraft() {
    const targetRootPath = deleteConfirmTarget?.rootPath || editingProject?.rootPath || draft?.rootPath || ''

    if (!targetRootPath) {
      setStatusMessage('当前没有可移除的项目配置。')
      return
    }

    if (!bridge) {
      setDeleteConfirmTarget(null)
      setSelectedProjectId('')
      setDraft(buildEmptyDraft())
      setStatusMessage('预览模式：已模拟移除项目配置。')
      return
    }

    setBusyKey('project:delete')

    try {
      await bridge.deleteProjectConfig(targetRootPath)
      setDeleteConfirmTarget(null)
      setSelectedProjectId('')
      selectedProjectIdRef.current = ''
      setDraft(buildEmptyDraft())
      await performScan('action')
      setStatusMessage('项目配置已移除')
    } catch (error) {
      setStatusMessage(resolveErrorMessage(error, '移除项目失败，请稍后重试。'))
    } finally {
      setBusyKey('')
    }
  }

  function handleCreateProject() {
    setDraft(buildEmptyDraft())
    setIsProjectModalOpen(true)
  }

  async function handlePickProjectRoot() {
    if (!bridge) {
      setStatusMessage('预览模式下无法打开本地目录选择器。')
      return
    }

    setBusyKey('project:pick-root')

    try {
      const result = await bridge.pickProjectRoot()

      if (result.canceled) {
        setStatusMessage(result.message)
        return
      }

      setDraft((current) => ({
        ...(current ?? buildEmptyDraft()),
        rootPath: result.rootPath,
        launchCwd: current?.launchCwd?.trim() ? current.launchCwd : result.rootPath,
      }))
      setStatusMessage(result.message)
    } catch (error) {
      setStatusMessage(resolveErrorMessage(error, '打开目录选择器失败。'))
    } finally {
      setBusyKey('')
    }
  }

  function handleChooseCommonRoot(rootPath: string) {
    setDraft((current) => ({
      ...(current ?? buildEmptyDraft()),
      rootPath,
      launchCwd: current?.launchCwd?.trim() ? current.launchCwd : rootPath,
    }))
    setStatusMessage(`已选择快捷目录：${rootPath}`)
  }

  return (
    <>
      <main className={`shell shell--${activeView}`}>
      <header className="command-bar">
        <div className="brand-lockup">
          <img className="brand-mark brand-mark--wide" src={brandLogoUrl} alt="LOCALPORT logo" />
          <div>
            <p className="eyebrow">PORT LISTENER BD</p>
            <h1>端口监听BD</h1>
            <p className="brand-subtitle">本地端口监听与项目控制台</p>
          </div>
        </div>
        <div className="time-rack" aria-label="时间状态">
          <div className="time-cell">
            <span>当前时间</span>
            <samp>{currentTimeLabel}</samp>
          </div>
        </div>
      </header>

      <section className="system-strip" aria-label="扫描设置与运行状态">
        <div className="system-strip__status">
          <span className={`signal ${bridge ? 'signal--live' : 'signal--preview'}`}></span>
          <samp>{connectionModeLabel}</samp>
          <span className="system-strip__message">{statusMessage}</span>
          <div className="system-strip__status-actions">
            <button
              type="button"
              className={`button button--accent ${isScanning ? 'button--scanning' : ''}`}
              onClick={() => void performScan('manual')}
              disabled={isScanning || !bridge}
            >
              {isScanning ? '正在扫描中...' : '立即扫描'}
            </button>
            <label className="setting-field">
              <select
                className="setting-select"
                value={String(autoRefreshInterval)}
                aria-label="自动更新间隔"
                onChange={(event) => setAutoRefreshInterval(Number(event.target.value))}
              >
                {AUTO_REFRESH_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <data value={snapshot.metrics.listeningPortCount}>
          {snapshot.metrics.listeningPortCount}
          <span>监听端口</span>
        </data>
        <data value={runningProjectCount}>
          {runningProjectCount}
          <span>运行项目</span>
        </data>
        <data value={allOrphanPorts.length}>
          {allOrphanPorts.length}
          <span>未归组</span>
        </data>
        <data value={manualProjectCount}>
          {manualProjectCount}
          <span>手动配置</span>
        </data>
      </section>

      <div className="app-frame">
        <nav className="side-menu" aria-label="功能菜单">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`side-menu__item ${item.id === activeView ? 'side-menu__item--active' : ''}`}
              onClick={() => switchView(item.id)}
            >
              <span>{item.label}</span>
              <data value={navCounts[item.id]}>{navCounts[item.id]}</data>
            </button>
          ))}
        </nav>

        <section className="view-stage" aria-label={activeViewMeta.label}>
          {activeView === 'ports' && (
            <div
              className="workspace workspace--ports"
              ref={portsWorkspaceRef}
              style={portsWorkspaceStyle}
            >
              <section className="panel ports-panel">
                <SectionHead title="监听端口" />
                <div className="search-block panel-search">
                  <label htmlFor="atlas-port-search">筛选端口</label>
                  <input
                    id="atlas-port-search"
                    value={portQuery}
                    onChange={(event) => setPortQuery(event.target.value)}
                    placeholder="3000 / vite / workspace / java"
                  />
                </div>
                <PortBrowser
                  ports={visiblePorts}
                  selectedPortId={selectedPort?.id ?? ''}
                  onSelect={handleSelectPort}
                />
              </section>
              <div
                className="panel-resizer"
                role="separator"
                aria-label="调整监听端口列表宽度"
                aria-orientation="vertical"
                aria-valuemin={PORTS_PANEL_WIDTH_MIN}
                aria-valuemax={PORTS_PANEL_WIDTH_MAX}
                aria-valuenow={portsPanelWidth}
                onPointerDown={handlePortsPanelResizeStart}
              />

              <aside className="panel inspector-panel">
                <InspectorPanel
                  connectionMode={client.mode}
                  draft={draft}
                  project={selectedProject}
                  port={selectedPort}
                  onDraftChange={setDraft}
                  onReveal={handleRevealProject}
                  onKill={handleKillPort}
                  busyKey={busyKey}
                />
              </aside>
            </div>
          )}

          {activeView === 'projects' && (
            <div
              className="workspace workspace--projects"
              ref={portsWorkspaceRef}
              style={portsWorkspaceStyle}
            >
              <section className="panel projects-panel">
                <SectionHead
                  title="项目配置"
                  action={
                    <button type="button" className="button button--ghost" onClick={handleCreateProject}>
                      添加项目
                    </button>
                  }
                />
                <div className="search-block panel-search">
                  <label htmlFor="atlas-project-search">筛选项目</label>
                  <input
                    id="atlas-project-search"
                    value={projectQuery}
                    onChange={(event) => setProjectQuery(event.target.value)}
                    placeholder="端口监听BD / rootPath / node / manual"
                  />
                </div>
                <ProjectList
                  projects={visibleProjects}
                  selectedProjectId={selectedProject?.id ?? ''}
                  onSelect={handleSelectProject}
                />
              </section>
              <div
                className="panel-resizer"
                role="separator"
                aria-label="调整项目列表宽度"
                aria-orientation="vertical"
                aria-valuemin={PORTS_PANEL_WIDTH_MIN}
                aria-valuemax={PORTS_PANEL_WIDTH_MAX}
                aria-valuenow={portsPanelWidth}
                onPointerDown={handlePortsPanelResizeStart}
              />

              <aside className="panel inspector-panel">
                <InspectorPanel
                  connectionMode={client.mode}
                  draft={draft}
                  project={editingProject}
                  port={selectedPort}
                  onDraftChange={setDraft}
                  onProjectAction={handleProjectAction}
                  onReveal={handleRevealProject}
                  onKill={handleKillPort}
                  onSaveProject={handleSaveProjectDraft}
                  onDeleteProject={handleRequestDeleteProjectDraft}
                  isDraftDirty={isDraftDirty}
                  showPortActions={false}
                  busyKey={busyKey}
                />
              </aside>
            </div>
          )}

          {activeView === 'risk' && (
            <div
              className="workspace workspace--risk"
              ref={portsWorkspaceRef}
              style={portsWorkspaceStyle}
            >
              <section className="panel risk-panel">
                <SectionHead title="风险处理" />
                <div className="search-block panel-search">
                  <label htmlFor="atlas-risk-search">筛选风险</label>
                  <input
                    id="atlas-risk-search"
                    value={riskQuery}
                    onChange={(event) => setRiskQuery(event.target.value)}
                    placeholder="公开 / 未归组 / 9000 / python"
                  />
                </div>
                <div className="risk-grid">
                  <data value={riskPublicPorts.length}>
                    {riskPublicPorts.length}
                    <span>公开监听</span>
                  </data>
                  <data value={riskOrphanPorts.length}>
                    {riskOrphanPorts.length}
                    <span>未归组</span>
                  </data>
                  <data value={confidenceMix.low}>
                    {confidenceMix.low}
                    <span>低置信度</span>
                  </data>
                </div>
                <div className="divider"></div>
                <PortBrowser
                  ports={visibleRiskPorts.length > 0 || deferredRiskQuery.trim() ? visibleRiskPorts : hotPorts}
                  selectedPortId={selectedPort?.id ?? ''}
                  onSelect={handleSelectPort}
                />
              </section>
              <div
                className="panel-resizer"
                role="separator"
                aria-label="调整风险列表宽度"
                aria-orientation="vertical"
                aria-valuemin={PORTS_PANEL_WIDTH_MIN}
                aria-valuemax={PORTS_PANEL_WIDTH_MAX}
                aria-valuenow={portsPanelWidth}
                onPointerDown={handlePortsPanelResizeStart}
              />

              <aside className="panel inspector-panel">
                <InspectorPanel
                  connectionMode={client.mode}
                  draft={draft}
                  project={selectedProject}
                  port={selectedPort}
                  onDraftChange={setDraft}
                  onReveal={handleRevealProject}
                  onKill={handleKillPort}
                  busyKey={busyKey}
                />
              </aside>
            </div>
          )}
        </section>
      </div>
      </main>
      {isProjectModalOpen ? (
        <ProjectCreateModal
          draft={draft}
          busyKey={busyKey}
          commonRoots={commonProjectRoots}
          onDraftChange={setDraft}
          onPickProjectRoot={handlePickProjectRoot}
          onChooseCommonRoot={handleChooseCommonRoot}
          onSaveProject={handleSaveProjectDraft}
          onClose={() => {
            setIsProjectModalOpen(false)
            syncDraftWithProject(editingProject)
          }}
        />
      ) : null}
      {deleteConfirmTarget ? (
        <ConfirmModal
          title="确认移除项目"
          confirmLabel="确认移除"
          busy={busyKey === 'project:delete'}
          onConfirm={() => void handleDeleteProjectDraft()}
          onClose={() => setDeleteConfirmTarget(null)}
        >
          <p>是否确认移除当前项目？</p>
          <p className="subtle">移除后，该项目将不再作为已配置项目参与监听。</p>
          <p className="subtle">
            {deleteConfirmTarget.name}
            <br />
            {deleteConfirmTarget.rootPath}
          </p>
        </ConfirmModal>
      ) : null}
    </>
  )
}

export default App

function SectionHead({
  title,
  actionLabel,
  onAction,
  action,
}: {
  title: string
  actionLabel?: string
  onAction?: () => void
  action?: React.ReactNode
}) {
  return (
    <div className="section-head">
      <div>
        <h2>{title}</h2>
      </div>
      {action ?? (actionLabel && onAction ? (
        <button type="button" className="button button--ghost" onClick={onAction}>
          {actionLabel}
        </button>
      ) : null)}
    </div>
  )
}

function ProjectList({
  projects,
  selectedProjectId,
  onSelect,
  compact = false,
}: {
  projects: PortAtlasProject[]
  selectedProjectId: string
  onSelect: (projectId: string) => void
  compact?: boolean
}) {
  if (projects.length === 0) {
    return <EmptyState title="没有匹配的项目" body="试试清空搜索词，或者手动新增一个项目根目录。" />
  }

  return (
    <div className={`project-list ${compact ? 'project-list--compact' : ''}`}>
      {projects.map((project) => (
        <button
          key={project.id}
          type="button"
          className={`project-card ${project.id === selectedProjectId ? 'project-card--active' : ''}`}
          onClick={() => onSelect(project.id)}
        >
          <div className="project-card__top">
            <span className="project-card__identity">
              <span className="project-card__name">{project.name}</span>
              <span className="project-card__path">{project.rootPath}</span>
            </span>
            <span
              className={`project-status-dot project-status-dot--${project.status}`}
              title={project.status}
              aria-label={`项目状态：${project.status}`}
            />
          </div>
          <div className="project-card__meta">
            <span>{project.kind}</span>
            <span>{project.origin}</span>
            <span>{project.confidence} confidence</span>
          </div>
          <div className="chips project-card__ports">
            {project.ports.length > 0 ? (
              project.ports.map((port) => <span key={`${project.id}:${port}`}>:{port}</span>)
            ) : (
              <span>暂无监听端口</span>
            )}
          </div>
        </button>
      ))}
    </div>
  )
}

function PortBrowser({
  ports,
  selectedPortId,
  onSelect,
}: {
  ports: PortRecord[]
  selectedPortId: string
  onSelect: (portId: string) => void
}) {
  if (ports.length === 0) {
    return <EmptyState title="没有匹配端口" body="试试搜索别的项目名、命令或端口号。" />
  }

  return (
    <div className="port-browser">
      {ports.map((port) => (
        <button
          key={port.id}
          type="button"
          className={`port-browser__row ${port.id === selectedPortId ? 'port-browser__row--active' : ''}`}
          onClick={() => onSelect(port.id)}
        >
          <span className="port-browser__port">:{port.port}</span>
          <span className="port-browser__main">
            <strong>{port.projectName || '未归组'}</strong>
            <small>{port.commandLine || port.command}</small>
          </span>
          <span className={`badge badge--${port.exposure}`}>{port.exposure}</span>
        </button>
      ))}
    </div>
  )
}

function ProjectCreateModal({
  draft,
  busyKey,
  commonRoots,
  onDraftChange,
  onPickProjectRoot,
  onChooseCommonRoot,
  onSaveProject,
  onClose,
}: {
  draft: PortAtlasProjectDraft | null
  busyKey: string
  commonRoots: ProjectCommonRoot[]
  onDraftChange: React.Dispatch<React.SetStateAction<PortAtlasProjectDraft | null>>
  onPickProjectRoot: () => void
  onChooseCommonRoot: (rootPath: string) => void
  onSaveProject: () => void
  onClose: () => void
}) {
  const projectForm = draft ?? buildEmptyDraft()

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-create-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <p className="eyebrow">ADD PROJECT</p>
            <h2 id="project-create-title">添加项目</h2>
          </div>
          <button type="button" className="button button--ghost" onClick={onClose}>
            关闭
          </button>
        </div>

        <div className="detail-stack">
          {commonRoots.length > 0 ? (
            <div className="detail-stack">
              <p className="label">快捷目录</p>
              <div className="chips chips--interactive">
                {commonRoots.map((root) => (
                  <button
                    key={root.id}
                    type="button"
                    className={`chip-button ${
                      projectForm.rootPath === root.rootPath ? 'chip-button--active' : ''
                    }`}
                    onClick={() => onChooseCommonRoot(root.rootPath)}
                  >
                    {root.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <ProjectDraftForm
            draft={projectForm}
            busyKey={busyKey}
            onDraftChange={onDraftChange}
            onPickProjectRoot={onPickProjectRoot}
          />

          <div className="button-row button-row--wrap button-row--end">
            <button
              type="button"
              className="button button--accent"
              disabled={busyKey === 'project:save'}
              onClick={onSaveProject}
            >
              保存项目
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function ProjectDraftForm({
  draft,
  busyKey,
  onDraftChange,
  onPickProjectRoot,
}: {
  draft: PortAtlasProjectDraft
  busyKey?: string
  onDraftChange: React.Dispatch<React.SetStateAction<PortAtlasProjectDraft | null>>
  onPickProjectRoot?: () => void
}) {
  return (
    <div className="form-grid">
      <label className="full-span">
        项目根目录
        <div className="input-with-action">
          <input
            value={draft.rootPath}
            onChange={(event) =>
              onDraftChange((current) => ({
                ...(current ?? buildEmptyDraft()),
                rootPath: event.target.value,
              }))
            }
            placeholder="/Users/user/workspace/your-project"
          />
          {onPickProjectRoot ? (
            <button
              type="button"
              className="button button--ghost"
              disabled={busyKey === 'project:pick-root'}
              onClick={onPickProjectRoot}
            >
              选择目录
            </button>
          ) : null}
        </div>
      </label>
      <label>
        项目名称
        <input
          value={draft.name}
          onChange={(event) =>
            onDraftChange((current) => ({
              ...(current ?? buildEmptyDraft()),
              name: event.target.value,
            }))
          }
          placeholder="可选，默认取 package name"
        />
      </label>
      <label>
        启动目录
        <input
          value={draft.launchCwd}
          onChange={(event) =>
            onDraftChange((current) => ({
              ...(current ?? buildEmptyDraft()),
              launchCwd: event.target.value,
            }))
          }
          placeholder="自动带入 package 所在目录"
        />
      </label>
      <label className="full-span">
        启动命令
        <input
          value={draft.launchCommand}
          onChange={(event) =>
            onDraftChange((current) => ({
              ...(current ?? buildEmptyDraft()),
              launchCommand: event.target.value,
            }))
          }
          placeholder="例如 pnpm run dev"
        />
      </label>
      <label className="full-span">
        备注
        <textarea
          value={draft.notes}
          onChange={(event) =>
            onDraftChange((current) => ({
              ...(current ?? buildEmptyDraft()),
              notes: event.target.value,
            }))
          }
          rows={4}
          placeholder="记录端口约定、环境依赖、注意事项…"
        />
      </label>
    </div>
  )
}

function InspectorPanel({
  connectionMode,
  draft,
  project,
  port,
  onDraftChange,
  onProjectAction,
  onReveal,
  onKill,
  onSaveProject,
  onDeleteProject,
  isDraftDirty = false,
  showPortActions = true,
  busyKey,
}: {
  connectionMode: PortAtlasClientMode
  draft: PortAtlasProjectDraft | null
  project: PortAtlasProject | null
  port: PortRecord | null
  onDraftChange: React.Dispatch<React.SetStateAction<PortAtlasProjectDraft | null>>
  onProjectAction?: (project: PortAtlasProject, action: 'start' | 'stop' | 'restart') => void
  onReveal: (project: PortAtlasProject) => void
  onKill: (port: PortRecord, force: boolean) => void
  onSaveProject?: () => void
  onDeleteProject?: () => void
  isDraftDirty?: boolean
  showPortActions?: boolean
  busyKey: string
}) {
  const projectForm = draft ?? buildEmptyDraft()
  const projectPrimaryAction =
    project?.status === 'running'
      ? {
          key: 'stop' as const,
          label: '停止',
          className: 'button button--danger',
        }
      : project
        ? {
            key: 'start' as const,
            label: '启动',
            className: 'button button--ghost',
          }
        : null

  return (
    <div className="inspector">
      <SectionHead
        title="控制与设置"
        action={
          project || port ? (
            <div className="header-actions">
              {project ? (
                <>
                  {onProjectAction ? (
                    <>
                      {projectPrimaryAction ? (
                        <button
                          type="button"
                          className={projectPrimaryAction.className}
                          disabled={busyKey === `${projectPrimaryAction.key}:${project.id}`}
                          onClick={() =>
                            void onProjectAction(project, projectPrimaryAction.key)
                          }
                        >
                          {projectPrimaryAction.label}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="button button--ghost"
                        disabled={busyKey === `restart:${project.id}`}
                        onClick={() => void onProjectAction(project, 'restart')}
                      >
                        重启
                      </button>
                    </>
                  ) : null}
                  <button
                    type="button"
                    className="button button--ghost"
                    disabled={busyKey === `reveal:${project.id}`}
                    onClick={() => void onReveal(project)}
                  >
                    查看目录
                  </button>
                </>
              ) : null}
              {showPortActions ? (
                <>
                  <button
                    type="button"
                    className="button button--ghost"
                    hidden={!port}
                    disabled={port ? busyKey === `kill:${port.id}` : true}
                    onClick={() => {
                      if (port) {
                        void onKill(port, false)
                      }
                    }}
                  >
                    结束当前端口
                  </button>
                  <button
                    type="button"
                    className="button button--danger"
                    hidden={!port}
                    disabled={port ? busyKey === `kill-force:${port.id}` : true}
                    onClick={() => {
                      if (port) {
                        void onKill(port, true)
                      }
                    }}
                  >
                    强制结束
                  </button>
                </>
              ) : null}
            </div>
          ) : null
        }
      />
      <div className="stat-block context-card">
        <div className="context-cell">
          <p className="label">当前项目</p>
          <h3>{project?.name || projectForm.name || '待新增项目'}</h3>
          <p className="subtle">
            {project?.rootPath || projectForm.rootPath || port?.rootPath || '尚未映射到项目根目录'}
          </p>
          <div className="chips">
            {project ? (
              <>
                <span>{project.status}</span>
                <span>{project.kind}</span>
                <span>{project.origin}</span>
              </>
            ) : projectForm.rootPath ? (
              <>
                <span>draft</span>
                <span>web</span>
              </>
            ) : (
              <span>未归组</span>
            )}
          </div>
        </div>

        <div className="context-cell">
          <p className="label">当前端口</p>
          <h3>{port ? `:${port.port}` : '--'}</h3>
          <p className="subtle">{port?.projectName || port?.command || '尚未选中端口'}</p>
          <div className="chips">
            <span>{port?.host || '--'}</span>
            <span>{port?.exposure || '--'}</span>
            <span>{port?.pid ? `PID ${port.pid}` : 'PID --'}</span>
          </div>
        </div>
      </div>

      <div className="detail-stack">
        <ProjectDraftForm draft={projectForm} onDraftChange={onDraftChange} />

        <div className="button-row button-row--wrap button-row--end">
          {onDeleteProject && projectForm.rootPath ? (
            <button
              type="button"
              className="button button--danger"
              disabled={busyKey === 'project:delete'}
              onClick={() => onDeleteProject()}
            >
              移除项目
            </button>
          ) : null}
          {onSaveProject ? (
            <button
              type="button"
              className="button button--accent"
              disabled={busyKey === 'project:save'}
              onClick={() => onSaveProject()}
            >
              {project && isDraftDirty ? '更新项目' : '保存项目'}
            </button>
          ) : null}
        </div>
        {project && isDraftDirty ? (
          <p className="subtle">当前项目配置已修改，点击“更新项目”后会覆盖已保存的信息。</p>
        ) : null}
      </div>

      <div className="divider"></div>

      <div className="detail-stack">
        <dl className="detail-list">
          <div>
            <dt>监听地址</dt>
            <dd>{port?.host || '--'}</dd>
          </div>
          <div>
            <dt>PID</dt>
            <dd className="mono">{port?.pid ?? '--'}</dd>
          </div>
          <div>
            <dt>工作目录</dt>
            <dd>{port?.cwd || '--'}</dd>
          </div>
          <div>
            <dt>命令</dt>
            <dd className="mono detail-list__command">{port?.commandLine || port?.command || '--'}</dd>
          </div>
          <div>
            <dt>模式</dt>
            <dd>{renderConnectionModeLabel(connectionMode)}</dd>
          </div>
        </dl>
      </div>
    </div>
  )
}

function EmptyState({
  title,
  body,
  compact = false,
}: {
  title: string
  body: string
  compact?: boolean
}) {
  return (
    <div className={`empty-state ${compact ? 'empty-state--compact' : ''}`}>
      <h3>{title}</h3>
      <p>{body}</p>
    </div>
  )
}

function isRiskPort(port: PortRecord) {
  return port.exposure === 'public' || !port.projectId
}

function matchesProject(project: PortAtlasProject, query: string) {
  if (!query.trim()) {
    return true
  }

  const haystack = [
    project.name,
    project.rootPath,
    project.kind,
    project.origin,
    project.status,
    project.launchCommand,
    project.launchCwd,
    project.notes,
    project.launchScenarios.map((scenario) => `${scenario.label} ${scenario.command} ${scenario.cwd}`).join(' '),
    project.ports.join(' '),
  ]
    .join(' ')
    .toLowerCase()

  return haystack.includes(query.trim().toLowerCase())
}

function matchesPort(port: PortRecord, query: string) {
  if (!query.trim()) {
    return true
  }

  const haystack = [
    port.projectName,
    port.command,
    port.commandLine,
    port.cwd,
    port.rootPath,
    port.port,
    port.host,
    port.exposure,
  ]
    .join(' ')
    .toLowerCase()

  return haystack.includes(query.trim().toLowerCase())
}

function buildDraftFromProject(project: PortAtlasProject): PortAtlasProjectDraft {
  return {
    rootPath: project.rootPath,
    name: project.name,
    launchCommand: project.launchCommand,
    launchCwd: project.launchCwd,
    notes: project.notes,
    launchScenarios: project.launchScenarios,
  }
}

function ConfirmModal({
  title,
  confirmLabel,
  busy = false,
  children,
  onConfirm,
  onClose,
}: {
  title: string
  confirmLabel: string
  busy?: boolean
  children: React.ReactNode
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card modal-card--confirm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <p className="eyebrow">CONFIRM</p>
            <h2 id="confirm-modal-title">{title}</h2>
          </div>
        </div>
        <div className="detail-stack">
          {children}
          <div className="button-row button-row--wrap button-row--end">
            <button type="button" className="button button--ghost" onClick={onClose}>
              取消
            </button>
            <button
              type="button"
              className="button button--danger"
              disabled={busy}
              onClick={onConfirm}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function hasProjectDraftChanged(
  draft: PortAtlasProjectDraft | null,
  project: PortAtlasProject | null,
) {
  if (!draft || !project) {
    return false
  }

  return normalizeDraftValue(draft.rootPath) !== normalizeDraftValue(project.rootPath) ||
    normalizeDraftValue(draft.name) !== normalizeDraftValue(project.name) ||
    normalizeDraftValue(draft.launchCommand) !== normalizeDraftValue(project.launchCommand) ||
    normalizeDraftValue(draft.launchCwd) !== normalizeDraftValue(project.launchCwd) ||
    normalizeDraftValue(draft.notes) !== normalizeDraftValue(project.notes)
}

function normalizeDraftValue(value: string | null | undefined) {
  return value?.trim() || ''
}

function buildEmptyDraft(): PortAtlasProjectDraft {
  return {
    rootPath: '',
    name: '',
    launchCommand: '',
    launchCwd: '',
    notes: '',
    launchScenarios: [],
  }
}

function buildPreviewPort(input: Omit<PortRecord, 'id' | 'endpoint' | 'ppid' | 'user'>): PortRecord {
  return {
    ...input,
    id: `${input.pid}:${input.port}`,
    endpoint: `${input.host}:${input.port}`,
    ppid: null,
    user: 'user',
  }
}

function readViewFromLocation(): ActiveView {
  const current = new URLSearchParams(window.location.search).get('view')

  if (current === 'projects' || current === 'risk' || current === 'ports') {
    return current
  }

  return 'ports'
}

function resolveErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) {
    return error.message
  }

  return fallback
}

function formatTimestamp(timestamp: string | Date) {
  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(timestamp instanceof Date ? timestamp : new Date(timestamp))
}

function actionLabel(action: 'start' | 'stop' | 'restart') {
  const labels = {
    start: '启动',
    stop: '停止',
    restart: '重启',
  }

  return labels[action]
}

function renderConnectionModeLabel(mode: PortAtlasClientMode) {
  if (mode === 'http') {
    return '本地服务'
  }

  return '浏览器预览'
}
