import { useEffect, useState } from 'react'
import type { GhostAppMeta } from '@shared/ipc'
import { ipcClient } from '@/services/ipc-client'

interface GhostBridgeState {
  meta: GhostAppMeta | null
  ipcLatencyMs: number | null
  isReady: boolean
}

export function useGhostBridge(): GhostBridgeState {
  const [state, setState] = useState<GhostBridgeState>({
    meta: null,
    ipcLatencyMs: null,
    isReady: false
  })

  useEffect(() => {
    let active = true

    async function loadMeta(): Promise<void> {
      const start = performance.now()
      const [meta, pingResult] = await Promise.all([
        ipcClient.getAppMeta(),
        ipcClient.ping()
      ])
      const elapsed = Math.max(1, Math.round(performance.now() - start))

      if (active) {
        setState({
          meta,
          ipcLatencyMs: pingResult?.ok ? elapsed : null,
          isReady: true
        })
      }
    }

    void loadMeta()

    return () => {
      active = false
    }
  }, [])

  return state
}
