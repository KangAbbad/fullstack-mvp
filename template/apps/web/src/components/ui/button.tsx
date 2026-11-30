import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { LoaderCircleIcon } from 'lucide-react'
import type { ButtonHTMLAttributes, Ref } from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-medium tracking-[-0.01em] whitespace-nowrap transition-[background-color,box-shadow,transform,border-color,color] duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      variant: {
        default:
          'border border-[#6bb83d] bg-primary bg-gradient-to-b from-[#b3f08a] to-[#8fd95f] text-primary-foreground shadow-[0_1px_2px_rgba(22,51,0,0.12),inset_0_1px_0_rgba(255,255,255,0.45),inset_0_-1.5px_0_rgba(22,51,0,0.16)] hover:from-[#bff49c] hover:to-[#9be36b] active:translate-y-px active:shadow-[inset_0_1px_2px_rgba(22,51,0,0.2)] dark:border-[#78c845]',
        secondary:
          'border border-[#b7dba0] bg-secondary bg-gradient-to-b from-[#ebf9e2] to-[#d6efc6] text-secondary-foreground shadow-[0_1px_2px_rgba(22,51,0,0.06),inset_0_1px_0_rgba(255,255,255,0.7),inset_0_-1.5px_0_rgba(22,51,0,0.08)] hover:from-[#f0fbe9] hover:to-[#cde9bb] active:translate-y-px active:shadow-[inset_0_1px_2px_rgba(22,51,0,0.12)] dark:border-[#355c1d] dark:from-[#264215] dark:to-[#1c320f] dark:text-secondary-foreground dark:shadow-[0_1px_2px_rgba(0,0,0,0.25),inset_0_1px_0_rgba(255,255,255,0.08),inset_0_-1.5px_0_rgba(0,0,0,0.3)]',
        outline:
          'border border-input bg-card bg-gradient-to-b from-white to-[#f6f7f5] text-foreground shadow-[0_1px_2px_rgba(14,15,12,0.06),inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-1.5px_0_rgba(14,15,12,0.06)] hover:border-foreground/30 hover:from-[#fafbf9] hover:to-[#eff1ed] active:translate-y-px active:shadow-[inset_0_1px_2px_rgba(14,15,12,0.1)] dark:from-[#1d2318] dark:to-[#151a11] dark:shadow-[0_1px_2px_rgba(0,0,0,0.25),inset_0_1px_0_rgba(255,255,255,0.06),inset_0_-1.5px_0_rgba(0,0,0,0.3)] dark:hover:from-[#22291c] dark:hover:to-[#191f14]',
        ghost:
          'text-foreground hover:bg-(--wise-hover) active:bg-[#c5edab]/40 dark:hover:bg-[#1f2b17]',
        destructive:
          'border border-[#d62433] bg-destructive bg-gradient-to-b from-[#ff4d58] to-[#f23544] text-destructive-foreground shadow-[0_1px_2px_rgba(208,50,56,0.2),inset_0_1px_0_rgba(255,255,255,0.35),inset_0_-2px_0_rgba(0,0,0,0.16)] hover:from-[#ff5c66] hover:to-[#e62938] active:translate-y-px active:shadow-[inset_0_1px_2px_rgba(0,0,0,0.22)]',
      },
      size: {
        default: 'h-11 px-5 py-2.5',
        sm: 'h-9 px-4 text-sm',
        lg: 'h-12 px-6 text-base',
        icon: 'size-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    loading?: boolean
    ref?: Ref<HTMLButtonElement>
  }

export function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  disabled,
  children,
  ref,
  ...props
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading)

  if (asChild) {
    return (
      <Slot
        className={cn(buttonVariants({ variant, size }), className)}
        aria-busy={loading || undefined}
        {...props}
      >
        {children}
      </Slot>
    )
  }

  const loadingIndicator = loading ? (
    <LoaderCircleIcon className="size-4 animate-spin" aria-hidden="true" />
  ) : null

  return (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      {...props}
    >
      {loadingIndicator}
      {children}
    </button>
  )
}

export { buttonVariants }
