import { Figure, Meter, type Tone } from '@/components/app/figure'
import { fmtCredits } from '@/components/keys/usage-meter'
import { compact, dateTime, timeAgo } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import type { MessageKey } from '@/locales/en'
import { cn } from '@/lib/utils'
import type { KeyUsage } from './usage-data'

const seconds = (iso: string) => Date.parse(iso) / 1000

/** The limits a key has, the one closest to its end first. */
function limitsOf({ limits, period, today }: KeyUsage) {
  const all: { id: string; label: MessageKey; usedLabel: MessageKey; used: number; limit: number; daily: boolean; format: (n: number) => string }[] = [
    { id: 'daily', label: 'usage.leftDaily', usedLabel: 'usage.usedToday', used: today.dailyCredits, limit: limits.dailyCreditLimit, daily: true, format: fmtCredits },
    { id: 'credits', label: 'usage.leftCredits', usedLabel: 'usage.usedCredits', used: period.credits, limit: limits.creditLimit, daily: false, format: fmtCredits },
    { id: 'tokens', label: 'usage.leftTokens', usedLabel: 'usage.usedTokens', used: period.tokens, limit: limits.tokenLimit, daily: false, format: compact },
  ]
  return all
    .filter((l) => l.limit > 0)
    .map((l) => ({ ...l, left: Math.max(0, l.limit - l.used), pct: (100 * l.used) / l.limit }))
    .sort((a, b) => b.pct - a.pct)
}

/** Whether requests with this key work right now, and if not, why and until when. */
export function useKeyStatus(data: KeyUsage | undefined): string {
  const { t, lang } = useI18n()
  if (!data) return ''
  if (data.key.expired) return t('usage.expiredOn', { when: dateTime(data.key.expiresAt, lang) })
  const empty = limitsOf(data).filter((l) => l.left === 0)
  if (empty.some((l) => !l.daily)) return t('usage.stoppedTotal')
  if (empty.length) return t('usage.stoppedDaily', { when: dateTime(seconds(data.today.resetsAt), lang) })
  return t('usage.active')
}

const toneOf = (pct: number): Tone => (pct >= 95 ? 'danger' : pct >= 80 ? 'warning' : 'default')

/** What is left of each limit: the tightest one large, the others beside it. */
export function Remaining({ data }: { data: KeyUsage }) {
  const { t, lang } = useI18n()
  const [first, ...rest] = limitsOf(data)
  if (!first) {
    return <Figure size="lg" label={t('usage.usedToday')} value={fmtCredits(data.today.credits)} hint={t('usage.noLimits')} />
  }
  const resetsAt = seconds(data.today.resetsAt)
  // The figures say what is left and the bars fill with what is used, so each bar says so.
  const below = (l: typeof first) => (
    <p className="mt-2 flex flex-wrap justify-between gap-x-4 text-xs text-muted-foreground tabular">
      <span>{t('usage.usedOf', { used: l.format(l.used) })}</span>
      <span title={l.daily ? `${dateTime(resetsAt, lang)} (${data.timeZone})` : undefined}>
        {l.daily ? t('usage.resets', { when: timeAgo(resetsAt, lang) }) : t('usage.noReset')}
      </span>
    </p>
  )
  return (
    <div className={cn('grid gap-x-10 gap-y-7', rest.length > 0 && 'lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]')}>
      <div className="flex flex-col">
        <Figure size="lg" label={t(first.label)} value={first.format(first.left)} unit={t('usage.ofLimit', { n: first.format(first.limit) })} tone={toneOf(first.pct)} />
        <Meter className="mt-5 h-2" value={first.pct} label={t(first.usedLabel)} />
        {below(first)}
      </div>
      {rest.length > 0 && (
        <div className="flex flex-col justify-center gap-6 lg:border-l lg:pl-10">
          {rest.map((l) => (
            <div key={l.id}>
              <p className="flex items-baseline justify-between gap-4 text-sm">
                <span className="text-muted-foreground">{t(l.label)}</span>
                <span className="tabular">
                  <span className={cn('font-medium', toneOf(l.pct) === 'danger' ? 'text-destructive' : toneOf(l.pct) === 'warning' && 'text-warning')}>{l.format(l.left)}</span>{' '}
                  <span className="text-muted-foreground">{t('usage.ofLimit', { n: l.format(l.limit) })}</span>
                </span>
              </p>
              <Meter className="mt-2" value={l.pct} label={t(l.usedLabel)} />
              {below(l)}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
