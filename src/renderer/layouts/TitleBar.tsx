import * as React from 'react'
import { Copy, Minus, Square, X } from 'lucide-react'
import type { GhostAppMeta } from '@shared/ipc'
import { useWindowState } from '@/hooks/use-window-state'

interface TitleBarProps {
  meta: GhostAppMeta | null
}

export function TitleBar({ meta }: TitleBarProps): React.JSX.Element {
  const { isMaximized, minimize, toggleMaximize, close } = useWindowState()
  const connected = meta?.runtimeConnected ?? false

  return (
    <header className="app-drag-region flex h-10 w-full shrink-0 items-center justify-end pr-1 text-xs">
      <div className="flex h-full items-center gap-2">
        <div className="hidden items-center gap-2 rounded-full border border-white/[0.06] bg-[#14171d] px-2.5 py-1 text-[11px] text-muted-foreground sm:flex">
          <span
            className={
              connected
                ? 'h-1.5 w-1.5 rounded-full bg-emerald-400'
                : 'h-1.5 w-1.5 rounded-full bg-slate-500'
            }
          />
          <span className="font-medium text-foreground/85">GhostMode</span>
          <span className="font-mono text-[10px] text-muted-foreground">
            v{meta?.version ?? '0.1.0'}
          </span>
        </div>

        <div className="app-no-drag flex h-full items-center">
          <button
            type="button"
            onClick={minimize}
            aria-label="Minimizar janela"
            className="flex h-8 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-white/[0.06] hover:text-foreground"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleMaximize}
            aria-label={isMaximized ? 'Restaurar janela' : 'Maximizar janela'}
            className="flex h-8 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-white/[0.06] hover:text-foreground"
          >
            {isMaximized ? (
              <Copy className="h-3 w-3 rotate-180" />
            ) : (
              <Square className="h-3 w-3" />
            )}
          </button>
          <button
            type="button"
            onClick={close}
            aria-label="Fechar GhostMode"
            className="flex h-8 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-rose-500/90 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  )
}
