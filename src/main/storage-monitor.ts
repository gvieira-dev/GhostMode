import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { Notification, shell, type BrowserWindow } from 'electron'
import type { StorageVolumeInfo } from '@shared/ipc'

const WM_DEVICECHANGE = 0x0219

function formatCapacityLabel(gb: number): string {
  if (gb >= 1000) {
    return `${(gb / 1024).toFixed(2)} TB`
  }
  return `${gb.toFixed(1)} GB`
}

function buildVolumeIdentityKey(vol: StorageVolumeInfo): string {
  return `${vol.mount}|${vol.model}|${vol.totalGb}`
}

export class StorageHotplugMonitor {
  private initialized = false
  private knownVolumeKeys = new Set<string>()
  private debounceFast: ReturnType<typeof setTimeout> | null = null
  private debounceSlow: ReturnType<typeof setTimeout> | null = null
  private getMainWindow: () => BrowserWindow | null

  constructor(getMainWindow: () => BrowserWindow | null) {
    this.getMainWindow = getMainWindow
  }

  /**
   * Compara a lista atual de volumes com o estado anterior.
   * Dispara notificação nativa do Windows apenas para novos dispositivos USB conectados
   * após a leitura inicial do aplicativo.
   */
  reconcile(volumes: readonly StorageVolumeInfo[]): StorageVolumeInfo[] {
    const nextKeys = new Set<string>()
    const newlyConnectedUsb: StorageVolumeInfo[] = []

    for (const vol of volumes) {
      const key = buildVolumeIdentityKey(vol)
      nextKeys.add(key)

      if (this.initialized && vol.isUsb && !this.knownVolumeKeys.has(key)) {
        newlyConnectedUsb.push(vol)
      }
    }

    this.knownVolumeKeys = nextKeys
    this.initialized = true

    for (const usbVol of newlyConnectedUsb) {
      this.showUsbConnectedNotification(usbVol)
    }

    return newlyConnectedUsb
  }

  private showUsbConnectedNotification(vol: StorageVolumeInfo): void {
    if (!Notification.isSupported()) return

    const iconPath = join(__dirname, '../../resources/icon.png')
    const displayName =
      vol.label && vol.label !== 'Unidade USB' ? `${vol.label} (${vol.mount})` : `${vol.model} (${vol.mount})`

    const notification = new Notification({
      title: 'Novo armazenamento USB identificado',
      body: `${displayName} • ${formatCapacityLabel(vol.freeGb)} livres de ${formatCapacityLabel(vol.totalGb)}`,
      ...(existsSync(iconPath) ? { icon: iconPath } : {})
    })

    notification.on('click', () => {
      const win = this.getMainWindow()
      if (win && !win.isDestroyed()) {
        if (win.isMinimized()) win.restore()
        win.focus()
      }
      void shell.openPath(`${vol.mount}\\`)
    })

    notification.show()
  }

  /**
   * Escuta eventos nativos Win32 WM_DEVICECHANGE na janela principal para detectar
   * conexão ou remoção de pendrives e HDs externos imediatamente, com zero uso de CPU ociosa.
   */
  attachWindowDeviceHook(win: BrowserWindow, onVolumeChangeSignal: () => void): void {
    if (process.platform !== 'win32') return

    win.hookWindowMessage(WM_DEVICECHANGE, () => {
      if (this.debounceFast) clearTimeout(this.debounceFast)
      if (this.debounceSlow) clearTimeout(this.debounceSlow)

      // Primeira leitura rápida após montagem imediata de pendrives
      this.debounceFast = setTimeout(() => {
        onVolumeChangeSignal()
      }, 700)

      // Segunda verificação para HDs/SSDs externos USB que levam ~2s para montar a partição
      this.debounceSlow = setTimeout(() => {
        onVolumeChangeSignal()
      }, 2300)
    })
  }

  dispose(): void {
    if (this.debounceFast) clearTimeout(this.debounceFast)
    if (this.debounceSlow) clearTimeout(this.debounceSlow)
    this.debounceFast = null
    this.debounceSlow = null
  }
}
