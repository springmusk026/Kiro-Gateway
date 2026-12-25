import { Filter, ScrollText } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { EmptyState } from '@/components/app/empty-state'
import { StatusText } from '@/components/app/figure'
import { TablePagination } from '@/components/app/table-pagination'
import { Button } from '@/components/ui/button'
import { usePagination } from '@/hooks/use-pagination'
import { count } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { hk, useAudit } from '@/lib/queries.history'
import type { AuditEvent } from '@/lib/types'
import { cn } from '@/lib/utils'
import { describe, FAILED_LOGIN, FAMILIES, httpStatus, subject, type Family } from './audit-lib'
import { exactTime, rangeHours, RANGES, readRange, writeLocal, type RangeId } from './history-bits'
import { useLogsSearch, useRecordLabels, useSearchText } from './hooks'
import { RowsSkeleton } from './request-table'
import { FilterPill, focusSearch, isSet, RangePill, RefreshAction, Toolbar } from './toolbar'

const RANGE_KEY = 'kiro_audit_range'
const AUDIT_RANGES = RANGES.filter((r) => r.hours >= 24)

interface Entry {
  event: AuditEvent
  family: Family
  sentence: string
  subject: string
}

/** Range, search and kind of event. Held by the page, so they survive the other tabs. */
export function useAuditView() {
  const [range, setRangeState] = useState<RangeId>(() => readRange(RANGE_KEY, '7d'))
  const { search: url, update } = useLogsSearch()
  const [search, setSearch] = useSearchText('auditQ')
  const setRange = (v: RangeId) => {
    setRangeState(v)
    writeLocal(RANGE_KEY, v)
  }
  const setFamily = (v: string) => update({ kind: v === 'all' ? undefined : (v as Family) })
  const clear = () => {
    update({ kind: undefined, auditQ: undefined })
    setSearch('')
  }
  return { range, setRange, family: url.kind ?? 'all', setFamily, search, setSearch, clear }
}

export function AuditTab({ view, privacy }: { view: ReturnType<typeof useAuditView>; privacy: boolean }) {
  const { t, lang } = useI18n()
  const labels = useRecordLabels(privacy)
  const searchRef = useRef<HTMLInputElement>(null)
  const { range, setRange, family, setFamily, search, setSearch } = view
  const audit = useAudit(rangeHours(range), 500)
  const narrowed = isSet(family) || !!search.trim()
  const reset = () => {
    view.clear()
    focusSearch(searchRef)
  }

  const showFailedLogins = () => {
    setSearch(FAILED_LOGIN)
    focusSearch(searchRef)
  }

  const s = search.trim().toLowerCase()
  const entries = (audit.data ?? [])
    .map((event): Entry => {
      const d = describe(event)
      const who = !event.actor || event.actor === 'admin' ? t('logs.audit.admin') : event.actor
      return { event, family: d.family, sentence: t(d.key, { who, action: event.action }), subject: subject(event, d, labels) }
    })
    .filter(({ event: e, family: f, ...x }) => {
      if (isSet(family) && f !== family) return false
      if (!s) return true
      return [x.sentence, x.subject, e.action, e.actor, e.ip, e.target, ...Object.entries(e.detail ?? {}).flat(), t(FAMILIES[f].label)].join(' ').toLowerCase().includes(s)
    })
  const failedLogins = (audit.data ?? []).filter((e) => e.action === FAILED_LOGIN).length
  const pg = usePagination(entries, { storageKey: 'audit', pageSize: 50, resetKey: `${search}|${family}|${range}` })

  const days = useMemo(() => {
    const out: { day: string; entries: Entry[] }[] = []
    for (const e of pg.pageItems) {
      const day = new Date(e.event.time).toLocaleDateString(lang, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
      const last = out[out.length - 1]
      if (last?.day === day) last.entries.push(e)
      else out.push({ day, entries: [e] })
    }
    return out
  }, [pg.pageItems, lang])

  return (
    <div className="space-y-4">
      <Toolbar
        search={search}
        onSearch={setSearch}
        searchRef={searchRef}
        placeholder={t('logs.audit.searchPlaceholder')}
        shortPlaceholder={t('logs.audit.searchShort')}
        filters={
          <>
            <RangePill value={range} onChange={setRange} ranges={AUDIT_RANGES} />
            <FilterPill
              def={{
                id: 'family',
                label: t('logs.audit.kind'),
                all: t('logs.audit.allKinds'),
                options: (Object.keys(FAMILIES) as Family[]).map((f) => ({ value: f, label: t(FAMILIES[f].label), icon: FAMILIES[f].icon })),
              }}
              value={family}
              onChange={setFamily}
            />
          </>
        }
        actions={<RefreshAction keys={[hk.audit]} />}
      />

      {audit.isLoading ? (
        <RowsSkeleton />
      ) : audit.isError ? (
        <EmptyState
          icon={ScrollText}
          title={t('common.error')}
          description={(audit.error as Error).message}
          action={
            <Button size="sm" variant="outline" onClick={() => audit.refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : !audit.data?.length ? (
        <EmptyState icon={ScrollText} title={t('logs.audit.emptyTitle')} description={t('logs.audit.emptyDesc')} />
      ) : !entries.length ? (
        <EmptyState
          icon={Filter}
          title={t('logs.noMatchTitle')}
          description={t('logs.audit.noMatchDesc')}
          action={
            <Button size="sm" variant="outline" onClick={reset}>
              {t('logs.resetFilters')}
            </Button>
          }
        />
      ) : (
        <div className={cn('transition-opacity', audit.isPlaceholderData && 'opacity-60')}>
          <div className="flex min-h-9 flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
            <span className="tabular">{t('logs.audit.count', { n: count(entries.length) })}</span>
            {failedLogins > 0 && !narrowed && (
              <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive-soft hover:text-destructive" onClick={showFailedLogins}>
                {t('logs.audit.failedLogins', { n: failedLogins })}
              </Button>
            )}
            {narrowed && (
              <Button variant="ghost" size="sm" onClick={reset}>
                {t('logs.resetFilters')}
              </Button>
            )}
          </div>
          {days.map((d) => (
            <section key={d.day} className="mt-5 first-of-type:mt-3">
              <h2 className="border-b pb-3 text-base leading-tight">{d.day}</h2>
              <ul className="divide-y border-b">
                {d.entries.map((e, i) => (
                  <EntryRow key={`${e.event.time}-${i}`} entry={e} />
                ))}
              </ul>
            </section>
          ))}
          <TablePagination className="border-t-0 px-0 pt-4" page={pg.page} pageCount={pg.pageCount} pageSize={pg.pageSize} total={pg.total} onPage={pg.setPage} onPageSize={pg.setPageSize} />
        </div>
      )}
    </div>
  )
}

/** Who did what to what, then where from and the action as recorded. */
function EntryRow({ entry: { event: e, family, sentence, subject } }: { entry: Entry }) {
  const { t, lang } = useI18n()
  const Icon = FAMILIES[family].icon
  const status = httpStatus(e)
  const failed = status >= 400
  const alarm = e.action === FAILED_LOGIN
  const detail = Object.entries(e.detail ?? {}).filter(([k]) => k !== 'status')
  const record = [e.action, !failed && status > 0 && status, ...detail.map(([k, v]) => `${k}=${v}`)].filter(Boolean).join(' ')
  return (
    <li className="grid grid-cols-[20px_minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1 py-3 text-sm sm:gap-x-4 xl:grid-cols-[20px_minmax(0,1fr)_minmax(0,340px)_150px_auto]">
      <Icon aria-hidden className={cn('size-4 translate-y-0.5 text-muted-foreground', alarm && 'text-destructive')} />
      <p className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <span className={cn(alarm && 'font-medium text-destructive')}>
          {sentence}
          {subject && <span className="font-medium [overflow-wrap:anywhere]"> {subject}</span>}
        </span>
        {failed && (
          <StatusText tone="danger" className="text-[13px] text-destructive">
            {t('logs.audit.rejected', { status })}
          </StatusText>
        )}
      </p>
      {/* The record itself: columns when there is room, a second line when not. */}
      <p className="flex min-w-0 flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground max-xl:col-span-2 max-xl:col-start-2 max-xl:row-start-2 xl:contents">
        <span className="min-w-0 font-mono [overflow-wrap:anywhere] xl:truncate" title={record}>
          {record}
        </span>
        <span className="min-w-0 truncate">{e.ip && t('logs.audit.from', { ip: e.ip })}</span>
      </p>
      <time dateTime={e.time} title={exactTime(e.time, lang)} className="text-right text-xs text-muted-foreground tabular">
        {new Date(e.time).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })}
      </time>
    </li>
  )
}
