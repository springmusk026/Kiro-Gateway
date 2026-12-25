import { Copy, ExternalLink, KeyRound, Plus, ShieldAlert } from 'lucide-react'
import { EmptyState } from '@/components/app/empty-state'
import { StatusText } from '@/components/app/figure'
import { TablePagination } from '@/components/app/table-pagination'
import { TextLink } from '@/components/app/text-link'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { usePagination } from '@/hooks/use-pagination'
import { useCopy } from '@/hooks/use-copy'
import { useI18n } from '@/lib/i18n'
import { useApiKeys, useSettings } from '@/lib/queries.settings'
import type { ApiKeyView } from '@/lib/types'
import { cn } from '@/lib/utils'
import { KeyRow, ROW_GRID, type KeyRowActions } from './key-row'

/** Whether requests need a key at all: a warning when they do not, or when none would pass. */
function Verification({ keys }: { keys: ApiKeyView[] | undefined }) {
  const { t } = useI18n()
  const { data } = useSettings()
  if (!data) return null
  const on = data.requireApiKey
  const locked = on && !!keys && !keys.some((k) => k.enabled)
  return (
    <div
      className={cn(
        'flex flex-col items-start gap-x-4 gap-y-1.5 border-b px-5 py-3 text-sm sm:flex-row sm:items-center',
        locked ? 'border-transparent bg-destructive-soft' : !on && 'border-transparent bg-warning-soft',
      )}
    >
      <p className="flex min-w-0 items-start gap-2.5">
        {locked || !on ? (
          <ShieldAlert aria-hidden className={cn('mt-0.5 size-4 shrink-0', locked ? 'text-destructive' : 'text-warning')} />
        ) : null}
        <span>
          {on && !locked ? <StatusText tone="success">{t('keys.enforced')}</StatusText> : <span className="font-medium">{on ? t('keys.enforced') : t('keys.notEnforced')}</span>}
          <span className={cn('ml-2', on && !locked ? 'text-muted-foreground' : 'text-foreground/80')}>
            {!on ? t('keys.notEnforcedHint') : locked ? t('keys.enforcedNoKeys') : t('keys.enforcedHint')}
          </span>
        </span>
      </p>
      <TextLink to="/settings" hash="sec-security" className="text-foreground underline underline-offset-4 shrink-0 max-sm:ml-6.5 sm:ml-auto">
        {t('keys.changeInSettings')}
      </TextLink>
    </div>
  )
}

/** The page key holders open with their own key: copy its address or look at it. */
function UsagePageLink() {
  const { t } = useI18n()
  const copyText = useCopy()
  const copy = () => copyText(window.location.origin + '/admin/usage')
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t px-5 py-3.5">
      <p className="min-w-0 text-sm">
        <span className="font-medium">{t('keys.shareUsage')}</span> <span className="text-muted-foreground">{t('keys.shareUsageHint')}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={copy}>
          <Copy />
          {t('keys.shareCopy')}
        </Button>
        <Button asChild variant="ghost" size="sm">
          <a href="/admin/usage" target="_blank" rel="noopener">
            {t('keys.shareOpen')}
            <ExternalLink />
          </a>
        </Button>
      </div>
    </div>
  )
}

export function KeysList({ onCreate, ...actions }: { onCreate: () => void } & KeyRowActions) {
  const { t } = useI18n()
  const keys = useApiKeys()
  const list = keys.data ?? []
  const pg = usePagination(list, { storageKey: 'keys' })

  return (
    <Card className="@container gap-0 overflow-hidden py-0">
      <h2 className="sr-only">{t('keys.title')}</h2>
      <Verification keys={keys.data} />
      {keys.isLoading ? (
        <div className="divide-y">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center justify-between gap-6 px-5 py-4">
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-52" />
              </div>
              <Skeleton className="h-8 w-1/2 max-w-md" />
            </div>
          ))}
        </div>
      ) : keys.isError ? (
        <div className="flex flex-wrap items-center gap-4 p-5 text-sm text-destructive">
          {(keys.error as Error).message}
          <Button size="sm" variant="outline" onClick={() => keys.refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title={t('keys.emptyTitle')}
          description={t('keys.emptyDesc')}
          action={
            <Button data-create-key onClick={onCreate}>
              <Plus />
              {t('keys.add')}
            </Button>
          }
        />
      ) : (
        <>
          {/* Each value repeats its heading for screen readers, so this row is visual only. */}
          <div aria-hidden className={cn('hidden border-b px-5 py-2.5 text-xs text-muted-foreground @4xl:grid', ROW_GRID)}>
            <span>{t('keys.name')}</span>
            <span>{t('keys.colToday')}</span>
            <span>{t('keys.colCredits')}</span>
            <span>{t('keys.tokens')}</span>
            <span>{t('keys.colLastUsed')}</span>
            <span />
          </div>
          <ul className="divide-y">
            {pg.pageItems.map((k) => (
              <KeyRow key={k.id} k={k} {...actions} />
            ))}
          </ul>
          <TablePagination page={pg.page} pageCount={pg.pageCount} pageSize={pg.pageSize} total={pg.total} onPage={pg.setPage} onPageSize={pg.setPageSize} />
        </>
      )}
      {!keys.isLoading && <UsagePageLink />}
    </Card>
  )
}
