import * as React from 'react'
import {
  Area,
  AreaChart,
  ResponsiveContainer
} from 'recharts'
import { cn } from '@/lib/utils'

/**
 * Linha de base neutra (zero valores simulados) mantendo o motor Recharts
 * integrado ao card para futura telemetria real em tempo real.
 */
const NEUTRAL_BASELINE = [
  { t: 0, v: 0 },
  { t: 1, v: 0 },
  { t: 2, v: 0 },
  { t: 3, v: 0 },
  { t: 4, v: 0 },
  { t: 5, v: 0 },
  { t: 6, v: 0 },
  { t: 7, v: 0 }
]

interface TelemetryChartCanvasProps {
  tone?: 'blue' | 'emerald'
  heightClassName?: string
  showWaitingLabel?: boolean
}

export function TelemetryChartCanvas({
  tone = 'blue',
  heightClassName = 'h-16',
  showWaitingLabel = false
}: TelemetryChartCanvasProps): React.JSX.Element {
  const strokeColor = tone === 'emerald' ? '#22c55e' : '#3b82f6'
  const gradientId = `gmSparkGrad-${tone}`

  return (
    <div className={cn('relative w-full overflow-hidden', heightClassName)}>
      <div className="h-full w-full opacity-65">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={NEUTRAL_BASELINE} margin={{ top: 6, right: 0, left: 0, bottom: 2 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity={0.22} />
                <stop offset="100%" stopColor={strokeColor} stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <Area
              type="monotone"
              dataKey="v"
              stroke={strokeColor}
              strokeWidth={1.75}
              strokeOpacity={0.45}
              fill={`url(#${gradientId})`}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Linha guia sutil na base quando não há dados coletados */}
      <div
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-2 h-[1.5px] rounded-full',
          tone === 'emerald'
            ? 'bg-gradient-to-r from-emerald-500/20 via-emerald-400/45 to-emerald-500/20'
            : 'bg-gradient-to-r from-cobalt-500/20 via-cobalt-400/50 to-cobalt-500/20'
        )}
      />

      {showWaitingLabel && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="rounded-full border border-white/[0.06] bg-[#101318]/90 px-3 py-1 text-[11px] text-muted-foreground">
            Aguardando leitura de sensores
          </span>
        </div>
      )}
    </div>
  )
}
