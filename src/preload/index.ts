import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import {
  IPC_EVENT_CHANNELS,
  IPC_INVOKE_CHANNELS,
  type GhostModeBridge
} from '@shared/ipc'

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
  })
})

contextBridge.exposeInMainWorld('ghostmode', ghostModeApi)
