import { Tabs } from 'radix-ui'
import type { ReactNode } from 'react'
import { Figure, type Tone } from '@/components/app/figure'
import { Card } from '@/components/ui/card'
import { useAnimatedNumber } from '@/hooks/use-animated-number'
import { compact, count, usd } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { kiroCost, pricesLoaded } from '@/lib/pricing'
import type { AnalyticsReport, AnalyticsSummary } from '@/lib/types'
import { CostChart, FailuresChart, RequestsChart, TokensChart, type SeriesRow } from './charts'
import { Delta } from './delta'
import { isMetric, ratio, type AnalyticsMetric, type AnalyticsRange } from './lib'

/** Requests the client abandoned are neither successes nor failures; null when there is nothing else. */
function successRate(s: AnalyticsSummary): number | null {
  const finished = s.requests - (s.cancelled ?? 0)
  return finished > 0 ? (finished - s.errors) / finished : null
}

/** Whole dollars from $1,000 and short from $100,000, so the figure fits its tab. Cost and cache has the exact amount. */
function leadUsd(n: number) {
  if (Math.abs(n) >= 100_000) return usd(n, { compact: true })
  return Math.abs(n) >= 1000 ? '$' + count(Math.round(n)) : usd(n)
}

function Value({ n, format }: { n: number; format: (n: number) => string }) {
  return <>{format(useAnimatedNumber(n))}</>
}

/** A figure that selects the chart below it: the chosen one opens into the panel. */
function FigureTab({
  metric,
  label,
  value,
  delta,
  hint,
  tone,
  title,
}: {
  metric: AnalyticsMetric
  label: string
  value: ReactNode
  delta: ReactNode
  hint: string
  tone?: Tone
  title?: string
}) {
  return (
    <Tabs.Trigger
      value={metric}
      title={title}
      className="relative flex min-w-0 cursor-pointer items-start border-b border-border bg-tile px-5 py-4 text-left transition-colors outline-none hover:bg-tile-strong dark:bg-background dark:hover:bg-tile-strong dark:data-[state=active]:bg-card focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-[state=active]:border-transparent data-[state=active]:bg-card max-sm:px-4 sm:py-5 max-xl:even:border-l max-xl:even:border-l-border xl:not-first:border-l xl:not-first:border-l-border before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-primary before:opacity-0 before:transition-opacity data-[state=active]:before:opacity-100"
    >
      {/* The change has a fixed place, so a longer value never pushes it onto a line of its own. */}
      <Figure
        size="lg"
        className="flex-1"
        tone={tone}
        label={
          <span className="flex items-baseline justify-between gap-3">
            {label}
            <span className="max-sm:hidden">{delta}</span>
          </span>
        }
        value={value}
        hint={
          <>
            <span className="block sm:hidden">{delta}</span>
            {hint}
          </>
        }
      />
    </Tabs.Trigger>
  )
}

/** How much, how well and at what cost, with the shape of the chosen one over time. */
export function LeadPanel({
  report,
  rows,
  hours,
  range,
  metric,
  onMetric,
}: {
  report: AnalyticsReport
  rows: SeriesRow[]
  hours: number
  range: AnalyticsRange
  metric: AnalyticsMetric
  onMetric: (m: AnalyticsMetric) => void
}) {
  const { t } = useI18n()
  const s = report.summary
  const p = report.previous
  const priced = pricesLoaded(report.pricing)
  const rate = successRate(s)
  const prevRate = successRate(p)
  const rateTone: Tone = rate === null ? 'default' : rate < 0.9 ? 'danger' : rate < 0.95 ? 'warning' : 'default'
  const kiro = kiroCost(s.credits, report.creditPriceUsd)
  const list = s.costUsd ?? 0
  const costHint =
    priced && list > 0
      ? t(list >= kiro ? 'pricing.lead.under' : 'pricing.lead.over', { diff: leadUsd(Math.abs(list - kiro)) })
      : t('analytics.kpi.creditsHint', { n: ratio(s.credits, s.requests).toFixed(3) })
  const chart = { rows, bucketSec: report.bucketSec }

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <Tabs.Root value={metric} onValueChange={(v) => isMetric(v) && onMetric(v)}>
        <Tabs.List aria-label={t('analytics.lead.label')} className="grid grid-cols-2 xl:grid-cols-4">
          <FigureTab
            metric="requests"
            label={t('analytics.kpi.requests')}
            value={<Value n={s.requests} format={(n) => (n >= 100_000 ? compact(Math.round(n)) : count(Math.round(n)))} />}
            delta={<Delta cur={s.requests} prev={p.requests} />}
            hint={t('analytics.kpi.requestsHint', { n: compact(Math.round((s.requests / hours) * 10) / 10) })}
          />
          <FigureTab
            metric="success"
            tone={rateTone}
            label={t('analytics.kpi.successRate')}
            value={rate === null ? '–' : <Value n={rate * 100} format={(n) => n.toFixed(1) + '%'} />}
            delta={rate !== null && prevRate !== null && <Delta cur={rate} prev={prevRate} watch="down" points />}
            hint={t('analytics.kpi.successHint', { n: count(s.errors) })}
          />
          <FigureTab
            metric="cost"
            label={t('pricing.kiroCost')}
            value={<Value n={kiro} format={leadUsd} />}
            title={kiro >= 1000 ? usd(kiro) : undefined}
            delta={<Delta cur={kiro} prev={kiroCost(p.credits, report.creditPriceUsd)} />}
            hint={costHint}
          />
          <FigureTab
            metric="tokens"
            label={t('analytics.chart.tokens')}
            value={<Value n={s.inputTokens + s.outputTokens} format={(n) => compact(Math.round(n))} />}
            delta={<Delta cur={s.inputTokens + s.outputTokens} prev={p.inputTokens + p.outputTokens} />}
            hint={t('analytics.lead.inOut', { in: compact(s.inputTokens), out: compact(s.outputTokens) })}
          />
        </Tabs.List>
        <div className="px-5 pt-5 pb-4">
          <Tabs.Content value="requests">
            <RequestsChart {...chart} />
          </Tabs.Content>
          <Tabs.Content value="success">
            <FailuresChart {...chart} />
          </Tabs.Content>
          <Tabs.Content value="cost">
            <CostChart {...chart} priced={priced} />
          </Tabs.Content>
          <Tabs.Content value="tokens">
            <TokensChart {...chart} />
          </Tabs.Content>
          <p className="mt-3 text-xs text-muted-foreground">{t(p.requests > 0 ? (`analytics.prev.${range}` as const) : 'analytics.prev.none')}</p>
        </div>
      </Tabs.Root>
    </Card>
  )
}
