import { Loader2 } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { toast } from 'sonner'
import { CostAlertList } from '@/components/app/cost-alerts'
import { Figure, Meter } from '@/components/app/figure'
import { TextLink } from '@/components/app/text-link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { count } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { useBudgets, useSaveBudgets, useTestAlertWebhook, type DailyUsage } from '@/lib/queries.cost'
import { cn } from '@/lib/utils'
import { SectionCard, SettingRow, SettingRows, describedBy, runSave, useDraft } from './section-card'

const fmt = (n: number) => count(n, { maximumFractionDigits: 2 })
const percent = (n: number) => Math.round(n * 100) + '%'
const NUM = /^\d*\.?\d+$/
/** Where the server starts to warn about a cap (proxy/cost_controls.go). */
const WARN = 0.8

const TIME_ZONES = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []

/** Today's credits against the cap, with the two points where something happens. */
function TodayUsage({ today, limit }: { today: DailyUsage; limit: number }) {
  const { t, lang } = useI18n()
  const ratio = limit > 0 ? today.globalCredits / limit : 0
  const resets = new Date(today.resetsAt).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' })
  return (
    <div>
      <Figure
        label={t('cost.usedToday')}
        value={fmt(today.globalCredits)}
        unit={limit > 0 ? t('cost.ofCap', { limit: fmt(limit) }) : t('cost.credits')}
        tone={ratio >= 1 ? 'danger' : ratio >= WARN ? 'warning' : 'default'}
      />
      {limit > 0 && (
        <div className="mt-4">
          <div className="relative">
            <Meter value={ratio * 100} label={t('cost.usedToday')} className="h-2" />
            <span aria-hidden className="absolute inset-y-0 w-0.5 bg-card" style={{ left: `${WARN * 100}%` }} />
          </div>
          <div className="mt-2 grid grid-cols-[4fr_1fr] text-right text-xs text-muted-foreground tabular">
            <span className="pr-1">{t('cost.markWarn', { n: fmt(limit * WARN) })}</span>
            <span>{t('cost.markCap')}</span>
          </div>
        </div>
      )}
      <p className="mt-3 text-[13px] text-muted-foreground">
        {limit > 0 ? t('cost.resets', { when: resets }) : t('cost.noCapHint', { when: resets })}
      </p>
    </div>
  )
}

type BudgetForm = { limit: string; tz: string; price: string }

/** The global daily cap, the clock it follows and the price used in cost reports. */
export function BudgetsCard() {
  const { t } = useI18n()
  const q = useBudgets()
  const save = useSaveBudgets()
  const server = useMemo<BudgetForm | undefined>(
    () =>
      q.data
        ? {
            limit: q.data.dailyCreditLimit ? String(q.data.dailyCreditLimit) : '',
            tz: q.data.budgetTimeZone,
            price: String(q.data.creditPriceUsd ?? 0.02),
          }
        : undefined,
    [q.data],
  )
  const { draft, setDraft, dirty, reset, commit } = useDraft(server)
  const limitErr = !!draft && draft.limit.trim() !== '' && !NUM.test(draft.limit.trim())
  const priceErr = !!draft && draft.price.trim() !== '' && (!NUM.test(draft.price.trim()) || Number(draft.price) > 100)

  return (
    <SectionCard
      title={t('cost.budgets')}
      description={t('cost.budgetsDesc')}
      loading={!draft}
      dirty={dirty}
      saving={save.isPending}
      saveDisabled={limitErr || priceErr}
      onReset={reset}
      onSave={async () => {
        if (!draft) return
        const patch = {
          dailyCreditLimit: draft.limit.trim() ? Number(draft.limit) : 0,
          budgetTimeZone: draft.tz.trim(),
          // Empty or 0 goes back to the default price.
          creditPriceUsd: draft.price.trim() ? Number(draft.price) : 0,
        }
        if (await runSave(() => save.mutateAsync(patch), t('settings.saved'))) commit()
      }}
    >
      {draft && (
        <SettingRows>
          {q.data?.today && <TodayUsage today={q.data.today} limit={q.data.dailyCreditLimit} />}
          <SettingRow field id="budget-limit" label={t('cost.dailyLimit')} hint={t('cost.dailyLimitHint')} error={limitErr && t('cost.limitInvalid')}>
            <div className="relative">
              <Input
                id="budget-limit"
                inputMode="decimal"
                className="pr-20 tabular"
                placeholder={t('cost.unlimited')}
                value={draft.limit}
                aria-invalid={limitErr}
                aria-describedby={describedBy('budget-limit', limitErr)}
                onChange={(e) => setDraft((d) => ({ ...d, limit: e.target.value }))}
              />
              <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[13px] text-muted-foreground">
                {t('cost.credits')}
              </span>
            </div>
          </SettingRow>
          <SettingRow field id="budget-tz" label={t('cost.timeZone')} hint={t('cost.timeZoneHint')}>
            <Input
              id="budget-tz"
              list="budget-tz-names"
              className="font-mono text-[13px]"
              placeholder="UTC"
              autoComplete="off"
              spellCheck={false}
              value={draft.tz}
              aria-describedby="budget-tz-hint"
              onChange={(e) => setDraft((d) => ({ ...d, tz: e.target.value }))}
            />
            <datalist id="budget-tz-names">
              {TIME_ZONES.map((z) => (
                <option key={z} value={z} />
              ))}
            </datalist>
          </SettingRow>
          <SettingRow
            field
            id="credit-price"
            label={t('pricing.creditPrice')}
            hint={t('pricing.creditPriceHint')}
            error={priceErr && t('pricing.creditPriceInvalid')}
          >
            <div className="relative">
              <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
                $
              </span>
              <Input
                id="credit-price"
                inputMode="decimal"
                className="pl-7 tabular"
                placeholder="0.02"
                value={draft.price}
                aria-invalid={priceErr}
                aria-describedby={describedBy('credit-price', priceErr)}
                onChange={(e) => setDraft((d) => ({ ...d, price: e.target.value }))}
              />
            </div>
          </SettingRow>
        </SettingRows>
      )}
    </SectionCard>
  )
}

/** One thing that can raise an alert: what, when, and where it stands now. */
function Trigger({ name, when, now, level }: { name: string; when: ReactNode; now: ReactNode; level?: 'warning' | 'danger' }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-0.5 py-3 sm:grid-cols-[9rem_minmax(0,1fr)_auto]">
      <span className="text-sm font-medium">{name}</span>
      <span className="col-span-2 text-[13px] leading-relaxed text-muted-foreground max-sm:order-last sm:col-span-1">{when}</span>
      <span className={cn('text-right text-sm font-medium tabular', level === 'danger' && 'text-destructive', level === 'warning' && 'text-warning')}>{now}</span>
    </li>
  )
}

/** What raises an alert, what is active right now, and the webhook. */
export function AlertsCard() {
  const { t } = useI18n()
  const q = useBudgets()
  const save = useSaveBudgets()
  const test = useTestAlertWebhook()
  const server = useMemo(() => (q.data ? { webhook: q.data.alertWebhookURL } : undefined), [q.data])
  const { draft, setDraft, dirty, reset, commit } = useDraft(server)
  const urlErr = !!draft && draft.webhook.trim() !== '' && !/^https?:\/\/\S+$/i.test(draft.webhook.trim())
  const alerts = q.data?.alerts ?? []
  const cap = q.data?.dailyCreditLimit ?? 0
  const used = q.data && cap > 0 ? q.data.today.globalCredits / cap : 0
  const pool = q.data?.pool
  const level = (ratio: number, warn: number) => (ratio >= 1 ? 'danger' : ratio >= warn ? 'warning' : undefined)

  return (
    <SectionCard
      title={t('cost.alerts')}
      description={t('cost.alertsDesc')}
      loading={!draft}
      dirty={dirty}
      saving={save.isPending}
      saveDisabled={urlErr}
      onReset={reset}
      onSave={async () => {
        if (draft && (await runSave(() => save.mutateAsync({ alertWebhookURL: draft.webhook.trim() }), t('settings.saved')))) commit()
      }}
    >
      {draft && (
        <SettingRows>
          <div>
            <h4 className="font-sans text-sm tracking-normal">{t('cost.activeAlerts')}</h4>
            {alerts.length ? (
              <CostAlertList alerts={alerts} className="mt-2.5 space-y-2" />
            ) : (
              <p className="mt-1 text-[13px] text-muted-foreground">{t('cost.noAlerts')}</p>
            )}
          </div>
          <div>
            <h4 className="font-sans text-sm tracking-normal">{t('cost.triggers')}</h4>
            <ul className="mt-1 -mb-3 divide-y divide-border">
              <Trigger
                name={t('cost.dailyLimit')}
                when={cap > 0 ? t('cost.trigCap', { warn: fmt(cap * WARN), cap: fmt(cap) }) : t('cost.trigCapOff')}
                now={cap > 0 ? t('cost.nowAt', { pct: percent(used) }) : t('cost.unlimited')}
                level={level(used, WARN)}
              />
              <Trigger name={t('cost.trigKeys')} when={t('cost.trigKeysWhen')} now={<TextLink to="/keys">{t('cost.trigKeysLink')}</TextLink>} />
              <Trigger
                name={t('cost.trigPool')}
                when={t('cost.trigPoolWhen')}
                now={pool && pool.limit > 0 ? t('cost.nowAt', { pct: percent(pool.ratio) }) : t('cost.trigPoolUnknown')}
                level={level(pool?.ratio ?? 0, 0.9)}
              />
              <Trigger name={t('cost.trigHealth')} when={t('cost.trigHealthWhen')} now={<TextLink to="/accounts">{t('cost.trigHealthLink')}</TextLink>} />
            </ul>
          </div>
          <SettingRow field id="alert-webhook" label={t('cost.webhook')} hint={t('cost.webhookHint')} error={urlErr && t('cost.webhookInvalid')}>
            <Input
              id="alert-webhook"
              type="url"
              className="font-mono text-[13px]"
              placeholder="https://hooks.slack.com/services/…"
              value={draft.webhook}
              aria-invalid={urlErr}
              aria-describedby={describedBy('alert-webhook', urlErr)}
              onChange={(e) => setDraft(() => ({ webhook: e.target.value }))}
            />
            {/* The test goes to the saved URL, so it waits for unsaved edits. */}
            {!!q.data?.alertWebhookURL && !dirty && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2.5"
                disabled={test.isPending}
                onClick={() =>
                  test.mutate(undefined, {
                    onSuccess: () => toast.success(t('cost.testSent')),
                    onError: (e) => toast.error(e.message),
                  })
                }
              >
                {test.isPending && <Loader2 className="animate-spin" />}
                {t('cost.testWebhook')}
              </Button>
            )}
          </SettingRow>
        </SettingRows>
      )}
    </SectionCard>
  )
}
