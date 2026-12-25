import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { createContext, use } from 'react'
import { count } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { change } from './lib'

/** False when the previous window is empty: then every change would only say "new". */
export const Comparable = createContext(true)

/**
 * Change against the previous window. `points` compares two ratios (0..1) in percentage points,
 * otherwise it is the relative change. It stays quiet: only a clear move in the `watch` direction
 * (the one that is bad news) is coloured.
 */
export function Delta({ cur, prev, watch, points, className }: { cur: number; prev: number; watch?: 'up' | 'down'; points?: boolean; className?: string }) {
  const { t } = useI18n()
  const base = cn('inline-flex items-baseline gap-0.5 text-xs font-medium whitespace-nowrap text-muted-foreground tabular', className)
  if (!use(Comparable) || (!cur && !prev)) return null
  const v = points ? cur - prev : change(cur, prev)
  if (v === null) return <span className={base}>{t('analytics.delta.new')}</span>

  const flat = Math.abs(v) < (points ? 0.0005 : 0.005)
  if (flat) {
    return (
      <span className={base}>
        <Minus className="size-3.5 self-center" aria-hidden />
        {t('analytics.delta.flat')}
      </span>
    )
  }
  const up = v > 0
  const size = Math.abs(v * 100)
  const text = points ? `${size.toFixed(1)} pp` : `${size >= 100 ? count(Math.round(size)) : size.toFixed(1)}%`
  const notable = watch === (up ? 'up' : 'down') && Math.abs(v) >= (points ? 0.01 : 0.1)
  const Icon = up ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cn(base, notable && 'text-warning')}>
      <Icon className="size-3.5 self-center" aria-hidden />
      <span aria-hidden>{text}</span>
      <span className="sr-only">{t(up ? 'analytics.delta.up' : 'analytics.delta.down', { v: text })}</span>
    </span>
  )
}
