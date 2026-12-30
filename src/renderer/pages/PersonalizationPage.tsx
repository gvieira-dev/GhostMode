import * as React from 'react'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SectionPanel } from '@/components/shared/SectionPanel'

const PERSONALIZATION_GROUPS = [
  {
    id: 'theme',
    label: 'Tema & Cores',
    items: [
      {
        id: 'dark-apps',
        title: 'Modo escuro para aplicativos',
        detail: 'Aplica paleta escura em aplicativos Win32 e UWP compatíveis.'
      },
      {
        id: 'dark-shell',
        title: 'Modo escuro para interface do Windows',
        detail: 'Menu Iniciar, barra de tarefas e central de ações em superfície escura.'
      },
      {
        id: 'accent-borders',
        title: 'Destaque sutil nas bordas de janelas ativas',
        detail: 'Aplica a cor de ênfase do sistema apenas na janela em foco.'
      }
    ]
  },
  {
    id: 'taskbar',
    label: 'Barra de Tarefas',
    items: [
      {
        id: 'align-taskbar',
        title: 'Alinhamento centralizado de ícones (Windows 11)',
        detail: 'Alterna entre posição centralizada ou alinhada à esquerda.'
      },
      {
        id: 'clean-search',
        title: 'Ocultar caixa de pesquisa expandida',
        detail: 'Mantém a barra de tarefas enxuta com apenas ícones.'
      },
      {
        id: 'hide-widgets',
        title: 'Ocultar botões auxiliares e widgets',
        detail: 'Remove atalhos secundários não utilizados da barra principal.'
      }
    ]
  },
  {
    id: 'explorer',
    label: 'Explorador',
    items: [
      {
        id: 'show-extensions',
        title: 'Exibir extensões de arquivos conhecidos',
        detail: 'Facilita identificação precisa do tipo de cada arquivo.'
      },
      {
        id: 'full-context',
        title: 'Menu de contexto clássico completo (Windows 11)',
        detail: 'Abre todas as opções diretamente sem clique adicional.'
      }
    ]
  },
  {
    id: 'effects',
    label: 'Efeitos Visuais',
    items: [
      {
        id: 'transparency',
        title: 'Transparência Mica / Acrylic no sistema',
        detail: 'Controla superfícies translúcidas do gerenciador de janelas.'
      },
      {
        id: 'window-motion',
        title: 'Animações ao minimizar e maximizar',
        detail: 'Transições suaves de janela na área de trabalho.'
      }
    ]
  }
] as const

export function PersonalizationPage(): React.JSX.Element {
  return (
    <div className="space-y-5">
      <Tabs defaultValue="theme">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            {PERSONALIZATION_GROUPS.map((group) => (
              <TabsTrigger key={group.id} value={group.id}>
                {group.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <span className="text-xs text-muted-foreground">
            Leitura do Registro desativada nesta etapa
          </span>
        </div>

        {PERSONALIZATION_GROUPS.map((group) => (
          <TabsContent key={group.id} value={group.id}>
            <SectionPanel noPadding>
              <div className="divide-y divide-white/[0.05]">
                {group.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-6 px-6 py-4"
                  >
                    <div>
                      <p className="text-[13px] font-medium text-white">{item.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{item.detail}</p>
                    </div>
                    <Switch disabled checked={false} aria-label={item.title} />
                  </div>
                ))}
              </div>
            </SectionPanel>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}
