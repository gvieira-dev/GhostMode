import * as React from 'react'
import { cn } from '@/lib/utils'

interface GhostLogoProps {
  className?: string
  iconClassName?: string
  size?: 'sm' | 'md' | 'lg'
  showBadge?: boolean
}

const SIZE_MAP = {
  sm: { box: 'h-8 w-8 rounded-xl', svg: 'h-4 w-4' },
  md: { box: 'h-9 w-9 rounded-xl', svg: 'h-5 w-5' },
  lg: { box: 'h-12 w-12 rounded-2xl', svg: 'h-6 w-6' }
} as const

/**
 * Símbolo oficial do GhostMode — Fantasma minimalista em acabamento prateado/branco puro.
 */
export function GhostMark({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('text-white', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ghostCleanGrad" x1="16" y1="3.5" x2="16" y2="28.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="70%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
      </defs>
      <path
        d="M16 3.5C10.201 3.5 5.5 8.201 5.5 14V25.9C5.5 26.86 6.62 27.38 7.36 26.76L9.75 24.75C10.33 24.26 11.18 24.28 11.74 24.79L14.62 27.42C15.4 28.13 16.6 28.13 17.38 27.42L20.26 24.79C20.82 24.28 21.67 24.26 22.25 24.75L24.64 26.76C25.38 27.38 26.5 26.86 26.5 25.9V14C26.5 8.201 21.799 3.5 16 3.5Z"
        fill="url(#ghostCleanGrad)"
      />
      <rect x="11.25" y="12.2" width="2.7" height="4.2" rx="1.35" fill="#0C0E12" />
      <rect x="18.05" y="12.2" width="2.7" height="4.2" rx="1.35" fill="#0C0E12" />
    </svg>
  )
}

export function GhostLogo({
  className,
  iconClassName,
  size = 'md',
  showBadge = true
}: GhostLogoProps): React.JSX.Element {
  const dimensions = SIZE_MAP[size]

  if (!showBadge) {
    return (
      <div className={cn('inline-flex items-center justify-center', className)}>
        <GhostMark className={cn(dimensions.svg, iconClassName)} />
      </div>
    )
  }

  return (
    <div
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center border border-white/[0.08] bg-[#161a21] shadow-sm',
        dimensions.box,
        className
      )}
    >
      <GhostMark className={cn(dimensions.svg, iconClassName)} />
    </div>
  )
}
