import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

const PROJECT_MARKERS = [
  'package.json',
  'pyproject.toml',
  'requirements.txt',
  'Cargo.toml',
  'go.mod',
  'pom.xml',
  'build.gradle',
  'build.gradle.kts',
  '.git',
]

const NODE_SCRIPT_PRIORITY = ['dev', 'start', 'serve', 'preview']
const SKIPPED_DIRECTORIES = new Set([
  '.git',
  '.next',
  '.nuxt',
  '.output',
  '.turbo',
  '.vercel',
  'build',
  'coverage',
  'dist',
  'node_modules',
  'out',
  'target',
])

export function normalizePath(input) {
  if (typeof input !== 'string') {
    return ''
  }

  const trimmed = input.trim()

  if (!trimmed) {
    return ''
  }

  return path.resolve(trimmed)
}

export function findProjectRoot(cwd) {
  let current = normalizePath(cwd)

  while (current) {
    if (PROJECT_MARKERS.some((marker) => existsSync(path.join(current, marker)))) {
      return current
    }

    const parent = path.dirname(current)

    if (parent === current) {
      return ''
    }

    current = parent
  }

  return ''
}

export function readProjectDescriptor(rootPath) {
  const normalizedRoot = normalizePath(rootPath)

  if (!normalizedRoot || !existsSync(normalizedRoot)) {
    return {
      rootPath: normalizedRoot,
      name: normalizedRoot ? path.basename(normalizedRoot) : '',
      kind: 'unknown',
      launchCommand: '',
      launchCwd: normalizedRoot,
      launchScenarios: [],
    }
  }

  const packageManifests = collectPackageManifests(normalizedRoot)
  const rootPackageManifest = packageManifests.find((item) => item.cwd === normalizedRoot)?.manifest ?? null
  const launchScenarios = buildNodeLaunchScenarios(normalizedRoot, packageManifests)
  const kind = detectProjectKind(normalizedRoot, rootPackageManifest || packageManifests[0]?.manifest)

  return {
    rootPath: normalizedRoot,
    name:
      rootPackageManifest?.name?.trim() ||
      packageManifests[0]?.manifest?.name?.trim() ||
      path.basename(normalizedRoot),
    kind,
    launchCommand: launchScenarios[0]?.command ?? inferCommandFromMarkers(normalizedRoot, kind),
    launchCwd: launchScenarios[0]?.cwd ?? normalizedRoot,
    launchScenarios,
  }
}

export function analyzeProject(rootPath) {
  return readProjectDescriptor(rootPath)
}

export function inferLaunchCommand({ rootPath, descriptor, representativeCommand = '' }) {
  const normalizedRoot = normalizePath(rootPath)
  const resolvedDescriptor =
    descriptor && typeof descriptor === 'object' ? descriptor : readProjectDescriptor(normalizedRoot)

  if (resolvedDescriptor.launchCommand) {
    return resolvedDescriptor.launchCommand
  }

  if (representativeCommand.trim()) {
    return representativeCommand.trim()
  }

  return inferCommandFromMarkers(normalizedRoot, resolvedDescriptor.kind)
}

export function buildProjectRecord({ rootPath, bucket, saved, descriptor, running }) {
  const normalizedRoot = normalizePath(rootPath)
  const resolvedDescriptor =
    descriptor && typeof descriptor === 'object' ? descriptor : readProjectDescriptor(normalizedRoot)
  const ports = bucket ? [...bucket.ports.keys()].sort((left, right) => left - right) : []
  const commands = bucket ? [...bucket.commands] : []

  return {
    id: normalizedRoot,
    name: saved?.name?.trim() || resolvedDescriptor.name || path.basename(normalizedRoot),
    rootPath: normalizedRoot,
    kind: resolvedDescriptor.kind || 'unknown',
    origin: bucket && saved ? 'hybrid' : saved ? 'manual' : 'auto',
    status: running ? 'running' : 'stopped',
    launchCommand:
      saved?.launchCommand?.trim() ||
      inferLaunchCommand({
        rootPath: normalizedRoot,
        descriptor: resolvedDescriptor,
        representativeCommand: commands[0] ?? '',
      }),
    launchCwd: normalizePath(saved?.launchCwd) || resolvedDescriptor.launchCwd || normalizedRoot,
    notes: saved?.notes?.trim() || '',
    primaryPort: ports[0] ?? null,
    ports,
    pids: bucket ? [...bucket.pids].sort((left, right) => left - right) : [],
    commands,
    users: bucket ? [...bucket.users] : [],
    cwdHints: bucket ? [...bucket.cwdSet] : [],
    launchScenarios: Array.isArray(resolvedDescriptor.launchScenarios)
      ? resolvedDescriptor.launchScenarios
      : [],
    confidence: bucket && resolvedDescriptor.kind !== 'unknown' ? 'high' : bucket || saved ? 'medium' : 'low',
    portRows: bucket ? [...bucket.portRows] : [],
  }
}

function detectProjectKind(rootPath, packageManifest) {
  if (packageManifest) {
    return 'node'
  }

  if (existsSync(path.join(rootPath, 'pyproject.toml')) || existsSync(path.join(rootPath, 'requirements.txt'))) {
    return 'python'
  }

  if (existsSync(path.join(rootPath, 'Cargo.toml'))) {
    return 'rust'
  }

  if (existsSync(path.join(rootPath, 'go.mod'))) {
    return 'go'
  }

  if (
    existsSync(path.join(rootPath, 'pom.xml')) ||
    existsSync(path.join(rootPath, 'build.gradle')) ||
    existsSync(path.join(rootPath, 'build.gradle.kts'))
  ) {
    return 'java'
  }

  return 'unknown'
}

function readPackageManifest(manifestPath) {
  try {
    return JSON.parse(readFileSync(manifestPath, 'utf8'))
  } catch {
    return null
  }
}

function collectPackageManifests(rootPath) {
  const manifests = []
  const queue = [rootPath]

  while (queue.length > 0) {
    const current = queue.shift()
    let entries = []

    try {
      entries = readdirSync(current, { withFileTypes: true })
    } catch {
      continue
    }

    for (const entry of entries) {
      const entryPath = path.join(current, entry.name)

      if (entry.isDirectory()) {
        if (!SKIPPED_DIRECTORIES.has(entry.name)) {
          queue.push(entryPath)
        }
        continue
      }

      if (!entry.isFile() || entry.name !== 'package.json') {
        continue
      }

      const manifest = readPackageManifest(entryPath)

      if (!manifest) {
        continue
      }

      manifests.push({
        cwd: path.dirname(entryPath),
        manifestPath: entryPath,
        manifest,
      })
    }
  }

  return manifests.sort((left, right) => {
    const leftDepth = path.relative(rootPath, left.cwd).split(path.sep).filter(Boolean).length
    const rightDepth = path.relative(rootPath, right.cwd).split(path.sep).filter(Boolean).length

    if (leftDepth !== rightDepth) {
      return leftDepth - rightDepth
    }

    return left.cwd.localeCompare(right.cwd, 'zh-Hans-CN')
  })
}

function buildNodeLaunchScenarios(rootPath, manifests) {
  return manifests.flatMap(({ cwd, manifestPath, manifest }) => {
    const scripts = manifest?.scripts

    if (!scripts || typeof scripts !== 'object') {
      return []
    }

    const packageManager = detectPackageManager(cwd, manifest)
    const relativeDir = path.relative(rootPath, cwd)
    const labelPrefix = relativeDir && relativeDir !== '.' ? relativeDir : manifest?.name || path.basename(rootPath)

    return NODE_SCRIPT_PRIORITY.filter((scriptName) => typeof scripts[scriptName] === 'string').map(
      (scriptName) => ({
        id: `${relativeDir || '.'}:${scriptName}`,
        label: `${labelPrefix} · ${scriptName}`,
        cwd,
        manifestPath,
        packageManager,
        command: `${packageManager} run ${scriptName}`,
        scriptName,
        source: 'package',
      }),
    )
  })
}

function detectPackageManager(rootPath, packageManifest) {
  const declared = packageManifest?.packageManager

  if (typeof declared === 'string' && declared.trim()) {
    return declared.split('@')[0]
  }

  if (existsSync(path.join(rootPath, 'pnpm-lock.yaml'))) {
    return 'pnpm'
  }

  if (existsSync(path.join(rootPath, 'yarn.lock'))) {
    return 'yarn'
  }

  if (existsSync(path.join(rootPath, 'bun.lockb')) || existsSync(path.join(rootPath, 'bun.lock'))) {
    return 'bun'
  }

  return 'npm'
}

function inferCommandFromMarkers(rootPath, kind) {
  if (!rootPath) {
    return ''
  }

  if (kind === 'python') {
    if (existsSync(path.join(rootPath, 'manage.py'))) {
      return 'python manage.py runserver'
    }

    if (existsSync(path.join(rootPath, 'main.py'))) {
      return 'python main.py'
    }

    if (existsSync(path.join(rootPath, 'app.py'))) {
      return 'python app.py'
    }
  }

  if (kind === 'rust') {
    return 'cargo run'
  }

  if (kind === 'go') {
    return 'go run .'
  }

  if (kind === 'java') {
    if (existsSync(path.join(rootPath, 'gradlew'))) {
      return './gradlew bootRun'
    }

    return 'mvn spring-boot:run'
  }

  return ''
}
