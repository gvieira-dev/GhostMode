import * as React from 'react'
import type { GhostModuleDefinition } from '@/types/navigation'

interface ModuleHeaderProps {
  module: GhostModuleDefinition
}

export function ModuleHeader({ module }: ModuleHeaderProps): React.JSX.Element | null {
  const hasLabel = module.label.trim().length > 0
  const hasSubtitle = module.subtitle.trim().length > 0

  if (!hasLabel && !hasSubtitle) return null

  return (
    <div className="px-8 pt-1 pb-6">
      {hasLabel && (
        <h1 className="text-[22px] font-semibold tracking-tight text-white">
          {module.label}
        </h1>
      )}
      {hasSubtitle && (
        <p className="mt-1 text-[13px] text-[#8a94a6]">{module.subtitle}</p>
      )}
    </div>
  )
}
