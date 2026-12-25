import { useId, type ReactNode } from 'react'
import { StatusText } from '@/components/app/figure'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { compact, timeAgo } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import type { MessageKey } from '@/locales/en'
import { cn } from '@/lib/utils'
import { exactTime, fmtMs, isSlow, rowTime } from './history-bits'
import { useStatusLabel } from './log-meta'

/** A request as the table shows it, from the database or from memory. */
export interface LogRow {
  key: string
  /** Milliseconds since the epoch. */
  time: number
  model?: string
  status: string
  errorType?: string
  error?: string
  account: string
  apiKey?: string
  client?: string
  tokens: number
  /** Known for the database history only. */
  io?: { input: number; output: number }
  credits: number
  costUsd?: number
  durationMs: number
  attempts?: number
}

/*
 * Success is the normal case and says nothing on screen (only to a screen
 * reader). A failed or cancelled request says why under the model.
 *
 * Columns give way by the width of the card, not of the window, and under
 * 2xl the table becomes a list. What is hidden is in the detail sheet.
 */
export function RequestTable({ rows, history, selected, fresh, dimmed, onOpen }: { rows: LogRow[]; history?: boolean; selected?: string; fresh: Set<string>; dimmed?: boolean; onOpen: (key: string) => void }) {
  const { t } = useI18n()
  const uid = useId()
  // The tint finds a failure among successes; in a list of failures it is only noise.
  const tinted = rows.some((r) => r.status === 'success')
  const head = (label: MessageKey, className?: string) => <TableHead className={cn('text-xs font-normal text-muted-foreground', className)}>{t(label)}</TableHead>
  return (
    <div className={cn('@container transition-opacity', dimmed && 'opacity-60')}>
      <Table className="hidden text-[13px] @2xl:table [&_td]:px-3 [&_th]:px-3 [&_:is(td,th):first-child]:pl-4 [&_:is(td,th):last-child]:pr-4">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {head('logs.colTime')}
            {head('logs.colModel')}
            {head('logs.colAccount')}
            {history && head('logs.h.colKey', 'hidden @4xl:table-cell')}
            {history && head('logs.h.colClient', 'hidden @[68rem]:table-cell')}
            {head(history ? 'logs.h.colTokensInOut' : 'logs.colTokens', 'text-right')}
            {head('logs.colCredits', 'text-right')}
            {history && head('pricing.listPrice', 'hidden text-right @5xl:table-cell')}
            {head('logs.h.colLatency', 'text-right')}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow
              key={r.key}
              onClick={(e) => {
                // A click beside the button also leaves focus on this row.
                e.currentTarget.querySelector('button')?.focus()
                onOpen(r.key)
              }}
              className={cn(
                // The row carries the focus of the button inside it.
                'h-12 cursor-pointer transition-colors duration-150 has-[button:focus-visible]:bg-accent has-[button:focus-visible]:outline-2 has-[button:focus-visible]:-outline-offset-2 has-[button:focus-visible]:outline-ring',
                tinted && r.status === 'error' && 'bg-destructive-soft/50 hover:bg-destructive-soft',
                fresh.has(r.key) && 'bg-accent duration-700',
                selected === r.key && 'bg-tile-strong',
              )}
            >
              <TableCell id={`${uid}t${i}`} className="text-muted-foreground tabular">
                <RowTime ms={r.time} />
              </TableCell>
              <TableCell className="w-full max-w-0 min-w-[180px]">
                {/* Many rows share a model, so the button is named by how it went and when as well. */}
                <button
                  type="button"
                  id={`${uid}m${i}`}
                  data-row={r.key}
                  aria-labelledby={`${uid}m${i} ${uid}o${i} ${uid}t${i}`}
                  className="block w-full cursor-pointer truncate text-left font-mono text-[13px] outline-none"
                >
                  {r.model || '–'}
                  <OtherAttempts n={r.attempts} />
                </button>
                <Outcome row={r} id={`${uid}o${i}`} />
              </TableCell>
              <TableCell className="max-w-[190px] truncate">{r.account}</TableCell>
              {history && <TableCell className="hidden max-w-[140px] truncate @4xl:table-cell">{r.apiKey}</TableCell>}
              {history && <TableCell className="hidden max-w-[150px] truncate text-muted-foreground @[68rem]:table-cell">{r.client || '–'}</TableCell>}
              <TableCell className="text-right tabular">
                <Tokens row={r} />
              </TableCell>
              <TableCell className="text-right tabular">{r.credits ? r.credits.toFixed(3) : '–'}</TableCell>
              {history && (
                <TableCell className="hidden text-right text-muted-foreground tabular @5xl:table-cell" title={r.costUsd ? t('pricing.costTitle') : undefined}>
                  {r.costUsd ? price(r.costUsd) : '–'}
                </TableCell>
              )}
              <TableCell className={cn('text-right tabular', isSlow(r.durationMs) && 'font-medium text-warning')}>{r.durationMs ? fmtMs(r.durationMs) : '–'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <ul className="divide-y @2xl:hidden">
        {rows.map((r) => (
          <li key={r.key}>
            <button
              type="button"
              data-row={r.key}
              onClick={() => onOpen(r.key)}
              className={cn(
                'grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 px-4 py-3 text-left text-[13px] transition-colors focus-visible:outline-offset-[-2px]',
                tinted && r.status === 'error' && 'bg-destructive-soft/50',
                fresh.has(r.key) && 'bg-accent',
              )}
            >
              <span className="truncate font-mono">
                {r.model || '–'}
                <OtherAttempts n={r.attempts} />
              </span>
              <span className={cn('text-right font-medium tabular', isSlow(r.durationMs) && 'text-warning')}>{r.durationMs ? fmtMs(r.durationMs) : '–'}</span>
              {r.status === 'success' ? (
                <span className="truncate text-xs text-muted-foreground">
                  {[r.account, t('logs.nTokens', { n: compact(r.tokens) })].filter((v) => v !== '–').join(' · ')}
                </span>
              ) : (
                <Outcome row={r} />
              )}
              <span className="text-right text-xs text-muted-foreground tabular"><RowTime ms={r.time} plain /></span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Three decimals line up in a column; the sheet has the exact value. */
const price = (v: number) => (v < 0.001 ? '<$0.001' : '$' + v.toFixed(3))

function RowTime({ ms, plain }: { ms: number; plain?: boolean }) {
  const { lang } = useI18n()
  if (plain) return rowTime(ms, lang)
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span>{rowTime(ms, lang)}</span>
      </TooltipTrigger>
      <TooltipContent>
        {exactTime(new Date(ms).toISOString(), lang)} ({timeAgo(ms / 1000, lang)})
      </TooltipContent>
    </Tooltip>
  )
}

/** Why a request did not succeed; silent for the ones that did. */
function Outcome({ row, id }: { row: LogRow; id?: string }) {
  const status = useStatusLabel(row)
  if (row.status === 'success') return <span id={id} className="sr-only">{status.label}</span>
  return (
    <span id={id} className={cn('flex min-w-0 items-baseline gap-1.5 text-xs', status.tone === 'danger' ? 'text-destructive' : 'text-muted-foreground')}>
      <StatusText tone={status.tone} className="gap-1.5 text-xs [&>span]:size-1.5">
        {status.label}
      </StatusText>
      {row.error && <span className="truncate" title={row.error}>{row.error}</span>}
    </span>
  )
}

function OtherAttempts({ n = 1 }: { n?: number }) {
  const { t } = useI18n()
  if (n <= 1) return null
  return <span className="ml-2 font-sans text-xs text-warning">{t('logs.c.attempts', { n })}</span>
}

function Tokens({ row }: { row: LogRow }): ReactNode {
  if (!row.tokens) return '–'
  if (!row.io) return compact(row.tokens)
  return (
    <>
      {compact(row.io.input)}
      <span className="text-muted-foreground"> / </span>
      {compact(row.io.output)}
    </>
  )
}

export function RowsSkeleton({ rows = 10 }: { rows?: number }) {
  return (
    <div className="divide-y">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-12 items-center gap-6 px-4">
          <Skeleton className="h-3.5 w-16" />
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="ml-auto h-3.5 w-1/3" />
        </div>
      ))}
    </div>
  )
}
