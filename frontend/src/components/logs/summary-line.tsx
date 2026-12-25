import { Skeleton } from '@/components/ui/skeleton'
import { compact, count, percent } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { useUsageSeries } from '@/lib/queries.history'
import type { RequestRecord } from '@/lib/types'
import { fmtMs } from './history-bits'

export interface LogTotals {
  requests: number
  /** Cancelled requests are neither a success nor an error, so they stay out of the rate. */
  successes: number
  errors: number
  /** Average of successful requests; 0 = none. */
  latency: number
  tokens: number
  input?: number
  output?: number
  credits: number
}

/**
 * The totals of a log in one quiet line over the table. When filters match more
 * than one page, `matching` is the whole count and the rest covers this page.
 * `byStatus`: the filters leave one status only, so a success rate says nothing.
 */
export function SummaryLine({ totals, matching, byStatus }: { totals: LogTotals | null; matching?: string; byStatus?: boolean }) {
  const { t } = useI18n()
  if (!totals) return <Skeleton className="mx-4 my-3 h-5 w-2/3" />
  const finished = totals.successes + totals.errors
  const items: ([string, string, string?] | false)[] = [
    !matching && [t('logs.sumRequests'), count(totals.requests)],
    !byStatus && finished > 0 && [
      t('logs.sumSuccess'),
      percent(totals.successes, finished),
      totals.errors ? t('logs.h.sumErrors', { n: count(totals.errors) }) : undefined,
    ],
    totals.latency > 0 && [t('logs.sumLatency'), fmtMs(totals.latency)],
    [
      t('logs.sumTokens'),
      compact(totals.tokens),
      totals.input !== undefined && !matching ? t('logs.h.sumInOut', { in: compact(totals.input), out: compact(totals.output) }) : undefined,
    ],
    [t('logs.sumCredits'), count(totals.credits, { maximumFractionDigits: totals.credits < 100 ? 2 : 0 })],
  ]
  return (
    <div className="flex flex-wrap items-baseline gap-x-7 gap-y-1.5 border-b px-4 py-3 text-[13px]">
      {matching && (
        <>
          <p>
            <span className="font-medium tabular">{matching}</span> <span className="text-muted-foreground">{t('logs.h.matching')}</span>
          </p>
          <p className="text-muted-foreground max-sm:mt-1.5 max-sm:w-full sm:border-l sm:pl-7">{t('logs.h.thisPage')}</p>
        </>
      )}
      <dl className="flex min-w-0 flex-wrap items-baseline gap-x-7 gap-y-1.5 max-sm:grid max-sm:w-full max-sm:grid-cols-2 max-sm:[&>:first-child:nth-last-child(odd)]:col-span-2">
        {items.filter((i) => !!i).map(([label, value, sub]) => (
          <div key={label} className="flex items-baseline gap-1.5 whitespace-nowrap">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium tabular">
              {value}
              {sub && <span className="ml-1.5 font-normal text-muted-foreground max-lg:hidden">({sub})</span>}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** Totals of the selected range from /usage/series, or of the rows on screen when filters narrow the list. */
export function HistorySummary({ rows, narrowed, byStatus, usageHours, total, loading }: { rows: RequestRecord[]; narrowed: boolean; byStatus: boolean; usageHours: number; total?: string; loading: boolean }) {
  const series = useUsageSeries(usageHours, usageHours <= 48 ? 3600 : 86400, { enabled: !narrowed, refetchInterval: 15_000 })
  if (loading || (!narrowed && series.isLoading)) return <SummaryLine totals={null} />
  // The totals could not be loaded: no line rather than zeros above a full table.
  if (!narrowed && !series.data) return null
  const sum = { requests: 0, successes: 0, errors: 0, input: 0, output: 0, credits: 0, latency: 0 }
  let timed = 0
  if (narrowed) {
    for (const r of rows) {
      sum.requests++
      if (r.status === 'success') sum.successes++
      if (r.status === 'error') sum.errors++
      sum.input += r.inputTokens
      sum.output += r.outputTokens
      sum.credits += r.credits
      if (r.status === 'success' && r.durationMs > 0) {
        sum.latency += r.durationMs
        timed++
      }
    }
  } else {
    for (const p of series.data?.points ?? []) {
      sum.requests += p.requests
      sum.errors += p.errors
      const ok = p.requests - p.errors - p.cancelled
      sum.successes += ok
      sum.input += p.inputTokens
      sum.output += p.outputTokens
      sum.credits += p.credits
      // avgLatencyMs covers successful requests only.
      if (p.avgLatencyMs > 0) {
        sum.latency += p.avgLatencyMs * ok
        timed += ok
      }
    }
  }
  const partial = narrowed && total !== undefined && total !== count(rows.length)
  return <SummaryLine totals={{ ...sum, tokens: sum.input + sum.output, latency: timed ? sum.latency / timed : 0 }} matching={partial ? total : undefined} byStatus={byStatus} />
}
