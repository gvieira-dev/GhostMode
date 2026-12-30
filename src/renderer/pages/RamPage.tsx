import * as React from 'react'
import { MemoryStick, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ExpandableSection, SectionPanel } from '@/components/shared/SectionPanel'
import { TelemetryChartCanvas } from '@/components/shared/TelemetryChartCanvas'

const MEMORY_SEGMENTS = [
  { id: 'used', label: 'Em uso', dotClass: 'bg-cobalt-400', value: '— GB' },
  { id: 'standby', label: 'Cache Standby', dotClass: 'bg-emerald-400', value: '— GB' },
  { id: 'free', label: 'Livre', dotClass: 'bg-slate-500', value: '— GB' }
] as const

const KERNEL_POOLS = [
  { label: 'Capacidade Física Total', value: '— GB' },
  { label: 'Memória Confirmada (Commit Charge)', value: '— / — GB' },
  { label: 'Pool Paginável (Paged Pool)', value: '— MB' },
  { label: 'Pool Não-Paginável (Non-Paged Pool)', value: '— MB' }
] as const

export function RamPage(): React.JSX.Element {
  return (
    <div className="space-y-5">
      {/* Painel principal unificado de Memória RAM */}
      <SectionPanel>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cobalt-500/12 text-cobalt-400">
              <MemoryStick className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Consumo de Memória Física</p>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-semibold tracking-tight text-white">-- GB</span>
                <span className="text-xs text-muted-foreground">de -- GB</span>
              </div>
            </div>
          </div>

          <Button size="default" disabled>
            <RotateCcw className="h-3.5 w-3.5" />
            Liberar memória
          </Button>
        </div>

        {/* Barra minimalista de alocação */}
        <div className="mt-6 h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]" />

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {MEMORY_SEGMENTS.map((seg) => (
            <div
              key={seg.id}
              className="flex items-center justify-between rounded-xl border border-white/[0.05] bg-[#101318] px-4 py-3"
            >
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className={`h-2 w-2 rounded-full ${seg.dotClass}`} />
                {seg.label}
              </span>
              <span className="font-mono text-xs font-medium text-white">{seg.value}</span>
            </div>
          ))}
        </div>

        <div className="mt-5 border-t border-white/[0.05] pt-4">
          <p className="mb-2 text-xs text-muted-foreground">Histórico em tempo real</p>
          <TelemetryChartCanvas tone="emerald" heightClassName="h-28" showWaitingLabel />
        </div>
      </SectionPanel>

      {/* Detalhes avançados em seção expansível */}
      <ExpandableSection
        title="Detalhes avançados de alocação e pools do sistema"
        subtitle="Indicadores secundários do gerenciador de memória do Windows"
      >
        <div className="divide-y divide-white/[0.05]">
          {KERNEL_POOLS.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between py-2.5 text-xs first:pt-0 last:pb-0"
            >
              <span className="text-muted-foreground">{item.label}</span>
              <span className="font-mono text-foreground/90">{item.value}</span>
            </div>
          ))}
        </div>
      </ExpandableSection>
    </div>
  )
}
