import {
  Gauge,
  HardDriveDownload,
  LayoutGrid,
  MemoryStick,
  PackageMinus,
  Palette,
  Settings
} from 'lucide-react'
import type { GhostModuleDefinition, ModuleGroup, ModuleId } from '@/types/navigation'

export const MODULE_GROUP_LABELS: Record<ModuleGroup, string> = {
  monitoring: 'Telemetria',
  system: 'Sistema',
  optimization: 'Otimização',
  application: 'Aplicação'
}

export const GHOST_MODULES: readonly GhostModuleDefinition[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Dashboard',
    subtitle: 'Visão geral do hardware, temperaturas, armazenamento e rede com ciclo de 5 segundos.',
    group: 'monitoring',
    icon: LayoutGrid,
    shortcutHint: 'Alt+1',
    integrationBoundary: 'HardwareTelemetryProvider',
    cadenceBadge: '5s'
  },
  {
    id: 'debloat',
    label: 'Debloat Windows',
    shortLabel: 'Debloat',
    subtitle: 'Identificação e remoção segura de aplicativos e componentes desnecessários do Windows.',
    group: 'system',
    icon: PackageMinus,
    shortcutHint: 'Alt+2',
    integrationBoundary: 'AppxPackageInspector'
  },
  {
    id: 'personalization',
    label: 'Personalização',
    shortLabel: 'Personalização',
    subtitle: 'Temas, aparência, barra de tarefas e preferências visuais do sistema.',
    group: 'system',
    icon: Palette,
    shortcutHint: 'Alt+3',
    integrationBoundary: 'ShellAppearanceAdapter'
  },
  {
    id: 'drivers',
    label: 'Drivers',
    shortLabel: 'Drivers',
    subtitle: 'Dispositivos instalados, versões atuais e verificação de atualizações.',
    group: 'system',
    icon: HardDriveDownload,
    shortcutHint: 'Alt+4',
    integrationBoundary: 'DeviceDriverCatalogService'
  },
  {
    id: 'ram',
    label: 'Memória RAM',
    shortLabel: 'Memória RAM',
    subtitle: 'Monitoramento de alocação física e ferramentas de limpeza de cache.',
    group: 'optimization',
    icon: MemoryStick,
    shortcutHint: 'Alt+5',
    integrationBoundary: 'WorkingSetMemoryController'
  },
  {
    id: 'performance',
    label: 'Desempenho',
    shortLabel: 'Desempenho',
    subtitle: 'Gerenciamento de inicialização, processos ativos, armazenamento e resposta do sistema.',
    group: 'optimization',
    icon: Gauge,
    shortcutHint: 'Alt+6',
    integrationBoundary: 'SystemOptimizationEngine'
  },
  {
    id: 'settings',
    label: 'Configurações',
    shortLabel: 'Configurações',
    subtitle: 'Preferências gerais, aparência e diagnóstico da arquitetura GhostMode.',
    group: 'application',
    icon: Settings,
    shortcutHint: 'Alt+7'
  }
] as const

export function getModuleById(id: ModuleId): GhostModuleDefinition {
  const found = GHOST_MODULES.find((item) => item.id === id)
  return found ?? GHOST_MODULES[0]
}
