import { app, BrowserWindow, session } from 'electron'
import { HardwareTelemetryProvider } from '@integrations/windows/hardware-telemetry'
import { createMainWindow } from './window'
import { registerIpcHandlers, type IpcRegistrationHandle } from './ipc/register'
import { applySessionSecurityHeaders } from './security'
import { StorageHotplugMonitor } from './storage-monitor'

let mainWindow: BrowserWindow | null = null
let ipcHandle: IpcRegistrationHandle | null = null

const telemetryProvider = new HardwareTelemetryProvider()
const storageMonitor = new StorageHotplugMonitor(() => mainWindow)

const gotSingleInstanceLock = app.requestSingleInstanceLock()

if (!gotSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    app.setAppUserModelId('com.ghostmode.desktop')

    const devRendererUrl = process.env['ELECTRON_RENDERER_URL']
    const isDev = Boolean(devRendererUrl)

    applySessionSecurityHeaders(session.defaultSession, isDev)
    ipcHandle = registerIpcHandlers(
      () => mainWindow,
      telemetryProvider,
      storageMonitor,
      devRendererUrl
    )

    const attachMainWindow = (url?: string): BrowserWindow => {
      const win = createMainWindow(url)
      storageMonitor.attachWindowDeviceHook(win, () => {
        ipcHandle?.triggerImmediateRefresh()
      })
      win.on('closed', () => {
        mainWindow = null
      })
      return win
    }

    mainWindow = attachMainWindow(devRendererUrl)

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = attachMainWindow(devRendererUrl)
      }
    })
  })

  app.on('before-quit', () => {
    ipcHandle?.stop()
    ipcHandle = null
    storageMonitor.dispose()
    telemetryProvider.dispose()
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })
}
