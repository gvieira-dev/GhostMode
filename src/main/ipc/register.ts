import { app, ipcMain, shell, type BrowserWindow } from 'electron'
import pkg from '../../../package.json'
import {
  IPC_EVENT_CHANNELS,
  IPC_INVOKE_CHANNELS,
  type DeviceSpecifications,
  type GhostAppMeta,
  type IpcPingResponse,
  type OpenVolumeResult,
  type TelemetrySnapshot
} from '@shared/ipc'
import type { HardwareTelemetryProvider } from '@integrations/windows/hardware-telemetry'
import type { StorageHotplugMonitor } from '../storage-monitor'
import {
  assertEmptyPayload,
  assertTrustedIpcSender,
  assertValidVolumeMount
} from './validate'

const TELEMETRY_INTERVAL_MS = 5000

export interface IpcRegistrationHandle {
  readonly stop: () => void
  readonly triggerImmediateRefresh: () => void
}

export function registerIpcHandlers(
  getMainWindow: () => BrowserWindow | null,
  telemetryProvider: HardwareTelemetryProvider,
  storageMonitor: StorageHotplugMonitor,
  devRendererUrl?: string
): IpcRegistrationHandle {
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
      const snapshot = await telemetryProvider.collectSnapshot()
      storageMonitor.reconcile(snapshot.volumes)
      return snapshot
    }
  )

  ipcMain.handle(
    IPC_INVOKE_CHANNELS.STORAGE_OPEN_VOLUME,
    async (event, ...args): Promise<OpenVolumeResult> => {
      assertTrustedIpcSender(
        event,
        IPC_INVOKE_CHANNELS.STORAGE_OPEN_VOLUME,
        getMainWindow(),
        devRendererUrl
      )
      const mount = assertValidVolumeMount(args)

      if (!telemetryProvider.isKnownMountedVolume(mount)) {
        const snap = await telemetryProvider.collectSnapshot()
        storageMonitor.reconcile(snap.volumes)
      }

      if (!telemetryProvider.isKnownMountedVolume(mount)) {
        return {
          ok: false,
          error: `A unidade ${mount} não está montada no momento.`
        }
      }

      const errorMessage = await shell.openPath(`${mount}\\`)
      if (errorMessage) {
        return { ok: false, error: errorMessage }
      }
      return { ok: true }
    }
  )

  // Agendador único compensado de 5 segundos exatos + suporte a trigger imediato por hotplug USB
  let stopped = false
  let timerId: ReturnType<typeof setTimeout> | null = null

  const scheduleNextTick = (delayMs: number): void => {
    if (stopped) return
    if (timerId) clearTimeout(timerId)
    timerId = setTimeout(() => {
      void runTelemetryCycle(false)
    }, delayMs)
  }

  const runTelemetryCycle = async (forceEvenIfMinimized: boolean): Promise<void> => {
    if (stopped) return
    const cycleStart = Date.now()
    const win = getMainWindow()

    // Se for hotplug USB, executamos mesmo com janela minimizada para disparar a Notificação do Windows!
    const canCollect =
      win && !win.isDestroyed() && (forceEvenIfMinimized || !win.isMinimized())

    if (canCollect) {
      try {
        const snapshot = await telemetryProvider.collectSnapshot()
        storageMonitor.reconcile(snapshot.volumes)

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

  const triggerImmediateRefresh = (): void => {
    if (stopped) return
    void telemetryProvider.invalidateStorageTopology().then(() => {
      void runTelemetryCycle(true)
    })
  }

  scheduleNextTick(TELEMETRY_INTERVAL_MS)

  return {
    stop: () => {
      stopped = true
      if (timerId) {
        clearTimeout(timerId)
        timerId = null
      }
    },
    triggerImmediateRefresh
  }
}
