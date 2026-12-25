import { Download, Filter, ScrollText } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { EmptyState } from '@/components/app/empty-state'
import { TablePagination } from '@/components/app/table-pagination'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useI18n } from '@/lib/i18n'
import { hk, requestsExportUrl, useRequestPage, useUsageBy } from '@/lib/queries.history'
import type { RequestFilters, RequestRecord, StorageInfo } from '@/lib/types'
import { HISTORY_ENDPOINTS, rangeHours, readRange, shortUA, writeLocal, type RangeId } from './history-bits'
import { useCursorPages, useDebounced, useFresh, useLive, useRecordLabels, type RecordLabels } from './hooks'
import { ENDPOINT_LABEL, ERROR_TYPES } from './log-meta'
import { RequestDetailSheet } from './request-detail'
import { RequestTable, RowsSkeleton, type LogRow } from './request-table'
import { HistorySummary } from './summary-line'
import { FilterChips, FilterPill, focusSearch, IconAction, isSet, LiveToggle, MoreFilters, RangePill, RefreshAction, Toolbar, type FilterDef } from './toolbar'

const RANGE_KEY = 'kiro_logs_range'
const NO_FILTERS = { status: 'all', model: 'all', account: 'all', apiKey: 'all', endpoint: 'all', errorType: 'all' }
const REFRESH = [hk.requests, hk.usage, hk.storage]

/** What the user is looking at in the list. Held by the page, so it survives other tabs and conversations. */
export function useRequestsView() {
  const [range, setRangeState] = useState<RangeId>(() => readRange(RANGE_KEY))
  const [values, setValues] = useState(NO_FILTERS)
  const [search, setSearch] = useState('')
  const q = useDebounced(search, 300)
  const setRange = (v: RangeId) => {
    setRangeState(v)
    writeLocal(RANGE_KEY, v)
  }
  const setValue = (id: string, v: string) => setValues((p) => ({ ...p, [id]: v }))
  const clear = () => {
    setValues(NO_FILTERS)
    setSearch('')
  }
  const filters: RequestFilters = { ...values, q, hours: rangeHours(range) }
  const filterKey = JSON.stringify(filters)
  const pages = useCursorPages('requests', 50, filterKey)
  return { range, setRange, values, setValue, search, setSearch, clear, filters, filterKey, pages }
}

interface RequestsTabProps {
  view: ReturnType<typeof useRequestsView>
  privacy: boolean
  storage: StorageInfo
  /** The request on screen in the sheet, to come back to its row later. */
  onViewed: (id: string) => void
}

export function RequestsTab({ view, privacy, storage, onViewed }: RequestsTabProps) {
  const { t } = useI18n()
  const labels = useRecordLabels(privacy)
  const [live, setLive] = useLive()
  const [selected, setSelected] = useState<RequestRecord | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const { range, setRange, values, setValue, search, setSearch, filters, filterKey, pages } = view
  const select = (r: RequestRecord | null) => {
    setSelected(r)
    if (r) onViewed(r.id)
  }
  const reset = () => {
    view.clear()
    focusSearch(searchRef)
  }

  // "All" for the usage endpoints means the whole retention window.
  const usageHours = filters.hours || (storage.logRetentionDays || 30) * 24 + 24
  const narrowed = Object.values(values).some(isSet) || !!filters.q?.trim()
  const list = useRequestPage(filters, pages.cursor, pages.pageSize, live ? 5_000 : false)
  const firstPage = useRequestPage(filters, undefined, pages.pageSize)
  const total = firstPage.data?.total
  const totalCapped = !!firstPage.data?.totalCapped
  const records = useMemo(() => list.data?.records ?? [], [list.data])
  const ids = useMemo(() => (list.data && !list.isPlaceholderData ? list.data.records.map((r) => r.id) : undefined), [list.data, list.isPlaceholderData])
  const fresh = useFresh(ids, filterKey + pages.index)

  const [status, model, ...more] = useFilterDefs(labels, usageHours, values.model)
  const defs = [status, model, ...more]

  return (
    <div className="space-y-4">
      <Toolbar
        search={search}
        onSearch={setSearch}
        searchRef={searchRef}
        placeholder={t('logs.h.searchPlaceholder')}
        shortPlaceholder={t('logs.h.searchShort')}
        filters={
          <>
            <RangePill value={range} onChange={setRange} />
            <FilterPill def={status} value={values.status} onChange={(v) => setValue('status', v)} />
            <FilterPill def={model} value={values.model} onChange={(v) => setValue('model', v)} />
          </>
        }
        more={<MoreFilters defs={more} values={values} onChange={setValue} />}
        actions={
          <>
            <LiveToggle live={live} onChange={setLive} />
            <RefreshAction keys={REFRESH} />
            <IconAction label={t('logs.csv.export')} tooltip={t('logs.csv.hint')} asChild>
              <a href={requestsExportUrl(filters)} download>
                <Download />
              </a>
            </IconAction>
          </>
        }
      />
      <FilterChips defs={defs} values={values} searchRef={searchRef} onRemove={(id) => setValue(id, 'all')} onClear={reset} />

      <Card className="gap-0 overflow-hidden py-0">
        {!list.isError && (list.isLoading || records.length > 0) && (
          <HistorySummary
            rows={records}
            narrowed={narrowed}
            byStatus={isSet(values.status) || isSet(values.errorType)}
            usageHours={usageHours}
            total={total === undefined ? undefined : total.toLocaleString() + (totalCapped ? '+' : '')}
            loading={list.isLoading}
          />
        )}
        {list.isLoading ? (
          <RowsSkeleton />
        ) : list.isError ? (
          <EmptyState
            icon={ScrollText}
            title={t('common.error')}
            description={(list.error as Error).message}
            action={
              <Button size="sm" variant="outline" onClick={() => list.refetch()}>
                {t('common.retry')}
              </Button>
            }
          />
        ) : records.length === 0 ? (
          narrowed ? (
            <EmptyState
              icon={Filter}
              title={t('logs.noMatchTitle')}
              description={t('logs.h.noMatchDesc')}
              action={
                <Button size="sm" variant="outline" onClick={reset}>
                  {t('logs.resetFilters')}
                </Button>
              }
            />
          ) : (
            <EmptyState icon={ScrollText} title={t('logs.h.emptyTitle')} description={t('logs.h.emptyDesc')} />
          )
        ) : (
          <>
            <RequestTable
              history
              rows={records.map((r) => toRow(r, labels))}
              fresh={fresh}
              selected={selected?.id}
              dimmed={list.isPlaceholderData}
              onOpen={(id) => select(records.find((r) => r.id === id) ?? null)}
            />
            <TablePagination
              page={pages.index + 1}
              pageCount={pages.index + 1 + (list.data?.hasMore ? 1 : 0)}
              pageSize={pages.pageSize}
              total={total}
              totalCapped={totalCapped}
              sequential
              shown={records.length}
              hasNext={!!list.data?.hasMore}
              busy={list.isFetching && list.isPlaceholderData}
              onPage={(p) => pages.goTo(p, records.at(-1)?.id, list.data?.hasMore)}
              onPageSize={pages.setPageSize}
              sizes={[25, 50, 100]}
            />
          </>
        )}
      </Card>

      <RequestDetailSheet record={selected} siblings={records} onSelect={select} labels={labels} bodiesEnabled={storage.logBodiesKB > 0} fallbackFocus={searchRef} />
    </div>
  )
}

function toRow(r: RequestRecord, labels: RecordLabels): LogRow {
  return {
    key: r.id,
    time: Date.parse(r.time),
    model: r.model,
    status: r.status,
    errorType: r.errorType,
    error: r.error,
    account: labels.account(r),
    apiKey: labels.apiKey(r.apiKeyId),
    client: shortUA(r.userAgent),
    tokens: r.inputTokens + r.outputTokens,
    io: { input: r.inputTokens, output: r.outputTokens },
    credits: r.credits,
    costUsd: r.costUsd,
    durationMs: r.durationMs,
    attempts: r.attempts,
  }
}

/** Every filter of the history, most used first. */
function useFilterDefs(labels: RecordLabels, usageHours: number, currentModel: string): FilterDef[] {
  const { t } = useI18n()
  const models = useUsageBy('model', usageHours, 50)
  const ids = (models.data ?? []).map((g) => g.key).filter(Boolean)
  if (isSet(currentModel) && !ids.includes(currentModel)) ids.unshift(currentModel)
  return [
    {
      id: 'status',
      label: t('logs.colStatus'),
      all: t('logs.allStatuses'),
      options: [
        { value: 'success', label: t('logs.success') },
        { value: 'error', label: t('logs.error') },
        { value: 'cancelled', label: t('logs.cancelled') },
      ],
    },
    { id: 'model', label: t('logs.colModel'), all: t('logs.h.allModels'), mono: true, options: ids.map((m) => ({ value: m, label: m })) },
    {
      id: 'account',
      label: t('logs.colAccount'),
      all: t('logs.h.allAccounts'),
      options: Object.entries(labels.accounts)
        .sort((a, b) => a[1].localeCompare(b[1]))
        .map(([id, email]) => ({ value: id, label: email ? labels.email(email) : id.slice(0, 8) })),
    },
    { id: 'apiKey', label: t('logs.h.colKey'), all: t('logs.h.allKeys'), options: labels.keys.map((k) => ({ value: k.id, label: k.name || k.keyHint })) },
    {
      id: 'endpoint',
      label: t('logs.colEndpoint'),
      all: t('logs.allEndpoints'),
      options: HISTORY_ENDPOINTS.map((e) => ({ value: e, label: t(ENDPOINT_LABEL[e]) })),
    },
    {
      id: 'errorType',
      label: t('logs.colErrorType'),
      all: t('logs.allErrorTypes'),
      options: ERROR_TYPES.map((e) => ({ value: e.id, label: t(e.label), icon: e.icon })),
    },
  ]
}
