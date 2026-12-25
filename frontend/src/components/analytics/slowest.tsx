import { Link } from '@tanstack/react-router'
import { CircleAlert, CircleCheck, CircleSlash, Timer } from 'lucide-react'
import { EmptyState } from '@/components/app/empty-state'
import { TextLink } from '@/components/app/text-link'
import { fmtMs, unix } from '@/components/logs/history-bits'
import { ENDPOINT_LABEL } from '@/components/logs/log-meta'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { compact, timeAgo } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import type { AnalyticsSlow } from '@/lib/types'

const STATUS = {
  success: { icon: CircleCheck, label: 'logs.success', cls: 'text-success' },
  cancelled: { icon: CircleSlash, label: 'logs.cancelled', cls: 'text-muted-foreground' },
  error: { icon: CircleAlert, label: 'logs.error', cls: 'text-destructive' },
} as const

export function SlowestCard({ rows }: { rows: AnalyticsSlow[] }) {
  const { t, lang } = useI18n()
  return (
    <Card className="min-w-0 pb-2">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:justify-between">
        <div className="min-w-0 space-y-1">
          <CardTitle>
            <h2>{t('analytics.slowest')}</h2>
          </CardTitle>
          <CardDescription>{t('analytics.slowestHint')}</CardDescription>
        </div>
        <TextLink to="/logs" className="shrink-0">{t('analytics.viewLogs')}</TextLink>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <EmptyState icon={Timer} title={t('analytics.slowestNone')} />
        ) : (
          <ul className="divide-y border-t">
            {rows.map((r) => {
              const status = r.status === 'success' || r.status === 'cancelled' ? STATUS[r.status] : STATUS.error
              const endpoint = ENDPOINT_LABEL[r.endpoint]
              const facts = [
                ...(r.status === 'success' ? [] : [t(status.label)]),
                endpoint ? t(endpoint) : r.endpoint || '–',
                `${t('analytics.col.ttfb')} ${r.ttfbMs ? fmtMs(r.ttfbMs) : '–'}`,
                `${t('analytics.col.output')} ${compact(r.outputTokens)}`,
                ...(r.attempts > 1 ? [t('analytics.attemptsN', { n: r.attempts })] : []),
              ]
              return (
                <li key={r.id}>
                  <Link
                    to="/logs"
                    title={t('analytics.viewLogs')}
                    className="-mx-2 grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 rounded-lg px-2 py-2.5 tabular transition-colors hover:bg-muted/50"
                  >
                    <status.icon className={`row-span-2 mt-0.5 size-4 ${status.cls}`} role="img" aria-label={t(status.label)} />
                    <span className="truncate font-mono text-[13px] leading-5" title={r.model}>{r.model || '–'}</span>
                    <span className="text-right text-sm font-medium">{fmtMs(r.durationMs)}</span>
                    <span className="text-xs text-muted-foreground sm:truncate">{facts.join(' · ')}</span>
                    <span className="text-right text-xs text-muted-foreground" title={new Date(r.time).toLocaleString(lang)}>
                      {timeAgo(unix(r.time), lang)}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
