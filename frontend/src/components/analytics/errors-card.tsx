import { CircleCheck, CircleHelp } from 'lucide-react'
import { EmptyState } from '@/components/app/empty-state'
import { TablePagination } from '@/components/app/table-pagination'
import { TextLink } from '@/components/app/text-link'
import { unix } from '@/components/logs/history-bits'
import { ERROR_TYPES } from '@/components/logs/log-meta'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { usePagination } from '@/hooks/use-pagination'
import { timeAgo } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import type { AnalyticsError } from '@/lib/types'

export function ErrorsCard({ errors, total }: { errors: AnalyticsError[]; total: number }) {
  const { t, lang } = useI18n()
  const sum = errors.reduce((s, e) => s + e.count, 0)
  const pg = usePagination(errors, { storageKey: 'analytics-errors', pageSize: 10 })
  return (
    <Card className="min-w-0 overflow-hidden pb-0">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:justify-between">
        <div className="min-w-0 space-y-1">
          <CardTitle>
            <h2>{t('analytics.errors')}</h2>
          </CardTitle>
          <CardDescription>{t('analytics.errorsHint')}</CardDescription>
        </div>
        <TextLink to="/logs" className="shrink-0">{t('analytics.viewLogs')}</TextLink>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {errors.length === 0 ? (
          <EmptyState icon={CircleCheck} title={t('analytics.errorsNone')} description={total ? t('analytics.errorsNoneHint') : undefined} />
        ) : (
          <>
            <ul className="divide-y border-t">
              {pg.pageItems.map((e) => {
                const meta = ERROR_TYPES.find((m) => m.id === e.type)
                const Icon = meta?.icon ?? CircleHelp
                return (
                  <li key={`${e.type}-${e.status}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 py-2.5 tabular">
                    <Icon className="row-span-2 mt-0.5 size-4 text-muted-foreground" aria-hidden />
                    <span className="flex min-w-0 items-baseline gap-2 text-sm">
                      <span className="truncate">{t(meta?.label ?? 'logs.err.unknown')}</span>
                      <span className="font-mono text-xs text-muted-foreground">{e.status || '–'}</span>
                    </span>
                    <span className="text-right text-sm">
                      <span className="font-medium">{e.count.toLocaleString()}</span>
                      <span className="ml-2 inline-block w-8 text-xs text-muted-foreground">{sum ? ((100 * e.count) / sum).toFixed(0) + '%' : ''}</span>
                    </span>
                    <span className="line-clamp-2 text-xs break-words text-muted-foreground" title={e.sample}>
                      {e.sample || '–'}
                    </span>
                    <span className="text-right text-xs text-muted-foreground" title={new Date(e.lastSeen).toLocaleString(lang)}>
                      {timeAgo(unix(e.lastSeen), lang)}
                    </span>
                  </li>
                )
              })}
            </ul>
            <TablePagination className="-mx-5 mt-auto" page={pg.page} pageCount={pg.pageCount} pageSize={pg.pageSize} total={pg.total} onPage={pg.setPage} onPageSize={pg.setPageSize} />
          </>
        )}
      </CardContent>
    </Card>
  )
}
