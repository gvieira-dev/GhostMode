import type { GhostModeBridge } from '@shared/ipc'

declare global {
  interface Window {
    readonly ghostmode?: GhostModeBridge
  }
}
