import { useEffect, useState } from 'react'
import type { DeviceSpecifications, TelemetrySnapshot } from '@shared/ipc'
import { ipcClient } from '@/services/ipc-client'

export const HISTORY_WINDOW_SIZE = 20

export interface ChartSeriesPoint {
  readonly slot: number
  readonly value: number
  readonly label: string
}

export interface TelemetryHistorySeries {
  readonly cpu: readonly ChartSeriesPoint[]
  readonly memory: readonly ChartSeriesPoint[]
  readonly gpu: readonly ChartSeriesPoint[]
  readonly io: readonly ChartSeriesPoint[]
}

interface TelemetryStoreState {
  specs: DeviceSpecifications | null
  latest: TelemetrySnapshot | null
  history: TelemetryHistorySeries
  isLoadingSpecs: boolean
  isLoadingTelemetry: boolean
  isSyncingPulse: boolean
}

function createSeededSeries(initialValue: number, unit: string): ChartSeriesPoint[] {
  const safe = Math.max(0, initialValue)
  return Array.from({ length: HISTORY_WINDOW_SIZE }, (_, idx) => ({
    slot: idx,
    value: safe,
    label: `${safe}${unit}`
  }))
}

function pushSeriesPoint(
  prev: readonly ChartSeriesPoint[],
  nextValue: number,
  formattedLabel: string
): ChartSeriesPoint[] {
  const safe = Math.max(0, nextValue)
  if (prev.length === 0) {
    return Array.from({ length: HISTORY_WINDOW_SIZE }, (_, idx) => ({
      slot: idx,
      value: safe,
      label: formattedLabel
    }))
  }

  const shifted = prev.slice(1).map((pt, idx) => ({
    slot: idx,
    value: pt.value,
    label: pt.label
  }))

  shifted.push({
    slot: HISTORY_WINDOW_SIZE - 1,
    value: safe,
    label: formattedLabel
  })

  return shifted
}

function formatClockTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

// Cache em memória da sessão para preservar histórico ao navegar entre páginas
let cachedStore: TelemetryStoreState = {
  specs: null,
  latest: null,
  history: {
    cpu: [],
    memory: [],
    gpu: [],
    io: []
  },
  isLoadingSpecs: true,
  isLoadingTelemetry: true,
  isSyncingPulse: false
}

const listeners = new Set<(state: TelemetryStoreState) => void>()
let initialized = false
let pulseTimeout: ReturnType<typeof setTimeout> | null = null

function notifyListeners(): void {
  for (const listener of listeners) {
    listener(cachedStore)
  }
}

function applySnapshot(snapshot: TelemetrySnapshot): void {
  const timeStr = formatClockTime(snapshot.timestamp)
  const cpuVal = snapshot.cpu.usagePercent
  const memVal = snapshot.memory.usagePercent
  const gpuVal = snapshot.gpu.usagePercent ?? 0
  const combinedIoMBps =
    Math.round((snapshot.disk.totalMBps + snapshot.network.downloadMbps / 8) * 100) / 100

  const isFirst = cachedStore.latest === null

  cachedStore = {
    ...cachedStore,
    latest: snapshot,
    isLoadingTelemetry: false,
    isSyncingPulse: true,
    history: isFirst
      ? {
          cpu: createSeededSeries(cpuVal, `% • ${timeStr}`),
          memory: createSeededSeries(memVal, `% • ${timeStr}`),
          gpu: createSeededSeries(gpuVal, `% • ${timeStr}`),
          io: createSeededSeries(combinedIoMBps, ` MB/s • ${timeStr}`)
        }
      : {
          cpu: pushSeriesPoint(cachedStore.history.cpu, cpuVal, `${cpuVal}% • ${timeStr}`),
          memory: pushSeriesPoint(cachedStore.history.memory, memVal, `${memVal}% • ${timeStr}`),
          gpu: pushSeriesPoint(cachedStore.history.gpu, gpuVal, `${gpuVal}% • ${timeStr}`),
          io: pushSeriesPoint(
            cachedStore.history.io,
            combinedIoMBps,
            `${combinedIoMBps.toFixed(2)} MB/s • ${timeStr}`
          )
        }
  }

  notifyListeners()

  if (pulseTimeout) clearTimeout(pulseTimeout)
  pulseTimeout = setTimeout(() => {
    cachedStore = { ...cachedStore, isSyncingPulse: false }
    notifyListeners()
  }, 900)
}

function ensureTelemetryInitialized(): void {
  if (initialized) return
  initialized = true

  void ipcClient.getDeviceSpecs().then((specs) => {
    cachedStore = {
      ...cachedStore,
      specs,
      isLoadingSpecs: false
    }
    notifyListeners()
  })

  void ipcClient.getTelemetrySnapshot().then((snapshot) => {
    if (snapshot) {
      applySnapshot(snapshot)
    } else {
      cachedStore = { ...cachedStore, isLoadingTelemetry: false }
      notifyListeners()
    }
  })

  ipcClient.onTelemetrySnapshot((snapshot) => {
    applySnapshot(snapshot)
  })
}

export function useSystemTelemetry(): TelemetryStoreState {
  const [state, setState] = useState<TelemetryStoreState>(cachedStore)

  useEffect(() => {
    listeners.add(setState)
    ensureTelemetryInitialized()
    setState(cachedStore)

    return () => {
      listeners.delete(setState)
    }
  }, [])

  return state
}
