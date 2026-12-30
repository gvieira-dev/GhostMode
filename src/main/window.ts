import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { BrowserWindow } from 'electron'
import { IPC_EVENT_CHANNELS } from '@shared/ipc'
import { applyWindowNavigationGuards, createSecureWebPreferences } from './security'

export function createMainWindow(devRendererUrl?: string): BrowserWindow {
  const preloadJs = join(__dirname, '../preload/index.js')
  const preloadMjs = join(__dirname, '../preload/index.mjs')
  const preloadPath = existsSync(preloadJs) ? preloadJs : preloadMjs
  const iconPath = join(__dirname, '../../resources/icon.ico')

  const mainWindow = new BrowserWindow({
    width: 1340,
    height: 850,
    minWidth: 1060,
    minHeight: 680,
    show: false,
    frame: false,
    title: 'GhostMode',
    backgroundColor: '#0d0f12',
    autoHideMenuBar: true,
    ...(existsSync(iconPath) ? { icon: iconPath } : {}),
    webPreferences: createSecureWebPreferences(preloadPath)
  })

  applyWindowNavigationGuards(mainWindow, devRendererUrl)

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.on('maximize', () => {
    mainWindow.webContents.send(IPC_EVENT_CHANNELS.WINDOW_MAXIMIZED_CHANGED, true)
  })

  mainWindow.on('unmaximize', () => {
    mainWindow.webContents.send(IPC_EVENT_CHANNELS.WINDOW_MAXIMIZED_CHANGED, false)
  })

  if (devRendererUrl) {
    void mainWindow.loadURL(devRendererUrl)
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return mainWindow
}
