import { Link, useNavigate } from '@tanstack/react-router'
import { ChevronDown, ChevronUp, MessagesSquare, Sparkles } from 'lucide-react'
import { useMemo, useState, type RefObject } from 'react'
import { toast } from 'sonner'
import { CopyButton } from '@/components/app/copy-button'
import { Tile } from '@/components/app/figure'
import { TextLink } from '@/components/app/text-link'
import { prefillFromBody, stashPrefill } from '@/components/playground/prefill'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { usd } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { useRequest } from '@/lib/queries.history'
import type { RequestRecord } from '@/lib/types'
import { DetailBar, DetailLead, DetailSection, DetailSheetContent, ErrorNote, Facts, TimingBar } from './detail-bits'
import { fmtBytes, prettyBody } from './history-bits'
import type { RecordLabels } from './hooks'
import { ENDPOINT_LABEL } from './log-meta'

export function RequestDetailSheet({
  record,
  siblings,
  onSelect,
  labels,
  bodiesEnabled,
  currentConversation,
  fallbackFocus,
}: {
  record: RequestRecord | null
  /** The list the record was opened from, to step through it. */
  siblings: RequestRecord[]
  onSelect: (r: RequestRecord | null) => void
  labels: RecordLabels
  bodiesEnabled: boolean
  /** The conversation already on screen: no link back to it. */
  currentConversation?: string
  /** Takes the focus on close when the row has left the list. */
  fallbackFocus?: RefObject<HTMLElement | null>
}) {
  return (
    <Sheet open={!!record} onOpenChange={(o) => !o && onSelect(null)}>
      <DetailSheetContent className="sm:max-w-[640px]" fallback={fallbackFocus}>
        {record && (
          <>
            <DetailBar log={record}>
              <Stepper record={record} siblings={siblings} onSelect={onSelect} />
            </DetailBar>
            <div key={record.id} className="min-h-0 flex-1 overflow-y-auto">
              <Detail
                record={record}
                onClose={() => onSelect(null)}
                labels={labels}
                bodiesEnabled={bodiesEnabled}
                currentConversation={currentConversation}
              />
            </div>
          </>
        )}
      </DetailSheetContent>
    </Sheet>
  )
}

/**
 * Next and previous request of the list, beside the close button. It walks the
 * list as it was when the sheet opened: live refresh moves the rows underneath.
 */
function Stepper({ record, siblings, onSelect }: { record: RequestRecord; siblings: RequestRecord[]; onSelect: (r: RequestRecord) => void }) {
  const { t } = useI18n()
  const [list] = useState(siblings)
  const i = list.findIndex((r) => r.id === record.id)
  const prev = list[i - 1]
  const next = i >= 0 ? list[i + 1] : undefined
  return (
    <>
      <Button variant="ghost" size="icon-sm" disabled={!prev} onClick={() => prev && onSelect(prev)} aria-label={t('logs.d.prev')} title={t('logs.d.prev')}>
        <ChevronUp />
      </Button>
      <Button variant="ghost" size="icon-sm" disabled={!next} onClick={() => next && onSelect(next)} aria-label={t('logs.d.next')} title={t('logs.d.next')}>
        <ChevronDown />
      </Button>
    </>
  )
}

function Detail({ record, onClose, labels, bodiesEnabled, currentConversation }: { record: RequestRecord; onClose: () => void; labels: RecordLabels; bodiesEnabled: boolean; currentConversation?: string }) {
  const { t, lang } = useI18n()
  const navigate = useNavigate()
  const full = useRequest(record.id)
  const r = full.data ?? record
  const num = (n: number) => n.toLocaleString(lang)

  const prefill = useMemo(
    () => (full.data ? prefillFromBody(full.data.requestBody, full.data.endpoint, full.data.model ?? '', full.data.id) : null),
    [full.data],
  )
  const openInPlayground = () => {
    if (!prefill) return
    if (!stashPrefill({ ...prefill, savedAt: Date.now() })) {
      toast.error(t('logs.pg.storageError'))
      return
    }
    onClose()
    navigate({ to: '/playground', search: { prefill: 1 } })
  }
  const showConversation = !!r.conversationId && r.conversationId !== currentConversation
  const endpoint = ENDPOINT_LABEL[r.endpoint]

  return (
    <>
      <DetailLead
        lead={{
          ...r,
          title: r.model || r.path,
          time: Date.parse(r.time),
          tokens: r.inputTokens + r.outputTokens,
          io: { input: r.inputTokens, output: r.outputTokens },
        }}
        actions={
          (showConversation || prefill) && (
            <>
              {prefill && (
                <Button variant="outline" size="sm" onClick={openInPlayground}>
                  <Sparkles />
                  {t('logs.pg.open')}
                </Button>
              )}
              {showConversation && (
                <Button asChild variant="outline" size="sm">
                  <Link to="/logs" search={{ conversation: r.conversationId }} onClick={onClose}>
                    <MessagesSquare />
                    {t('logs.c.view')}
                  </Link>
                </Button>
              )}
            </>
          )
        }
      />
      <div className="space-y-8 px-6 py-8">
        <ErrorNote status={r.status} type={r.errorType} message={r.error} />
        <TimingBar ttfbMs={r.ttfbMs} durationMs={r.durationMs} />

        <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
          <DetailSection title={t('logs.h.grpRouting')}>
            <Facts
              facts={[
                { label: t('logs.colAccount'), value: labels.account(r) },
                { label: t('logs.accountId'), value: r.accountId || '–', mono: true },
                { label: t('logs.h.colKey'), value: labels.apiKey(r.apiKeyId) },
                { label: t('logs.h.colAttempts'), value: r.attempts > 1 ? <span className="text-warning">{r.attempts}</span> : String(r.attempts || '–') },
                r.fallbackModel && { label: t('cost.fbLogLabel'), value: r.fallbackModel, mono: true },
              ]}
            />
          </DetailSection>
          <DetailSection title={t('logs.h.grpUsage')}>
            <Facts
              facts={[
                { label: t('logs.h.inputTokens'), value: num(r.inputTokens) },
                { label: t('logs.h.outputTokens'), value: num(r.outputTokens) },
                r.cacheReadTokens && { label: t('logs.c.colCacheRead'), value: num(r.cacheReadTokens) },
                r.cacheWriteTokens && { label: t('logs.h.cacheWrite'), value: num(r.cacheWriteTokens) },
                { label: t('logs.colCredits'), value: r.credits ? String(+r.credits.toFixed(6)) : '–' },
                { label: t('pricing.listPrice'), value: r.costUsd ? usd(r.costUsd) : '–' },
              ]}
            />
          </DetailSection>
        </div>

        <DetailSection title={t('logs.h.grpRequest')}>
          <Facts
            facts={[
              { label: t('logs.h.method'), value: [r.method, r.path].filter(Boolean).join(' ') || '–', mono: true },
              { label: t('logs.colEndpoint'), value: endpoint ? t(endpoint) : r.endpoint || '–' },
              { label: t('logs.h.colProtocol'), value: r.protocol || '–' },
              { label: t('logs.h.stream'), value: r.stream ? t('logs.h.yes') : t('logs.h.no') },
              { label: t('logs.h.sizes'), value: `${fmtBytes(r.requestBytes)} / ${fmtBytes(r.responseBytes)}` },
              { label: t('logs.h.requestId'), value: r.id, mono: true, copy: r.id },
              r.conversationId && { label: t('logs.c.id'), value: r.conversationId, mono: true, copy: r.conversationId },
            ]}
          />
        </DetailSection>

        <DetailSection title={t('logs.h.grpClient')}>
          <Facts
            facts={[
              { label: t('logs.h.ip'), value: r.clientIp || '–', mono: true },
              { label: t('logs.h.userAgent'), value: r.userAgent || '–', mono: true },
            ]}
          />
        </DetailSection>

        <Bodies loading={full.isLoading} request={full.data?.requestBody} response={full.data?.responseBody} enabled={bodiesEnabled} />
      </div>
    </>
  )
}

function Bodies({ loading, request, response, enabled }: { loading: boolean; request?: string; response?: string; enabled: boolean }) {
  const { t } = useI18n()
  if (loading) return <Skeleton className="h-32 w-full rounded-2xl" />
  if (!request && !response) {
    return (
      <Tile className="space-y-2.5 text-sm">
        <p className="text-muted-foreground">{enabled ? t('logs.h.noBodies') : t('logs.h.bodiesOff')}</p>
        {!enabled && (
          <TextLink to="/settings" hash="logging">
            {t('logs.h.bodiesOffAction')}
          </TextLink>
        )}
      </Tile>
    )
  }
  return (
    <Tabs defaultValue={request ? 'req' : 'resp'} className="gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base leading-tight">{t('logs.h.bodies')}</h3>
        <TabsList>
          <TabsTrigger value="req" disabled={!request}>
            {t('logs.h.reqBody')}
          </TabsTrigger>
          <TabsTrigger value="resp" disabled={!response}>
            {t('logs.h.respBody')}
          </TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="req">{request && <Body text={request} />}</TabsContent>
      <TabsContent value="resp">{response && <Body text={response} />}</TabsContent>
    </Tabs>
  )
}

function Body({ text }: { text: string }) {
  const { t } = useI18n()
  const pretty = useMemo(() => prettyBody(text), [text])
  return (
    <div className="overflow-hidden rounded-xl bg-tile">
      <div className="flex h-10 items-center justify-between border-b pr-1.5 pl-4 text-xs text-muted-foreground">
        <span>
          {pretty.json ? 'JSON' : t('logs.h.rawText')} · {fmtBytes(new TextEncoder().encode(text).length)}
        </span>
        <CopyButton value={pretty.text} />
      </div>
      <pre tabIndex={0} className="max-h-[420px] overflow-auto p-4 font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
        {pretty.text}
      </pre>
    </div>
  )
}
