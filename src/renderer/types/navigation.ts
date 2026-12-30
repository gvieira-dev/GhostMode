import type { LucideIcon } from 'lucide-react'

export type ModuleId =
  | 'dashboard'
  | 'debloat'
  | 'personalization'
  | 'drivers'
  | 'ram'
  | 'performance'
  | 'settings'

export type ModuleGroup = 'monitoring' | 'system' | 'optimization' | 'application'

export interface GhostModuleDefinition {
  readonly id: ModuleId
  readonly label: string
  readonly shortLabel: string
  readonly subtitle: string
  readonly group: ModuleGroup
  readonly icon: LucideIcon
  readonly shortcutHint: string
  readonly integrationBoundary?: string
  readonly cadenceBadge?: string
}
