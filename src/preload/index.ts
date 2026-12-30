import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import {
  IPC_EVENT_CHANNELS,
  IPC_INVOKE_CHANNELS,
  type GhostModeBridge,
  type StorageVolumeInfo,
  type TelemetrySnapshot
} from '@shared/ipc'

function isValidSnapshot(val: unknown): val is TelemetrySnapshot {
  return (
    typeof val === 'object' &&
    val !== null &&
    'timestamp' in val &&
    typeof (val as TelemetrySnapshot).timestamp === 'number' &&
    'cpu' in val &&
    'memory' in val &&
    'volumes' in val &&
    Array.isArray((val as TelemetrySnapshot).volumes)
  )
}

function isValidStorageVolume(val: unknown): val is StorageVolumeInfo {
  return (
    typeof val === 'object' &&
    val !== null &&
    'mount' in val &&
    typeof (val as StorageVolumeInfo).mount === 'string' &&
    'isUsb' in val &&
    typeof (val as StorageVolumeInfo).isUsb === 'boolean'
  )
}

const ghostModeApi: GhostModeBridge = Object.freeze({
  app: Object.freeze({
    getMeta: () => ipcRenderer.invoke(IPC_INVOKE_CHANNELS.APP_GET_META),
    ping: () => ipcRenderer.invoke(IPC_INVOKE_CHANNELS.APP_PING)
  }),
  window: Object.freeze({
    minimize: () => ipcRenderer.invoke(IPC_INVOKE_CHANNELS.WINDOW_MINIMIZE),
    toggleMaximize: () => ipcRenderer.invoke(IPC_INVOKE_CHANNELS.WINDOW_TOGGLE_MAXIMIZE),
    close: () => ipcRenderer.invoke(IPC_INVOKE_CHANNELS.WINDOW_CLOSE),
    isMaximized: () => ipcRenderer.invoke(IPC_INVOKE_CHANNELS.WINDOW_IS_MAXIMIZED),
    onMaximizedChange: (callback: (isMaximized: boolean) => void) => {
      const listener = (_event: IpcRendererEvent, value: unknown): void => {
        if (typeof value === 'boolean') {
          callback(value)
        }
      }
      ipcRenderer.on(IPC_EVENT_CHANNELS.WINDOW_MAXIMIZED_CHANGED, listener)
      return () => {
        ipcRenderer.removeListener(IPC_EVENT_CHANNELS.WINDOW_MAXIMIZED_CHANGED, listener)
      }
    }
  }),
  telemetry: Object.freeze({
    getSpecs: () => ipcRenderer.invoke(IPC_INVOKE_CHANNELS.TELEMETRY_GET_SPECS),
    getSnapshot: () => ipcRenderer.invoke(IPC_INVOKE_CHANNELS.TELEMETRY_GET_SNAPSHOT),
    onSnapshot: (callback: (snapshot: TelemetrySnapshot) => void) => {
      const listener = (_event: IpcRendererEvent, payload: unknown): void => {
        if (isValidSnapshot(payload)) {
          callback(payload)
        }
      }
      ipcRenderer.on(IPC_EVENT_CHANNELS.TELEMETRY_UPDATED, listener)
      return () => {
        ipcRenderer.removeListener(IPC_EVENT_CHANNELS.TELEMETRY_UPDATED, listener)
      }
    }
  }),
  storage: Object.freeze({
    openVolume: (mount: string) =>
      ipcRenderer.invoke(IPC_INVOKE_CHANNELS.STORAGE_OPEN_VOLUME, mount),
    onUsbConnected: (callback: (volume: StorageVolumeInfo) => void) => {
      const listener = (_event: IpcRendererEvent, payload: unknown): void => {
        if (isValidStorageVolume(payload)) {
          callback(payload)
        }
      }
      ipcRenderer.on(IPC_EVENT_CHANNELS.STORAGE_USB_CONNECTED, listener)
      return () => {
        ipcRenderer.removeListener(IPC_EVENT_CHANNELS.STORAGE_USB_CONNECTED, listener)
      }
    }
  })
})

contextBridge.exposeInMainWorld('ghostmode', ghostModeApi)
