export const IPC_INVOKE_CHANNELS = Object.freeze({
  APP_GET_META: 'ghostmode:app:get-meta',
  APP_PING: 'ghostmode:app:ping',
  WINDOW_MINIMIZE: 'ghostmode:window:minimize',
  WINDOW_TOGGLE_MAXIMIZE: 'ghostmode:window:toggle-maximize',
  WINDOW_CLOSE: 'ghostmode:window:close',
  WINDOW_IS_MAXIMIZED: 'ghostmode:window:is-maximized'
} as const)

export const IPC_EVENT_CHANNELS = Object.freeze({
  WINDOW_MAXIMIZED_CHANGED: 'ghostmode:window:maximized-changed'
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
  readonly stage: 'foundation'
  readonly runtimeConnected: boolean
  readonly security: SecurityProfile
}

export interface IpcPingResponse {
  readonly ok: boolean
  readonly timestamp: number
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
}
