import { app, ipcMain, type BrowserWindow } from 'electron'
import pkg from '../../../package.json'
import {
  IPC_INVOKE_CHANNELS,
  type GhostAppMeta,
  type IpcPingResponse
} from '@shared/ipc'
import { assertEmptyPayload, assertTrustedIpcSender } from './validate'

export function registerIpcHandlers(
  getMainWindow: () => BrowserWindow | null,
  devRendererUrl?: string
): void {
  ipcMain.handle(IPC_INVOKE_CHANNELS.APP_GET_META, (event, ...args): GhostAppMeta => {
    assertTrustedIpcSender(event, IPC_INVOKE_CHANNELS.APP_GET_META, getMainWindow(), devRendererUrl)
    assertEmptyPayload(args)

    return {
      name: 'GhostMode',
      version: app.isPackaged ? app.getVersion() : pkg.version,
      stage: 'foundation',
      runtimeConnected: true,
      security: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        ipcValidation: true
      }
    }
  })

  ipcMain.handle(IPC_INVOKE_CHANNELS.APP_PING, (event, ...args): IpcPingResponse => {
    assertTrustedIpcSender(event, IPC_INVOKE_CHANNELS.APP_PING, getMainWindow(), devRendererUrl)
    assertEmptyPayload(args)

    return {
      ok: true,
      timestamp: Date.now()
    }
  })

  ipcMain.handle(IPC_INVOKE_CHANNELS.WINDOW_MINIMIZE, (event, ...args): void => {
    const win = getMainWindow()
    assertTrustedIpcSender(event, IPC_INVOKE_CHANNELS.WINDOW_MINIMIZE, win, devRendererUrl)
    assertEmptyPayload(args)
    win?.minimize()
  })

  ipcMain.handle(IPC_INVOKE_CHANNELS.WINDOW_TOGGLE_MAXIMIZE, (event, ...args): boolean => {
    const win = getMainWindow()
    assertTrustedIpcSender(event, IPC_INVOKE_CHANNELS.WINDOW_TOGGLE_MAXIMIZE, win, devRendererUrl)
    assertEmptyPayload(args)
    if (!win) return false

    if (win.isMaximized()) {
      win.unmaximize()
      return false
    }
    win.maximize()
    return true
  })

  ipcMain.handle(IPC_INVOKE_CHANNELS.WINDOW_IS_MAXIMIZED, (event, ...args): boolean => {
    const win = getMainWindow()
    assertTrustedIpcSender(event, IPC_INVOKE_CHANNELS.WINDOW_IS_MAXIMIZED, win, devRendererUrl)
    assertEmptyPayload(args)
    return win ? win.isMaximized() : false
  })

  ipcMain.handle(IPC_INVOKE_CHANNELS.WINDOW_CLOSE, (event, ...args): void => {
    const win = getMainWindow()
    assertTrustedIpcSender(event, IPC_INVOKE_CHANNELS.WINDOW_CLOSE, win, devRendererUrl)
    assertEmptyPayload(args)
    win?.close()
  })
}
