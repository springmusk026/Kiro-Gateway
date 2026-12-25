import type { ReactNode } from 'react'
import { Spec, SpecGrid } from '@/components/app/figure'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { compact, fixed, usd } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { kiroCost } from '@/lib/pricing'
import type { AnalyticsCacheRow, AnalyticsReport } from '@/lib/types'
import { InfoTip } from './info-tip'

/** Credits as a plain number: whole above 100, two decimals below. */
const credits = (n: number) => (n >= 100 ? Math.round(n).toLocaleString() : fixed(n, 2))
const wholePct = (r: number) => Math.round(r * 100) + '%'

const COLD = 'color-mix(in oklab, var(--chart-1) 24%, var(--card))'
const GRID = 'sm:grid sm:grid-cols-[minmax(0,1fr)_4.25rem_5.75rem_3.75rem_7.5rem] sm:items-center sm:gap-x-3'

/**
 * What Kiro's server-side prompt cache saved, per model, measured from the
 * credits each request reports (the server's cacheEfficiency rows).
 *
 * Every figure is an outcome Kiro billed, not a prediction. The headline
 * numbers cover the models listed, weighted by their requests; a model with
 * no visible price gap contributes no saving and no hits.
 */
export function CacheCard({ report }: { report: AnalyticsReport }) {
  const { t } = useI18n()
  const rows = report.cacheEfficiency ?? []

  // Only models where the cache had a visible effect contribute.
  const active = rows.filter((r) => r.savingsShare > 0 && r.creditsAtP90 > 0)
  const sum = (f: (r: AnalyticsCacheRow) => number) => active.reduce((n, r) => n + f(r), 0)
  const saved = sum((r) => r.cachedCredits)
  const full = sum((r) => r.fullPriceCredits)
  const hits = sum((r) => r.cachedRequests)
  const requests = sum((r) => r.requests)
  // Weighted by requests, so a busy model decides more than a quiet one.
  const share = requests > 0 ? sum((r) => r.savingsShare * r.requests) / requests : 0
  const cold = requests > 0 ? sum((r) => r.creditsAtP90 * r.requests) / requests : 0
  // The dearest cold request sets the scale for every model's bar.
  const maxCold = Math.max(0, ...rows.map((r) => r.creditsAtP90))

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-1">
          <h3>{t('pricing.cache.title')}</h3>
          <InfoTip label={t('pricing.cache.about')}>
            <p>{t('pricing.cache.note')}</p>
            <p>{t('pricing.cache.noteTokens')}</p>
          </InfoTip>
        </CardTitle>
        <CardDescription>{t('pricing.cache.subtitle')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('pricing.cache.empty')}</p>
        ) : (
          <>
            {active.length > 0 && (
              <SpecGrid className="sm:grid-cols-3">
                <Fact label={t('pricing.cache.savings')} hint={full > 0 && t('pricing.cache.savingsHint', { full: credits(full) })}>
                  {credits(saved)}
                  {saved > 0 && <span className="font-normal text-muted-foreground"> ({usd(kiroCost(saved, report.creditPriceUsd))})</span>}
                </Fact>
                <Fact label={t('pricing.cache.share')} hint={t('pricing.cache.shareHint', { cold: credits(cold) })}>
                  {wholePct(share)}
                </Fact>
                <Fact label={t('pricing.cache.hits')} hint={requests > 0 && t('pricing.cache.hitsHint', { pct: wholePct(hits / requests), n: compact(requests) })}>
                  {compact(hits)}
                </Fact>
              </SpecGrid>
            )}
            <div role="table" aria-label={t('pricing.cache.compare')}>
              {/* The column headings carry the swatches, so they are the legend too. */}
              <div role="row" className={`hidden border-b pb-2 text-xs text-muted-foreground ${GRID}`}>
                <span role="columnheader">{t('pricing.cache.compare')}</span>
                <span role="columnheader" className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                  <Swatch color="var(--chart-1)" />
                  {t('pricing.cache.cached')}
                </span>
                <span role="columnheader" className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                  <Swatch color={COLD} />
                  {t('pricing.cache.cold')}
                </span>
                <span role="columnheader" className="text-right">
                  {t('pricing.cache.cheaper')}
                </span>
                <span role="columnheader" className="text-right">
                  {t('pricing.cache.hits')}
                </span>
              </div>
              {rows.map((r) => (
                <CacheRow key={r.model} row={r} maxCold={maxCold} />
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}

const Swatch = ({ color }: { color: string }) => <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: color }} aria-hidden />

function Fact({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <Spec label={label}>
      <span className="font-display text-xl tracking-[-0.02em]">{children}</span>
      {hint && <span className="mt-0.5 block text-xs font-normal whitespace-normal text-muted-foreground">{hint}</span>}
    </Spec>
  )
}

/** One model: the price of a cached request drawn inside the price of a cold one, all models on one scale. */
function CacheRow({ row, maxCold }: { row: AnalyticsCacheRow; maxCold: number }) {
  const { t } = useI18n()
  const width = (v: number) => (maxCold > 0 ? Math.max(1, (v / maxCold) * 100) : 0) + '%'
  const effective = row.savingsShare > 0
  const cell = 'max-sm:inline-flex max-sm:items-center max-sm:gap-1 sm:text-right'
  const name = (text: string, color?: string) => (
    <span className="inline-flex items-center gap-1 text-muted-foreground sm:sr-only">
      {color && <Swatch color={color} />}
      {text}
    </span>
  )
  return (
    <div role="row" className={`border-b py-3 text-[13px] tabular last:border-0 last:pb-0 ${GRID}`}>
      <span role="rowheader" className="block min-w-0">
        <span className="block truncate font-mono" title={row.model}>
          {row.model}
        </span>
        <span className="relative mt-2 mb-2.5 block h-2 sm:mb-0.5" aria-hidden>
          <span className="absolute inset-y-0 left-0 rounded-[3px]" style={{ width: width(row.creditsAtP90), background: effective ? COLD : 'var(--tile-strong)' }} />
          {effective && <span className="absolute inset-y-0 left-0 rounded-[3px] bg-chart-1" style={{ width: width(row.creditsAtP10) }} />}
        </span>
      </span>
      <span className="contents max-sm:flex max-sm:flex-wrap max-sm:gap-x-4 max-sm:gap-y-1" role="presentation">
        <span role="cell" className={`${cell} font-medium`}>
          {name(t('pricing.cache.cached'), 'var(--chart-1)')} {credits(row.creditsAtP10)}
        </span>
        <span role="cell" className={cell}>
          {name(t('pricing.cache.cold'), COLD)} {credits(row.creditsAtP90)}
        </span>
        <span role="cell" className={cell}>
          {name(t('pricing.cache.cheaper'))} {effective ? wholePct(row.savingsShare) : '—'}
        </span>
        <span role="cell" className={cell}>
          {name(t('pricing.cache.hits'))} {effective ? compact(row.cachedRequests) : '—'}
          <span className="text-muted-foreground">
            {' / '}
            {compact(row.requests)}
            {effective && row.requests > 0 && ` (${wholePct(row.cachedRequests / row.requests)})`}
          </span>
        </span>
      </span>
    </div>
  )
}
