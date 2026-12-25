import { useEffect, useMemo } from 'react'
import { Figure, Meter, Tile } from '@/components/app/figure'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useI18n } from '@/lib/i18n'
import { useBudgets } from '@/lib/queries.cost'
import { cn } from '@/lib/utils'
import { calendarDay, creditCount, isBanned, matchesStatus, poolTotals, type PoolAccount, type StatusFilter } from './lib'

const FILTERS: StatusFilter[] = ['all', 'available', 'attention', 'enabled', 'disabled', 'banned']

/** Capacity and health of the pool. The counts are the status filter of the list below. */
export function PoolSummary({
  accounts,
  updatedAt,
  status,
  onStatus,
}: {
  accounts: PoolAccount[]
  /** When the list was loaded; the totals are fetched again with it. */
  updatedAt: number
  status: StatusFilter
  onStatus: (s: StatusFilter) => void
}) {
  const { t, lang } = useI18n()
  const { data, refetch } = useBudgets(false)
  useEffect(() => {
    refetch({ cancelRefetch: false })
  }, [updatedAt, refetch])

  const own = useMemo(() => poolTotals(accounts), [accounts])
  const pool = data?.pool
  const enabled = accounts.filter((a) => a.enabled && !isBanned(a)).length
  const totals = pool?.withLimit ? pool : own
  // From the credits left, not from the gateway's `ratio`, which also counts use beyond an account's limit.
  const leftPct = (100 * totals.remaining) / totals.limit

  return (
    <Tile className="space-y-6 sm:p-6">
      {totals.withLimit > 0 ? (
        <div className="grid gap-x-12 gap-y-4 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-end">
          <Figure
            size="lg"
            label={t('cost.poolTitle')}
            value={creditCount(totals.remaining)}
            unit={t('accounts.usage.of', { limit: creditCount(totals.limit) })}
          />
          <div className="min-w-0 space-y-2.5 lg:pb-0.5">
            <Meter remaining value={100 - leftPct} label={t('cost.poolTitle')} className="h-2" />
            <div className="flex flex-wrap justify-between gap-x-6 gap-y-1 text-[13px] text-muted-foreground">
              <span className="tabular">
                {t('accounts.usage.poolLeft', { pct: leftPct.toFixed(1) })}
                {totals.withLimit < enabled && ` · ${t('accounts.usage.poolKnown', { n: totals.withLimit, total: enabled })}`}
              </span>
              {!!pool?.saturated && (
                <span className="font-medium text-warning">
                  {t('cost.poolSaturated', { n: pool.saturated, pct: Math.round(pool.threshold * 100) })}
                </span>
              )}
              {totals.nextResetDay && <span>{t('cost.poolReset', { date: calendarDay(totals.nextResetDay, lang) })}</span>}
            </div>
          </div>
        </div>
      ) : (
        <div>
          <p className="text-[13px] text-muted-foreground">{t('cost.poolTitle')}</p>
          <p className="mt-1.5 text-sm font-medium">{t('cost.poolUnknown')}</p>
        </div>
      )}

      <div className="scroll-strip -mx-5 px-5 sm:mx-0 sm:px-0">
        <ToggleGroup
          type="single"
          value={status}
          // Pressing the active filter again clears it.
          onValueChange={(v) => onStatus((v || 'all') as StatusFilter)}
          aria-label={t('accounts.filter.label')}
        >
          {FILTERS.map((f) => {
            const n = accounts.filter((a) => matchesStatus(a, f)).length
            return (
              <ToggleGroupItem key={f} value={f} className="gap-1.5 px-3.5">
                {t(`accounts.filter.${f}`)}
                <span
                  className={cn(
                    'tabular font-normal',
                    f === 'attention' && n > 0
                      ? 'font-medium text-warning'
                      : f === status
                        ? 'text-muted-foreground dark:text-stone-300'
                        : 'text-muted-foreground',
                  )}
                >
                  {n}
                </span>
              </ToggleGroupItem>
            )
          })}
        </ToggleGroup>
      </div>
    </Tile>
  )
}
