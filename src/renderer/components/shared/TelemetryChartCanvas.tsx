import * as React from 'react'
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  YAxis
} from 'recharts'
import type { ChartSeriesPoint } from '@/hooks/use-system-telemetry'
import { cn } from '@/lib/utils'

interface TelemetryChartCanvasProps {
  id?: string
  data?: readonly ChartSeriesPoint[]
  isLoading?: boolean
  tone?: 'blue' | 'emerald'
  domainMax?: number | 'auto'
  heightClassName?: string
  showWaitingLabel?: boolean
}

export function TelemetryChartCanvas({
  id = 'default',
  data = [],
  isLoading = false,
  tone = 'blue',
  domainMax = 100,
  heightClassName = 'h-16',
  showWaitingLabel = false
}: TelemetryChartCanvasProps): React.JSX.Element {
  const strokeColor = tone === 'emerald' ? '#22c55e' : '#3b82f6'
  const gradientId = `gmLiveGrad-${id}-${tone}`
  const hasData = !isLoading && data.length > 0

  return (
    <div className={cn('relative w-full overflow-hidden rounded-lg', heightClassName)}>
      {/* Estado neutro para módulos ainda em espera (ex.: página Memória RAM) */}
      {!isLoading && !hasData && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            className={cn(
              'absolute inset-x-0 bottom-2 h-[1.5px] rounded-full',
              tone === 'emerald'
                ? 'bg-gradient-to-r from-emerald-500/20 via-emerald-400/45 to-emerald-500/20'
                : 'bg-gradient-to-r from-cobalt-500/20 via-cobalt-400/50 to-cobalt-500/20'
            )}
          />
          {showWaitingLabel && (
            <span className="gm-well-solid rounded-full px-3 py-1 text-[11px] text-muted-foreground">
              Aguardando leitura de sensores
            </span>
          )}
        </div>
      )}
      {/* Estado de loading suave enquanto o coletor realiza a primeira leitura */}
      <div
        className={cn(
          'pointer-events-none absolute inset-0 flex flex-col justify-end rounded-lg transition-opacity duration-500',
          isLoading ? 'opacity-100' : 'opacity-0'
        )}
        aria-hidden={!isLoading}
      >
        <div className="gm-shimmer h-full w-full rounded-lg opacity-75" />
        <div
          className={cn(
            'absolute inset-x-0 bottom-2 h-[1.5px] animate-pulse rounded-full',
            tone === 'emerald'
              ? 'bg-gradient-to-r from-emerald-500/20 via-emerald-400/60 to-emerald-500/20'
              : 'bg-gradient-to-r from-cobalt-500/20 via-cobalt-400/60 to-cobalt-500/20'
          )}
        />
      </div>

      {/* Gráfico Recharts com transição fluida a cada novo ponto de 5s */}
      <div
        className={cn(
          'h-full w-full transition-opacity duration-500',
          hasData ? 'opacity-100' : 'opacity-0'
        )}
      >
        {hasData && (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={[...data]}
              margin={{ top: 6, right: 2, left: 2, bottom: 2 }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={strokeColor} stopOpacity={0.34} />
                  <stop offset="100%" stopColor={strokeColor} stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <YAxis
                hide
                domain={
                  domainMax === 'auto'
                    ? [0, (max: number) => Math.max(1, Math.ceil(max * 1.25))]
                    : [0, domainMax]
                }
              />
              <RechartsTooltip
                cursor={{ stroke: 'rgba(255,255,255,0.14)', strokeWidth: 1 }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null
                  const pt = payload[0]?.payload as ChartSeriesPoint | undefined
                  if (!pt) return null
                  return (
                    <div className="rounded-lg border border-white/[0.12] bg-[#10141d]/90 px-2 py-1 font-mono text-[10px] text-white shadow-lg backdrop-blur-md">
                      {pt.label}
                    </div>
                  )
                }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke={strokeColor}
                strokeWidth={1.85}
                fill={`url(#${gradientId})`}
                isAnimationActive={true}
                animationDuration={720}
                animationEasing="ease-in-out"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  )
}
