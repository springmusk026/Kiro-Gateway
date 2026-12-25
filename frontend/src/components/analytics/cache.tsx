import { Info } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useAnimatedNumber } from '@/hooks/use-animated-number'
import { compact, fixed, usd } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { kiroCost } from '@/lib/pricing'
import type { AnalyticsCacheRow, AnalyticsReport } from '@/lib/types'
import { cn } from '@/lib/utils'

function Block({
  label,
  value,
  hint,
  tone,
  className,
}: {
  label: string
  value: string
  hint?: string
  tone?: 'success'
  className?: string
}) {
  return (
    <div className={cn('min-w-0 bg-card px-4 py-3.5 sm:px-5', className)}>
      <p className="truncate text-[13px] font-medium text-muted-foreground">{label}</p>
      <p
        className={cn(
          'mt-1 truncate text-xl font-semibold tracking-tight tabular sm:text-2xl',
          tone === 'success' && 'text-success',
        )}
      >
        {value}
      </p>
      {hint && <div className="mt-1 truncate text-xs text-muted-foreground tabular">{hint}</div>}
    </div>
  )
}

/** Credits as a plain number: whole above 100, two decimals below. */
function credits(n: number): string {
  return fixed(n, n >= 100 ? 0 : 2)
}

/**
 * What Kiro's server-side prompt cache saved, per model, measured from the
 * credits each request reports (the server's cacheEfficiency rows).
 *
 * Every figure is an outcome Kiro billed, not a prediction. The headline
 * numbers cover the models listed, weighted by their requests; a model with
 * no visible price gap contributes no saving and no hits.
 */
export function CacheStrip({ report }: { report: AnalyticsReport }) {
  const { t } = useI18n()
  const rows = report.cacheEfficiency ?? []
  const price = report.creditPriceUsd

  // Only models where the cache had a visible effect contribute.
  const active = rows.filter((r) => r.savingsShare > 0 && r.creditsAtP90 > 0)
  const saved = active.reduce((sum, r) => sum + r.cachedCredits, 0)
  const full = active.reduce((sum, r) => sum + r.fullPriceCredits, 0)
  const hits = active.reduce((sum, r) => sum + r.cachedRequests, 0)
  const requests = active.reduce((sum, r) => sum + r.requests, 0)
  // Weighted by requests, so a busy model decides more than a quiet one.
  const share =
    requests > 0 ? active.reduce((sum, r) => sum + r.savingsShare * r.requests, 0) / requests : 0
  const coldPrice =
    requests > 0 ? active.reduce((sum, r) => sum + r.creditsAtP90 * r.requests, 0) / requests : 0
  const savedUsd = useAnimatedNumber(kiroCost(saved, price))

  // The largest cold price sets the scale every model's bar is drawn against.
  const maxCold = Math.max(0, ...rows.map((r) => r.creditsAtP90))

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-3">
        <Block
          label={t('pricing.cache.savings')}
          value={active.length ? credits(saved) : '—'}
          hint={full > 0 ? t('pricing.cache.savingsHint', { full: credits(full) }) : undefined}
          tone={active.length ? 'success' : undefined}
        />
        <Block
          label={t('pricing.cache.share')}
          value={active.length ? Math.round(share * 100) + '%' : '—'}
          hint={active.length ? t('pricing.cache.shareHint', { cold: credits(coldPrice) }) : undefined}
        />
        <Block
          label={t('pricing.cache.hits')}
          value={active.length ? compact(hits) : '—'}
          hint={
            active.length && requests > 0
              ? t('pricing.cache.hitsHint', {
                  pct: Math.round((hits / requests) * 100) + '%',
                  n: compact(requests),
                })
              : undefined
          }
          className="col-span-2 sm:col-span-1"
        />
      </div>

      <div className="border-t">
        {rows.length === 0 ? (
          <p className="px-4 py-4 text-sm text-muted-foreground sm:px-5">{t('pricing.cache.empty')}</p>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((r) => (
              <CacheRow key={r.model} row={r} maxCold={maxCold} />
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-4 py-2 text-xs text-muted-foreground sm:px-5">
        <span className="flex min-w-0 items-center gap-1.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={t('pricing.cache.note')}
              >
                <Info className="size-3.5" aria-hidden />
              </button>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              {t('pricing.cache.note')}
              <br />
              <br />
              {t('pricing.cache.noteTokens')}
            </TooltipContent>
          </Tooltip>
          <span className="min-w-0">{t('pricing.cache.subtitle')}</span>
        </span>
        {active.length > 0 && saved > 0 && (
          <span className="ml-auto shrink-0 tabular">{usd(savedUsd)}</span>
        )}
      </div>
    </Card>
  )
}

/** One model: its cached and cold prices, and how many of its requests hit. */
function CacheRow({ row, maxCold }: { row: AnalyticsCacheRow; maxCold: number }) {
  const { t } = useI18n()
  const scale = (v: number) => (maxCold > 0 ? Math.max(1, (v / maxCold) * 100) : 0)
  const effective = row.savingsShare > 0
  const hitPct = row.requests > 0 ? Math.round((row.cachedRequests / row.requests) * 100) : 0

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2.5 sm:px-5">
      <span className="min-w-0 flex-1 basis-40 truncate font-medium" title={row.model}>
        {row.model}
      </span>

      <span className="order-3 w-full min-w-0 basis-full sm:order-2 sm:w-auto sm:flex-1 sm:basis-40">
        {/* Two bars on one scale: the cached price against the cold one. */}
        <span className="flex items-center gap-2">
          <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <span className="block h-full rounded-full bg-success" style={{ width: scale(row.creditsAtP10) + '%' }} />
          </span>
          <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <span
              className={cn('block h-full rounded-full', effective ? 'bg-primary/70' : 'bg-muted-foreground/40')}
              style={{ width: scale(row.creditsAtP90) + '%' }}
            />
          </span>
        </span>
      </span>

      <span className="order-2 flex shrink-0 basis-full flex-wrap items-baseline gap-x-3 gap-y-0.5 text-xs tabular text-muted-foreground sm:order-3 sm:basis-auto sm:justify-end">
        <span className={cn(effective ? 'text-success' : undefined)}>
          {t('pricing.cache.row.cached', { v: credits(row.creditsAtP10) })}
        </span>
        <span>{t('pricing.cache.row.cold', { v: credits(row.creditsAtP90) })}</span>
        <span>
          {effective ? hitPct + '% · ' + compact(row.cachedRequests) : '—'} / {compact(row.requests)}
        </span>
      </span>
    </li>
  )
}
