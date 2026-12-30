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
  readonly network: readonly ChartSeriesPoint[]
}

interface TelemetryStoreState {
  specs: DeviceSpecifications | null
  latest: TelemetrySnapshot | null
  history: TelemetryHistorySeries
  isLoadingSpecs: boolean
  isLoadingTelemetry: boolean
  isSyncingPulse: boolean
}

function createSeededSeries(initialValue: number, formattedLabel: string): ChartSeriesPoint[] {
  const safe = Math.max(0, initialValue)
  return Array.from({ length: HISTORY_WINDOW_SIZE }, (_, idx) => ({
    slot: idx,
    value: safe,
    label: formattedLabel
  }))
}

function pushSeriesPoint(
  prev: readonly ChartSeriesPoint[],
  nextValue: number,
  formattedLabel: string
): ChartSeriesPoint[] {
  const safe = Math.max(0, nextValue)
  if (prev.length === 0) {
    return createSeededSeries(safe, formattedLabel)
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

function formatNetTooltipRate(mbps: number, kbps: number): string {
  if (mbps >= 1) return `${mbps.toFixed(2)} Mbps`
  return `${kbps} KB/s`
}

function computeDynamicStorageSummary(snapshot: TelemetrySnapshot): string | null {
  if (snapshot.volumes.length === 0) return null
  const sumGb = snapshot.volumes.reduce((acc, v) => acc + v.totalGb, 0)
  const capStr =
    sumGb >= 950 ? `${(sumGb / 1024).toFixed(2)} TB` : `${Math.round(sumGb)} GB`
  const usbCount = snapshot.volumes.filter((v) => v.isUsb).length
  const unitLabel =
    snapshot.volumes.length === 1 ? '1 unidade' : `${snapshot.volumes.length} unidades`
  const usbSuffix = usbCount > 0 ? ` • ${usbCount} USB` : ''
  return `${capStr} (${unitLabel}${usbSuffix})`
}

let cachedStore: TelemetryStoreState = {
  specs: null,
  latest: null,
  history: {
    cpu: [],
    memory: [],
    gpu: [],
    network: []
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

  // Série dedicada exclusivamente à atividade de Rede (em KB/s combinados para alta sensibilidade visual)
  const totalNetKBps = snapshot.network.downloadKBps + snapshot.network.uploadKBps
  const netLabel = `↓ ${formatNetTooltipRate(snapshot.network.downloadMbps, snapshot.network.downloadKBps)} • ↑ ${formatNetTooltipRate(snapshot.network.uploadMbps, snapshot.network.uploadKBps)} • ${timeStr}`

  const isFirst = cachedStore.latest === null
  const updatedStorageSummary = computeDynamicStorageSummary(snapshot)
  const nextSpecs =
    cachedStore.specs && updatedStorageSummary
      ? { ...cachedStore.specs, storageSummary: updatedStorageSummary }
      : cachedStore.specs

  cachedStore = {
    ...cachedStore,
    specs: nextSpecs,
    latest: snapshot,
    isLoadingTelemetry: false,
    isSyncingPulse: true,
    history: isFirst
      ? {
          cpu: createSeededSeries(cpuVal, `${cpuVal}% • ${timeStr}`),
          memory: createSeededSeries(memVal, `${memVal}% • ${timeStr}`),
          gpu: createSeededSeries(gpuVal, `${gpuVal}% • ${timeStr}`),
          network: createSeededSeries(totalNetKBps, netLabel)
        }
      : {
          cpu: pushSeriesPoint(cachedStore.history.cpu, cpuVal, `${cpuVal}% • ${timeStr}`),
          memory: pushSeriesPoint(cachedStore.history.memory, memVal, `${memVal}% • ${timeStr}`),
          gpu: pushSeriesPoint(cachedStore.history.gpu, gpuVal, `${gpuVal}% • ${timeStr}`),
          network: pushSeriesPoint(cachedStore.history.network, totalNetKBps, netLabel)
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
    const dynamicStorage = cachedStore.latest
      ? computeDynamicStorageSummary(cachedStore.latest)
      : null
    cachedStore = {
      ...cachedStore,
      specs: specs && dynamicStorage ? { ...specs, storageSummary: dynamicStorage } : specs,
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
