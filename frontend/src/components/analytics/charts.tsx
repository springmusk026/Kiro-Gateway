import { useMemo, type ReactElement } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { fmtMs } from '@/components/logs/history-bits'
import { compact, usd } from '@/lib/format'
import { useI18n, type TFn } from '@/lib/i18n'
import { kiroCost } from '@/lib/pricing'
import type { AnalyticsReport } from '@/lib/types'
import { cn } from '@/lib/utils'
import { bucketLabel, perBucket } from './lib'

export type SeriesRow = {
  t: number
  /** The current bucket, still filling. */
  open: boolean
  /** The current bucket and the one before it, once the current one has data. */
  tail: boolean
  label: string
  long: string
  ok: number
  err: number
  throttled: number
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  credits: number
  /** API list price and Kiro cost (credits × credit price), USD */
  cost: number
  kiro: number
  p50: number | null
  p95: number | null
  ttfb: number | null
}

/** Continuous rows: empty buckets are omitted server-side, so fill them (buckets are epoch-aligned). */
export function useSeriesRows(report: AnalyticsReport | undefined, lang: string): SeriesRow[] {
  return useMemo(() => {
    if (!report) return []
    const bucket = report.bucketSec || 3600
    const byTime = new Map<number, SeriesRow>()
    for (const p of report.series ?? []) {
      const ts = Math.floor(Date.parse(p.time) / 1000)
      byTime.set(ts, {
        t: ts,
        open: false,
        tail: false,
        label: '',
        long: '',
        ok: Math.max(0, p.requests - p.errors - (p.cancelled ?? 0)),
        err: p.errors,
        throttled: p.throttled,
        input: p.inputTokens,
        output: p.outputTokens,
        cacheRead: p.cacheReadTokens,
        cacheWrite: p.cacheWriteTokens,
        credits: p.credits,
        cost: p.costUsd ?? 0,
        kiro: kiroCost(p.credits, report.creditPriceUsd),
        // A bucket with no successful request has no latency: leave a gap, not a zero.
        p50: p.p50LatencyMs || null,
        p95: p.p95LatencyMs || null,
        ttfb: p.p50TtfbMs || null,
      })
    }
    const from = Math.floor(Date.parse(report.from) / 1000)
    const to = Math.floor(Date.parse(report.to) / 1000)
    const start = Math.floor(from / bucket) * bucket
    const rows: SeriesRow[] = []
    for (let ts = start; ts < to; ts += bucket) {
      const r = byTime.get(ts) ?? {
        t: ts, open: false, tail: false, label: '', long: '', ok: 0, err: 0, throttled: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, credits: 0, cost: 0, kiro: 0, p50: null, p95: null, ttfb: null,
      }
      r.open = ts + bucket > to
      r.label = bucketLabel(ts, bucket, lang)
      r.long = bucketLabel(ts, bucket, lang, true)
      rows.push(r)
    }
    const last = rows.at(-1)
    if (last?.open && byTime.has(last.t)) for (const r of rows.slice(-2)) r.tail = true
    return rows
  }, [report, lang])
}

const AXIS_TICK = { fill: 'var(--muted-foreground)', fontSize: 12 }
const GRID = <CartesianGrid vertical={false} stroke="var(--border)" />
const MARGIN = { top: 8, right: 16, left: 0, bottom: 0 }
const CURSOR_BAR = { fill: 'var(--muted)', opacity: 0.6 }
const CURSOR_LINE = { stroke: 'var(--muted-foreground)', strokeOpacity: 0.4, strokeWidth: 1 }
const C1 = 'var(--chart-1)'
const C2 = 'var(--chart-2)'
const C3 = 'var(--chart-3)'
const BAD = 'var(--destructive)'
const WARN = 'var(--warning-fill)'

/* Keyed by time, not by label: over 24 hours the first and last bucket share one, and the tooltip would mix them up. */
const xAxis = (rows: SeriesRow[]) => (
  <XAxis
    dataKey="t"
    tickFormatter={(ts: number) => rows.find((r) => r.t === ts)?.label ?? ''}
    tickLine={false}
    axisLine={false}
    minTickGap={32}
    tickMargin={8}
    tick={AXIS_TICK}
  />
)
/* `auto` sizes the axis to its longest label, so nothing is cut off. */
const yAxis = (format: (v: number) => string, whole = false) => (
  <YAxis width="auto" allowDecimals={!whole} tickLine={false} axisLine={false} tick={AXIS_TICK} tickFormatter={format} />
)
/*
 * The current bucket is still filling, so drawn like the others it would look like a collapse.
 * The way to it is a paler second line, and it is left out while it is empty.
 */
const line = (key: keyof SeriesRow, color: string) => {
  const style = {
    type: 'monotone',
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    dot: false,
    activeDot: { r: 4, fill: color, stroke: 'var(--card)', strokeWidth: 2 },
    isAnimationActive: false,
  } as const
  return [
    <Line key={key} dataKey={(r: SeriesRow) => (r.open ? null : r[key])} {...style} />,
    <Line key={`${key}-open`} dataKey={(r: SeriesRow) => (r.tail ? r[key] : null)} {...style} strokeOpacity={0.35} />,
  ]
}

const count = (n: number) => n.toLocaleString()
const tokens = (n: number) => compact(n)
const axisUsd = (v: number) => (v === 0 ? '$0' : usd(v, { compact: true }))
const ms = (v: number | null) => (v ? fmtMs(v) : '–')
/** Throttled requests are failures too, except the ones the client gave up on. */
const throttledErrors = (r: SeriesRow) => Math.min(r.throttled, r.err)

type Key = { color: string; label: string; bar?: boolean }
type TipRow = { color?: string; label: string; value: string }

/** A chart's title with its legend beside it. */
function ChartHead({ title, keys }: { title: string; keys: Key[] }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <p className="text-sm font-medium">{title}</p>
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {keys.map((k) => (
          <li key={k.label} className="flex items-center gap-1.5">
            <span className={k.bar ? 'size-2.5 rounded-[3px]' : 'h-0.5 w-3.5 rounded-full'} style={{ background: k.color }} aria-hidden />
            {k.label}
          </li>
        ))}
      </ul>
    </div>
  )
}

function makeTip(t: TFn, build: (r: SeriesRow) => TipRow[]) {
  return function Tip({ active, payload }: { active?: boolean; payload?: readonly { payload?: unknown }[] }) {
    const r = payload?.[0]?.payload as SeriesRow | undefined
    if (!active || !r) return null
    return (
      <div className="min-w-[180px] rounded-xl border bg-popover px-3 py-2.5 text-xs text-popover-foreground shadow-overlay">
        <p className="mb-1.5 font-medium text-muted-foreground">{r.open ? t('analytics.soFar', { t: r.long }) : r.long}</p>
        <dl className="grid grid-cols-[1fr_auto] gap-x-5 gap-y-1 tabular">
          {build(r).map((row) => (
            <div key={row.label} className="contents">
              <dt className="flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-[3px]" style={{ background: row.color }} aria-hidden />
                {row.label}
              </dt>
              <dd className={cn('text-right', row.color && 'font-medium')}>{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    )
  }
}

function Plot({ children }: { children: ReactElement }) {
  return (
    <div className="h-60 w-full sm:h-72">
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  )
}

/** One segment of a two-part column: only the segment that ends the column is rounded. */
function segment(color: string, above?: (r: SeriesRow) => number) {
  return function Segment(props: unknown) {
    const { x, y, width: w, height: h, payload } = props as { x: number; y: number; width: number; height: number; payload: SeriesRow }
    if (!h || h <= 0) return <g />
    const r = above?.(payload) ? 0 : Math.min(3, w / 2, h)
    return <path d={`M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`} fill={color} />
  }
}
const okSegment = segment(C1, (r) => r.err)
const errSegment = segment(BAD)
const otherSegment = segment(BAD, throttledErrors)
const throttledSegment = segment(WARN)

type ChartProps = { rows: SeriesRow[]; bucketSec: number }

export function RequestsChart({ rows, bucketSec }: ChartProps) {
  const { t } = useI18n()
  const ok = { color: C1, label: t('analytics.s.success'), bar: true }
  const err = { color: BAD, label: t('analytics.s.errors'), bar: true }
  const tip = useMemo(
    () =>
      makeTip(t, (r) => [
        { color: C1, label: t('analytics.s.success'), value: count(r.ok) },
        { color: BAD, label: t('analytics.s.errors'), value: count(r.err) },
        ...(r.throttled ? [{ label: t('analytics.s.throttled'), value: count(r.throttled) }] : []),
        { label: t('analytics.s.total'), value: count(r.ok + r.err) },
      ]),
    [t],
  )
  return (
    <>
      <ChartHead title={t('analytics.chart.requestsHint', { per: perBucket(t, bucketSec) })} keys={[ok, err]} />
      <Plot>
        <BarChart data={rows} margin={MARGIN} barCategoryGap="22%">
          {GRID}
          {xAxis(rows)}
          {yAxis(compact, true)}
          <Tooltip cursor={CURSOR_BAR} content={tip} />
          <Bar dataKey="ok" stackId="r" fill={C1} maxBarSize={32} shape={okSegment} isAnimationActive={false} />
          <Bar dataKey="err" stackId="r" fill={BAD} maxBarSize={32} shape={errSegment} isAnimationActive={false} />
        </BarChart>
      </Plot>
    </>
  )
}

/** Failures alone: on the requests chart they are too small to compare. */
export function FailuresChart({ rows, bucketSec }: ChartProps) {
  const { t } = useI18n()
  const tip = useMemo(
    () =>
      makeTip(t, (r) => [
        { color: WARN, label: t('analytics.s.throttled'), value: count(throttledErrors(r)) },
        { color: BAD, label: t('analytics.s.otherErrors'), value: count(r.err - throttledErrors(r)) },
        { label: t('analytics.kpi.successRate'), value: r.ok + r.err ? ((100 * r.ok) / (r.ok + r.err)).toFixed(1) + '%' : '–' },
      ]),
    [t],
  )
  return (
    <>
      <ChartHead
        title={t('analytics.chart.failuresHint', { per: perBucket(t, bucketSec) })}
        keys={[
          { color: WARN, label: t('analytics.s.throttled'), bar: true },
          { color: BAD, label: t('analytics.s.otherErrors'), bar: true },
        ]}
      />
      <Plot>
        <BarChart data={rows} margin={MARGIN} barCategoryGap="22%">
          {GRID}
          {xAxis(rows)}
          {yAxis(compact, true)}
          <Tooltip cursor={CURSOR_BAR} content={tip} />
          <Bar dataKey={(r: SeriesRow) => r.err - throttledErrors(r)} stackId="f" fill={BAD} maxBarSize={32} shape={otherSegment} isAnimationActive={false} />
          <Bar dataKey={throttledErrors} stackId="f" fill={WARN} maxBarSize={32} shape={throttledSegment} isAnimationActive={false} />
        </BarChart>
      </Plot>
    </>
  )
}

/** `priced`: list prices are loaded, so the list-price line means something. */
export function CostChart({ rows, bucketSec, priced }: ChartProps & { priced: boolean }) {
  const { t } = useI18n()
  const list = { color: C2, label: t('pricing.listPrice') }
  const kiro = { color: C1, label: t('pricing.kiroCost') }
  const tip = useMemo(
    () =>
      makeTip(t, (r) => [
        ...(priced ? [{ color: C2, label: t('pricing.listPrice'), value: usd(r.cost) }] : []),
        { color: C1, label: t('pricing.kiroCost'), value: usd(r.kiro) },
        ...(priced && r.cost > 0 ? [{ label: t('pricing.saved'), value: usd(r.cost - r.kiro) }] : []),
        { label: t('analytics.s.credits'), value: r.credits.toFixed(2) },
      ]),
    [t, priced],
  )
  return (
    <>
      <ChartHead title={t('pricing.chartHint', { per: perBucket(t, bucketSec) })} keys={priced ? [list, kiro] : [kiro]} />
      <Plot>
        <LineChart data={rows} margin={MARGIN}>
          {GRID}
          {xAxis(rows)}
          {yAxis(axisUsd)}
          <Tooltip cursor={CURSOR_LINE} content={tip} />
          {priced && line('cost', C2)}
          {line('kiro', C1)}
        </LineChart>
      </Plot>
    </>
  )
}

export function TokensChart({ rows, bucketSec }: ChartProps) {
  const { t } = useI18n()
  const tip = useMemo(
    () =>
      makeTip(t, (r) => [
        { color: C1, label: t('analytics.s.input'), value: count(r.input) },
        { color: C2, label: t('analytics.s.output'), value: count(r.output) },
        { color: C3, label: t('analytics.s.cacheRead'), value: count(r.cacheRead) },
        ...(r.cacheWrite ? [{ label: t('analytics.s.cacheWrite'), value: count(r.cacheWrite) }] : []),
      ]),
    [t],
  )
  return (
    <>
      <ChartHead
        title={t('analytics.chart.tokensHint', { per: perBucket(t, bucketSec) })}
        keys={[
          { color: C1, label: t('analytics.s.input') },
          { color: C2, label: t('analytics.s.output') },
          { color: C3, label: t('analytics.s.cacheRead') },
        ]}
      />
      <Plot>
        <LineChart data={rows} margin={MARGIN}>
          {GRID}
          {xAxis(rows)}
          {yAxis(tokens)}
          <Tooltip cursor={CURSOR_LINE} content={tip} />
          {line('input', C1)}
          {line('output', C2)}
          {line('cacheRead', C3)}
        </LineChart>
      </Plot>
    </>
  )
}

export function LatencyChart({ rows }: { rows: SeriesRow[] }) {
  const { t } = useI18n()
  const tip = useMemo(
    () =>
      makeTip(t, (r) => [
        { color: C2, label: t('analytics.s.p95'), value: ms(r.p95) },
        { color: C1, label: t('analytics.s.p50'), value: ms(r.p50) },
        { color: C3, label: t('analytics.s.ttfb'), value: ms(r.ttfb) },
      ]),
    [t],
  )
  return (
    <>
      <ChartHead
        title={t('analytics.chart.latency')}
        keys={[
          { color: C2, label: t('analytics.s.p95') },
          { color: C1, label: t('analytics.s.p50') },
          { color: C3, label: t('analytics.s.ttfb') },
        ]}
      />
      <Plot>
        <LineChart data={rows} margin={MARGIN}>
          {GRID}
          {xAxis(rows)}
          {yAxis((v) => (v ? `${+(v / 1000).toFixed(1)}s` : '0'))}
          <Tooltip cursor={CURSOR_LINE} content={tip} />
          {line('p95', C2)}
          {line('p50', C1)}
          {line('ttfb', C3)}
        </LineChart>
      </Plot>
    </>
  )
}
