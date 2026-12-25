import { Meter } from '@/components/app/figure'
import { compact } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** Whole numbers, grouped the same way in every language, to match `compact` and `fmtCredits`. */
export const fmtCount = (n: number) => n.toLocaleString('en-US')

/** Whole credits from 1,000 up, so a value near its limit does not round onto it. */
export const fmtCredits = (n: number) => {
  if (n >= 10_000) return compact(n)
  if (n >= 1000) return fmtCount(Math.floor(n))
  return n.toFixed(Number.isInteger(n) ? 0 : n < 10 ? 2 : 1)
}

/** Used and limit over a bar, as a cell of the keys list. The label is visible while the list has no column headings. */
export function UsageMeter({ label, used, limit = 0, format }: { label: string; used: number; limit?: number; format: (n: number) => string }) {
  const { t } = useI18n()
  const pct = limit > 0 ? (100 * used) / limit : null
  return (
    <div className="min-w-0">
      <div className="mb-1 text-xs text-muted-foreground @4xl:sr-only">{label}</div>
      <div className="truncate text-sm tabular">
        <span className={cn('font-medium', pct != null && (pct >= 95 ? 'text-destructive' : pct >= 80 && 'text-warning'))}>{format(used)}</span>
        {limit > 0 && <span className="text-muted-foreground"> / {format(limit)}</span>}
      </div>
      {pct != null ? <Meter className="mt-2" value={pct} label={label} /> : <div className="mt-0.5 text-xs text-muted-foreground">{t('keys.unlimited')}</div>}
    </div>
  )
}
