import { Activity } from 'lucide-react'
import { EmptyState } from '@/components/app/empty-state'
import { StatusText } from '@/components/app/figure'
import { fmtCredits } from '@/components/keys/usage-meter'
import { fmtMs } from '@/components/logs/history-bits'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { compact, timeAgo } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import type { KeyUsage } from './usage-data'

function Status({ status }: { status: string }) {
  const { t } = useI18n()
  if (status === 'success') return <StatusText tone="success">{t('usage.ok')}</StatusText>
  if (status === 'cancelled') return <StatusText tone="muted">{t('usage.cancelled')}</StatusText>
  return <StatusText tone="danger">{t('usage.error')}</StatusText>
}

export function RecentRequests({ data }: { data: KeyUsage }) {
  const { t, lang } = useI18n()
  const recent = data.recent ?? []
  return (
    <Card className="min-w-0 gap-3 pb-2">
      <CardHeader>
        <CardTitle>
          <h2 className="tracking-[inherit]">{t('usage.recent')}</h2>
        </CardTitle>
        <CardDescription>{t('usage.recentHint')}</CardDescription>
      </CardHeader>
      <CardContent>
        {recent.length === 0 ? (
          <EmptyState icon={Activity} title={t('usage.noRecent')} />
        ) : (
          <ul className="divide-y">
            {recent.map((r, i) => (
              <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-0.5 py-3 sm:grid-cols-[minmax(0,1fr)_6.5rem_9.5rem]">
                <div className="min-w-0">
                  <p className="truncate font-mono text-[13px]">{r.model || '–'}</p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground tabular">
                    <time dateTime={r.time} title={new Date(r.time).toLocaleString(lang)}>
                      {timeAgo(Date.parse(r.time) / 1000, lang)}
                    </time>
                    {r.durationMs > 0 && ` · ${fmtMs(r.durationMs)}`}
                  </p>
                </div>
                <div className="hidden sm:block">
                  <Status status={r.status} />
                </div>
                <div className="text-right">
                  <div className="text-sm tabular max-sm:hidden">{t('usage.inOut', { in: compact(r.inputTokens), out: compact(r.outputTokens) })}</div>
                  <div className="sm:hidden">
                    <Status status={r.status} />
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground tabular">
                    <span className="sm:hidden">{compact(r.inputTokens)} / {compact(r.outputTokens)} · </span>
                    {t('usage.nCredits', { n: fmtCredits(r.credits) })}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
