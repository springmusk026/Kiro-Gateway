import { Link } from '@tanstack/react-router'
import { ChevronRight, CircleAlert, Copy, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useCopy } from '@/hooks/use-copy'
import { count } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { Markdown } from './markdown'
import type { Turn } from './use-chat'

export function TurnView({ turn, canRetry, onRetry }: { turn: Turn; canRetry: boolean; onRetry: () => void }) {
  return turn.role === 'user' ? <Question text={turn.content} /> : <Reply turn={turn} onRetry={canRetry ? onRetry : undefined} />
}

function Question({ text }: { text: string }) {
  const { t } = useI18n()
  return (
    <div className="ml-auto w-fit max-w-[85%] rounded-2xl bg-tile-strong px-4 py-2.5 text-[15px] leading-relaxed wrap-anywhere whitespace-pre-wrap">
      <span className="sr-only">{t('playground.you')}: </span>
      {text}
    </div>
  )
}

function Reply({ turn, onRetry }: { turn: Turn; onRetry?: () => void }) {
  const { t } = useI18n()
  const { content, thinking, error, pending } = turn
  return (
    <div className="space-y-3">
      <span className="sr-only">{turn.model ?? t('playground.model')}: </span>
      {thinking && <Reasoning text={thinking} live={!!pending && !content} />}
      {content && <Markdown text={content} />}
      {pending && !content && !thinking && <Waiting />}
      {!pending && !content && !error && (
        <p className="text-[15px] text-muted-foreground">{t(turn.stopped ? 'playground.stoppedEarly' : 'playground.noText')}</p>
      )}
      {error && <ReplyError message={error} onRetry={onRetry} />}
      {!pending && <ReplyFooter turn={turn} onRetry={error ? undefined : onRetry} />}
    </div>
  )
}

function Waiting() {
  return (
    <span aria-hidden className="flex h-6 items-center gap-1.5">
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-1.5 animate-pulse rounded-full bg-muted-foreground motion-reduce:animate-none" style={{ animationDelay: `${i * 160}ms` }} />
      ))}
    </span>
  )
}

/** Open while the model is still reasoning, folded away when the answer starts, unless toggled by hand. */
function Reasoning({ text, live }: { text: string; live: boolean }) {
  const { t } = useI18n()
  const [choice, setChoice] = useState<boolean | null>(null)
  const open = choice ?? live
  return (
    <Collapsible open={open} onOpenChange={setChoice}>
      <CollapsibleTrigger className="-ml-1 flex h-8 cursor-pointer items-center gap-1 rounded-full pr-3 pl-1 text-[13px] font-medium text-muted-foreground hover:text-foreground">
        <ChevronRight aria-hidden className={cn('size-4 transition-transform duration-150 ease-out', open && 'rotate-90')} />
        <span className={cn(live && 'animate-pulse motion-reduce:animate-none')}>{t(live ? 'playground.reasoningLive' : 'playground.reasoning')}</span>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-1 ml-[7px] max-w-[35rem] border-l border-border pl-4 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap text-muted-foreground">
        {text}
      </CollapsibleContent>
    </Collapsible>
  )
}

function ReplyError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useI18n()
  return (
    <div role="alert" className="flex gap-3 rounded-2xl bg-destructive-soft p-4 text-sm">
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{t('playground.failed')}</p>
        <p className="mt-1 leading-relaxed wrap-anywhere">{message}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {onRetry && (
            <Button variant="outline" size="sm" className="bg-card" onClick={onRetry}>
              <RotateCcw />
              {t('playground.tryAgain')}
            </Button>
          )}
          <Button asChild variant="ghost" size="sm">
            <Link to="/logs">{t('playground.openLogs')}</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}

/** One quiet line under a reply: what it took, then what can be done with it. */
function ReplyFooter({ turn, onRetry }: { turn: Turn; onRetry?: () => void }) {
  const { t } = useI18n()
  const copy = useCopy()
  const { model, content, stopped, metrics: m } = turn
  const seconds = (ms: number) => (ms / 1000).toFixed(2) + 's'
  const facts = [
    stopped && content && t('playground.stopped'),
    m && seconds(m.total),
    m?.ttft != null && t('playground.ttft', { s: seconds(m.ttft) }),
    !!m?.output && m.total > 0 && t('playground.tps', { n: Math.round(m.output / (m.total / 1000)) }),
    (!!m?.input || !!m?.output) && t('playground.tokens', { in: count(m.input ?? 0), out: count(m.output ?? 0) }),
  ].filter(Boolean)
  if (!content && !facts.length) return null
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {(content || onRetry) && (
        <div className="-ml-2 flex items-center">
          {content && (
            <FooterAction label={t('playground.copy')} onClick={() => void copy(content)}>
              <Copy />
            </FooterAction>
          )}
          {onRetry && (
            <FooterAction label={t('playground.retry')} onClick={onRetry}>
              <RotateCcw />
            </FooterAction>
          )}
        </div>
      )}
      <p className="min-w-0 text-xs leading-relaxed text-muted-foreground tabular">
        {model && <span className="font-mono">{model}</span>}
        {model && facts.length > 0 && ' · '}
        {facts.join(' · ')}
      </p>
    </div>
  )
}

function FooterAction({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={label} onClick={onClick}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
