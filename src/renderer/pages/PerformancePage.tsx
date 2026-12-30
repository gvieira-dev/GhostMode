import * as React from 'react'
import { Activity, HardDrive, Play, Zap } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SectionPanel } from '@/components/shared/SectionPanel'

export function PerformancePage(): React.JSX.Element {
  return (
    <div className="space-y-5">
      <Tabs defaultValue="startup">
        <TabsList>
          <TabsTrigger value="startup">Inicialização</TabsTrigger>
          <TabsTrigger value="processes">Processos</TabsTrigger>
          <TabsTrigger value="storage">Armazenamento</TabsTrigger>
          <TabsTrigger value="system">Sistema</TabsTrigger>
        </TabsList>

        <TabsContent value="startup">
          <SectionPanel noPadding>
            <div className="grid grid-cols-12 border-b border-white/[0.05] px-6 py-3 text-[11px] font-medium text-muted-foreground">
              <div className="col-span-6">Aplicativo</div>
              <div className="col-span-3">Origem</div>
              <div className="col-span-3 text-right">Estado</div>
            </div>
            <div className="flex min-h-[280px] flex-col items-center justify-center px-6 py-14 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.07] bg-[#1a1e26] text-cobalt-400">
                <Play className="h-5 w-5" />
              </div>
              <p className="mt-3.5 text-sm font-medium text-white">
                Inicialização não consultada
              </p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                Os aplicativos configurados para iniciar com o Windows serão listados aqui na etapa
                funcional deste módulo.
              </p>
            </div>
          </SectionPanel>
        </TabsContent>

        <TabsContent value="processes">
          <SectionPanel noPadding>
            <div className="grid grid-cols-12 border-b border-white/[0.05] px-6 py-3 text-[11px] font-medium text-muted-foreground">
              <div className="col-span-6">Processo</div>
              <div className="col-span-3">CPU</div>
              <div className="col-span-3 text-right">Memória</div>
            </div>
            <div className="flex min-h-[280px] flex-col items-center justify-center px-6 py-14 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.07] bg-[#1a1e26] text-cobalt-400">
                <Activity className="h-5 w-5" />
              </div>
              <p className="mt-3.5 text-sm font-medium text-white">
                Monitor de processos em espera
              </p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                A leitura em tempo real de processos ativos e prioridades será habilitada na
                implementação do motor de desempenho.
              </p>
            </div>
          </SectionPanel>
        </TabsContent>

        <TabsContent value="storage">
          <SectionPanel>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-white/[0.05] bg-[#101318] p-4">
                <HardDrive className="h-4 w-4 text-cobalt-400" />
                <p className="mt-3 text-[13px] font-medium text-white">Arquivos Temporários</p>
                <p className="mt-1 text-xs text-muted-foreground">Volume calculado: — MB</p>
              </div>
              <div className="rounded-xl border border-white/[0.05] bg-[#101318] p-4">
                <HardDrive className="h-4 w-4 text-cobalt-400" />
                <p className="mt-3 text-[13px] font-medium text-white">Cache de Sistema</p>
                <p className="mt-1 text-xs text-muted-foreground">Volume calculado: — MB</p>
              </div>
              <div className="rounded-xl border border-white/[0.05] bg-[#101318] p-4">
                <HardDrive className="h-4 w-4 text-cobalt-400" />
                <p className="mt-3 text-[13px] font-medium text-white">Otimização de Unidades</p>
                <p className="mt-1 text-xs text-muted-foreground">Status: Aguardando leitura</p>
              </div>
            </div>
          </SectionPanel>
        </TabsContent>

        <TabsContent value="system">
          <SectionPanel>
            <div className="flex min-h-[220px] flex-col items-center justify-center px-6 py-10 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.07] bg-[#1a1e26] text-cobalt-400">
                <Zap className="h-5 w-5" />
              </div>
              <p className="mt-3.5 text-sm font-medium text-white">
                Perfis de resposta e energia
              </p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                Ajustes reversíveis de energia e resposta do sistema operacional ficarão concentrados
                nesta área.
              </p>
            </div>
          </SectionPanel>
        </TabsContent>
      </Tabs>
    </div>
  )
}
