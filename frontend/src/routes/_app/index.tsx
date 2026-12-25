import { createFileRoute, Link } from '@tanstack/react-router'
import { FlaskConical, Plug, ShieldAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CodeBlock } from '@/components/app/code-block'
import { CostAlertsBanner } from '@/components/app/cost-alerts'
import { Figure, Spec, SpecGrid, Tile, type Tone } from '@/components/app/figure'
import { fieldButton, HalftoneField } from '@/components/app/halftone-field'
import { ActivityFeed } from '@/components/overview/activity-feed'
import { TopModels } from '@/components/overview/top-models'
import { TrafficChart } from '@/components/overview/traffic-chart'
import { TextLink } from '@/components/app/text-link'
import { UsageBreakdown } from '@/components/overview/usage-breakdown'
import { OVERVIEW_RANGES, UsageChart, type OverviewRange } from '@/components/overview/usage-chart'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { compact, count } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { useLogs, useModels, useStatus } from '@/lib/queries'
import { useStorageInfo, useUsageSeries } from '@/lib/queries.history'

export const Route = createFileRoute('/_app/')({ component: OverviewPage })

function greetingKey() {
  const h = new Date().getHours()
  return h < 12 ? 'overview.greetingMorning' : h < 18 ? 'overview.greetingAfternoon' : 'overview.greetingEvening'
}

const RANGE_KEY = 'kiro_overview_range'
function readRange(): OverviewRange {
  try {
    const v = localStorage.getItem(RANGE_KEY)
    if (v && v in OVERVIEW_RANGES) return v as OverviewRange
  } catch {
    /* storage unavailable */
  }
  return '24h'
}

/**
 * The last 24 hours from the database, or lifetime totals without one (or when
 * the history cannot be read). `day` says which. Null until it is known whether
 * there is a database, so the totals never flash before the day's numbers.
 */
function useHeadline(db: boolean | undefined, avgLatency: number) {
  const { data: status } = useStatus()
  const { hours, bucket } = OVERVIEW_RANGES['24h']
  const series = useUsageSeries(hours, bucket, { enabled: !!db })
  const points = series.data?.points
  const failed = series.isError
  return useMemo(() => {
    if (!status || db === undefined) return null
    if (!db || (failed && !points)) {
      return {
        day: false,
        requests: status.totalRequests,
        errors: status.failedRequests,
        cancelled: 0,
        tokens: status.totalTokens,
        credits: status.totalCredits,
        latency: avgLatency,
        shape: undefined,
      }
    }
    if (!points) return null
    const sum = { requests: 0, errors: 0, cancelled: 0, tokens: 0, credits: 0, latency: 0, ok: 0 }
    for (const p of points) {
      const ok = p.requests - p.errors - p.cancelled
      sum.requests += p.requests
      sum.errors += p.errors
      sum.cancelled += p.cancelled
      sum.tokens += p.inputTokens + p.outputTokens
      sum.credits += p.credits
      sum.latency += p.avgLatencyMs * ok
      sum.ok += ok
    }
    // The hour that has just begun would end the skyline in a cliff.
    const whole = points.length > 2 ? points.slice(0, -1) : points
    return { ...sum, day: true, latency: sum.ok ? sum.latency / sum.ok : 0, shape: whole.map((p) => p.requests) }
  }, [status, db, points, failed, avgLatency])
}

function OverviewPage() {
  const { t } = useI18n()
  const { data: status } = useStatus()
  const { data: logs = [] } = useLogs(10_000)
  const { data: catalog } = useModels()
  const storage = useStorageInfo()
  const db = storage.isLoading ? undefined : !!storage.data?.database
  const [range, setRange] = useState<OverviewRange>(() => readRange())
  const changeRange = (v: OverviewRange) => {
    setRange(v)
    try {
      localStorage.setItem(RANGE_KEY, v)
    } catch {
      /* storage unavailable */
    }
  }

  const avgLatency = useMemo(() => {
    const ok = logs.filter((l) => l.status === 'success' && l.duration > 0)
    return ok.length ? ok.reduce((s, l) => s + l.duration, 0) / ok.length : 0
  }, [logs])
  const now = useHeadline(db, avgLatency)

  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const sample = catalog?.models.find((m) => m.enabled && m.id.includes('sonnet'))?.id ?? 'claude-sonnet-4.5'
  const snippet = `export ANTHROPIC_BASE_URL=${origin}\nexport ANTHROPIC_AUTH_TOKEN=<your-api-key>\nexport ANTHROPIC_MODEL=${sample}\nclaude`

  // Requests the client gave up on say nothing about the gateway.
  const settled = now ? now.requests - now.cancelled : 0
  const rate = now && settled > 0 ? (100 * (settled - now.errors)) / settled : null
  const rateTone: Tone = rate === null ? 'default' : rate < 90 ? 'danger' : rate < 95 ? 'warning' : 'default'

  return (
    <div className="space-y-6">
      <div>
        <HalftoneField data={now?.shape} edge={168} rise={300} className="rounded-t-3xl px-6 pt-10 sm:px-10 sm:pt-12">
          <h1 className="max-w-2xl font-display text-[34px] leading-[1.08] font-medium tracking-[-0.035em] text-balance sm:text-[44px]">{t(greetingKey())}</h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/85">
            {!status
              ? t('overview.subtitle')
              : status.accounts === 0
                ? t('overview.heroEmpty')
                : status.available === 0
                  ? t('overview.heroDown')
                  : t('overview.heroUp', { n: status.available, total: status.accounts })}
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Button asChild className={fieldButton.solid}>
              {status?.accounts === 0 ? (
                <Link to="/accounts">{t('overview.addAccount')}</Link>
              ) : (
                <Link to="/playground">
                  <FlaskConical />
                  {t('overview.openPlayground')}
                </Link>
              )}
            </Button>
            <Button asChild variant="outline" className={fieldButton.glass}>
              <Link to="/keys" hash="connect">
                <Plug />
                {t('overview.connect')}
              </Link>
            </Button>
          </div>
        </HalftoneField>

        {/* The numbers of the day float on the edge of the field. */}
        <div className="relative z-10 mx-3 -mt-20 rounded-2xl border border-border bg-card px-5 py-5 shadow-card sm:mx-8 sm:px-6">
          {!now || !status ? (
            <Skeleton className="h-[62px] w-full" />
          ) : (
            <div className="flex flex-col gap-x-8 gap-y-5 xl:flex-row xl:items-center">
              <Figure
                className="shrink-0"
                size="lg"
                label={now.day ? t('overview.requestsDay') : t('overview.requestsAll')}
                value={count(now.requests)}
              />
              <SpecGrid className="flex-1 grid-cols-2 border-border sm:grid-cols-[repeat(5,auto)] sm:gap-x-4 xl:border-l xl:pl-8">
                <Spec label={t('overview.successRate')} tone={rateTone}>
                  {rate === null ? '—' : rate.toFixed(1) + '%'}
                </Spec>
                <Spec label={t('overview.accountsReady')} tone={status.accounts > 0 && status.available === 0 ? 'danger' : 'default'}>
                  {t('overview.nOf', { n: status.available, total: status.accounts })}
                </Spec>
                <Spec label={t('overview.u.avgLatency')}>{now.latency ? (now.latency / 1000).toFixed(1) + 's' : '—'}</Spec>
                <Spec label={t('overview.tokens')}>{compact(now.tokens)}</Spec>
                <Spec label={t('overview.u.credits')}>{compact(Math.round(now.credits))}</Spec>
              </SpecGrid>
              <TextLink to="/analytics" className="shrink-0">
                {t('overview.openAnalytics')}
              </TextLink>
            </div>
          )}
        </div>
      </div>

      {status?.apiOpen && (
        <Alert className="animate-rise border-transparent bg-warning-soft text-foreground">
          <ShieldAlert className="size-4 !text-warning" />
          <AlertTitle>{t('overview.openTitle')}</AlertTitle>
          <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>{t('overview.openText')}</span>
            <Button asChild size="sm" variant="outline" className="shrink-0 bg-card">
              <Link to="/settings">{t('overview.openAction')}</Link>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <CostAlertsBanner />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card className="min-w-0">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <CardTitle as="h2">{t('overview.traffic')}</CardTitle>
              <CardDescription>{db === false ? t('overview.trafficHint') : t(`overview.u.trafficHint.${range}` as const)}</CardDescription>
            </div>
            {db && (
              <ToggleGroup type="single" value={range} onValueChange={(v) => v && changeRange(v as OverviewRange)} aria-label={t('overview.u.range')}>
                {(Object.keys(OVERVIEW_RANGES) as OverviewRange[]).map((r) => (
                  <ToggleGroupItem key={r} value={r}>
                    {t(`logs.range.${r}` as const)}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            )}
          </CardHeader>
          <CardContent>{db === undefined ? <Skeleton className="h-64 w-full" /> : db ? <UsageChart range={range} /> : <TrafficChart logs={logs} />}</CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle as="h2">{db === false ? t('overview.topModels') : t('overview.u.breakdown')}</CardTitle>
            <CardDescription>{db === false ? t('overview.topModelsHint') : t(`overview.u.breakdownHint.${range}` as const)}</CardDescription>
          </CardHeader>
          <CardContent>
            {db === undefined ? <Skeleton className="h-64 w-full" /> : db ? <UsageBreakdown hours={OVERVIEW_RANGES[range].hours} /> : <TopModels logs={logs} />}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card className="min-w-0">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle as="h2">{t('overview.recent')}</CardTitle>
            <TextLink to="/logs">{t('overview.viewAll')}</TextLink>
          </CardHeader>
          <CardContent>
            <ActivityFeed logs={logs} />
          </CardContent>
        </Card>
        <Tile className="min-w-0 space-y-4">
          <div>
            <h2 className="text-base leading-tight">{t('overview.quickStart')}</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">{t('overview.quickStartHint')}</p>
          </div>
          <CodeBlock code={snippet} />
          <TextLink to="/keys" hash="connect">{t('overview.otherClients')}</TextLink>
        </Tile>
      </div>
    </div>
  )
}
