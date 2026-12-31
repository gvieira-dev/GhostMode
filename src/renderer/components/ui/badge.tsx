import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors',
  {
    variants: {
      variant: {
        default:
          'border-cobalt-500/25 bg-cobalt-500/10 text-cobalt-300',
        secondary:
          'border-white/[0.07] bg-white/[0.04] text-muted-foreground',
        outline:
          'border-white/[0.08] bg-transparent text-muted-foreground',
        emerald:
          'border-emerald-500/25 bg-emerald-500/10 text-emerald-400',
        amber:
          'border-amber-500/25 bg-amber-500/10 text-amber-300'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps): React.JSX.Element {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />
}
