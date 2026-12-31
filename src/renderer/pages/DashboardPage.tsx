import * as React from 'react'
import {
  Activity,
  Cpu,
  FolderOpen,
  Gauge,
  HardDrive,
  HardDriveDownload,
  Loader2,
  MemoryStick,
  Monitor,
  MonitorCog,
  PackageMinus,
  PcCase,
  Usb,
  Wifi
} from 'lucide-react'
import type { StorageVolumeInfo } from '@shared/ipc'
import type { ModuleId } from '@/types/navigation'
import { useSystemTelemetry } from '@/hooks/use-system-telemetry'
import { useAnimatedNumber } from '@/hooks/use-animated-number'
import { ipcClient } from '@/services/ipc-client'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from '@/components/ui/tooltip'
import { TelemetryChartCanvas } from '@/components/shared/TelemetryChartCanvas'
import { cn } from '@/lib/utils'

interface DashboardPageProps {
  onNavigate?: (moduleId: ModuleId) => void
  introComplete?: boolean
}

const STEP_BARS = Array.from({ length: 24 }, (_, index) => {
  const ratio = (index + 4) / 27
  return Math.round(ratio * 100)
})

type BarsIntroPhase = 'waiting' | 'rising' | 'holding' | 'settling' | 'done'

const BARS_RISE_DURATION_MS = 620
const BARS_RISE_STAGGER_MS = 28
const BARS_RISE_TOTAL_MS =
  BARS_RISE_DURATION_MS + BARS_RISE_STAGGER_MS * (STEP_BARS.length - 1)
const BARS_HOLD_MS = 140
const BARS_SETTLE_DURATION_MS = 700

// Garante que a coreografia de entrada aconteça apenas uma vez por execução do app
let dashboardIntroPlayed = false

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

function describeHealthState(score: number): { label: string; colorClass: string; detail: string } {
  if (score >= 80) {
    return {
      label: 'Sistema operando com folga',
      colorClass: 'text-emerald-400',
      detail: 'Baixa contenção de processamento, memória e disco no momento.'
    }
  }
  if (score >= 55) {
    return {
      label: 'Carga moderada em execução',
      colorClass: 'text-cobalt-400',
      detail: 'Uso ativo de recursos dentro da faixa operacional esperada.'
    }
  }
  return {
    label: 'Demanda elevada de recursos',
    colorClass: 'text-amber-400',
    detail: 'Hardware sob carga intensa. Verifique processos na aba Desempenho.'
  }
}

function formatNetworkThroughput(mbps: number, kbps: number): string {
  if (mbps >= 1) {
    return `${mbps.toFixed(1)} Mbps`
  }
  return `${kbps} KB/s`
}

function formatVolumeCapacity(gb: number): string {
  if (gb >= 1000) {
    return `${(gb / 1024).toFixed(2)} TB`
  }
  return `${gb.toFixed(1)} GB`
}

interface StorageVolumeCardProps {
  volume: StorageVolumeInfo
  onOpenExplorer: (mount: string) => void
}

function StorageVolumeCard({
  volume,
  onOpenExplorer
}: StorageVolumeCardProps): React.JSX.Element {
  const isHighUsage = volume.usedPercent >= 88
  const Icon = volume.isUsb ? Usb : HardDrive

  return (
    <Tooltip delayDuration={240}>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={() => onOpenExplorer(volume.mount)}
          aria-label={`Abrir ${volume.label} (${volume.mount}) no Explorador de Arquivos`}
          className={cn(
            'gm-panel-interactive group flex w-full flex-col justify-between rounded-2xl p-5 text-left animate-fade-in',
            volume.isUsb && 'border-emerald-500/25 hover:border-emerald-400/45'
          )}
        >
          {/* Topo: Ícone, Nome/Letra, Modelo Físico e Badge de Mídia/USB */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              <div
                className={cn(
                  'gm-well-solid flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors',
                  volume.isUsb
                    ? 'text-emerald-400 group-hover:text-emerald-300'
                    : 'text-cobalt-400 group-hover:text-cobalt-300'
                )}
              >
                <Icon className="h-4.5 w-4.5" />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-[13px] font-semibold text-white">
                    {volume.label} ({volume.mount})
                  </span>
                </div>
                <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
                  {volume.model}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Badge
                variant={volume.isUsb ? 'emerald' : 'secondary'}
                className={cn(!volume.isUsb && 'gm-well-solid', 'font-mono text-[10px]')}
              >
                {volume.isUsb ? 'USB' : volume.mediaKind}
              </Badge>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground/70 transition-all group-hover:bg-white/[0.06] group-hover:text-white">
                <FolderOpen className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>

          {/* Barra de ocupação do disco */}
          <div className="my-4 space-y-2">
            <div className="gm-well-solid h-2 w-full overflow-hidden rounded-full">
              <div
                style={{ width: `${volume.usedPercent}%` }}
                className={cn(
                  'h-full rounded-full transition-all duration-700 ease-out',
                  isHighUsage
                    ? 'bg-gradient-to-r from-amber-500 to-amber-400'
                    : volume.isUsb
                      ? 'bg-gradient-to-r from-emerald-500 to-emerald-400'
                      : 'bg-gradient-to-r from-cobalt-600 to-cobalt-400'
                )}
              />
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">
                <span className="font-mono font-medium text-foreground/90">
                  {formatVolumeCapacity(volume.usedGb)}
                </span>{' '}
                de {formatVolumeCapacity(volume.totalGb)} ({volume.usedPercent}%)
              </span>

              <span className="font-mono text-foreground/85">
                {formatVolumeCapacity(volume.freeGb)} livres
              </span>
            </div>
          </div>

          {/* Rodapé técnico da unidade */}
          <div className="flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-[11px] text-muted-foreground">
            <span>
              Sistema de arquivos: <span className="font-mono text-foreground/80">{volume.fileSystem}</span>
            </span>
            <span className="font-mono">
              {volume.totalMBps >= 0.1
                ? `${volume.totalMBps.toFixed(1)} MB/s`
                : `Ativo: ${volume.activePercent}%`}
            </span>
          </div>
        </button>
      </TooltipTrigger>
      <TooltipContent side="top">
        Clique para abrir {volume.mount}\ no Explorador de Arquivos
      </TooltipContent>
    </Tooltip>
  )
}

export function DashboardPage({
  onNavigate,
  introComplete = false
}: DashboardPageProps): React.JSX.Element {
  const {
    specs,
    latest,
    history,
    isLoadingSpecs,
    isLoadingTelemetry,
    isSyncingPulse
  } = useSystemTelemetry()

  const [barsPhase, setBarsPhase] = React.useState<BarsIntroPhase>(() =>
    dashboardIntroPlayed ? 'done' : 'waiting'
  )

  const animatedScore = useAnimatedNumber(latest?.healthScore ?? null)
  const animatedCpu = useAnimatedNumber(latest?.cpu.usagePercent ?? null)
  const animatedMem = useAnimatedNumber(latest?.memory.usagePercent ?? null)
  const animatedGpu = useAnimatedNumber(latest?.gpu.usagePercent ?? null)

  const useMbpsUnit = (latest?.network.downloadMbps ?? 0) >= 1
  const animatedNetPrimary = useAnimatedNumber(
    latest
      ? useMbpsUnit
        ? latest.network.downloadMbps
        : latest.network.downloadKBps
      : null
  )

  const displayScore = animatedScore !== null ? Math.round(animatedScore) : null
  const healthMeta = displayScore !== null ? describeHealthState(displayScore) : null
  const activeBarCount =
    displayScore !== null ? Math.round((displayScore / 100) * STEP_BARS.length) : 0

  const lastUpdatedText = latest
    ? new Date(latest.timestamp).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      })
    : null

  const volumes = latest?.volumes ?? []
  const usbVolumeCount = volumes.filter((v) => v.isUsb).length

  const handleOpenVolume = React.useCallback((mount: string) => {
    void ipcClient.openStorageVolume(mount)
  }, [])

  // Dispara a subida das barras exatamente quando a tela de introdução termina
  React.useLayoutEffect(() => {
    if (!introComplete || dashboardIntroPlayed) return
    dashboardIntroPlayed = true

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion) {
      setBarsPhase('done')
      return
    }

    setBarsPhase('rising')
  }, [introComplete])

  React.useEffect(() => {
    if (barsPhase !== 'rising') return
    const timer = setTimeout(() => setBarsPhase('holding'), BARS_RISE_TOTAL_MS)
    return () => clearTimeout(timer)
  }, [barsPhase])

  // Só revela o estado calculado depois que o sistema realmente tem a leitura
  React.useEffect(() => {
    if (barsPhase !== 'holding' || isLoadingTelemetry || displayScore === null) return
    const timer = setTimeout(() => setBarsPhase('settling'), BARS_HOLD_MS)
    return () => clearTimeout(timer)
  }, [barsPhase, isLoadingTelemetry, displayScore])

  React.useEffect(() => {
    if (barsPhase !== 'settling') return
    const timer = setTimeout(() => setBarsPhase('done'), BARS_SETTLE_DURATION_MS)
    return () => clearTimeout(timer)
  }, [barsPhase])

  const specRows = [
    { id: 'cpu', label: 'Processador', value: specs?.cpuModel, icon: Cpu },
    { id: 'gpu', label: 'Placa de Vídeo', value: specs?.gpuModel, icon: MonitorCog },
    { id: 'ram', label: 'Memória RAM', value: specs?.ramSummary, icon: MemoryStick },
    { id: 'storage', label: 'Armazenamento', value: specs?.storageSummary, icon: HardDrive },
    { id: 'os', label: 'Sistema', value: specs?.osSummary, icon: Monitor }
  ]

  const storageGridClass =
    volumes.length <= 1
      ? 'grid-cols-1'
      : volumes.length === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'

  return (
    <div className="space-y-7">
      {/* Linha Principal: Estado do Sistema + Especificações do Dispositivo */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Card Hero Esquerdo — Vidro fosco principal (7 colunas) */}
        <section className="gm-glass flex flex-col justify-between rounded-2xl p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[13px] font-medium text-foreground/95">
              <Activity className="h-4 w-4 text-cobalt-400" />
              <span>Estado do Sistema</span>
            </div>
            <span className="gm-well-solid inline-flex items-center gap-2 rounded-full px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full transition-all duration-500',
                  isLoadingTelemetry
                    ? 'animate-pulse bg-cobalt-400'
                    : isSyncingPulse
                      ? 'scale-125 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                      : 'bg-emerald-400/75'
                )}
              />
              <span>Ciclo: 5s</span>
            </span>
          </div>

          <div className="my-6 grid grid-cols-1 items-end gap-6 sm:grid-cols-12">
            <div className="sm:col-span-5">
              {isLoadingTelemetry || displayScore === null ? (
                <div className="space-y-2.5">
                  <div className="gm-shimmer h-10 w-28 rounded-xl" />
                  <div className="gm-shimmer h-3.5 w-40 rounded-md" />
                  <div className="gm-shimmer h-3 w-48 rounded-md opacity-70" />
                </div>
              ) : (
                <div className="animate-fade-in">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-4xl font-semibold tracking-tight text-white">
                      {displayScore}
                    </span>
                    <span className="text-sm font-medium text-muted-foreground">/ 100</span>
                  </div>
                  <p className={cn('mt-2 text-xs font-medium transition-colors', healthMeta?.colorClass)}>
                    {healthMeta?.label}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {healthMeta?.detail}
                  </p>
                </div>
              )}
            </div>

            {/* Escala progressiva animada em 24 barras */}
            <div className="sm:col-span-7">
              <div
                className="flex h-28 items-end gap-[5px]"
                aria-label="Escala de índice operacional do sistema"
              >
                {STEP_BARS.map((heightPct, idx) => {
                  const isBootVisual =
                    barsPhase === 'waiting' || barsPhase === 'rising' || barsPhase === 'holding'
                  const showLoading = isBootVisual || isLoadingTelemetry
                  const isLit = !showLoading && idx < activeBarCount
                  const showBase = !showLoading && !isLit
                  const highHealth = (displayScore ?? 100) >= 75

                  return (
                    <div
                      key={idx}
                      style={{ height: `${heightPct}%` }}
                      className="relative flex-1"
                    >
                      <div
                        className={cn(
                          'h-full w-full origin-bottom',
                          barsPhase === 'rising' && 'gm-animate-bar-rise'
                        )}
                        style={
                          barsPhase === 'rising'
                            ? { animationDelay: `${idx * BARS_RISE_STAGGER_MS}ms` }
                            : barsPhase === 'waiting'
                              ? { transform: 'scale3d(1, 0.001, 1)' }
                              : undefined
                        }
                      >
                        {/* Base discreta para barras ainda não acesas */}
                        <div
                          className={cn(
                            'absolute inset-0 rounded-[3px] border-t border-white/[0.08] bg-white/[0.05] transition-opacity duration-700 ease-out',
                            showBase ? 'opacity-100' : 'opacity-0'
                          )}
                        />
                        {/* Camada de carregamento (shimmer) */}
                        <div
                          className={cn(
                            'gm-shimmer absolute inset-0 rounded-[3px] transition-opacity duration-700 ease-out',
                            showLoading ? 'opacity-70' : 'opacity-0'
                          )}
                        />
                        {/* Camada acesa com o índice calculado */}
                        <div
                          className={cn(
                            'absolute inset-0 rounded-[3px] bg-gradient-to-t transition-opacity duration-700 ease-out',
                            highHealth
                              ? 'from-emerald-500/80 to-emerald-400 shadow-[0_0_10px_-3px_rgba(52,211,153,0.45)]'
                              : 'from-cobalt-600/85 to-cobalt-400 shadow-[0_0_10px_-3px_rgba(59,130,246,0.45)]',
                            isLit ? 'opacity-100' : 'opacity-0'
                          )}
                        />
                      </div>
                    </div>
                  )
                })}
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
              {isLoadingTelemetry || !lastUpdatedText
                ? 'Coletando leituras iniciais dos sensores do Windows...'
                : `Última leitura: ${lastUpdatedText} • Atualização automática a cada 5s`}
            </span>

            <Button size="default" onClick={() => onNavigate?.('performance')}>
              <Gauge className="h-3.5 w-3.5" />
              Abrir Desempenho
            </Button>
          </div>
        </section>

        {/* Card Direito: Especificações Reais do Dispositivo */}
        <section className="gm-glass flex flex-col justify-between rounded-2xl p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-medium text-foreground/95">
              <PcCase className="h-4 w-4 text-cobalt-400" />
              <span>Especificações do Dispositivo</span>
            </div>
            <span className="gm-well-solid inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] text-muted-foreground">
              {isLoadingSpecs ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin text-cobalt-400" />
                  <span>Lendo...</span>
                </>
              ) : (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span>Ativo</span>
                </>
              )}
            </span>
          </div>

          <div className="my-4 divide-y divide-white/[0.06]">
            {specRows.map((spec) => {
              const Icon = spec.icon
              return (
                <div
                  key={spec.id}
                  className="flex items-center justify-between gap-4 py-2.5 first:pt-1 last:pb-1"
                >
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="gm-well-solid flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-xs text-foreground/80">{spec.label}</span>
                  </div>

                  {isLoadingSpecs ? (
                    <div className="gm-shimmer h-4 w-40 rounded-md" />
                  ) : (
                    <Tooltip delayDuration={200}>
                      <TooltipTrigger asChild>
                        <span className="max-w-[230px] truncate text-right font-mono text-xs font-medium text-white animate-fade-in">
                          {spec.value || 'N/D'}
                        </span>
                      </TooltipTrigger>
                      {spec.value && (
                        <TooltipContent side="top">{spec.value}</TooltipContent>
                      )}
                    </Tooltip>
                  )}
                </div>
              )
            })}
          </div>

          <div className="border-t border-white/[0.07] pt-3 text-xs text-muted-foreground">
            {latest?.network.interfaceName
              ? `Rede ativa: ${latest.network.interfaceName}`
              : 'Hardware identificado diretamente via Windows CIM / WMI'}
          </div>
        </section>
      </div>

      {/* Linha Intermediária: Acessos Rápidos */}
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

      {/* Linha Ao Vivo: 4 Cards Independentes (CPU, Memória, GPU e Rede) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-semibold tracking-[0.12em] text-[#7a8599] uppercase">
            Ao Vivo
          </h2>
          {isLoadingTelemetry && (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin text-cobalt-400" />
              Sincronizando telemetria...
            </span>
          )}
        </div>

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

              {isLoadingTelemetry || animatedCpu === null ? (
                <div className="gm-shimmer h-6 w-14 rounded-md" />
              ) : (
                <span className="font-mono text-xl font-semibold tracking-tight text-white">
                  {Math.round(animatedCpu)}
                  <span className="ml-0.5 font-sans text-xs font-normal text-muted-foreground">
                    %
                  </span>
                </span>
              )}
            </div>

            <div className="my-2">
              <TelemetryChartCanvas
                id="cpu"
                data={history.cpu}
                isLoading={isLoadingTelemetry}
                tone="blue"
                domainMax={100}
                heightClassName="h-14"
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>
                Clock: {latest ? `${latest.cpu.speedGhz.toFixed(2)} GHz` : '—'}
              </span>
              <Tooltip delayDuration={180}>
                <TooltipTrigger asChild>
                  <span className="cursor-default">
                    Temp:{' '}
                    {latest?.cpu.tempCelsius !== null && latest?.cpu.tempCelsius !== undefined
                      ? `${Math.round(latest.cpu.tempCelsius)} °C`
                      : isLoadingTelemetry
                        ? '—'
                        : 'N/D'}
                  </span>
                </TooltipTrigger>
                {!isLoadingTelemetry && latest?.cpu.tempCelsius === null && (
                  <TooltipContent side="top">
                    Sensor térmico da CPU não exposto sem driver de kernel (UAC)
                  </TooltipContent>
                )}
              </Tooltip>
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

              {isLoadingTelemetry || animatedMem === null ? (
                <div className="gm-shimmer h-6 w-14 rounded-md" />
              ) : (
                <span className="font-mono text-xl font-semibold tracking-tight text-white">
                  {Math.round(animatedMem)}
                  <span className="ml-0.5 font-sans text-xs font-normal text-muted-foreground">
                    %
                  </span>
                </span>
              )}
            </div>

            <div className="my-2">
              <TelemetryChartCanvas
                id="memory"
                data={history.memory}
                isLoading={isLoadingTelemetry}
                tone="emerald"
                domainMax={100}
                heightClassName="h-14"
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>
                {latest
                  ? `${latest.memory.usedGb.toFixed(1)} / ${latest.memory.totalGb.toFixed(1)} GB`
                  : '— / — GB'}
              </span>
              <span>
                {latest ? `Livre: ${latest.memory.availableGb.toFixed(1)} GB` : '—'}
              </span>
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

              {isLoadingTelemetry ? (
                <div className="gm-shimmer h-6 w-14 rounded-md" />
              ) : animatedGpu !== null ? (
                <span className="font-mono text-xl font-semibold tracking-tight text-white">
                  {Math.round(animatedGpu)}
                  <span className="ml-0.5 font-sans text-xs font-normal text-muted-foreground">
                    %
                  </span>
                </span>
              ) : (
                <span className="font-mono text-base font-medium text-muted-foreground">N/D</span>
              )}
            </div>

            <div className="my-2">
              <TelemetryChartCanvas
                id="gpu"
                data={history.gpu}
                isLoading={isLoadingTelemetry}
                tone="blue"
                domainMax={100}
                heightClassName="h-14"
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>
                VRAM:{' '}
                {latest?.gpu.vramUsedGb !== null && latest?.gpu.vramUsedGb !== undefined
                  ? latest.gpu.vramTotalGb
                    ? `${latest.gpu.vramUsedGb.toFixed(1)} / ${latest.gpu.vramTotalGb.toFixed(0)} GB`
                    : `${latest.gpu.vramUsedGb.toFixed(1)} GB`
                  : isLoadingTelemetry
                    ? '—'
                    : 'N/D'}
              </span>
              <span>
                Temp:{' '}
                {latest?.gpu.tempCelsius !== null && latest?.gpu.tempCelsius !== undefined
                  ? `${latest.gpu.tempCelsius} °C`
                  : isLoadingTelemetry
                    ? '—'
                    : 'N/D'}
              </span>
            </div>
          </div>

          {/* REDE (Card Exclusivo) */}
          <div className="gm-surface-solid flex flex-col justify-between rounded-2xl p-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-cobalt-500/15 text-cobalt-400">
                  <Wifi className="h-3.5 w-3.5" />
                </span>
                <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Rede
                </span>
              </div>

              {isLoadingTelemetry || animatedNetPrimary === null ? (
                <div className="gm-shimmer h-6 w-16 rounded-md" />
              ) : (
                <span className="font-mono text-xl font-semibold tracking-tight text-white">
                  {useMbpsUnit ? animatedNetPrimary.toFixed(1) : Math.round(animatedNetPrimary)}
                  <span className="ml-1 font-sans text-xs font-normal text-muted-foreground">
                    {useMbpsUnit ? 'Mbps' : 'KB/s'}
                  </span>
                </span>
              )}
            </div>

            <div className="my-2">
              <TelemetryChartCanvas
                id="network"
                data={history.network}
                isLoading={isLoadingTelemetry}
                tone="blue"
                domainMax="auto"
                heightClassName="h-14"
              />
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span className="shrink-0">
                ↑{' '}
                {latest
                  ? formatNetworkThroughput(latest.network.uploadMbps, latest.network.uploadKBps)
                  : '—'}
              </span>
              <Tooltip delayDuration={180}>
                <TooltipTrigger asChild>
                  <span className="max-w-[130px] truncate text-right">
                    {latest?.network.interfaceName || 'Adaptador'}
                  </span>
                </TooltipTrigger>
                {latest?.network.interfaceName && (
                  <TooltipContent side="top">{latest.network.interfaceName}</TooltipContent>
                )}
              </Tooltip>
            </div>
          </div>
        </div>
      </div>

      {/* Seção Dinâmica: Unidades de Armazenamento (1 card por disco interno ou USB) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[11px] font-semibold tracking-[0.12em] text-[#7a8599] uppercase">
            Unidades de Armazenamento
          </h2>

          {!isLoadingTelemetry && volumes.length > 0 && (
            <span className="text-[11px] text-muted-foreground">
              {volumes.length === 1 ? '1 unidade detectada' : `${volumes.length} unidades detectadas`}
              {usbVolumeCount > 0
                ? ` • ${usbVolumeCount} USB ${usbVolumeCount === 1 ? 'conectado' : 'conectados'}`
                : ''}{' '}
              • Clique para abrir no Explorador
            </span>
          )}
        </div>

        {isLoadingTelemetry ? (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <div className="gm-glass h-36 rounded-2xl p-5">
              <div className="gm-shimmer h-full w-full rounded-xl" />
            </div>
            <div className="gm-glass h-36 rounded-2xl p-5">
              <div className="gm-shimmer h-full w-full rounded-xl" />
            </div>
          </div>
        ) : (
          <div className={cn('grid gap-3.5', storageGridClass)}>
            {volumes.map((vol) => (
              <StorageVolumeCard
                key={vol.mount}
                volume={vol}
                onOpenExplorer={handleOpenVolume}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
