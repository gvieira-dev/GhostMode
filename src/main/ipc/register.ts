import { app, ipcMain, type BrowserWindow } from 'electron'
import pkg from '../../../package.json'
import {
  IPC_EVENT_CHANNELS,
  IPC_INVOKE_CHANNELS,
  type DeviceSpecifications,
  type GhostAppMeta,
  type IpcPingResponse,
  type TelemetrySnapshot
} from '@shared/ipc'
import type { HardwareTelemetryProvider } from '@integrations/windows/hardware-telemetry'
import { assertEmptyPayload, assertTrustedIpcSender } from './validate'

const TELEMETRY_INTERVAL_MS = 5000

export function registerIpcHandlers(
  getMainWindow: () => BrowserWindow | null,
  telemetryProvider: HardwareTelemetryProvider,
  devRendererUrl?: string
): () => void {
  ipcMain.handle(IPC_INVOKE_CHANNELS.APP_GET_META, (event, ...args): GhostAppMeta => {
    assertTrustedIpcSender(event, IPC_INVOKE_CHANNELS.APP_GET_META, getMainWindow(), devRendererUrl)
    assertEmptyPayload(args)

    return {
      name: 'GhostMode',
      version: app.isPackaged ? app.getVersion() : pkg.version,
      stage: 'dashboard-active',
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

  ipcMain.handle(
    IPC_INVOKE_CHANNELS.TELEMETRY_GET_SPECS,
    async (event, ...args): Promise<DeviceSpecifications> => {
      assertTrustedIpcSender(
        event,
        IPC_INVOKE_CHANNELS.TELEMETRY_GET_SPECS,
        getMainWindow(),
        devRendererUrl
      )
      assertEmptyPayload(args)
      return telemetryProvider.getDeviceSpecifications()
    }
  )

  ipcMain.handle(
    IPC_INVOKE_CHANNELS.TELEMETRY_GET_SNAPSHOT,
    async (event, ...args): Promise<TelemetrySnapshot> => {
      assertTrustedIpcSender(
        event,
        IPC_INVOKE_CHANNELS.TELEMETRY_GET_SNAPSHOT,
        getMainWindow(),
        devRendererUrl
      )
      assertEmptyPayload(args)
      return telemetryProvider.collectSnapshot()
    }
  )

  // Agendador único compensado de 5 segundos exatos (sem drift nem sobreposição)
  let stopped = false
  let timerId: ReturnType<typeof setTimeout> | null = null

  const scheduleNextTick = (delayMs: number): void => {
    if (stopped) return
    timerId = setTimeout(() => {
      void runTelemetryCycle()
    }, delayMs)
  }

  const runTelemetryCycle = async (): Promise<void> => {
    if (stopped) return
    const cycleStart = Date.now()
    const win = getMainWindow()

    if (win && !win.isDestroyed() && !win.isMinimized()) {
      try {
        const snapshot = await telemetryProvider.collectSnapshot()
        const activeWin = getMainWindow()
        if (!stopped && activeWin && !activeWin.isDestroyed()) {
          activeWin.webContents.send(IPC_EVENT_CHANNELS.TELEMETRY_UPDATED, snapshot)
        }
      } catch {
        // Evita falha não tratada em ciclo periódico
      }
    }

    const elapsed = Date.now() - cycleStart
    const nextDelay = Math.max(500, TELEMETRY_INTERVAL_MS - elapsed)
    scheduleNextTick(nextDelay)
  }

  scheduleNextTick(TELEMETRY_INTERVAL_MS)

  return () => {
    stopped = true
    if (timerId) {
      clearTimeout(timerId)
      timerId = null
    }
  }
}
