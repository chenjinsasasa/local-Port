export type PortAtlasVariant = 'cockpit' | 'atlas' | 'ledger'

export type PortExposure = 'local' | 'lan' | 'public'
export type ProjectOrigin = 'auto' | 'manual' | 'hybrid'
export type ProjectStatus = 'running' | 'stopped'
export type ProjectConfidence = 'high' | 'medium' | 'low'

export interface ProjectLaunchScenario {
  id: string
  label: string
  cwd: string
  manifestPath: string
  packageManager: string
  command: string
  scriptName: string
  source: 'package'
}

export interface PortRecord {
  id: string
  pid: number
  ppid: number | null
  user: string
  command: string
  commandLine: string
  cwd: string
  rootPath: string
  port: number
  host: string
  endpoint: string
  exposure: PortExposure
  projectId?: string | null
  projectName?: string | null
}

export interface PortAtlasProject {
  id: string
  name: string
  rootPath: string
  kind: string
  origin: ProjectOrigin
  status: ProjectStatus
  launchCommand: string
  launchCwd: string
  notes: string
  primaryPort: number | null
  ports: number[]
  pids: number[]
  commands: string[]
  users: string[]
  cwdHints: string[]
  launchScenarios: ProjectLaunchScenario[]
  confidence: ProjectConfidence
  portRows: PortRecord[]
}

export interface PortAtlasProjectDraft {
  rootPath: string
  name: string
  launchCommand: string
  launchCwd: string
  notes: string
  launchScenarios?: ProjectLaunchScenario[]
}

export interface ProjectAnalysisResult {
  rootPath: string
  name: string
  kind: string
  launchCommand: string
  launchCwd: string
  launchScenarios: ProjectLaunchScenario[]
}

export interface ProjectPickResult {
  ok: boolean
  canceled: boolean
  rootPath: string
  message: string
}

export interface ProjectCommonRoot {
  id: string
  label: string
  rootPath: string
}

export interface PortAtlasSnapshot {
  timestamp: string
  previewMode: boolean
  metrics: {
    listeningPortCount: number
    runningProjectCount: number
    orphanPortCount: number
    manualProjectCount: number
  }
  ports: PortRecord[]
  projects: PortAtlasProject[]
}

export interface PortAtlasBridge {
  scan: () => Promise<PortAtlasSnapshot>
  saveProjectConfig: (
    payload: PortAtlasProjectDraft,
  ) => Promise<{
    ok: boolean
    message: string
  }>
  analyzeProject: (
    rootPath: string,
  ) => Promise<ProjectAnalysisResult>
  pickProjectRoot: () => Promise<ProjectPickResult>
  getCommonProjectRoots: () => Promise<{
    roots: ProjectCommonRoot[]
  }>
  deleteProjectConfig: (
    rootPath: string,
  ) => Promise<{
    ok: boolean
    message: string
  }>
  terminateProcess: (payload: {
    pid: number
    force?: boolean
  }) => Promise<{
    ok: boolean
    message: string
  }>
  controlProject: (payload: {
    action: 'start' | 'stop' | 'restart'
    project: {
      rootPath: string
      pids: number[]
      launchCommand?: string
      launchCwd?: string
      commands?: string[]
    }
  }) => Promise<{
    ok: boolean
    message: string
  }>
  revealPath: (
    rootPath: string,
  ) => Promise<{
    ok: boolean
    message: string
  }>
}
