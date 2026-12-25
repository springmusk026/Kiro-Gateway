import type { ReactNode } from 'react'
import { Meter, StatusText } from '@/components/app/figure'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { dateTime } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import type { Account } from '@/lib/types'
import { cn } from '@/lib/utils'
import type { MessageKey } from '@/locales/en'
import { useAccountActions } from './actions'
import {
  authLabel,
  calendarDay,
  creditCount,
  creditTotals,
  fixFor,
  health,
  isBanned,
  isTrialActive,
  needsAttention,
  planLabel,
  type Fix,
  type Health,
  type PoolAccount,
} from './lib'

const TONE: Record<Health, 'success' | 'warning' | 'danger' | 'muted' | 'info'> = {
  healthy: 'success',
  expired: 'success',
  overages: 'info',
  refreshFailed: 'danger',
  nearLimit: 'warning',
  quota: 'danger',
  noToken: 'danger',
  sysDisabled: 'danger',
  banned: 'danger',
  suspended: 'danger',
  disabled: 'muted',
}

function Tip({ children, tip }: { children: ReactNode; tip?: ReactNode }) {
  if (!tip) return <>{children}</>
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex max-w-full">{children}</span>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">{tip}</TooltipContent>
    </Tooltip>
  )
}

/** The state of an account in words, plus one line on why when there is something to know. */
export function useAccountState(a: PoolAccount) {
  const { t, lang } = useI18n()
  const h = health(a)
  const resets = a.nextResetDate ? t('accounts.usage.resets', { date: calendarDay(a.nextResetDate, lang) }) : ''
  let reason = ''
  if (isBanned(a)) reason = a.banReason || t('accounts.detail.bannedNoReason')
  else if (h === 'noToken') reason = a.refreshError || t('accounts.badge.noTokenTip')
  else if (h === 'refreshFailed') reason = a.refreshError || ''
  else if (h === 'quota' || h === 'nearLimit' || h === 'overages') reason = resets
  else if (h === 'expired') reason = t('accounts.badge.expiredHint')
  return {
    tone: TONE[h],
    // Access tokens expire all the time and renew on use, so that is not a state of its own.
    label: t(`accounts.badge.${h === 'expired' ? 'healthy' : h}`),
    reason,
    fix: fixFor(a),
    /** The row is tinted and offers the fix. */
    problem: needsAttention(a),
  }
}

export function AccountStatus({ account: a, className }: { account: PoolAccount; className?: string }) {
  const { t, lang } = useI18n()
  const s = useAccountState(a)
  const tip = isBanned(a) ? (
    <div className="space-y-1">
      <p>{t('accounts.badge.bannedTip')}</p>
      <p>{s.reason}</p>
      {a.banTime > 0 && <p className="opacity-80">{dateTime(a.banTime, lang)}</p>}
    </div>
  ) : (
    s.reason
  )
  return (
    <Tip tip={tip}>
      <StatusText tone={s.tone} className={cn('min-w-0', className)}>
        <span className="truncate">{s.label}</span>
      </StatusText>
    </Tip>
  )
}

const FIXES: Record<Fix, MessageKey> = {
  reenable: 'accounts.action.reenable',
  overages: 'accounts.action.useOverages',
  refresh: 'accounts.action.retryRefresh',
}

/** The one action that gets a problem account serving again. */
export function FixButton({ account: a, compact, className }: { account: PoolAccount; compact?: boolean; className?: string }) {
  const { t } = useI18n()
  const act = useAccountActions()
  const { fix } = useAccountState(a)
  if (!fix) return null
  return (
    <Button
      size={compact ? 'xs' : 'sm'}
      variant="outline"
      // The small one keeps a 32px target.
      className={cn('bg-card', compact && "relative before:absolute before:-inset-1 before:content-['']", className)}
      disabled={act.busy.has(a.id)}
      onClick={(e) => {
        e.stopPropagation()
        if (fix === 'reenable') act.reenable(a)
        else if (fix === 'refresh') act.refresh(a)
        else act.openDetail(a.id, 'settings', 'overages')
      }}
    >
      {t(FIXES[fix])}
    </Button>
  )
}

/** Plan, sign-in type, region and a raised weight, in one quiet line. */
export function useAccountFacts(a: Account) {
  const { t } = useI18n()
  return [
    (a.subscriptionType || a.subscriptionTitle) && planLabel(a, t),
    authLabel(a, t),
    a.region || 'us-east-1',
    a.weight >= 2 && t('accounts.weight', { n: a.weight }),
  ]
    .filter(Boolean)
    .join(' · ')
}

/** Credits left, with the bar of the limit. `inline` puts both on one line. */
export function CreditsLeft({ account: a, inline }: { account: Account; inline?: boolean }) {
  const { t, lang } = useI18n()
  const { used, limit, left } = creditTotals(a)
  if (limit <= 0) {
    return <span className="text-[13px] text-muted-foreground">{a.lastRefresh ? t('accounts.usage.none') : t('accounts.usage.notLoaded')}</span>
  }
  const tip = [
    t('accounts.usage.used', { used: creditCount(a.usageCurrent), pct: (a.usagePercent * 100).toFixed(1) }),
    a.nextResetDate && t('accounts.usage.resets', { date: calendarDay(a.nextResetDate, lang) }),
    isTrialActive(a) &&
      t('accounts.trial.tip', {
        used: creditCount(a.trialUsageCurrent),
        limit: creditCount(a.trialUsageLimit),
        pct: Math.round(a.trialUsagePercent * 100),
      }),
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className={cn('w-full min-w-0', inline ? 'flex items-center gap-4' : 'space-y-2')}>
          <div className="flex shrink-0 items-baseline gap-1.5 tabular">
            <span className="text-sm font-medium">{creditCount(left)}</span>
            <span className="truncate text-xs text-muted-foreground">
              {t(inline ? 'accounts.usage.leftOf' : 'accounts.usage.of', { limit: creditCount(limit) })}
            </span>
          </div>
          <Meter remaining value={(used / limit) * 100} label={t('accounts.col.credits')} className={cn(inline && 'flex-1')} />
        </div>
      </TooltipTrigger>
      <TooltipContent>{tip}</TooltipContent>
    </Tooltip>
  )
}
