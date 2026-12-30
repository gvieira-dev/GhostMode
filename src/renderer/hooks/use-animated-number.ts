import { useEffect, useRef, useState } from 'react'

/**
 * Interpola suavemente valores numéricos entre ciclos de telemetria (cubic-out)
 * evitando saltos bruscos nos indicadores do Dashboard.
 */
export function useAnimatedNumber(target: number | null, durationMs = 580): number | null {
  const [displayValue, setDisplayValue] = useState<number | null>(target)
  const currentRef = useRef<number | null>(target)

  useEffect(() => {
    if (target === null) {
      currentRef.current = null
      setDisplayValue(null)
      return
    }

    const startValue = currentRef.current ?? target
    if (Math.abs(target - startValue) < 0.001) {
      currentRef.current = target
      setDisplayValue(target)
      return
    }

    let rafId = 0
    const startTime = performance.now()

    const step = (now: number): void => {
      const elapsed = now - startTime
      const progress = Math.min(1, elapsed / durationMs)
      // Cubic ease-out
      const eased = 1 - (1 - progress) ** 3
      const nextVal = startValue + (target - startValue) * eased

      currentRef.current = nextVal
      setDisplayValue(nextVal)

      if (progress < 1) {
        rafId = requestAnimationFrame(step)
      } else {
        currentRef.current = target
        setDisplayValue(target)
      }
    }

    rafId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafId)
  }, [target, durationMs])

  return displayValue
}
