import type { PortAtlasBridge } from './types'

export type PortAtlasClientMode = 'preview' | 'http'

export interface PortAtlasClient {
  mode: PortAtlasClientMode
  bridge: PortAtlasBridge | null
}

export function createPortAtlasClient(): PortAtlasClient {
  const apiBase = import.meta.env.VITE_PORT_ATLAS_API_BASE

  if (typeof apiBase === 'string' && apiBase.trim()) {
    return {
      mode: 'http',
      bridge: createHttpBridge(apiBase.trim()),
    }
  }

  return {
    mode: 'preview',
    bridge: null,
  }
}

function createHttpBridge(apiBase: string): PortAtlasBridge {
  return {
    scan: () => request('/scan'),
    saveProjectConfig: (payload) => request('/project/save', { method: 'POST', body: payload }),
    analyzeProject: (rootPath) =>
      request('/project/analyze', { method: 'POST', body: { rootPath } }),
    pickProjectRoot: () => request('/project/pick-root', { method: 'POST' }),
    getCommonProjectRoots: () => request('/project/common-roots'),
    deleteProjectConfig: (rootPath) =>
      request('/project/delete', { method: 'POST', body: { rootPath } }),
    terminateProcess: (payload) =>
      request('/process/terminate', { method: 'POST', body: payload }),
    controlProject: (payload) => request('/project/control', { method: 'POST', body: payload }),
    revealPath: (rootPath) => request('/path/reveal', { method: 'POST', body: { rootPath } }),
  }

  async function request(path: string, init?: { method?: string; body?: unknown }) {
    const response = await fetch(`${apiBase}${path}`, {
      method: init?.method ?? 'GET',
      headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
      body: init?.body ? JSON.stringify(init.body) : undefined,
    })

    const data = await response.json().catch(() => null)

    if (!response.ok) {
      const message =
        data && typeof data.message === 'string' ? data.message : `Request failed: ${response.status}`
      throw new Error(message)
    }

    return data
  }
}
