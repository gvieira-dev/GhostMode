import * as React from 'react'
import { FolderOpen, Usb, X } from 'lucide-react'
import type { StorageVolumeInfo } from '@shared/ipc'
import { ipcClient } from '@/services/ipc-client'
import { cn } from '@/lib/utils'

interface ToastEntry {
  readonly id: string
  readonly volume: StorageVolumeInfo
  readonly closing: boolean
}

const AUTO_DISMISS_MS = 5500

function formatCapacity(gb: number): string {
  if (gb >= 1000) {
    return `${(gb / 1024).toFixed(2)} TB`
  }
  return `${gb.toFixed(1)} GB`
}

export function UsbToastHost(): React.JSX.Element | null {
  const [toasts, setToasts] = React.useState<ToastEntry[]>([])

  const dismissToast = React.useCallback((id: string) => {
    setToasts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, closing: true } : item))
    )
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id))
    }, 220)
  }, [])

  React.useEffect(() => {
    const timers = new Map<string, ReturnType<typeof setTimeout>>()

    const unsubscribe = ipcClient.onUsbConnected((volume) => {
      const id = `${volume.mount}-${Date.now()}`

      setToasts((prev) => {
        // Evita duplicata da mesma letra simultaneamente visível
        const filtered = prev.filter((t) => t.volume.mount !== volume.mount)
        return [...filtered.slice(-2), { id, volume, closing: false }]
      })

      const timer = setTimeout(() => {
        timers.delete(id)
        dismissToast(id)
      }, AUTO_DISMISS_MS)

      timers.set(id, timer)
    })

    return () => {
      unsubscribe()
      for (const timer of timers.values()) {
        clearTimeout(timer)
      }
      timers.clear()
    }
  }, [dismissToast])

  if (toasts.length === 0) return null

  return (
    <div
      className="pointer-events-none fixed right-5 bottom-5 z-50 flex flex-col gap-2.5"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const { volume } = toast
        return (
          <div
            key={toast.id}
            role="status"
            className={cn(
              'gm-glass pointer-events-auto flex w-[332px] items-start gap-3.5 rounded-2xl border-emerald-500/20 p-3.5 transition-all duration-200',
              toast.closing
                ? 'translate-y-1.5 opacity-0'
                : 'animate-fade-in translate-y-0 opacity-100'
            )}
          >
            <div className="gm-well-solid mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-emerald-400">
              <Usb className="h-4 w-4" />
            </div>

            <button
              type="button"
              onClick={() => {
                void ipcClient.openStorageVolume(volume.mount)
                dismissToast(toast.id)
              }}
              className="group min-w-0 flex-1 text-left"
            >
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span className="text-[11px] font-medium text-emerald-400">
                  Armazenamento USB conectado
                </span>
              </div>

              <p className="mt-0.5 truncate text-xs font-semibold text-white">
                {volume.label} ({volume.mount})
              </p>

              <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-muted-foreground group-hover:text-foreground/85">
                <span>
                  {formatCapacity(volume.freeGb)} livres de {formatCapacity(volume.totalGb)}
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 text-cobalt-400">
                  <FolderOpen className="h-3 w-3" />
                  Abrir
                </span>
              </p>
            </button>

            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Fechar notificação"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-muted-foreground/70 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
