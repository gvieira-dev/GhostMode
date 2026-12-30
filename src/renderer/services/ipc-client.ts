import type {
  DeviceSpecifications,
  GhostAppMeta,
  GhostModeBridge,
  IpcPingResponse,
  OpenVolumeResult,
  StorageVolumeInfo,
  TelemetrySnapshot
} from '@shared/ipc'

function getBridge(): GhostModeBridge | undefined {
  if (typeof window === 'undefined') return undefined
  return window.ghostmode
}

export const ipcClient = {
  isAvailable(): boolean {
    return Boolean(getBridge())
  },

  async getAppMeta(): Promise<GhostAppMeta> {
    const bridge = getBridge()
    if (!bridge) {
      return {
        name: 'GhostMode',
        version: '0.1.0',
        stage: 'foundation',
        runtimeConnected: false,
        security: {
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
          ipcValidation: true
        }
      }
    }
    return bridge.app.getMeta()
  },

  async ping(): Promise<IpcPingResponse | null> {
    const bridge = getBridge()
    if (!bridge) return null
    return bridge.app.ping()
  },

  async minimizeWindow(): Promise<void> {
    await getBridge()?.window.minimize()
  },

  async toggleMaximizeWindow(): Promise<boolean> {
    const bridge = getBridge()
    if (!bridge) return false
    return bridge.window.toggleMaximize()
  },

  async closeWindow(): Promise<void> {
    await getBridge()?.window.close()
  },

  async isWindowMaximized(): Promise<boolean> {
    const bridge = getBridge()
    if (!bridge) return false
    return bridge.window.isMaximized()
  },

  onMaximizedChange(callback: (isMaximized: boolean) => void): () => void {
    const bridge = getBridge()
    if (!bridge) return () => undefined
    return bridge.window.onMaximizedChange(callback)
  },

  async getDeviceSpecs(): Promise<DeviceSpecifications | null> {
    const bridge = getBridge()
    if (!bridge) return null
    return bridge.telemetry.getSpecs()
  },

  async getTelemetrySnapshot(): Promise<TelemetrySnapshot | null> {
    const bridge = getBridge()
    if (!bridge) return null
    return bridge.telemetry.getSnapshot()
  },

  onTelemetrySnapshot(callback: (snapshot: TelemetrySnapshot) => void): () => void {
    const bridge = getBridge()
    if (!bridge) return () => undefined
    return bridge.telemetry.onSnapshot(callback)
  },

  async openStorageVolume(mount: string): Promise<OpenVolumeResult> {
    const bridge = getBridge()
    if (!bridge) {
      return { ok: false, error: 'Bridge IPC indisponível.' }
    }
    return bridge.storage.openVolume(mount)
  },

  onUsbConnected(callback: (volume: StorageVolumeInfo) => void): () => void {
    const bridge = getBridge()
    if (!bridge) return () => undefined
    return bridge.storage.onUsbConnected(callback)
  }
}
