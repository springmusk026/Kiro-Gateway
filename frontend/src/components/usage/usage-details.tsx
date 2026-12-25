import type { ReactNode } from 'react'
import { RuleList, RuleRow, Spec, SpecGrid, Tile } from '@/components/app/figure'
import { fmtCount, fmtCredits } from '@/components/keys/usage-meter'
import { compact, dateTime } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { DailyChart } from './daily-chart'
import { RecentRequests } from './recent-requests'
import type { KeyUsage } from './usage-data'

/** Everything below what is left: the days, the totals, the latest requests and the key's own rules. */
export function UsageDetails({ data }: { data: KeyUsage }) {
  const { t } = useI18n()
  if (!data.history) {
    return (
      <div className="space-y-6">
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Totals data={data} />
          <AboutKey data={data} />
        </div>
        <p className="text-sm text-muted-foreground">{t('usage.noHistory')}</p>
      </div>
    )
  }
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-6">
        <DailyChart data={data} />
        <RecentRequests data={data} />
      </div>
      {/* On a phone the totals come first; the key's rules can wait until after the requests. */}
      <div className="contents lg:block lg:space-y-6">
        <div className="min-w-0 max-lg:order-first">
          <Totals data={data} />
        </div>
        <div className="min-w-0">
          <AboutKey data={data} />
        </div>
      </div>
    </div>
  )
}

function Totals({ data: { today, period, history } }: { data: KeyUsage }) {
  const { t } = useI18n()
  return (
    <Tile className="space-y-6">
      <Group title={t('usage.today')}>
        <Spec label={t('usage.credits')}>{fmtCredits(today.credits)}</Spec>
        {history && (
          <>
            <Spec label={t('usage.requests')}>{fmtCount(today.requests)}</Spec>
            <Spec label={t('usage.tokensIn')}>{compact(today.inputTokens)}</Spec>
            <Spec label={t('usage.tokensOut')}>{compact(today.outputTokens)}</Spec>
          </>
        )}
      </Group>
      <Group title={t('usage.period')} className="border-t pt-5">
        <Spec label={t('usage.credits')}>{fmtCredits(period.credits)}</Spec>
        <Spec label={t('usage.requests')}>{fmtCount(period.requests)}</Spec>
        <Spec label={t('usage.tokens')}>{compact(period.tokens)}</Spec>
      </Group>
    </Tile>
  )
}

function Group({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <section className={className}>
      <h2 className="mb-4 text-base leading-tight">{title}</h2>
      <SpecGrid>{children}</SpecGrid>
    </section>
  )
}

function AboutKey({ data: { key, limits, timeZone } }: { data: KeyUsage }) {
  const { t, lang } = useI18n()
  const models = limits.allowedModels ?? []
  const limit = (n: number) => (n > 0 ? fmtCount(n) : t('usage.unlimited'))
  return (
    <section className="px-5 lg:px-0">
      <h2 className="mb-3 text-base leading-tight">{t('usage.about')}</h2>
      <RuleList>
        <RuleRow label={t('usage.keyLabel')}>
          <code className="font-mono text-[13px] font-normal">{key.keyHint}</code>
        </RuleRow>
        <RuleRow label={t('usage.rpm')}>{limit(limits.rpmLimit)}</RuleRow>
        <RuleRow label={t('usage.capDaily')}>{limit(limits.dailyCreditLimit)}</RuleRow>
        <RuleRow label={t('usage.capCredits')}>{limit(limits.creditLimit)}</RuleRow>
        <RuleRow label={t('usage.capTokens')}>{limit(limits.tokenLimit)}</RuleRow>
        <RuleRow label={t('usage.expires')}>{key.expiresAt ? <span className={key.expired ? 'text-destructive' : undefined}>{dateTime(key.expiresAt, lang)}</span> : t('usage.never')}</RuleRow>
        <RuleRow label={t('usage.lastUsed')}>{key.lastUsedAt ? dateTime(key.lastUsedAt, lang) : t('keys.neverUsed')}</RuleRow>
        <RuleRow label={t('usage.timeZone')}>{timeZone}</RuleRow>
        <div className="flex items-baseline justify-between gap-6 py-3 text-sm">
          <dt className="shrink-0 text-muted-foreground">{t('usage.models')}</dt>
          {models.length ? (
            <dd className="min-w-0 space-y-1 text-right font-mono text-[13px] break-all">
              {models.map((m) => (
                <div key={m}>{m}</div>
              ))}
            </dd>
          ) : (
            <dd className="font-medium">{t('usage.allModels')}</dd>
          )}
        </div>
      </RuleList>
    </section>
  )
}
