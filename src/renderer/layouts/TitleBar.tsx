import * as React from 'react'
import { Copy, Minus, Square, X } from 'lucide-react'
import { useWindowState } from '@/hooks/use-window-state'

export function TitleBar(): React.JSX.Element {
  const { isMaximized, minimize, toggleMaximize, close } = useWindowState()

  return (
    <header className="app-drag-region absolute inset-x-0 top-0 z-30 flex h-9 items-center justify-end px-2">
      <div className="app-no-drag flex items-center gap-0.5">
        <button
          type="button"
          onClick={minimize}
          aria-label="Minimizar janela"
          className="flex h-7 w-8 items-center justify-center rounded-md text-muted-foreground/75 transition-colors duration-150 hover:bg-white/[0.05] hover:text-foreground"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={toggleMaximize}
          aria-label={isMaximized ? 'Restaurar janela' : 'Maximizar janela'}
          className="flex h-7 w-8 items-center justify-center rounded-md text-muted-foreground/75 transition-colors duration-150 hover:bg-white/[0.05] hover:text-foreground"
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
          className="flex h-7 w-8 items-center justify-center rounded-md text-muted-foreground/75 transition-colors duration-150 hover:bg-rose-500/15 hover:text-rose-300"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  )
}
