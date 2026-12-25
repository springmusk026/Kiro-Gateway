import type { ReactNode } from 'react'
import { RuleList, SectionTitle } from '@/components/app/figure'
import { TextLink } from '@/components/app/text-link'
import { compact, timeAgo, usd } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { kiroCost, pricesFetchedAt, pricesLoaded } from '@/lib/pricing'
import type { AnalyticsReport } from '@/lib/types'
import { CacheCard } from './cache'
import { Delta } from './delta'
import { InfoTip } from './info-tip'
import { ratio } from './lib'

/** A bill line: what it is and how it was worked out, then the amount and its change. */
function Line({ label, hint, value, delta }: { label: string; hint?: string; value: ReactNode; delta?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-6 py-3 text-sm">
      <dt className="min-w-0">
        {label}
        {hint && <span className="mt-0.5 block text-xs text-muted-foreground tabular">{hint}</span>}
      </dt>
      <dd className="shrink-0 text-right font-medium tabular">
        {value}
        {delta && <span className="mt-0.5 flex justify-end">{delta}</span>}
      </dd>
    </div>
  )
}

/**
 * API list price against what Kiro charged (credits × credit price), where the list prices come
 * from, and what the prompt cache saved. Kiro's spend is computed here; the server stores only credits.
 */
export function CostSection({ report }: { report: AnalyticsReport }) {
  const { t, lang } = useI18n()
  const s = report.summary
  const p = report.previous
  const price = report.creditPriceUsd
  const loaded = pricesLoaded(report.pricing)
  const kiro = kiroCost(s.credits, price)
  const list = s.costUsd ?? 0
  const saved = list - kiro
  const fetched = pricesFetchedAt(report.pricing)
  const credits = s.credits.toLocaleString(undefined, { maximumFractionDigits: s.credits >= 100 ? 0 : 2 })
  const cached = Math.min(1, ratio(s.cacheReadTokens, s.inputTokens))

  const source =
    report.pricing && !report.pricing.enabled
      ? t('pricing.off')
      : loaded
        ? t('pricing.source', { ago: fetched ? timeAgo(fetched, lang) : '–' })
        : t('pricing.notLoaded')

  return (
    <section className="space-y-4">
      <SectionTitle
        title={t('pricing.section')}
        description={
          <span className="flex items-center gap-1">
            {source}
            <InfoTip label={t('pricing.about')}>{t('pricing.note')}</InfoTip>
          </span>
        }
        actions={
          <TextLink to="/settings" hash="budgets">
            {t('pricing.creditPriceLink')} {usd(kiroCost(1, price))}
          </TextLink>
        }
      />
      <div className="grid grid-cols-1 gap-x-8 gap-y-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)]">
        <RuleList className="self-start">
          <Line
            label={t('pricing.listPrice')}
            hint={loaded ? t('pricing.listHint', { n: usd(ratio(list, s.requests)) }) : undefined}
            value={loaded ? usd(list) : '—'}
            delta={loaded && <Delta cur={list} prev={p.costUsd ?? 0} />}
          />
          <Line
            label={t('pricing.kiroCost')}
            hint={t('pricing.kiroHint', { credits, price: usd(kiroCost(1, price)) })}
            value={usd(kiro)}
            delta={<Delta cur={kiro} prev={kiroCost(p.credits, price)} />}
          />
          <Line
            label={t('pricing.saved')}
            hint={loaded && list > 0 ? t(saved >= 0 ? 'pricing.savedHint' : 'pricing.overHint', { pct: ((Math.abs(saved) / list) * 100).toFixed(1) + '%' }) : undefined}
            value={loaded ? usd(saved) : '—'}
          />
          <Line
            label={t('analytics.kpi.credits')}
            hint={t('analytics.kpi.creditsHint', { n: s.requests ? (s.credits / s.requests).toFixed(3) : '–' })}
            value={credits}
            delta={<Delta cur={s.credits} prev={p.credits} />}
          />
          <Line
            label={t('analytics.kpi.cache')}
            hint={t('analytics.kpi.cacheHint', { r: compact(s.cacheReadTokens), w: compact(s.cacheWriteTokens) })}
            value={s.inputTokens ? (cached * 100).toFixed(1) + '%' : '—'}
            delta={<Delta cur={cached} prev={Math.min(1, ratio(p.cacheReadTokens, p.inputTokens))} points />}
          />
        </RuleList>
        <CacheCard report={report} />
      </div>
    </section>
  )
}
