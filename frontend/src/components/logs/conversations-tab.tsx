import { Filter, MessagesSquare } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { EmptyState } from '@/components/app/empty-state'
import { TablePagination } from '@/components/app/table-pagination'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { compact, count, timeAgo, usd } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { hk, useConversationPage } from '@/lib/queries.history'
import type { ConversationSummary } from '@/lib/types'
import type { MessageKey } from '@/locales/en'
import { cn } from '@/lib/utils'
import { exactTime, rangeHours, readRange, shortUA, span, unix, writeLocal, type RangeId } from './history-bits'
import { useCursorPages, useLogsSearch, useRecordLabels, useSearchText, type RecordLabels } from './hooks'
import { RowsSkeleton } from './request-table'
import { focusSearch, RangePill, RefreshAction, Toolbar } from './toolbar'

const RANGE_KEY = 'kiro_conversations_range'
const REFRESH = [hk.requests, hk.storage]

/** Where the user is in the list. Held by the page, so it survives opening a conversation. */
export function useConversationsView() {
  const [range, setRangeState] = useState<RangeId>(() => readRange(RANGE_KEY))
  const [search, setSearch] = useSearchText('conversationQ')
  const { conversationQ: q = '' } = useLogsSearch().search
  const hours = rangeHours(range)
  const pages = useCursorPages('conversations', 25, `${hours}|${q}`)
  const setRange = (v: RangeId) => {
    setRangeState(v)
    writeLocal(RANGE_KEY, v)
  }
  return { range, setRange, hours, search, setSearch, q, pages }
}

/** Conversations: request-log rows grouped by the upstream conversation id. */
export function ConversationsTab({ view, privacy, onOpen }: { view: ReturnType<typeof useConversationsView>; privacy: boolean; onOpen: (id: string) => void }) {
  const { t } = useI18n()
  const labels = useRecordLabels(privacy)
  const searchRef = useRef<HTMLInputElement>(null)
  const { range, setRange, hours, search, setSearch, q, pages } = view
  const list = useConversationPage(hours, q, pages.cursor, pages.pageSize)
  const rows = list.data?.conversations ?? []
  const reset = () => {
    setSearch('')
    focusSearch(searchRef)
  }

  return (
    <div className="space-y-4">
      <Toolbar
        search={search}
        onSearch={setSearch}
        searchRef={searchRef}
        placeholder={t('logs.c.searchPlaceholder')}
        shortPlaceholder={t('logs.c.searchShort')}
        filters={<RangePill value={range} onChange={setRange} />}
        actions={<RefreshAction keys={REFRESH} />}
      />
      <Card className="gap-0 overflow-hidden py-0">
        {list.isLoading ? (
          <RowsSkeleton />
        ) : list.isError ? (
          <EmptyState
            icon={MessagesSquare}
            title={t('common.error')}
            description={(list.error as Error).message}
            action={
              <Button size="sm" variant="outline" onClick={() => list.refetch()}>
                {t('common.retry')}
              </Button>
            }
          />
        ) : rows.length === 0 ? (
          q ? (
            <EmptyState
              icon={Filter}
              title={t('logs.noMatchTitle')}
              description={t('logs.c.noMatchDesc')}
              action={
                <Button size="sm" variant="outline" onClick={reset}>
                  {t('logs.resetFilters')}
                </Button>
              }
            />
          ) : (
            <EmptyState icon={MessagesSquare} title={t('logs.c.emptyTitle')} description={t('logs.c.emptyDesc')} />
          )
        ) : (
          <>
            <ConversationTable rows={rows} labels={labels} dimmed={list.isPlaceholderData} onOpen={onOpen} />
            <TablePagination
              page={pages.index + 1}
              pageCount={pages.index + 1 + (list.data?.hasMore ? 1 : 0)}
              pageSize={pages.pageSize}
              sequential
              shown={rows.length}
              hasNext={!!list.data?.hasMore}
              busy={list.isFetching && list.isPlaceholderData}
              onPage={(p) => pages.goTo(p, rows.at(-1)?.id, list.data?.hasMore)}
              onPageSize={pages.setPageSize}
              sizes={[25, 50, 100]}
            />
          </>
        )}
      </Card>
    </div>
  )
}

const length = (c: ConversationSummary) => span(Date.parse(c.lastSeen) - Date.parse(c.firstSeen))

function ConversationTable({ rows, labels, dimmed, onOpen }: { rows: ConversationSummary[]; labels: RecordLabels; dimmed: boolean; onOpen: (id: string) => void }) {
  const { t, lang } = useI18n()
  const uid = useId()
  const head = (label: MessageKey, className?: string) => <TableHead className={cn('text-xs font-normal text-muted-foreground', className)}>{t(label)}</TableHead>
  return (
    <div className={cn('@container transition-opacity', dimmed && 'opacity-60')}>
      <Table className="hidden text-[13px] @2xl:table [&_td]:px-3 [&_th]:px-3 [&_:is(td,th):first-child]:pl-4 [&_:is(td,th):last-child]:pr-4">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {head('logs.c.colConversation')}
            {head('logs.colModel')}
            {head('logs.colAccount', 'hidden @4xl:table-cell')}
            {head('logs.h.colKey', 'hidden @[68rem]:table-cell')}
            {head('logs.h.colClient', 'hidden @7xl:table-cell')}
            {head('logs.h.colTokensInOut', 'text-right')}
            {head('logs.colCredits', 'text-right')}
            {head('logs.c.colLast', 'text-right')}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((c, i) => (
            <TableRow
              key={c.id}
              onClick={() => onOpen(c.id)}
              className="h-14 cursor-pointer has-[button:focus-visible]:bg-accent has-[button:focus-visible]:outline-2 has-[button:focus-visible]:-outline-offset-2 has-[button:focus-visible]:outline-ring"
            >
              <TableCell className="w-full max-w-0 min-w-[200px]">
                <button type="button" id={`${uid}c${i}`} data-row={c.id} aria-labelledby={`${uid}c${i} ${uid}o${i}`} title={c.id} className="block w-full cursor-pointer truncate text-left font-mono text-[13px] outline-none">
                  {c.id}
                </button>
                <Outcome c={c} id={`${uid}o${i}`} />
              </TableCell>
              <TableCell className="max-w-[200px]">
                <Several className="font-mono" values={c.models ?? []} />
              </TableCell>
              <TableCell className="hidden max-w-[210px] @4xl:table-cell">
                <Several values={(c.accounts ?? []).map((id) => labels.account({ accountId: id }))} />
              </TableCell>
              <TableCell className="hidden max-w-[140px] @[68rem]:table-cell">
                <Several values={(c.apiKeys ?? []).map((id) => labels.apiKey(id))} />
              </TableCell>
              <TableCell className="hidden max-w-[150px] truncate text-muted-foreground @7xl:table-cell" title={c.userAgent}>
                {shortUA(c.userAgent) || '–'}
              </TableCell>
              <TableCell className="text-right tabular" title={c.cacheReadTokens ? `${t('logs.c.colCacheRead')}: ${compact(c.cacheReadTokens)}` : undefined}>
                {compact(c.inputTokens)}
                <span className="text-muted-foreground"> / </span>
                {compact(c.outputTokens)}
              </TableCell>
              <TableCell className="text-right tabular" title={c.costUsd ? t('logs.d.listPrice', { v: usd(c.costUsd) }) : undefined}>
                {c.credits ? c.credits.toFixed(3) : '–'}
              </TableCell>
              <TableCell className="text-right text-muted-foreground tabular" title={exactTime(c.lastSeen, lang)}>
                {timeAgo(unix(c.lastSeen), lang)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <ul className="divide-y @2xl:hidden">
        {rows.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              data-row={c.id}
              onClick={() => onOpen(c.id)}
              className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 px-4 py-3 text-left text-[13px] focus-visible:outline-offset-[-2px]"
            >
              <span className="truncate font-mono">{c.id}</span>
              <span className="text-right text-xs text-muted-foreground">{timeAgo(unix(c.lastSeen), lang)}</span>
              <Outcome c={c} />
              <span className="text-right text-xs text-muted-foreground tabular">{t('logs.nTokens', { n: compact(c.inputTokens + c.outputTokens) })}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** How many requests did not succeed, first so that it is never cut, then "12 requests over 16m 30s". */
function Outcome({ c, id }: { c: ConversationSummary; id?: string }) {
  const { t } = useI18n()
  return (
    <span id={id} className="block truncate text-xs text-muted-foreground">
      {c.errors > 0 && (
        <>
          <span className="font-medium text-destructive">{t('logs.c.errors', { n: c.errors })}</span> ·{' '}
        </>
      )}
      {c.cancelled > 0 && <>{t('logs.c.cancelled', { n: c.cancelled })} · </>}
      {t('logs.c.over', { n: count(c.requests), d: length(c) })}
    </span>
  )
}

/** The first of a few values, with the rest counted and in the title. */
function Several({ values, className }: { values: string[]; className?: string }) {
  if (!values.length) return '–'
  return (
    <span className="flex gap-1.5" title={values.join(', ')}>
      <span className={cn('truncate', className)}>{values[0]}</span>
      {values.length > 1 && <span className="text-muted-foreground tabular">+{values.length - 1}</span>}
    </span>
  )
}
