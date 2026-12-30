import * as React from 'react'
import {
  Activity,
  Cpu,
  Gauge,
  HardDrive,
  HardDriveDownload,
  MemoryStick,
  Monitor,
  MonitorCog,
  PackageMinus,
  PcCase,
  Wifi
} from 'lucide-react'
import type { ModuleId } from '@/types/navigation'
import { Button } from '@/components/ui/button'
import { TelemetryChartCanvas } from '@/components/shared/TelemetryChartCanvas'

interface DashboardPageProps {
  onNavigate?: (moduleId: ModuleId) => void
}

const DEVICE_SPEC_SLOTS: readonly {
  id: string
  label: string
  placeholder: string
  icon: React.ComponentType<{ className?: string }>
}[] = [
  { id: 'cpu', label: 'Processador', placeholder: '—', icon: Cpu },
  { id: 'gpu', label: 'Placa de Vídeo', placeholder: '—', icon: MonitorCog },
  { id: 'ram', label: 'Memória RAM', placeholder: '-- GB', icon: MemoryStick },
  { id: 'storage', label: 'Armazenamento', placeholder: '—', icon: HardDrive },
  { id: 'os', label: 'Sistema', placeholder: '—', icon: Monitor }
]

const STEP_BARS = Array.from({ length: 24 }, (_, index) => {
  const ratio = (index + 4) / 27
  return Math.round(ratio * 100)
})

const QUICK_MODULES: readonly {
  id: ModuleId
  title: string
  subtitle: string
  icon: React.ComponentType<{ className?: string }>
}[] = [
  {
    id: 'ram',
    title: 'Memória RAM',
    subtitle: 'Alocação física e limpeza de cache',
    icon: MemoryStick
  },
  {
    id: 'debloat',
    title: 'Debloat Windows',
    subtitle: 'Remoção segura de apps e pacotes',
    icon: PackageMinus
  },
  {
    id: 'performance',
    title: 'Desempenho',
    subtitle: 'Inicialização, processos e disco',
    icon: Gauge
  },
  {
    id: 'drivers',
    title: 'Drivers',
    subtitle: 'Dispositivos instalados e versões',
    icon: HardDriveDownload
  }
]

export function DashboardPage({ onNavigate }: DashboardPageProps): React.JSX.Element {
  return (
    <div className="space-y-7">
      {/* Linha Principal: Superfícies em Vidro Fosco (gm-glass) com nichos internos sólidos */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Card Hero Esquerdo — Vidro fosco principal (7 colunas) */}
        <section className="gm-glass flex flex-col justify-between rounded-2xl p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[13px] font-medium text-foreground/95">
              <Activity className="h-4 w-4 text-cobalt-400" />
              <span>Estado do Sistema</span>
            </div>
            <span className="gm-well-solid rounded-full px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
              Ciclo: 5s
            </span>
          </div>

          <div className="my-6 grid grid-cols-1 items-end gap-6 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-4xl font-semibold tracking-tight text-white">
                  --
                </span>
                <span className="text-sm font-medium text-muted-foreground">/ 100</span>
              </div>
              <p className="mt-2 text-xs font-medium text-emerald-400">
                Coletor pronto para integração
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Sensores em espera. Nenhum dado fictício é exibido nesta etapa.
              </p>
            </div>

            {/* Escala progressiva translúcida */}
            <div className="sm:col-span-7">
              <div
                className="flex h-28 items-end gap-[5px]"
                aria-label="Escala de índice de desempenho aguardando leitura"
              >
                {STEP_BARS.map((heightPct, idx) => (
                  <div
                    key={idx}
                    style={{ height: `${heightPct}%` }}
                    className="flex-1 rounded-[3px] border-t border-white/[0.11] bg-white/[0.06] transition-colors"
                  />
                ))}
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-white/[0.07] pt-1.5 font-mono text-[10px] text-muted-foreground">
                <span>0</span>
                <span>50</span>
                <span>80</span>
                <span>100</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
            <span className="text-xs text-muted-foreground">
              Atualização automática programada a cada 5 segundos
            </span>

            <Button size="default" onClick={() => onNavigate?.('performance')}>
              <Gauge className="h-3.5 w-3.5" />
              Abrir Desempenho
            </Button>
          </div>
        </section>

        {/* Card Direito: Especificações do Dispositivo — Vidro fosco com ícones em nichos sólidos */}
        <section className="gm-glass flex flex-col justify-between rounded-2xl p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-medium text-foreground/95">
              <PcCase className="h-4 w-4 text-cobalt-400" />
              <span>Especificações do Dispositivo</span>
            </div>
            <span className="gm-well-solid inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-cobalt-400" />
              Em espera
            </span>
          </div>

          <div className="my-4 divide-y divide-white/[0.06]">
            {DEVICE_SPEC_SLOTS.map((spec) => {
              const Icon = spec.icon
              return (
                <div
                  key={spec.id}
                  className="flex items-center justify-between gap-4 py-2.5 first:pt-1 last:pb-1"
                >
                  <div className="flex items-center gap-3">
                    <span className="gm-well-solid flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-xs text-foreground/80">{spec.label}</span>
                  </div>
                  <span className="truncate font-mono text-xs font-medium text-white">
                    {spec.placeholder}
                  </span>
                </div>
              )
            })}
          </div>

          <div className="border-t border-white/[0.07] pt-3 text-xs text-muted-foreground">
            Identificação automática do hardware desativada nesta etapa.
          </div>
        </section>
      </div>

      {/* Linha Intermediária: Acessos Rápidos em Vidro Translúcido Leve (maior transparência) */}
      <div className="space-y-2.5">
        <h2 className="text-[11px] font-semibold tracking-[0.12em] text-[#7a8599] uppercase">
          Acessos Rápidos
        </h2>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {QUICK_MODULES.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate?.(item.id)}
                className="gm-panel-interactive flex items-center gap-3.5 rounded-2xl px-4 py-3.5 text-left"
              >
                <div className="gm-well-solid flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-foreground/85">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-white">
                    {item.title}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {item.subtitle}
                  </p>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Linha Inferior: Indicadores Ao Vivo em Superfície Sólida (ancoragem e nitidez máxima) */}
      <div className="space-y-2.5">
        <h2 className="text-[11px] font-semibold tracking-[0.12em] text-[#7a8599] uppercase">
          Ao Vivo
        </h2>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {/* CPU */}
          <div className="gm-surface-solid flex flex-col justify-between rounded-2xl p-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-cobalt-500/15 text-cobalt-400">
                  <Cpu className="h-3.5 w-3.5" />
                </span>
                <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  CPU
                </span>
              </div>
              <span className="font-mono text-xl font-semibold tracking-tight text-white">
                --<span className="ml-1 font-sans text-xs font-normal text-muted-foreground">%</span>
              </span>
            </div>

            <div className="my-2">
              <TelemetryChartCanvas tone="blue" heightClassName="h-14" />
            </div>

            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Clock: — GHz</span>
              <span>Temp: — °C</span>
            </div>
          </div>

          {/* MEMÓRIA */}
          <div className="gm-surface-solid flex flex-col justify-between rounded-2xl p-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-400">
                  <MemoryStick className="h-3.5 w-3.5" />
                </span>
                <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Memória
                </span>
              </div>
              <span className="font-mono text-xl font-semibold tracking-tight text-white">
                --<span className="ml-1 font-sans text-xs font-normal text-muted-foreground">%</span>
              </span>
            </div>

            <div className="my-2">
              <TelemetryChartCanvas tone="emerald" heightClassName="h-14" />
            </div>

            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>— GB / — GB</span>
              <span>Em espera</span>
            </div>
          </div>

          {/* GPU */}
          <div className="gm-surface-solid flex flex-col justify-between rounded-2xl p-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-cobalt-500/15 text-cobalt-400">
                  <MonitorCog className="h-3.5 w-3.5" />
                </span>
                <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  GPU
                </span>
              </div>
              <span className="font-mono text-xl font-semibold tracking-tight text-white">
                --<span className="ml-1 font-sans text-xs font-normal text-muted-foreground">%</span>
              </span>
            </div>

            <div className="my-2">
              <TelemetryChartCanvas tone="blue" heightClassName="h-14" />
            </div>

            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>VRAM: — GB</span>
              <span>Temp: — °C</span>
            </div>
          </div>

          {/* DISCO & REDE */}
          <div className="gm-surface-solid flex flex-col justify-between rounded-2xl p-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-cobalt-500/15 text-cobalt-400">
                  <HardDrive className="h-3.5 w-3.5" />
                </span>
                <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Disco & Rede
                </span>
              </div>
              <span className="font-mono text-xl font-semibold tracking-tight text-white">
                --<span className="ml-1 font-sans text-xs font-normal text-muted-foreground">MB/s</span>
              </span>
            </div>

            <div className="my-2">
              <TelemetryChartCanvas tone="blue" heightClassName="h-14" />
            </div>

            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Volume: — %</span>
              <span className="inline-flex items-center gap-1">
                <Wifi className="h-3 w-3" /> — Mbps
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
