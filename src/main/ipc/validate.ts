import type { BrowserWindow, IpcMainInvokeEvent } from 'electron'
import { IPC_INVOKE_CHANNELS, type IpcInvokeChannel } from '@shared/ipc'

const ALLOWED_CHANNELS = new Set<string>(Object.values(IPC_INVOKE_CHANNELS))
const DRIVE_MOUNT_REGEX = /^[A-Z]:$/

export function assertTrustedIpcSender(
  event: IpcMainInvokeEvent,
  channel: IpcInvokeChannel,
  mainWindow: BrowserWindow | null,
  allowedDevUrl?: string
): void {
  if (!ALLOWED_CHANNELS.has(channel)) {
    throw new Error(`[IPC Security] Canal não autorizado: ${String(channel)}`)
  }

  if (!mainWindow || mainWindow.isDestroyed() || event.sender.id !== mainWindow.webContents.id) {
    throw new Error('[IPC Security] Remetente IPC não pertence à janela principal do GhostMode.')
  }

  const senderFrame = event.senderFrame
  if (!senderFrame) {
    throw new Error('[IPC Security] Frame de origem ausente na chamada IPC.')
  }

  const frameUrl = senderFrame.url
  if (allowedDevUrl) {
    const allowedOrigin = new URL(allowedDevUrl).origin
    const currentOrigin = new URL(frameUrl).origin
    if (currentOrigin !== allowedOrigin) {
      throw new Error('[IPC Security] Origem de desenvolvimento inválida.')
    }
    return
  }

  if (!frameUrl.startsWith('file://')) {
    throw new Error('[IPC Security] Protocolo de origem inválido para ambiente empacotado.')
  }
}

export function assertEmptyPayload(args: unknown[]): void {
  if (args.length > 0 && args[0] !== undefined) {
    throw new Error('[IPC Security] Payload inesperado recebido em canal sem parâmetros.')
  }
}

export function assertValidVolumeMount(args: unknown[]): string {
  if (args.length !== 1 || typeof args[0] !== 'string') {
    throw new Error('[IPC Security] Identificador de unidade ausente ou inválido.')
  }

  const normalized = args[0].trim().toUpperCase()
  if (!DRIVE_MOUNT_REGEX.test(normalized)) {
    throw new Error(`[IPC Security] Formato de unidade bloqueado: ${args[0]}`)
  }

  return normalized
}
