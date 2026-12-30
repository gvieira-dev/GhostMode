export const IPC_INVOKE_CHANNELS = Object.freeze({
  APP_GET_META: 'ghostmode:app:get-meta',
  APP_PING: 'ghostmode:app:ping',
  WINDOW_MINIMIZE: 'ghostmode:window:minimize',
  WINDOW_TOGGLE_MAXIMIZE: 'ghostmode:window:toggle-maximize',
  WINDOW_CLOSE: 'ghostmode:window:close',
  WINDOW_IS_MAXIMIZED: 'ghostmode:window:is-maximized',
  TELEMETRY_GET_SPECS: 'ghostmode:telemetry:get-specs',
  TELEMETRY_GET_SNAPSHOT: 'ghostmode:telemetry:get-snapshot',
  STORAGE_OPEN_VOLUME: 'ghostmode:storage:open-volume'
} as const)

export const IPC_EVENT_CHANNELS = Object.freeze({
  WINDOW_MAXIMIZED_CHANGED: 'ghostmode:window:maximized-changed',
  TELEMETRY_UPDATED: 'ghostmode:telemetry:updated',
  STORAGE_USB_CONNECTED: 'ghostmode:storage:usb-connected'
} as const)

export type IpcInvokeChannel =
  (typeof IPC_INVOKE_CHANNELS)[keyof typeof IPC_INVOKE_CHANNELS]

export type IpcEventChannel =
  (typeof IPC_EVENT_CHANNELS)[keyof typeof IPC_EVENT_CHANNELS]

export interface SecurityProfile {
  readonly contextIsolation: true
  readonly nodeIntegration: false
  readonly sandbox: true
  readonly ipcValidation: true
}

export interface GhostAppMeta {
  readonly name: string
  readonly version: string
  readonly stage: 'foundation' | 'dashboard-active'
  readonly runtimeConnected: boolean
  readonly security: SecurityProfile
}

export interface IpcPingResponse {
  readonly ok: boolean
  readonly timestamp: number
}

export type StorageMediaKind = 'NVMe' | 'SSD' | 'HDD' | 'USB' | 'Disco'

export interface StorageVolumeInfo {
  readonly mount: string
  readonly label: string
  readonly model: string
  readonly fileSystem: string
  readonly mediaKind: StorageMediaKind
  readonly isUsb: boolean
  readonly totalGb: number
  readonly usedGb: number
  readonly freeGb: number
  readonly usedPercent: number
  readonly readMBps: number
  readonly writeMBps: number
  readonly totalMBps: number
  readonly activePercent: number
}

export interface OpenVolumeResult {
  readonly ok: boolean
  readonly error?: string
}

export interface DeviceSpecifications {
  readonly cpuModel: string
  readonly cpuCores: number
  readonly cpuThreads: number
  readonly gpuModel: string
  readonly gpuVramTotalGb: number | null
  readonly ramTotalGb: number
  readonly ramSummary: string
  readonly storageSummary: string
  readonly osSummary: string
}

export interface TelemetrySnapshot {
  readonly timestamp: number
  readonly healthScore: number
  readonly cpu: {
    readonly usagePercent: number
    readonly speedGhz: number
    readonly tempCelsius: number | null
  }
  readonly memory: {
    readonly usagePercent: number
    readonly usedGb: number
    readonly totalGb: number
    readonly availableGb: number
  }
  readonly gpu: {
    readonly usagePercent: number | null
    readonly vramUsedGb: number | null
    readonly vramTotalGb: number | null
    readonly tempCelsius: number | null
  }
  readonly disk: {
    readonly readMBps: number
    readonly writeMBps: number
    readonly totalMBps: number
    readonly activePercent: number
  }
  readonly volumes: readonly StorageVolumeInfo[]
  readonly network: {
    readonly interfaceName: string | null
    readonly downloadMbps: number
    readonly uploadMbps: number
    readonly downloadKBps: number
    readonly uploadKBps: number
  }
}

export interface GhostModeBridge {
  readonly app: {
    getMeta: () => Promise<GhostAppMeta>
    ping: () => Promise<IpcPingResponse>
  }
  readonly window: {
    minimize: () => Promise<void>
    toggleMaximize: () => Promise<boolean>
    close: () => Promise<void>
    isMaximized: () => Promise<boolean>
    onMaximizedChange: (callback: (isMaximized: boolean) => void) => () => void
  }
  readonly telemetry: {
    getSpecs: () => Promise<DeviceSpecifications>
    getSnapshot: () => Promise<TelemetrySnapshot>
    onSnapshot: (callback: (snapshot: TelemetrySnapshot) => void) => () => void
  }
  readonly storage: {
    openVolume: (mount: string) => Promise<OpenVolumeResult>
    onUsbConnected: (callback: (volume: StorageVolumeInfo) => void) => () => void
  }
}
