import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'
import { useAnimatedNumber } from '@/hooks/use-animated-number'
import { cn } from '@/lib/utils'

export function StatCard({
  label,
  value,
  format = (n) => Math.round(n).toLocaleString(),
  icon: Icon,
  hint,
  tone = 'default',
  children,
}: {
  label: string
  value: number
  format?: (n: number) => string
  icon: LucideIcon
  hint?: ReactNode
  tone?: 'default' | 'success' | 'danger' | 'primary'
  children?: ReactNode
}) {
  const animated = useAnimatedNumber(value)
  return (
    <Card className="surface-lift group relative gap-0 overflow-hidden p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
          <p
            className={cn(
              'mt-1.5 font-display text-[32px] leading-none font-medium tracking-[-0.03em] tabular',
              tone === 'danger' && value > 0 && 'text-destructive',
              tone === 'success' && 'text-success',
              tone === 'primary' && 'text-primary',
            )}
          >
            {format(animated)}
          </p>
        </div>
        {/* The icon sits in a tinted well the colour of the stat's meaning. */}
        <div
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-2xl bg-secondary text-muted-foreground transition-transform duration-150 ease-out',
            'motion-safe:group-hover:scale-105',
            tone === 'primary' && 'bg-info-soft text-info',
            tone === 'danger' && value > 0 && 'bg-destructive/10 text-destructive',
            tone === 'success' && 'bg-success-soft text-success',
          )}
        >
          <Icon className="size-[18px]" strokeWidth={1.9} />
        </div>
      </div>
      {hint && <div className="mt-3 text-xs text-muted-foreground">{hint}</div>}
      {children}
    </Card>
  )
}
