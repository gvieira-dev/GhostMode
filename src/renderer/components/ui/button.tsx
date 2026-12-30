import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-xs font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:size-3.5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-[#2563eb] text-white shadow-[0_4px_16px_-4px_rgba(37,99,235,0.55)] hover:bg-[#3b82f6]',
        secondary:
          'border border-white/[0.07] bg-[#1a1e26] text-foreground/90 hover:border-white/[0.14] hover:bg-[#202530]',
        outline:
          'border border-white/[0.08] bg-transparent text-muted-foreground hover:border-white/[0.16] hover:text-foreground',
        ghost:
          'rounded-lg text-muted-foreground hover:bg-white/[0.05] hover:text-foreground',
        subtle:
          'border border-cobalt-500/25 bg-cobalt-500/10 text-cobalt-300 hover:bg-cobalt-500/18'
      },
      size: {
        default: 'h-8 px-4 py-1.5',
        sm: 'h-7 px-3 text-[11px]',
        lg: 'h-9 px-5 text-xs font-semibold',
        icon: 'h-8 w-8 rounded-lg'
      }
    },
    defaultVariants: {
      variant: 'default',
      size: 'default'
    }
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'
