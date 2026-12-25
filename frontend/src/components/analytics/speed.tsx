import { Figure, SectionTitle, Spec, SpecGrid, Tile } from '@/components/app/figure'
import { fmtMs } from '@/components/logs/history-bits'
import { Card, CardContent } from '@/components/ui/card'
import { count } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import type { AnalyticsReport } from '@/lib/types'
import { LatencyChart, type SeriesRow } from './charts'
import { Delta } from './delta'
import { ratio } from './lib'

const ms = (v: number) => (v ? fmtMs(v) : '–')

/** How long requests take, next to what slows them down: retries, throttling, client errors. */
export function SpeedSection({ report, rows }: { report: AnalyticsReport; rows: SeriesRow[] }) {
  const { t } = useI18n()
  const s = report.summary
  const p = report.previous
  const compared = (cur: number, prev: number) => (
    <span className="flex flex-wrap items-baseline gap-x-2">
      {count(cur)}
      <Delta cur={cur} prev={prev} watch="up" />
    </span>
  )
  return (
    <section className="space-y-4">
      <SectionTitle title={t('analytics.speed')} description={t('analytics.chart.latencyHint')} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card className="min-w-0">
          <CardContent>
            <LatencyChart rows={rows} />
          </CardContent>
        </Card>
        <Tile className="min-w-0 space-y-6">
          <Figure
            label={t('analytics.kpi.latency')}
            value={ms(s.p50LatencyMs)}
            aside={<Delta cur={s.p50LatencyMs} prev={p.p50LatencyMs} watch="up" />}
            hint={t('analytics.kpi.latencyHint', { p95: ms(s.p95LatencyMs), p99: ms(s.p99LatencyMs) })}
          />
          <SpecGrid className="border-t pt-5">
            <Spec label={t('analytics.kpi.ttft')}>
              <span className="flex flex-wrap items-baseline gap-x-2">
                {ms(s.p50TtfbMs)}
                <Delta cur={s.p50TtfbMs} prev={p.p50TtfbMs} watch="up" />
              </span>
              <span className="block text-xs font-normal text-muted-foreground">{t('analytics.kpi.ttftHint', { v: ms(s.p95TtfbMs) })}</span>
            </Spec>
            <Spec label={t('analytics.mini.tps')}>
              <span className="flex flex-wrap items-baseline gap-x-2">
                {s.outputTokensPerSec ? `${s.outputTokensPerSec.toFixed(0)} ${t('analytics.mini.tpsUnit')}` : '–'}
                <Delta cur={s.outputTokensPerSec} prev={p.outputTokensPerSec} watch="down" />
              </span>
            </Spec>
            <Spec label={t('analytics.kpi.retried')}>
              <span className="flex flex-wrap items-baseline gap-x-2">
                {(ratio(s.retried, s.requests) * 100).toFixed(1)}%
                <Delta cur={ratio(s.retried, s.requests)} prev={ratio(p.retried, p.requests)} watch="up" points />
              </span>
              <span className="block text-xs font-normal whitespace-normal text-muted-foreground">
                {t('analytics.kpi.retriedHint', { n: count(s.retried), a: s.avgAttempts ? s.avgAttempts.toFixed(2) : '–' })}
              </span>
            </Spec>
            <Spec label={t('analytics.mini.throttled')}>{compared(s.throttled, p.throttled)}</Spec>
            <Spec label={t('analytics.mini.clientErrors')}>{compared(s.clientErrors, p.clientErrors)}</Spec>
          </SpecGrid>
        </Tile>
      </div>
    </section>
  )
}
