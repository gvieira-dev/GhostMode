import * as React from 'react'
import { GHOST_MODULES } from '@/config/modules'
import type { ModuleId } from '@/types/navigation'
import { GhostMark } from '@/components/brand/GhostLogo'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

interface SidebarProps {
  activeModule: ModuleId
  onSelectModule: (id: ModuleId) => void
}

export function Sidebar({
  activeModule,
  onSelectModule
}: SidebarProps): React.JSX.Element {
  const primaryModules = GHOST_MODULES.slice(0, 6)
  const settingsModule = GHOST_MODULES[6]

  const renderItem = (mod: (typeof GHOST_MODULES)[number]): React.JSX.Element => {
    const Icon = mod.icon
    const isActive = activeModule === mod.id

    return (
      <Tooltip key={mod.id} delayDuration={80}>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => onSelectModule(mod.id)}
            aria-label={mod.label}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'group relative flex h-10 w-10 items-center justify-center rounded-xl transition-all duration-150',
              isActive
                ? 'bg-[#2563eb] text-white shadow-[0_4px_16px_-2px_rgba(37,99,235,0.65),inset_0_1px_0_rgba(255,255,255,0.22)]'
                : 'text-[#848e9f] hover:bg-white/[0.06] hover:text-foreground'
            )}
          >
            {isActive && (
              <span
                className="absolute -left-[11px] top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[#3b82f6] shadow-[0_0_8px_rgba(59,130,246,0.75)]"
                aria-hidden="true"
              />
            )}
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.85} />
            <span className="sr-only">{mod.label}</span>
          </button>
        </TooltipTrigger>
        <TooltipContent side="right" className="flex items-center gap-2.5">
          <span>{mod.label}</span>
          <span className="font-mono text-[10px] text-muted-foreground">
            {mod.shortcutHint}
          </span>
        </TooltipContent>
      </Tooltip>
    )
  }

  return (
    <aside className="z-20 flex h-full w-[64px] shrink-0 flex-col items-center border-r border-white/[0.065] bg-[#07090d]/72 py-3.5 shadow-[6px_0_24px_-10px_rgba(0,0,0,0.7)] backdrop-blur-xl">
      <Tooltip delayDuration={120}>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => onSelectModule('dashboard')}
            aria-label="GhostMode — Ir para Dashboard"
            className="app-no-drag mb-5 flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-150 hover:scale-105"
          >
            <GhostMark className="h-6 w-6" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">GhostMode</TooltipContent>
      </Tooltip>

      <nav
        className="flex flex-1 flex-col items-center gap-2"
        aria-label="Navegação de módulos"
      >
        {primaryModules.map(renderItem)}

        <div className="my-1.5 h-[1px] w-5 bg-white/[0.07]" aria-hidden="true" />

        <div className="mt-auto pt-2">
          {settingsModule && renderItem(settingsModule)}
        </div>
      </nav>
    </aside>
  )
}
