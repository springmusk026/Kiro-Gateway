import { useQuery } from '@tanstack/react-query'
import { KeyRound, RefreshCw, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { EmptyState } from '@/components/app/empty-state'
import { fieldButton } from '@/components/app/halftone-field'
import { PublicPage } from '@/components/public/public-page'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { dateTime } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { KeyForm } from './key-form'
import { fetchUsage, readKey, storeKey, UsageError } from './usage-data'
import { UsageDetails } from './usage-details'
import { Remaining, useKeyStatus } from './remaining'


export function UsagePage() {
  const { t, lang } = useI18n()
  const [key, setKey] = useState(() => (typeof window === 'undefined' ? '' : readKey()))
  const usage = useQuery({
    queryKey: ['key-usage', key],
    enabled: !!key,
    queryFn: () => fetchUsage(key),
    retry: (n, err) => n < 2 && !(err instanceof UsageError && err.status < 500),
    refetchInterval: 60_000,
    // Fail offline too, instead of pausing without a word.
    networkMode: 'always',
  })
  const status = useKeyStatus(usage.data)
  const rejected = usage.error instanceof UsageError && usage.error.status === 401

  const submit = (v: string) => {
    storeKey(v)
    setKey(v)
  }
  const forget = () => submit('')

  if (!key || rejected) {
    return (
      <PublicPage title={t('usage.title')} text={t('usage.subtitle')} strip={<KeyForm onSubmit={submit} error={rejected ? t('usage.invalid') : ''} />} />
    )
  }
  if (usage.isLoading) {
    return (
      <PublicPage title={<Skeleton className="h-10 w-56 bg-white/20" />} text={<Skeleton className="h-5 w-72 max-w-full bg-white/20" />} strip={<Skeleton className="h-24 w-full" />}>
        <Skeleton className="h-80 w-full rounded-2xl" />
      </PublicPage>
    )
  }
  if (!usage.data) {
    return (
      <PublicPage
        title={t('common.error')}
        strip={
          <EmptyState
            icon={KeyRound}
            title={t('usage.failed', { msg: (usage.error as Error)?.message ?? '' })}
            action={
              <div className="flex gap-2">
                <Button onClick={() => usage.refetch()}>{t('common.retry')}</Button>
                <Button variant="outline" onClick={forget}>
                  {t('usage.switchKey')}
                </Button>
              </div>
            }
          />
        }
      />
    )
  }
  const { data } = usage
  return (
    <PublicPage
      shape={data.daily?.map((d) => d.inputTokens + d.outputTokens)}
      title={data.key.name || t('usage.unnamed')}
      text={
        <div role="status">
          {usage.isError ? (
            <span className="flex items-start gap-2 font-medium text-balance text-white">
              <TriangleAlert aria-hidden className="mt-1 size-4 shrink-0" />
              {t('usage.stale', { msg: usage.error.message, when: dateTime(usage.dataUpdatedAt / 1000, lang) })}
            </span>
          ) : (
            status
          )}
        </div>
      }
      actions={
        <>
          <Button variant="outline" className={fieldButton.glass} onClick={() => usage.refetch()} disabled={usage.isFetching}>
            <RefreshCw className={cn(usage.isFetching && 'animate-spin')} />
            {t('usage.refresh')}
          </Button>
          <Button variant="outline" className={fieldButton.glass} onClick={forget}>
            {t('usage.switchKey')}
          </Button>
        </>
      }
      strip={<Remaining data={data} />}
    >
      <UsageDetails data={data} />
    </PublicPage>
  )
}
