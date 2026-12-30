import type { BrowserWindow } from 'electron'
import { IPC_EVENT_CHANNELS, type StorageVolumeInfo } from '@shared/ipc'

const WM_DEVICECHANGE = 0x0219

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
   * Compara a lista atual de volumes com o estado anterior e envia evento IPC
   * exclusivamente para a notificação interna do GhostMode (sem duplicar o toast do Windows).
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

    if (newlyConnectedUsb.length > 0) {
      const win = this.getMainWindow()
      if (win && !win.isDestroyed()) {
        for (const usbVol of newlyConnectedUsb) {
          win.webContents.send(IPC_EVENT_CHANNELS.STORAGE_USB_CONNECTED, usbVol)
        }
      }
    }

    return newlyConnectedUsb
  }

  attachWindowDeviceHook(win: BrowserWindow, onVolumeChangeSignal: () => void): void {
    if (process.platform !== 'win32') return

    win.hookWindowMessage(WM_DEVICECHANGE, () => {
      if (this.debounceFast) clearTimeout(this.debounceFast)
      if (this.debounceSlow) clearTimeout(this.debounceSlow)

      this.debounceFast = setTimeout(() => {
        onVolumeChangeSignal()
      }, 700)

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
