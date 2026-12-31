import * as React from 'react'
import ghostIntroLogo from '@/assets/ghost-intro-logo.png'
import { useSystemTelemetry } from '@/hooks/use-system-telemetry'
import { cn } from '@/lib/utils'

const MIN_INTRO_DURATION_MS = 1750
const MAX_INTRO_WAIT_MS = 4500
const EXIT_FADE_MS = 500

interface StartupSplashProps {
  onFinished?: () => void
}

export function StartupSplash({ onFinished }: StartupSplashProps): React.JSX.Element | null {
  const { isLoadingSpecs, isLoadingTelemetry } = useSystemTelemetry()
  const [exiting, setExiting] = React.useState(false)
  const [unmounted, setUnmounted] = React.useState(false)

  const barRef = React.useRef<HTMLDivElement | null>(null)
  const readyRef = React.useRef({ specs: false, telemetry: false })
  const onFinishedRef = React.useRef(onFinished)

  React.useEffect(() => {
    onFinishedRef.current = onFinished
  }, [onFinished])

  React.useEffect(() => {
    readyRef.current = {
      specs: !isLoadingSpecs,
      telemetry: !isLoadingTelemetry
    }
  }, [isLoadingSpecs, isLoadingTelemetry])

  React.useEffect(() => {
    let rafId = 0
    let exitTimer: ReturnType<typeof setTimeout> | null = null
    let finishTriggered = false

    const bootStart = performance.now()
    let prevTime = bootStart
    let progress = 0.04

    const tick = (now: number): void => {
      const dt = Math.min(0.064, (now - prevTime) / 1000)
      prevTime = now

      const elapsed = now - bootStart
      const { specs, telemetry } = readyRef.current
      const minElapsedReached = elapsed >= MIN_INTRO_DURATION_MS
      const forceReady = elapsed >= MAX_INTRO_WAIT_MS
      const systemReady = (specs && telemetry && minElapsedReached) || forceReady

      let target = 0.72
      if (systemReady) {
        target = 1.0
      } else if (specs || telemetry) {
        target = 0.88
      } else {
        // Curva exponencial orgânica resiliente a pausas iniciais de janela
        target = 0.76 * (1 - Math.exp(-elapsed / 900))
      }

      const speed = systemReady ? 9.5 : 5.2
      progress = Math.max(progress, 0.05)
      progress += (target - progress) * (1 - Math.exp(-speed * dt))

      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${Math.min(1, progress).toFixed(4)})`
      }

      if (systemReady && progress >= 0.992 && !finishTriggered) {
        finishTriggered = true
        if (barRef.current) {
          barRef.current.style.transform = 'scaleX(1)'
        }
        setExiting(true)
        exitTimer = setTimeout(() => {
          setUnmounted(true)
          onFinishedRef.current?.()
        }, EXIT_FADE_MS)
        return
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      if (exitTimer) clearTimeout(exitTimer)
    }
  }, [])

  if (unmounted) {
    return null
  }

  return (
    <div
      aria-label="Inicializando GhostMode"
      className={cn(
        'app-drag-region fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#080a0d] transition-all duration-500 ease-out',
        exiting ? 'pointer-events-none scale-[1.015] opacity-0' : 'scale-100 opacity-100'
      )}
    >
      {/* Luz ambiente radial discreta atrás do fantasma para destacar o contorno prateado */}
      <div
        className="pointer-events-none absolute h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(37,99,235,0.16)_0%,rgba(59,130,246,0.05)_42%,transparent_70%)]"
        aria-hidden="true"
      />

      <div className="relative flex flex-col items-center">
        {/* Logo flutuante acelerada por GPU */}
        <img
          src={ghostIntroLogo}
          alt="GhostMode"
          draggable={false}
          className="gm-animate-intro-float h-44 w-auto select-none object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.65)]"
        />

        {/* Sombra difusa no plano inferior sincronizada inversamente com a flutuação */}
        <div
          className="gm-animate-intro-shadow mt-4 h-2 w-28 rounded-full bg-black/75 blur-[5px]"
          aria-hidden="true"
        />

        {/* Barra de carregamento minimalista e ultrafluida (scaleX na GPU, zero reflow) */}
        <div className="mt-8 h-1 w-60 overflow-hidden rounded-full bg-white/[0.07]">
          <div
            ref={barRef}
            style={{ transform: 'scaleX(0.04)' }}
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#2563eb] via-[#3b82f6] to-[#93c5fd] shadow-[0_0_12px_rgba(59,130,246,0.6)] will-change-transform"
          />
        </div>
      </div>
    </div>
  )
}
