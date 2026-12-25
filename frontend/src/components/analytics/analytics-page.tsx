import { getRouteApi, Link } from '@tanstack/react-router'
import { ChartColumn, Database, RefreshCw, SearchX } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { EmptyState } from '@/components/app/empty-state'
import { PageHeader } from '@/components/app/page-header'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ApiError } from '@/lib/api'
import { timeAgo } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { useAnalytics } from '@/lib/queries.analytics'
import { useStorageInfo } from '@/lib/queries.history'
import type { AnalyticsFilters } from '@/lib/types'
import { cn } from '@/lib/utils'
import { BreakdownSection } from './breakdown'
import { useSeriesRows } from './charts'
import { CostSection } from './cost'
import { ErrorsCard } from './errors-card'
import { Comparable } from './delta'
import { AnalyticsFilterBar } from './filters'
import { Heatmap } from './heatmap'
import { LeadPanel } from './lead'
import { ANALYTICS_RANGES, FILTER_DIMS, readStoredRange, storeRange, type AnalyticsRange, type FilterDim } from './lib'
import { SlowestCard } from './slowest'
import { SpeedSection } from './speed'

const route = getRouteApi('/_app/analytics')

const tz = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
})()

function PageSkeleton() {
  return (
    <div className="space-y-10">
      <Skeleton className="h-[610px] rounded-2xl xl:h-[510px]" />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Skeleton className="h-[340px] rounded-2xl" />
        <Skeleton className="h-[340px] rounded-2xl" />
      </div>
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  )
}

export function AnalyticsPage() {
  const { t, lang } = useI18n()
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const storage = useStorageInfo()
  const noDb = storage.data ? !storage.data.database : false

  const [stored] = useState<AnalyticsRange>(() => (typeof window === 'undefined' ? '24h' : readStoredRange()))
  const range = search.range ?? stored
  const hours = ANALYTICS_RANGES[range]
  const filters: AnalyticsFilters = useMemo(
    () => ({ model: search.model, account: search.account, apiKey: search.apiKey, endpoint: search.endpoint }),
    [search.model, search.account, search.apiKey, search.endpoint],
  )
  const filtered = FILTER_DIMS.some((d) => filters[d])

  const report = useAnalytics(hours, filters, !noDb)
  // Filter options always come from the unfiltered report (shares the cache entry when no filter is active).
  const unfiltered = useAnalytics(hours, {}, !noDb && filtered)
  const data = report.data
  const rows = useSeriesRows(data, lang)

  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 15_000)
    return () => clearInterval(id)
  }, [])

  const setSearch = (patch: Partial<typeof search>, replace = true) =>
    navigate({ search: (prev) => ({ ...prev, ...patch }), replace, resetScroll: false })
  const onRange = (r: AnalyticsRange) => {
    storeRange(r)
    setSearch({ range: r })
  }
  const onFilter = (dim: FilterDim, v: string | undefined) => setSearch({ [dim]: v })
  const filterBar = useRef<HTMLDivElement>(null)
  const onClear = () => {
    // The button that was pressed goes away with the filters: hand its focus to the first select.
    filterBar.current?.querySelector<HTMLElement>('[role="combobox"]')?.focus({ preventScroll: true })
    setSearch({ model: undefined, account: undefined, apiKey: undefined, endpoint: undefined })
  }

  const conflict = report.error instanceof ApiError && report.error.status === 409
  const header = (
    <PageHeader
      title={t('nav.analytics')}
      description={t('page.analytics')}
      actions={
        data && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="sm" className="-ml-3 font-normal text-muted-foreground sm:-mr-3 sm:ml-0" onClick={() => report.refetch()} aria-label={t('analytics.refresh')}>
                <RefreshCw className={cn(report.isFetching && 'animate-spin')} />
                <span className="tabular">{t('analytics.updated', { t: timeAgo(report.dataUpdatedAt / 1000, lang) })}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t('analytics.live')}</TooltipContent>
          </Tooltip>
        )
      }
    />
  )

  if (noDb || conflict) {
    return (
      <div className="space-y-6">
        {header}
        <Card>
          <EmptyState
            icon={Database}
            title={t('analytics.noDb.title')}
            description={t('analytics.noDb.text')}
            action={
              <Button asChild variant="outline" size="sm">
                <Link to="/logs">{t('analytics.noDb.action')}</Link>
              </Button>
            }
          />
        </Card>
      </div>
    )
  }

  const bar = (
    <AnalyticsFilterBar
      ref={filterBar}
      range={range}
      onRange={onRange}
      filters={filters}
      onFilter={onFilter}
      onClear={onClear}
      options={filtered ? unfiltered.data : data}
    />
  )

  let body
  if (!data) {
    body = report.isError ? (
      <Card>
        <EmptyState
          icon={ChartColumn}
          title={t('analytics.failed')}
          description={report.error?.message}
          action={
            <Button variant="outline" size="sm" onClick={() => report.refetch()}>
              <RefreshCw />
              {t('common.retry')}
            </Button>
          }
        />
      </Card>
    ) : (
      <PageSkeleton />
    )
  } else if (data.summary.requests === 0) {
    body = (
      <Card>
        <EmptyState
          icon={filtered ? SearchX : ChartColumn}
          title={t('analytics.empty.title')}
          description={filtered ? t('analytics.empty.filtered') : t('analytics.empty.text')}
          action={
            filtered ? (
              <Button variant="outline" size="sm" onClick={onClear}>
                {t('analytics.clear')}
              </Button>
            ) : undefined
          }
        />
      </Card>
    )
  } else {
    body = (
      <div className={cn('space-y-10 transition-opacity duration-300', report.isPlaceholderData && 'opacity-60')} aria-busy={report.isFetching}>
        <Comparable value={data.previous.requests > 0}>
          <LeadPanel
            report={data}
            rows={rows}
            hours={hours}
            range={range}
            metric={search.metric ?? 'requests'}
            onMetric={(m) => setSearch({ metric: m === 'requests' ? undefined : m })}
          />
          <SpeedSection report={data} rows={rows} />
          <CostSection report={data} />
          {/* Going into a row of the breakdown is a step that Back undoes. */}
          <BreakdownSection report={data} onFilter={(dim, key) => setSearch({ [dim]: key }, false)} />
          <Heatmap cells={data.heatmap ?? []} tz={tz} />
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <ErrorsCard errors={data.errors ?? []} total={data.summary.requests} />
            <SlowestCard rows={data.slowest ?? []} />
          </div>
        </Comparable>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {header}
      {bar}
      {body}
    </div>
  )
}
