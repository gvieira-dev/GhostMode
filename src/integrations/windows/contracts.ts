/**
 * Contratos arquiteturais reservados para futuras integrações nativas com Windows 10/11.
 *
 * Limite da Etapa 1 (Fundação):
 * Nenhum comando administrativo, leitura de hardware, alteração de Registro,
 * limpeza de RAM ou manipulação de drivers é executado nesta etapa.
 */

export type ModuleIntegrationStatus = 'planned' | 'ready' | 'disabled'

export interface WindowsIntegrationDescriptor {
  readonly moduleId:
    | 'dashboard'
    | 'debloat'
    | 'personalization'
    | 'drivers'
    | 'ram'
    | 'performance'
  readonly boundaryName: string
  readonly status: ModuleIntegrationStatus
  readonly requiresElevation: boolean
  readonly summary: string
}

export const WINDOWS_INTEGRATION_BOUNDARIES: readonly WindowsIntegrationDescriptor[] =
  Object.freeze([
    {
      moduleId: 'dashboard',
      boundaryName: 'HardwareTelemetryProvider',
      status: 'ready',
      requiresElevation: false,
      summary: 'Coleta periódica ativa (5s) de CPU, GPU, RAM, sensores térmicos, armazenamento e rede.'
    },
    {
      moduleId: 'debloat',
      boundaryName: 'AppxPackageInspector',
      status: 'planned',
      requiresElevation: true,
      summary: 'Auditoria catalogada e remoção reversível/segura de pacotes Appx e componentes opcionais.'
    },
    {
      moduleId: 'personalization',
      boundaryName: 'ShellAppearanceAdapter',
      status: 'planned',
      requiresElevation: false,
      summary: 'Preferências visuais do Explorer, tema do sistema, barra de tarefas e efeitos.'
    },
    {
      moduleId: 'drivers',
      boundaryName: 'DeviceDriverCatalogService',
      status: 'planned',
      requiresElevation: false,
      summary: 'Inventário PnP de dispositivos instalados, assinaturas e versões de drivers.'
    },
    {
      moduleId: 'ram',
      boundaryName: 'WorkingSetMemoryController',
      status: 'planned',
      requiresElevation: true,
      summary: 'Inspeção de alocação física/standby e rotinas controladas de liberação de memória.'
    },
    {
      moduleId: 'performance',
      boundaryName: 'SystemOptimizationEngine',
      status: 'planned',
      requiresElevation: true,
      summary: 'Gerenciamento de entradas de inicialização, processos ativos, energia e armazenamento.'
    }
  ])
