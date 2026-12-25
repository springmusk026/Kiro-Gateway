import { Fragment, useRef, useState, type ReactNode, type RefObject } from 'react'
import { CopyButton } from '@/components/app/copy-button'
import { Figure, RuleList, StatusText, Tile } from '@/components/app/figure'
import { SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { compact, timeAgo, usd } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { exactTime, fmtMs } from './history-bits'
import { ERROR_TYPES, useStatusLabel } from './log-meta'

/* Parts of the request detail sheet, shared by the database and the in-memory log. */

/**
 * The sheet has no trigger of its own, so it remembers the row it was opened from
 * and returns focus there, or to `fallback` when new requests pushed that row out.
 */
export function DetailSheetContent({ className, fallback, children }: { className?: string; fallback?: RefObject<HTMLElement | null>; children: ReactNode }) {
  const from = useRef<Element | null>(null)
  return (
    <SheetContent
      className={cn('w-full gap-0 p-0', className)}
      onOpenAutoFocus={() => (from.current = document.activeElement)}
      onCloseAutoFocus={(e) => {
        e.preventDefault()
        const row = from.current
        if (row instanceof HTMLElement && row.isConnected) row.focus()
        // The sheet may also close because the page moved on and took the focus.
        else if (document.activeElement === document.body) fallback?.current?.focus()
      }}
    >
      {children}
    </SheetContent>
  )
}

interface Lead {
  title: string
  /** Milliseconds since the epoch. */
  time: number
  durationMs: number
  credits: number
  costUsd?: number
  tokens: number
  io?: { input: number; output: number }
}

/** The bar that stays while the sheet scrolls: how the request ended, and the controls beside the close button. */
export function DetailBar({ log, children }: { log: { status: string; errorType?: string; httpStatus?: number }; children?: ReactNode }) {
  const status = useStatusLabel(log)
  return (
    <div className="flex h-14 shrink-0 items-center gap-3 border-b pr-14 pl-6">
      <StatusText tone={status.tone} className={cn(status.tone === 'danger' && 'text-destructive')}>
        {status.label}
      </StatusText>
      {!!log.httpStatus && <span className="text-sm text-muted-foreground tabular">HTTP {log.httpStatus}</span>}
      {children && <div className="ml-auto flex">{children}</div>}
    </div>
  )
}

/** What happened: model, when, and the three numbers that sum it up. */
export function DetailLead({ lead: l, actions }: { lead: Lead; actions?: ReactNode }) {
  const { t, lang } = useI18n()
  return (
    <SheetHeader className="gap-0 p-6 pb-0">
      <SheetTitle className="font-mono text-xl leading-tight tracking-tight [overflow-wrap:anywhere]">{l.title}</SheetTitle>
      <SheetDescription className="mt-1.5 text-[13px]">
        {exactTime(new Date(l.time).toISOString(), lang)} · {timeAgo(l.time / 1000, lang)}
      </SheetDescription>
      <div className="mt-6 grid grid-cols-3 gap-x-4 sm:gap-x-6">
        <Figure size="md" label={t('logs.colDuration')} value={l.durationMs ? fmtMs(l.durationMs) : '–'} />
        <Figure size="md" label={t('logs.colCredits')} value={l.credits ? l.credits.toFixed(3) : '–'} hint={l.costUsd ? t('logs.d.listPrice', { v: usd(l.costUsd) }) : undefined} />
        <Figure
          size="md"
          label={t('logs.colTokens')}
          value={l.tokens ? compact(l.tokens) : '–'}
          hint={l.io && l.tokens ? t('logs.h.sumInOut', { in: compact(l.io.input), out: compact(l.io.output) }) : undefined}
        />
      </div>
      {actions && <div className="mt-6 flex flex-wrap gap-2">{actions}</div>}
    </SheetHeader>
  )
}

export function DetailSection({ title, aside, className, children }: { title: string; aside?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn('min-w-0', className)}>
      <div className="mb-3 flex min-h-8 items-center justify-between gap-3">
        <h3 className="text-base leading-tight">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

/** Why it failed, in plain words, then the message exactly as recorded. */
export function ErrorNote({ status, type, message }: { status: string; type?: string; message?: string }) {
  const { t } = useI18n()
  if (status === 'success') return null
  const cancelled = status === 'cancelled'
  const meta = ERROR_TYPES.find((e) => e.id === (type || (cancelled ? 'client_closed' : 'unknown')))
  return (
    <Tile className={cn('space-y-3', !cancelled && 'bg-destructive-soft')}>
      <div>
        <h3 className={cn('text-base leading-tight', !cancelled && 'text-destructive')}>{meta ? t(meta.label) : t('logs.error')}</h3>
        {meta && <p className="mt-1.5 text-sm leading-relaxed">{t(meta.hint)}</p>}
      </div>
      {(message || !cancelled) && (
        <div className="flex items-start gap-2 border-t border-foreground/10 pt-3">
          <pre tabIndex={0} className="max-h-48 min-w-0 flex-1 overflow-auto py-1.5 font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
            {message || t('logs.noErrorText')}
          </pre>
          {message && <CopyButton value={message} />}
        </div>
      )}
    </Tile>
  )
}

/** Waiting for the first token against the whole request. */
export function TimingBar({ ttfbMs, durationMs }: { ttfbMs: number; durationMs: number }) {
  const { t } = useI18n()
  if (!durationMs || !ttfbMs) return null
  const wait = Math.min(ttfbMs, durationMs)
  const parts = [
    { label: t('logs.d.wait'), ms: wait, dot: 'bg-stone-400', bar: 'bg-stone-300 dark:bg-stone-600' },
    { label: t('logs.d.generate'), ms: durationMs - wait, dot: 'bg-primary', bar: 'bg-primary' },
  ]
  return (
    <div>
      <div aria-hidden className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
        {parts.map((p) => (
          <span key={p.label} className={cn('min-w-1', p.bar)} style={{ flexGrow: p.ms, flexBasis: 0 }} />
        ))}
      </div>
      <dl className="mt-3 flex flex-wrap justify-between gap-x-6 gap-y-1 text-[13px]">
        {parts.map((p) => (
          <div key={p.label} className="flex items-center gap-2">
            <span aria-hidden className={cn('size-2 rounded-full', p.dot)} />
            <dt className="text-muted-foreground">{p.label}</dt>
            <dd className="font-medium tabular">{fmtMs(p.ms)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export interface Fact {
  label: string
  value: ReactNode
  /** Ids, paths and agents: set in mono, and wrap instead of being cut. */
  mono?: boolean
  copy?: string
}

export function Facts({ facts }: { facts: (Fact | false | undefined | '' | 0)[] }) {
  return (
    <RuleList>
      {facts.map((f) =>
        f ? (
          <div key={f.label} className="flex min-h-11 items-center justify-between gap-6 py-2 text-sm">
            <dt className="shrink-0 text-muted-foreground">{f.label}</dt>
            <dd className={cn('flex min-w-0 items-center gap-1 text-right', f.mono ? 'font-mono text-[12.5px]' : 'font-medium tabular')}>
              <span className="min-w-0 [overflow-wrap:anywhere]">{typeof f.value === 'string' ? <LongValue value={f.value} /> : f.value}</span>
              {f.copy && <CopyButton value={f.copy} className="-mr-2" />}
            </dd>
          </div>
        ) : null,
      )}
    </RuleList>
  )
}

const LONG_VALUE = 160

/** Very long values (user agents, paths) start at a few lines. */
function LongValue({ value }: { value: string }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  if (value.length <= LONG_VALUE) return value
  return (
    <Fragment>
      <span className={cn(open ? 'block' : 'line-clamp-3')}>{value}</span>
      <button type="button" className="mt-1 min-h-6 cursor-pointer font-sans text-xs font-medium text-primary hover:underline" onClick={() => setOpen(!open)}>
        {open ? t('logs.h.showLess') : t('logs.h.showMore', { n: value.length.toLocaleString() })}
      </button>
    </Fragment>
  )
}
