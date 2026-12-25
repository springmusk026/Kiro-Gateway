import { ArrowLeft, MessagesSquare } from 'lucide-react'
import { useMemo, useState, type RefObject } from 'react'
import { CopyButton } from '@/components/app/copy-button'
import { EmptyState } from '@/components/app/empty-state'
import { Spec, SpecGrid } from '@/components/app/figure'
import { TablePagination } from '@/components/app/table-pagination'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { usePagination } from '@/hooks/use-pagination'
import { compact, usd } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { useConversation } from '@/lib/queries.history'
import type { RequestRecord, StorageInfo } from '@/lib/types'
import { cn } from '@/lib/utils'
import { exactTime, fmtMs, rowTime, shortUA, span } from './history-bits'
import { useRecordLabels, type RecordLabels } from './hooks'
import { useStatusLabel } from './log-meta'
import { RequestDetailSheet } from './request-detail'

const sum = (rows: RequestRecord[], pick: (r: RequestRecord) => number | undefined) => rows.reduce((s, r) => s + (pick(r) ?? 0), 0)
/** A pause this long between two turns is worth a line of its own. */
const PAUSE_MS = 60_000

export function ConversationView({ id, headingRef, privacy, storage, onBack }: { id: string; headingRef: RefObject<HTMLHeadingElement | null>; privacy: boolean; storage: StorageInfo; onBack: () => void }) {
  const { t, lang } = useI18n()
  const labels = useRecordLabels(privacy)
  const conv = useConversation(id)
  const reqs = useMemo(() => conv.data?.requests ?? [], [conv.data])
  const [selected, setSelected] = useState<RequestRecord | null>(null)
  const pg = usePagination(reqs, { storageKey: 'conversation-timeline', pageSize: 25, resetKey: id })
  const first = (pg.page - 1) * pg.pageSize
  const cost = sum(reqs, (r) => r.costUsd)
  const errors = reqs.filter((r) => r.status === 'error').length

  return (
    <div className="space-y-6">
      <div>
        <Button variant="ghost" size="sm" className="-ml-3 text-muted-foreground" onClick={onBack}>
          <ArrowLeft />
          {t('logs.c.back')}
        </Button>
        <div className="mt-2 flex items-center gap-1">
          <h2 ref={headingRef} tabIndex={-1} className="min-w-0 truncate font-mono text-base outline-none sm:text-lg" title={id}>
            {id}
          </h2>
          <CopyButton value={id} />
        </div>
        {reqs[0]?.userAgent && (
          <p className="text-sm text-muted-foreground" title={reqs[0].userAgent}>
            {shortUA(reqs[0].userAgent)}
          </p>
        )}
      </div>

      {conv.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-10 w-full" />
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="ml-24 h-12" />
          ))}
        </div>
      ) : conv.isError ? (
        <EmptyState
          icon={MessagesSquare}
          title={t('logs.c.notFound')}
          description={(conv.error as Error).message}
          action={
            <Button size="sm" variant="outline" onClick={onBack}>
              {t('logs.c.back')}
            </Button>
          }
        />
      ) : (
        <>
          <SpecGrid className="border-y py-5 sm:grid-cols-4 xl:grid-cols-8">
            <Spec label={t('logs.c.colRequests')}>{reqs.length.toLocaleString(lang)}</Spec>
            <Spec label={t('logs.c.failed')} tone={errors ? 'danger' : 'default'}>
              {errors}
            </Spec>
            <Spec label={t('logs.c.duration')}>{reqs.length ? span(Date.parse(reqs[reqs.length - 1].time) - Date.parse(reqs[0].time)) : '–'}</Spec>
            <Spec label={t('logs.h.inputTokens')}>{compact(sum(reqs, (r) => r.inputTokens))}</Spec>
            <Spec label={t('logs.h.outputTokens')}>{compact(sum(reqs, (r) => r.outputTokens))}</Spec>
            <Spec label={t('logs.c.colCacheRead')}>{compact(sum(reqs, (r) => r.cacheReadTokens))}</Spec>
            <Spec label={t('logs.colCredits')}>{sum(reqs, (r) => r.credits).toFixed(3)}</Spec>
            <Spec label={t('pricing.listPrice')}>{cost ? usd(cost) : '–'}</Spec>
          </SpecGrid>
          {conv.data?.truncated && <p className="text-[13px] text-muted-foreground">{t('logs.c.truncated', { n: reqs.length })}</p>}
          <div>
            <ol>
              {pg.pageItems.map((r, i) => (
                <Turn
                  key={r.id}
                  r={r}
                  n={first + i + 1}
                  previous={reqs[first + i - 1]}
                  last={i === pg.pageItems.length - 1}
                  labels={labels}
                  onOpen={() => setSelected(r)}
                />
              ))}
            </ol>
            <TablePagination className="mt-4" page={pg.page} pageCount={pg.pageCount} pageSize={pg.pageSize} total={pg.total} onPage={pg.setPage} onPageSize={pg.setPageSize} />
          </div>
        </>
      )}
      <RequestDetailSheet
        record={selected}
        siblings={reqs}
        onSelect={setSelected}
        labels={labels}
        bodiesEnabled={storage.logBodiesKB > 0}
        currentConversation={id}
      />
    </div>
  )
}

/** One request of the conversation: when, on what, and how it went. */
function Turn({ r, n, previous, last, labels, onOpen }: { r: RequestRecord; n: number; previous?: RequestRecord; last: boolean; labels: RecordLabels; onOpen: () => void }) {
  const { t, lang } = useI18n()
  const status = useStatusLabel(r)
  const ok = r.status === 'success'
  const failed = status.tone === 'danger'
  const at = Date.parse(r.time)
  const pause = previous ? at - Date.parse(previous.time) : 0
  return (
    <>
      {pause >= PAUSE_MS && (
        <li className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3 sm:grid-cols-[88px_28px_minmax(0,1fr)]">
          <span className="max-sm:hidden" />
          <span aria-hidden className="mx-auto h-9 border-l border-dashed border-input" />
          <span className="self-center px-3 text-xs text-muted-foreground">{t('logs.c.later', { d: span(pause) })}</span>
        </li>
      )}
      <li className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-3 sm:grid-cols-[88px_28px_minmax(0,1fr)]">
        <span className="pt-3.5 text-xs text-muted-foreground tabular max-sm:hidden" title={exactTime(r.time, lang)}>
          {rowTime(at, lang)}
        </span>
        <span aria-hidden className="relative flex justify-center">
          {!last && <span className="absolute top-9 bottom-[-9px] border-l border-input" />}
          <span className={cn('mt-2 grid size-7 place-items-center rounded-full bg-tile-strong text-xs font-medium tabular', failed && 'bg-destructive-soft text-destructive')}>{n}</span>
        </span>
        <button
          type="button"
          onClick={onOpen}
          className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-1 rounded-xl px-3 py-2.5 text-left text-[13px] transition-colors hover:bg-tile focus-visible:outline-offset-0"
        >
          <span className="truncate">
            <span className="font-mono">{r.model || '–'}</span>
            {ok ? <span className="sr-only">{status.label}</span> : <span className={cn('ml-3 font-medium', failed ? 'text-destructive' : 'text-muted-foreground')}>{status.label}</span>}
            {r.attempts > 1 && <span className="ml-3 text-xs text-warning">{t('logs.c.attempts', { n: r.attempts })}</span>}
          </span>
          <span className="text-right font-medium tabular">{r.durationMs ? fmtMs(r.durationMs) : '–'}</span>
          <span className={cn('truncate text-xs text-muted-foreground', failed && r.error && 'text-destructive')}>
            {failed && r.error ? r.error : `${labels.account(r)} · ${labels.apiKey(r.apiKeyId)}`}
          </span>
          <span className="text-right text-xs text-muted-foreground tabular">
            <span className="sm:hidden">{rowTime(at, lang)}</span>
            <span className="max-sm:hidden">{t('logs.h.sumInOut', { in: compact(r.inputTokens), out: compact(r.outputTokens) })}</span>
          </span>
        </button>
      </li>
    </>
  )
}
