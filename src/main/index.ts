import { app, BrowserWindow, session } from 'electron'
import { createMainWindow } from './window'
import { registerIpcHandlers } from './ipc/register'
import { applySessionSecurityHeaders } from './security'

let mainWindow: BrowserWindow | null = null

// Garante instância única do aplicativo desktop GhostMode no Windows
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
    registerIpcHandlers(() => mainWindow, devRendererUrl)

    mainWindow = createMainWindow(devRendererUrl)

    mainWindow.on('closed', () => {
      mainWindow = null
    })

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createMainWindow(devRendererUrl)
      }
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })
}
