import * as React from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SectionPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string
  subtitle?: string
  icon?: React.ReactNode
  action?: React.ReactNode
  noPadding?: boolean
  surface?: 'glass' | 'solid' | 'subtle'
}

const SURFACE_CLASSES = {
  glass: 'gm-glass',
  solid: 'gm-surface-solid',
  subtle: 'gm-glass-subtle'
} as const

export function SectionPanel({
  title,
  subtitle,
  icon,
  action,
  noPadding = false,
  surface = 'glass',
  className,
  children,
  ...props
}: SectionPanelProps): React.JSX.Element {
  return (
    <section
      className={cn(SURFACE_CLASSES[surface], 'rounded-2xl', className)}
      {...props}
    >
      {(title || subtitle || action) && (
        <div className="flex items-center justify-between gap-4 px-6 pt-5 pb-1">
          <div className="min-w-0">
            {title && (
              <div className="flex items-center gap-2">
                {icon && <span className="text-muted-foreground">{icon}</span>}
                <h3 className="text-[13px] font-medium text-foreground/95">
                  {title}
                </h3>
              </div>
            )}
            {subtitle && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={cn(!noPadding && 'p-6', (title || subtitle || action) && !noPadding && 'pt-4')}>
        {children}
      </div>
    </section>
  )
}

interface ExpandableSectionProps {
  title: string
  subtitle?: string
  children: React.ReactNode
  defaultOpen?: boolean
}

export function ExpandableSection({
  title,
  subtitle,
  children,
  defaultOpen = false
}: ExpandableSectionProps): React.JSX.Element {
  const [open, setOpen] = React.useState(defaultOpen)

  return (
    <div className="gm-glass-subtle overflow-hidden rounded-2xl">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-white/[0.03]"
      >
        <div>
          <span className="text-[13px] font-medium text-foreground/90">{title}</span>
          {subtitle && (
            <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
          )}
        </div>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200',
            open && 'rotate-180'
          )}
        />
      </button>
      {open && (
        <div className="border-t border-white/[0.06] bg-[#0a0d12]/55 px-6 py-5 animate-fade-in">
          {children}
        </div>
      )}
    </div>
  )
}
