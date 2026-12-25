import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/*
 * Composition primitives. A page is built from a few of these at different
 * strengths, not from one repeated card:
 *
 *   Figure    one important number: a quiet label, a large value, a small unit
 *   SpecGrid  many small facts: label above value, no boxes
 *   Tile      a group set apart by tone alone (no border, no shadow)
 *   RuleList  rows separated by hairlines, label left and value right
 *   Meter     how much of a limit is used
 */

const TONES = {
  default: '',
  muted: 'text-muted-foreground',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-destructive',
  primary: 'text-primary',
} as const
export type Tone = keyof typeof TONES

const FIGURE_SIZE = {
  sm: 'text-xl tracking-[-0.02em]',
  md: 'text-[28px] tracking-[-0.03em]',
  lg: 'text-[34px] tracking-[-0.035em] sm:text-[40px]',
} as const

export function Figure({
  label,
  value,
  unit,
  prefix,
  hint,
  aside,
  size = 'md',
  tone = 'default',
  className,
}: {
  label: ReactNode
  value: ReactNode
  /** Small text after the value ("/ 10,000", "per request"). */
  unit?: ReactNode
  prefix?: ReactNode
  hint?: ReactNode
  /** Beside the value: a change against the previous window. */
  aside?: ReactNode
  size?: keyof typeof FIGURE_SIZE
  tone?: Tone
  className?: string
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <div className="text-[13px] text-muted-foreground">{label}</div>
      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        {prefix && <span className="text-sm font-medium">{prefix}</span>}
        <span className={cn('font-display leading-none font-medium tabular', FIGURE_SIZE[size], TONES[tone])}>{value}</span>
        {unit && <span className="text-[13px] text-muted-foreground tabular">{unit}</span>}
        {aside}
      </div>
      {hint && <div className="mt-2 text-xs leading-relaxed text-muted-foreground">{hint}</div>}
    </div>
  )
}

export function SpecGrid({ className, children }: { className?: string; children: ReactNode }) {
  return <dl className={cn('grid grid-cols-2 gap-x-6 gap-y-4', className)}>{children}</dl>
}

/** One fact in a SpecGrid. */
export function Spec({ label, children, tone = 'default', className }: { label: ReactNode; children: ReactNode; tone?: Tone; className?: string }) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn('mt-1 truncate text-sm font-medium tabular', TONES[tone])}>{children}</dd>
    </div>
  )
}

export function Tile({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="tile" className={cn('rounded-2xl bg-tile p-5', className)} {...props} />
}

export function RuleList({ className, children }: { className?: string; children: ReactNode }) {
  return <dl className={cn('divide-y divide-border border-y border-border', className)}>{children}</dl>
}

/** One row of a RuleList. */
export function RuleRow({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-6 py-3 text-sm', className)}>
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate text-right font-medium tabular">{children}</dd>
    </div>
  )
}

/**
 * The bar of a limit. `value` is the percentage used; it turns amber at 80% and
 * red at 95%, matching the alerts. Beside a number that says what is left, pass
 * `remaining` so that the bar shows the same thing and shrinks with it.
 */
export function Meter({
  value,
  label,
  tone,
  remaining,
  className,
}: {
  value: number
  label: string
  tone?: 'auto' | 'primary' | 'success'
  remaining?: boolean
  className?: string
}) {
  const pct = Math.max(0, Math.min(100, value))
  const shown = remaining ? 100 - pct : pct
  const fill =
    tone === 'success' ? 'bg-success-fill' : tone === 'primary' || pct < 80 ? 'bg-primary' : pct < 95 ? 'bg-warning-fill' : 'bg-destructive'
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(shown)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('h-1.5 overflow-hidden rounded-full bg-tile-strong', className)}
    >
      <div className={cn('h-full rounded-full transition-transform duration-500 ease-out', fill)} style={{ transform: `translateX(${shown - 100}%)` }} />
    </div>
  )
}

const DOTS = {
  success: 'bg-success-fill',
  warning: 'bg-warning-fill',
  danger: 'bg-destructive',
  muted: 'bg-stone-400',
  info: 'bg-primary',
} as const

/** A state in words with a coloured dot: the default way to show status in rows. */
export function StatusText({ tone, live, children, className }: { tone: keyof typeof DOTS; live?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-sm font-medium whitespace-nowrap', className)}>
      <span aria-hidden className={cn('size-2 shrink-0 rounded-full', DOTS[tone], live && 'animate-pulse-ring text-success-fill')} />
      {children}
    </span>
  )
}

/** Title row of a page section that is not in a card. */
export function SectionTitle({ title, description, actions, className }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-x-6 gap-y-3', className)}>
      <div className="min-w-0">
        <h2 className="font-display text-xl leading-tight font-medium tracking-[-0.02em]">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
