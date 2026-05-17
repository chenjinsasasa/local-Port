import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { normalizePath } from './project-descriptor.mjs'

let configFilePath = path.join(process.cwd(), '.port-atlas.projects.json')

export function configurePortAtlasStore(userDataPath) {
  configFilePath = path.join(userDataPath, 'port-atlas.projects.json')
}

export function readProjectConfigs() {
  try {
    if (!existsSync(configFilePath)) {
      return []
    }

    const raw = readFileSync(configFilePath, 'utf8')
    const parsed = JSON.parse(raw)

    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function writeProjectConfigs(configs) {
  mkdirSync(path.dirname(configFilePath), { recursive: true })
  writeFileSync(configFilePath, JSON.stringify(configs, null, 2), 'utf8')
}

export function saveProjectConfigRecord(input) {
  const rootPath = normalizePath(input.rootPath)

  if (!rootPath) {
    throw new Error('rootPath is required')
  }

  const configs = readProjectConfigs()
  const nextItem = {
    rootPath,
    name: input.name?.trim() || '',
    launchCommand: input.launchCommand?.trim() || '',
    launchCwd: normalizePath(input.launchCwd || rootPath),
    notes: input.notes?.trim() || '',
    updatedAt: new Date().toISOString(),
  }

  const currentIndex = configs.findIndex((item) => normalizePath(item.rootPath) === rootPath)

  if (currentIndex >= 0) {
    configs[currentIndex] = {
      ...configs[currentIndex],
      ...nextItem,
    }
  } else {
    configs.push({
      ...nextItem,
      createdAt: nextItem.updatedAt,
    })
  }

  writeProjectConfigs(configs)
}

export function deleteProjectConfigRecord(rootPath) {
  const normalizedRoot = normalizePath(rootPath)
  const configs = readProjectConfigs().filter(
    (item) => normalizePath(item.rootPath) !== normalizedRoot,
  )

  writeProjectConfigs(configs)
}
