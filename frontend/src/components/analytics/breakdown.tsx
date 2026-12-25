import { ArrowDown, ArrowUp, Boxes, ChevronDown, Download, ListFilter } from 'lucide-react'
import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { TablePagination } from '@/components/app/table-pagination'
import { usePagination } from '@/hooks/use-pagination'
import { EmptyState } from '@/components/app/empty-state'
import { fmtMs, unix } from '@/components/logs/history-bits'
import { Button } from '@/components/ui/button'
import { SectionTitle, Spec, SpecGrid, StatusText } from '@/components/app/figure'
import { Card } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { downloadCsv } from '@/lib/csv'
import { compact, count, timeAgo, usd } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { pricesLoaded } from '@/lib/pricing'
import type { AnalyticsDimension, AnalyticsGroup, AnalyticsReport } from '@/lib/types'
import type { MessageKey } from '@/locales/en'
import { cn } from '@/lib/utils'
import { Delta } from './delta'
import { fmtBytes, FILTER_DIMS, ratio, useDimLabels, type FilterDim } from './lib'

const DIMS: { id: AnalyticsDimension; label: MessageKey }[] = [
  { id: 'model', label: 'analytics.dim.model' },
  { id: 'account', label: 'analytics.dim.account' },
  { id: 'apiKey', label: 'analytics.dim.apiKey' },
  { id: 'client', label: 'analytics.dim.client' },
  { id: 'endpoint', label: 'analytics.dim.endpoint' },
  { id: 'protocol', label: 'analytics.dim.protocol' },
  { id: 'status', label: 'analytics.dim.status' },
]

type SortKey =
  | 'name'
  | 'requests'
  | 'errorRate'
  | 'throttled'
  | 'inputTokens'
  | 'outputTokens'
  | 'cacheReadTokens'
  | 'credits'
  | 'costUsd'
  | 'p50LatencyMs'
  | 'p95LatencyMs'
  | 'p50TtfbMs'
  | 'avgAttempts'
  | 'lastSeen'

/**
 * Columns, dropped from the least important up as the table gets narrower. The widths are those of
 * the card, not the screen, because the sidebar takes its share. What `cls` hides, `more` shows in
 * the opened row. Phones get a list instead of the table.
 */
const COLS: { id: SortKey; label: MessageKey; cls?: string; more?: string }[] = [
  { id: 'requests', label: 'analytics.col.requests' },
  { id: 'errorRate', label: 'analytics.col.errorRate' },
  { id: 'throttled', label: 'analytics.col.throttled', cls: 'hidden @min-[1160px]:table-cell', more: '@min-[1160px]:hidden' },
  { id: 'inputTokens', label: 'analytics.col.tokensIn' },
  { id: 'outputTokens', label: 'analytics.col.tokensOut', cls: 'hidden @min-[640px]:table-cell', more: '@min-[640px]:hidden' },
  { id: 'cacheReadTokens', label: 'analytics.col.cacheRead', cls: 'hidden @min-[1060px]:table-cell', more: '@min-[1060px]:hidden' },
  { id: 'credits', label: 'analytics.col.credits' },
  { id: 'costUsd', label: 'pricing.col' },
  { id: 'p50LatencyMs', label: 'analytics.col.p50', cls: 'hidden @min-[880px]:table-cell', more: '@min-[880px]:hidden' },
  { id: 'p95LatencyMs', label: 'analytics.col.p95', cls: 'hidden @min-[880px]:table-cell', more: '@min-[880px]:hidden' },
  { id: 'p50TtfbMs', label: 'analytics.col.ttfb', cls: 'hidden @min-[940px]:table-cell', more: '@min-[940px]:hidden' },
  { id: 'avgAttempts', label: 'analytics.col.attempts', cls: 'hidden @min-[1260px]:table-cell', more: '@min-[1260px]:hidden' },
  { id: 'lastSeen', label: 'analytics.col.lastSeen', cls: 'hidden @min-[760px]:table-cell', more: '@min-[760px]:hidden' },
]
/** Only the widest table has room for every column: below it, a row can be opened for the rest. */
const MORE_CLS = '@min-[1260px]:hidden'

/** What a row of the phone list shows, in order of importance. The sorted value moves up beside the name. */
const PHONE_FACTS: SortKey[] = ['requests', 'errorRate', 'inputTokens', 'outputTokens', 'credits', 'costUsd', 'p50LatencyMs']

function value(g: AnalyticsGroup, k: SortKey): number {
  switch (k) {
    case 'errorRate':
      return g.requests ? g.errors / g.requests : 0
    case 'lastSeen':
      return Date.parse(g.lastSeen) || 0
    case 'name':
      return 0
    default:
      return g[k]
  }
}

function StatusCode({ code }: { code: string }) {
  const n = Number(code)
  const tone = n >= 200 && n < 300 ? 'success' : n >= 400 && n < 500 ? 'warning' : 'danger'
  return (
    <StatusText tone={tone} className="font-mono text-[13px] font-normal">
      {code || '–'}
    </StatusText>
  )
}

/** What the window was made of: a line of small facts above the table. */
function Facts({ report }: { report: AnalyticsReport }) {
  const { t } = useI18n()
  const s = report.summary
  const p = report.previous
  const compared = (cur: number, prev: number) => (
    <span className="flex flex-wrap items-baseline gap-x-2">
      {count(cur)}
      {cur !== prev && <Delta cur={cur} prev={prev} />}
    </span>
  )
  return (
    <SpecGrid className="border-y py-4 sm:grid-cols-3 lg:grid-cols-5">
      <Spec label={t('analytics.mini.models')}>{compared(s.models, p.models)}</Spec>
      <Spec label={t('analytics.mini.accounts')}>{compared(s.accounts, p.accounts)}</Spec>
      <Spec label={t('analytics.mini.keys')}>{compared(s.apiKeys, p.apiKeys)}</Spec>
      <Spec label={t('analytics.mini.streamed')}>
        {(ratio(s.streamed, s.requests) * 100).toFixed(1)}%<span className="font-normal text-muted-foreground"> ({count(s.streamed)})</span>
      </Spec>
      <Spec label={t('analytics.mini.transferred')} className="col-span-2 sm:col-span-1">
        {fmtBytes(s.requestBytes + s.responseBytes)}
        <span className="block text-xs font-normal whitespace-normal text-muted-foreground">
          {t('analytics.mini.transferredHint', { up: fmtBytes(s.requestBytes), down: fmtBytes(s.responseBytes) })}
        </span>
      </Spec>
    </SpecGrid>
  )
}

export function BreakdownSection({ report, onFilter }: { report: AnalyticsReport; onFilter: (dim: FilterDim, key: string) => void }) {
  const { t, lang } = useI18n()
  const label = useDimLabels(t)
  const [dim, setDim] = useState<AnalyticsDimension>('model')
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'requests', desc: true })
  const [open, setOpen] = useState<string>()
  const groups = report.breakdowns?.[dim] ?? []
  const total = groups.reduce((s, g) => s + g.requests, 0)
  const max = groups.reduce((m, g) => Math.max(m, g.requests), 0)
  const filterable = (FILTER_DIMS as readonly string[]).includes(dim)
  const priced = pricesLoaded(report.pricing)

  const rows = useMemo(() => {
    const out = [...groups]
    out.sort((a, b) => {
      const d =
        sort.key === 'name'
          ? label(dim, a.key, a.label).text.localeCompare(label(dim, b.key, b.label).text)
          : value(a, sort.key) - value(b, sort.key)
      return sort.desc ? -d : d
    })
    return out
  }, [groups, sort, dim, label])
  const pg = usePagination(rows, { storageKey: 'analytics-breakdown', pageSize: 10, resetKey: `${dim}|${sort.key}|${sort.desc}` })

  // CSV of the current dimension, as sorted, for the loaded range and filters (all rows, not just this page).
  const exportCsv = () => {
    const day = (iso: string) => iso.slice(0, 16).replace(/[-:]/g, '').replace('T', '-')
    downloadCsv(
      `kiro-${dim}-${day(report.from)}_${day(report.to)}.csv`,
      ['name', 'key', 'requests', 'errors', 'error_rate', 'throttled', 'input_tokens', 'output_tokens', 'cache_read_tokens',
        'cache_write_tokens', 'credits', 'cost_usd', 'p50_latency_ms', 'p95_latency_ms', 'p50_ttfb_ms', 'avg_attempts', 'last_seen'],
      rows.map((g) => [
        label(dim, g.key, g.label).text,
        g.key,
        g.requests,
        g.errors,
        g.requests ? +(g.errors / g.requests).toFixed(4) : 0,
        g.throttled,
        g.inputTokens,
        g.outputTokens,
        g.cacheReadTokens,
        g.cacheWriteTokens,
        +g.credits.toFixed(4),
        +(g.costUsd ?? 0).toFixed(6),
        Math.round(g.p50LatencyMs),
        Math.round(g.p95LatencyMs),
        Math.round(g.p50TtfbMs),
        +g.avgAttempts.toFixed(2),
        g.lastSeen,
      ]),
    )
  }

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: key !== 'name' }))

  const head = (id: SortKey, text: string, cls?: string, align: 'left' | 'right' = 'right') => {
    const active = sort.key === id
    const Arrow = sort.desc ? ArrowDown : ArrowUp
    return (
      <TableHead key={id} className={cn(align === 'right' && 'text-right', cls)} aria-sort={active ? (sort.desc ? 'descending' : 'ascending') : undefined}>
        <button
          type="button"
          onClick={() => toggleSort(id)}
          className={cn(
            'inline-flex h-8 items-center gap-1 rounded-sm text-xs font-medium hover:text-foreground',
            active ? 'text-foreground' : 'text-muted-foreground',
          )}
          aria-label={t('analytics.sortBy', { col: text })}
        >
          {text}
          {active && <Arrow className="size-3" aria-hidden />}
        </button>
      </TableHead>
    )
  }

  const name = (g: AnalyticsGroup) => {
    const l = label(dim, g.key, g.label)
    if (dim === 'status') return <StatusCode code={g.key} />
    const text = (
      <span
        className={cn(
          'truncate',
          (dim === 'model' || dim === 'apiKey' || dim === 'protocol') && 'font-mono text-[13px]',
          l.muted && 'text-muted-foreground italic',
        )}
      >
        {l.text}
      </span>
    )
    if (!filterable || !g.key) {
      return (
        <span className="flex min-w-0" title={l.title}>
          {text}
        </span>
      )
    }
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onFilter(dim as FilterDim, g.key)
        }}
        aria-label={t('analytics.filterBy', { name: l.text })}
        title={t('analytics.filterBy', { name: l.text })}
        className="group/name relative flex h-8 max-w-full min-w-0 cursor-pointer items-center rounded-md text-left"
      >
        {text}
        <ListFilter
          className="absolute left-full ml-1.5 size-3.5 text-muted-foreground opacity-0 transition-opacity group-focus-visible/name:opacity-100 [tr:hover_&]:opacity-100"
          aria-hidden
        />
      </button>
    )
  }
  const shareOf = (g: AnalyticsGroup) => (total ? ((100 * g.requests) / total).toFixed(1) + '%' : undefined)
  const rateTone = (g: AnalyticsGroup) => (ratio(g.errors, g.requests) >= 0.1 ? 'text-destructive' : undefined)
  const ms = (v: number) => (v ? fmtMs(v) : '–')
  const show = (g: AnalyticsGroup, k: SortKey): ReactNode => {
    switch (k) {
      case 'name':
        return label(dim, g.key, g.label).text
      case 'requests':
      case 'throttled':
        return count(g[k])
      case 'errorRate':
        return <span className={rateTone(g)}>{g.requests ? ((100 * g.errors) / g.requests).toFixed(1) + '%' : '–'}</span>
      case 'inputTokens':
      case 'outputTokens':
      case 'cacheReadTokens':
        return compact(g[k])
      case 'credits':
        return count(g.credits, { maximumFractionDigits: g.credits >= 1000 ? 0 : 2 })
      case 'costUsd':
        return priced ? usd(g.costUsd ?? 0) : '—'
      case 'avgAttempts':
        return g.avgAttempts ? g.avgAttempts.toFixed(2) : '–'
      case 'lastSeen':
        return <span title={g.lastSeen ? new Date(g.lastSeen).toLocaleString(lang) : undefined}>{timeAgo(unix(g.lastSeen), lang)}</span>
      default:
        return ms(g[k])
    }
  }
  const moreButton = (g: AnalyticsGroup) => (
    <Button
      variant="ghost"
      size="icon"
      className="size-8 text-muted-foreground"
      onClick={(e) => {
        e.stopPropagation()
        setOpen(open === g.key ? undefined : g.key)
      }}
      aria-expanded={open === g.key}
      aria-label={t('analytics.details', { name: label(dim, g.key, g.label).text })}
    >
      <ChevronDown className={cn('transition-transform', open === g.key && 'rotate-180')} />
    </Button>
  )
  // On phones: the sorted value beside the name, six facts below it, and the rest on request.
  const lead: SortKey = sort.key === 'name' ? 'requests' : sort.key
  const facts = PHONE_FACTS.filter((k) => k !== lead).slice(0, 6)
  const rest = COLS.filter((c) => c.id !== lead && !facts.includes(c.id))
  const colLabel = (k: SortKey) => t(COLS.find((c) => c.id === k)!.label)
  const pager = (
    <TablePagination page={pg.page} pageCount={pg.pageCount} pageSize={pg.pageSize} total={pg.total} onPage={pg.setPage} onPageSize={pg.setPageSize} />
  )

  return (
    <section className="space-y-4">
      <SectionTitle
        title={t('analytics.breakdown')}
        description={t('analytics.breakdownHint')}
        actions={
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={!rows.length} aria-label={t('analytics.csvHint')} title={t('analytics.csvHint')}>
            <Download />
            CSV
          </Button>
        }
      />
      <Facts report={report} />
      <Card className="min-w-0 gap-0 overflow-hidden py-0 @container">
        <Tabs value={dim} onValueChange={(v) => {
            setDim(v as AnalyticsDimension)
            setOpen(undefined)
          }} className="gap-0">
          <div className="border-b">
            {/* The end fades while there may be more to scroll to; the padding keeps the last tab clear of it. */}
            <div className="scroll-strip p-3 @max-[780px]:pr-12 @max-[780px]:[mask-image:linear-gradient(to_right,#000_calc(100%-3rem),transparent)]">
              <TabsList aria-label={t('analytics.breakdown')}>
                {DIMS.map((d) => (
                  <TabsTrigger key={d.id} value={d.id}>
                    {t(d.label)}
                    <span className="font-normal text-muted-foreground tabular dark:in-data-[state=active]:text-stone-300">{report.breakdowns?.[d.id]?.length ?? 0}</span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
          </div>
          <TabsContent value={dim}>
            {rows.length === 0 ? (
              <EmptyState icon={Boxes} title={t('analytics.noRows')} />
            ) : (
              <>
                <div className="sm:hidden">
                  <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <Select value={sort.key} onValueChange={(v) => setSort({ key: v as SortKey, desc: v !== 'name' })}>
                      <SelectTrigger size="pill" aria-label={t('analytics.sort')}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="name">{t('analytics.sortBy', { col: t('analytics.col.name') })}</SelectItem>
                        {COLS.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {t('analytics.sortBy', { col: t(c.label) })}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => toggleSort(sort.key)}
                      aria-label={t(sort.desc ? 'analytics.sortDesc' : 'analytics.sortAsc')}
                    >
                      {sort.desc ? <ArrowDown /> : <ArrowUp />}
                    </Button>
                  </div>
                  <ul className="divide-y border-t">
                    {pg.pageItems.map((g) => (
                      <li key={g.key || '∅'} className="px-4 py-2.5 tabular">
                        <div className="flex min-h-8 items-center gap-1 text-sm">
                          <div className="min-w-0 flex-1">{name(g)}</div>
                          <span className="ml-3 shrink-0 font-medium">
                            <span className="mr-1.5 text-xs font-normal text-muted-foreground">{colLabel(lead)}</span>
                            {show(g, lead)}
                          </span>
                          <span className="-mr-2">{moreButton(g)}</span>
                        </div>
                        <SpecGrid className="mt-2 grid-cols-3 gap-x-3 gap-y-2">
                          {facts.map((k) => (
                            <Fact key={k} label={colLabel(k)}>
                              {show(g, k)}
                            </Fact>
                          ))}
                          {open === g.key &&
                            rest.map((c) => (
                              <Fact key={c.id} label={t(c.label)}>
                                {show(g, c.id)}
                              </Fact>
                            ))}
                        </SpecGrid>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="hidden sm:block">
                  <Table className="tabular">
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        {head('name', t('analytics.col.name'), 'pl-5 min-w-[150px]', 'left')}
                        {COLS.map((c) => head(c.id, t(c.label), cn(c.cls, c.id === 'lastSeen' && '@min-[1260px]:pr-5')))}
                        <TableHead className={cn('w-12 pr-3 pl-0', MORE_CLS)} />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pg.pageItems.map((g) => {
                        const canFilter = filterable && !!g.key
                        return (
                          <Fragment key={g.key || '∅'}>
                            <TableRow className={cn('h-12', canFilter && 'cursor-pointer')} onClick={canFilter ? () => onFilter(dim as FilterDim, g.key) : undefined}>
                              <TableCell className="max-w-[200px] pl-5 @min-[1160px]:max-w-[280px]">{name(g)}</TableCell>
                              {COLS.map((c) => (
                                <TableCell
                                  key={c.id}
                                  title={c.id === 'requests' ? shareOf(g) : undefined}
                                  className={cn(
                                    'text-right',
                                    c.cls,
                                    c.id === 'requests' && 'font-medium',
                                    c.id === 'lastSeen' && 'text-muted-foreground @min-[1260px]:pr-5',
                                  )}
                                >
                                  {c.id === 'requests' && (
                                    <span className="mr-2.5 hidden h-1.5 w-14 overflow-hidden rounded-full bg-tile-strong align-middle @min-[1060px]:inline-block" aria-hidden>
                                      <span className="block h-full rounded-full bg-chart-1" style={{ width: `${max ? (100 * g.requests) / max : 0}%` }} />
                                    </span>
                                  )}
                                  {show(g, c.id)}
                                </TableCell>
                              ))}
                              <TableCell className={cn('w-12 py-0 pr-3 pl-0', MORE_CLS)}>{moreButton(g)}</TableCell>
                            </TableRow>
                            {open === g.key && (
                              <TableRow className={cn('hover:bg-transparent', MORE_CLS)}>
                                <TableCell colSpan={COLS.length + 2} className="bg-tile px-5 py-3">
                                  <dl className="flex flex-wrap gap-x-10 gap-y-3">
                                    {COLS.map(
                                      (c) =>
                                        c.more && (
                                          <Fact key={c.id} label={t(c.label)} className={c.more}>
                                            {show(g, c.id)}
                                          </Fact>
                                        ),
                                    )}
                                  </dl>
                                </TableCell>
                              </TableRow>
                            )}
                          </Fragment>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
                {pager}
              </>
            )}
          </TabsContent>
        </Tabs>
      </Card>
    </section>
  )
}

function Fact({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn('min-w-0 text-xs', className)}>
      <dt className="truncate text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}
