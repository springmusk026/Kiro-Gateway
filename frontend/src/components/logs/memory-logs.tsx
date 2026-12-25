import { Filter, ScrollText } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { EmptyState } from '@/components/app/empty-state'
import { Tile } from '@/components/app/figure'
import { PageHeader } from '@/components/app/page-header'
import { TablePagination } from '@/components/app/table-pagination'
import { TextLink } from '@/components/app/text-link'
import { usePrivacyMode } from '@/components/accounts/lib'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Sheet } from '@/components/ui/sheet'
import { usePagination } from '@/hooks/use-pagination'
import { useI18n } from '@/lib/i18n'
import { qk } from '@/lib/queries'
import { useLogsLive } from '@/lib/queries.settings'
import type { RequestLog } from '@/lib/types'
import { DetailBar, DetailLead, DetailSheetContent, ErrorNote, Facts } from './detail-bits'
import { useFresh, useLive, useRecordLabels } from './hooks'
import { ENDPOINT_LABEL, ERROR_TYPES } from './log-meta'
import { RequestTable, RowsSkeleton } from './request-table'
import { SummaryLine, type LogTotals } from './summary-line'
import { FilterChips, FilterPill, focusSearch, isSet, LiveToggle, LogPageActions, RefreshAction, Toolbar, type FilterDef } from './toolbar'

type Keyed = RequestLog & { key: string }
const NO_FILTERS = { status: 'all', endpoint: 'all', errorType: 'all' }

/** Logs have no id; derive a stable key, counting duplicates from the oldest end. */
function withKeys(logs: RequestLog[]): Keyed[] {
  const seen = new Map<string, number>()
  const out: Keyed[] = new Array(logs.length)
  for (let i = logs.length - 1; i >= 0; i--) {
    const l = logs[i]
    const base = `${l.time}|${l.endpoint}|${l.model}|${l.accountId}|${l.status}|${l.tokens}|${l.duration}|${l.error.length}`
    const n = seen.get(base) ?? 0
    seen.set(base, n + 1)
    out[i] = { ...l, key: `${base}#${n}` }
  }
  return out
}

function totalsOf(logs: RequestLog[]): LogTotals {
  const timed = logs.filter((l) => l.status === 'success' && l.duration > 0)
  return {
    requests: logs.length,
    successes: logs.filter((l) => l.status === 'success').length,
    errors: logs.filter((l) => l.status === 'error').length,
    latency: timed.length ? timed.reduce((s, l) => s + l.duration, 0) / timed.length : 0,
    tokens: logs.reduce((s, l) => s + (l.tokens || 0), 0),
    credits: logs.reduce((s, l) => s + (l.credits || 0), 0),
  }
}

/** Logs page without a database: the most recent requests, kept in memory. */
export function MemoryLogs() {
  const { t } = useI18n()
  const [privacy] = usePrivacyMode()
  const labels = useRecordLabels(privacy)
  const [live, setLive] = useLive()
  const logs = useLogsLive(live ? 5_000 : false)
  const [values, setValues] = useState(NO_FILTERS)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Keyed | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const rows = useMemo(() => withKeys(logs.data ?? []), [logs.data])
  const keys = useMemo(() => (logs.data ? rows.map((r) => r.key) : undefined), [logs.data, rows])
  const fresh = useFresh(keys, 'memory')

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (isSet(values.status) && r.status !== values.status) return false
      if (isSet(values.endpoint) && r.endpoint !== values.endpoint) return false
      if (isSet(values.errorType) && (r.errorType || (r.status === 'error' ? 'unknown' : '')) !== values.errorType) return false
      return !s || `${r.model} ${r.accountId} ${labels.accounts[r.accountId] ?? ''} ${r.error}`.toLowerCase().includes(s)
    })
  }, [rows, values, search, labels.accounts])
  const pg = usePagination(filtered, { storageKey: 'memory-logs', pageSize: 50, resetKey: JSON.stringify([values, search]) })

  const reset = () => {
    setValues(NO_FILTERS)
    setSearch('')
    focusSearch(searchRef)
  }
  const setValue = (id: string, v: string) => setValues((p) => ({ ...p, [id]: v }))
  const endpoints = Array.from(new Set(rows.map((r) => r.endpoint).filter(Boolean))).sort()
  const defs: FilterDef[] = [
    {
      id: 'status',
      label: t('logs.colStatus'),
      all: t('logs.allStatuses'),
      options: [
        { value: 'success', label: t('logs.success') },
        { value: 'error', label: t('logs.error') },
      ],
    },
    {
      id: 'endpoint',
      label: t('logs.colEndpoint'),
      all: t('logs.allEndpoints'),
      options: endpoints.map((e) => ({ value: e, label: ENDPOINT_LABEL[e] ? t(ENDPOINT_LABEL[e]) : e })),
    },
    {
      id: 'errorType',
      label: t('logs.colErrorType'),
      all: t('logs.allErrorTypes'),
      options: ERROR_TYPES.map((e) => ({ value: e.id, label: t(e.label), icon: e.icon })),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader title={t('nav.logs')} description={t('page.logs')} actions={<LogPageActions clearBody={t('logs.clearBody')} canClear={rows.length > 0} />} />

      <Tile className="flex flex-col gap-x-8 gap-y-3 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-[80ch] leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">{t('logs.memBannerTitle')}</span> {t('logs.memBannerBody')}
        </p>
        <TextLink to="/settings" hash="logging" className="shrink-0">
          {t('logs.memBannerAction')}
        </TextLink>
      </Tile>

      <div className="space-y-4">
        <Toolbar
          search={search}
          onSearch={setSearch}
          searchRef={searchRef}
          placeholder={t('logs.searchPlaceholder')}
          shortPlaceholder={t('logs.h.searchShort')}
          filters={defs.map((d) => (
            <FilterPill key={d.id} def={d} value={values[d.id as keyof typeof values]} onChange={(v) => setValue(d.id, v)} />
          ))}
          actions={
            <>
              <LiveToggle live={live} onChange={setLive} />
              <RefreshAction keys={[qk.logs]} />
            </>
          }
        />
        <FilterChips defs={defs} values={values} searchRef={searchRef} onRemove={(id) => setValue(id, 'all')} onClear={reset} />

        <Card className="gap-0 overflow-hidden py-0">
          {logs.isLoading ? (
            <RowsSkeleton />
          ) : logs.isError ? (
            <EmptyState
              icon={ScrollText}
              title={t('common.error')}
              description={(logs.error as Error).message}
              action={
                <Button size="sm" variant="outline" onClick={() => logs.refetch()}>
                  {t('common.retry')}
                </Button>
              }
            />
          ) : rows.length === 0 ? (
            <EmptyState icon={ScrollText} title={t('logs.emptyTitle')} description={t('logs.emptyDesc')} />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Filter}
              title={t('logs.noMatchTitle')}
              description={t('logs.noMatchDesc')}
              action={
                <Button size="sm" variant="outline" onClick={reset}>
                  {t('logs.resetFilters')}
                </Button>
              }
            />
          ) : (
            <>
              <SummaryLine totals={totalsOf(filtered)} byStatus={isSet(values.status) || isSet(values.errorType)} />
              <RequestTable
                rows={pg.pageItems.map((r) => ({ ...r, time: r.time * 1000, account: labels.account(r), durationMs: r.duration }))}
                fresh={fresh}
                selected={selected?.key}
                onOpen={(key) => setSelected(rows.find((r) => r.key === key) ?? null)}
              />
              <TablePagination page={pg.page} pageCount={pg.pageCount} pageSize={pg.pageSize} total={pg.total} onPage={pg.setPage} onPageSize={pg.setPageSize} />
            </>
          )}
        </Card>
        <p className="text-xs text-muted-foreground">{t('logs.ringNote')}</p>
      </div>

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DetailSheetContent className="sm:max-w-[520px]" fallback={searchRef}>
          {selected && <MemoryDetail log={selected} account={labels.account(selected)} />}
        </DetailSheetContent>
      </Sheet>
    </div>
  )
}

function MemoryDetail({ log, account }: { log: Keyed; account: string }) {
  const { t } = useI18n()
  const endpoint = ENDPOINT_LABEL[log.endpoint]
  return (
    <>
      <DetailBar log={log} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <DetailLead lead={{ ...log, title: log.model || '–', time: log.time * 1000, durationMs: log.duration }} />
        <div className="space-y-8 px-6 py-8">
          <ErrorNote status={log.status} type={log.errorType} message={log.error} />
          <Facts
            facts={[
              { label: t('logs.colAccount'), value: account },
              { label: t('logs.accountId'), value: log.accountId || '–', mono: true },
              { label: t('logs.colEndpoint'), value: endpoint ? t(endpoint) : log.endpoint || '–' },
            ]}
          />
        </div>
      </div>
    </>
  )
}
