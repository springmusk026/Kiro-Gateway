import { useQuery } from '@tanstack/react-query'
import { KeyRound, Moon, RefreshCw, Sun, TriangleAlert } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { EmptyState } from '@/components/app/empty-state'
import { fieldButton, HalftoneField } from '@/components/app/halftone-field'
import { Logo } from '@/components/app/logo'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { dateTime } from '@/lib/format'
import { LANGS, useI18n } from '@/lib/i18n'
import { useTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { KeyForm } from './key-form'
import { fetchUsage, readKey, storeKey, UsageError } from './usage-data'
import { UsageDetails } from './usage-details'
import { Remaining, useKeyStatus } from './remaining'

const WIDTH = 'mx-auto w-full max-w-6xl px-4 sm:px-8'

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
      <Page title={t('usage.title')} text={t('usage.subtitle')} strip={<KeyForm onSubmit={submit} error={rejected ? t('usage.invalid') : ''} />} />
    )
  }
  if (usage.isLoading) {
    return (
      <Page title={<Skeleton className="h-10 w-56 bg-white/20" />} text={<Skeleton className="h-5 w-72 max-w-full bg-white/20" />} strip={<Skeleton className="h-24 w-full" />}>
        <Skeleton className="h-80 w-full rounded-2xl" />
      </Page>
    )
  }
  if (!usage.data) {
    return (
      <Page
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
    <Page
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
    </Page>
  )
}

/** The blue opening with what matters floating on its edge, then the rest. */
function Page({ shape, title, text, actions, strip, children }: { shape?: number[]; title: ReactNode; text?: ReactNode; actions?: ReactNode; strip: ReactNode; children?: ReactNode }) {
  return (
    <div className="min-h-svh bg-background pb-16">
      <HalftoneField data={shape} edge={150} rise={210}>
        <div className={WIDTH}>
          <TopBar />
          {/* The skyline stays below the buttons, which would be hard to read on it. */}
          <div className="flex flex-col gap-6 pt-10 pb-12 sm:flex-row sm:items-start sm:justify-between sm:pt-14 sm:pb-8">
            <div className="min-w-0">
              <h1 className="font-display text-[34px] leading-[1.08] font-medium tracking-[-0.035em] text-balance break-words sm:text-[44px]">{title}</h1>
              {text && <div className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/90">{text}</div>}
            </div>
            {actions && <div className="flex shrink-0 flex-wrap gap-2.5">{actions}</div>}
          </div>
        </div>
      </HalftoneField>
      <main className={cn(WIDTH, 'relative z-10 -mt-24 space-y-6')}>
        <div className="animate-rise rounded-2xl border border-border bg-card px-5 py-5 shadow-card sm:px-7 sm:py-6">{strip}</div>
        {children}
      </main>
    </div>
  )
}

function TopBar() {
  const { t, lang, setLang } = useI18n()
  const { resolved, setTheme } = useTheme()
  const focus = 'focus-visible:outline-offset-0 focus-visible:outline-white'
  return (
    <header className="flex items-center justify-between gap-3 py-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <Logo className="size-8 shrink-0 rounded-lg" />
        <span className="truncate font-display text-base font-medium tracking-[-0.01em]">Kiro Gateway</span>
      </div>
      <div className="flex items-center gap-1 rounded-full border border-white/25 bg-white/10 p-1 text-xs">
        {LANGS.map((l) => (
          <button
            key={l.id}
            onClick={() => setLang(l.id)}
            aria-pressed={lang === l.id}
            className={cn(
              'h-8 min-w-8 cursor-pointer rounded-full px-2.5 font-semibold transition-colors duration-150',
              focus,
              lang === l.id ? 'bg-white text-stone-950' : 'text-white hover:bg-white/15',
            )}
          >
            {l.short}
          </button>
        ))}
        <button
          onClick={() => setTheme(resolved === 'dark' ? 'light' : 'dark')}
          className={cn('grid size-8 cursor-pointer place-items-center rounded-full text-white transition-colors duration-150 hover:bg-white/15', focus)}
          aria-label={t('common.theme')}
        >
          {/* The icon names the mode a click switches to. */}
          {resolved === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
      </div>
    </header>
  )
}
