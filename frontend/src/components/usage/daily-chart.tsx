import { BarChart3 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EmptyState } from '@/components/app/empty-state'
import { fmtCount, fmtCredits } from '@/components/keys/usage-meter'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { compact, usd } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import type { KeyUsage } from './usage-data'

type Metric = 'tokens' | 'credits' | 'requests'

/** Use per day; the metric is switchable and the tooltip has them all. */
export function DailyChart({ data }: { data: KeyUsage }) {
  const { t, lang } = useI18n()
  const [metric, setMetric] = useState<Metric>('credits')
  const rows = useMemo(
    () =>
      (data.daily ?? []).map((d) => {
        const date = new Date(d.day + 'T12:00:00Z')
        return {
          label: date.toLocaleDateString(lang, { month: 'short', day: 'numeric', timeZone: 'UTC' }),
          tokens: d.inputTokens + d.outputTokens,
          credits: +d.credits.toFixed(4),
          requests: d.requests,
          d,
        }
      }),
    [data.daily, lang],
  )
  const fmt = metric === 'credits' ? fmtCredits : compact
  const listTotal = (data.daily ?? []).reduce((s, d) => s + (d.costUsd ?? 0), 0)
  return (
    <Card className="min-w-0 gap-4">
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle>
          <h2 className="tracking-[inherit]">{t('usage.chart')}</h2>
        </CardTitle>
        <ToggleGroup type="single" value={metric} onValueChange={(v) => v && setMetric(v as Metric)} aria-label={t('usage.chart')}>
          <ToggleGroupItem value="credits">{t('usage.credits')}</ToggleGroupItem>
          <ToggleGroupItem value="tokens">{t('usage.tokens')}</ToggleGroupItem>
          <ToggleGroupItem value="requests">{t('usage.requests')}</ToggleGroupItem>
        </ToggleGroup>
      </CardHeader>
      <CardContent>
        {rows.every((r) => !r.requests) ? (
          <EmptyState icon={BarChart3} title={t('usage.chartEmpty')} />
        ) : (
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={16} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} />
              <YAxis width={44} tickLine={false} axisLine={false} tickFormatter={(v: number) => fmt(v)} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} />
              <Tooltip
                cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
                content={({ active, payload }) => {
                  const r = payload?.[0]?.payload as (typeof rows)[number] | undefined
                  if (!active || !r) return null
                  return (
                    <div className="min-w-[160px] rounded-xl border bg-popover px-3 py-2.5 text-xs text-popover-foreground shadow-overlay">
                      <p className="mb-1.5 text-muted-foreground">{r.label}</p>
                      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 tabular">
                        <dt className="text-muted-foreground">{t('usage.requests')}</dt>
                        <dd className="text-right font-medium">{fmtCount(r.requests)}</dd>
                        <dt className="text-muted-foreground">{t('usage.tokens')}</dt>
                        <dd className="text-right font-medium">
                          {compact(r.d.inputTokens)} / {compact(r.d.outputTokens)}
                        </dd>
                        <dt className="text-muted-foreground">{t('usage.credits')}</dt>
                        <dd className="text-right font-medium">{fmtCredits(r.credits)}</dd>
                        {!!r.d.costUsd && (
                          <>
                            <dt className="text-muted-foreground">{t('pricing.listPrice')}</dt>
                            <dd className="text-right font-medium">{usd(r.d.costUsd)}</dd>
                          </>
                        )}
                      </dl>
                    </div>
                  )
                }}
              />
              <Bar dataKey={metric} fill="var(--chart-1)" radius={[3, 3, 0, 0]} maxBarSize={28} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        )}
        {listTotal > 0 && (
          <p className="mt-3 text-xs text-muted-foreground tabular" title={t('pricing.costTitle')}>
            {t('pricing.usageTotal', { v: usd(listTotal) })}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
