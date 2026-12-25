import { DetailTip } from '@/components/models/model-facts'
import { compact, usdRate } from '@/lib/format'
import type { TFn } from '@/lib/i18n'
import { useI18n } from '@/lib/i18n'
import type { ListPrice } from '@/lib/types'
import { cn } from '@/lib/utils'

/** "$3 / $15": input / output per million tokens. */
export const priceText = (p: ListPrice) => `${usdRate(p.input)} / ${usdRate(p.output)}`

/** Detail lines: input/output, cache prices, context tiers and the models.dev id. */
export function priceLines(t: TFn, p: ListPrice, source?: string): string[] {
  const lines = [t('pricing.inOut', { in: usdRate(p.input), out: usdRate(p.output) })]
  const cache = [
    p.cacheRead ? t('pricing.cacheRead', { v: usdRate(p.cacheRead) }) : '',
    p.cacheWrite ? t('pricing.cacheWrite', { v: usdRate(p.cacheWrite) }) : '',
  ].filter(Boolean)
  if (cache.length) lines.push(cache.join(' · '))
  for (const tier of p.tiers ?? []) {
    lines.push(t('pricing.tier', { n: compact(tier.above), in: usdRate(tier.input), out: usdRate(tier.output) }))
  }
  if (source) lines.push(t('pricing.from', { id: source }))
  return lines
}

/** The width of the input and output figures in a table column; its header uses the same grid. */
export const PRICE_COLUMNS = 'grid grid-cols-[3.25rem_3.75rem] justify-items-end'

/**
 * A model's API list price with the details in a tooltip; a dash when
 * models.dev has none. `split` aligns input and output as two columns.
 */
export function ListPriceCell({ price, source, split, className }: { price?: ListPrice; source?: string; split?: boolean; className?: string }) {
  const { t } = useI18n()
  if (!price) {
    if (split) {
      return (
        <span className={cn(PRICE_COLUMNS, 'px-2 text-muted-foreground', className)} title={t('pricing.none')}>
          <span>–</span>
          <span>–</span>
        </span>
      )
    }
    return (
      <span className={cn('text-muted-foreground', className)} title={t('pricing.none')}>
        –
      </span>
    )
  }
  const lines = priceLines(t, price, source)
  return (
    <DetailTip
      lines={lines}
      label={split ? lines[0] : undefined}
      className={cn('h-8 items-center px-2 whitespace-nowrap tabular', split ? PRICE_COLUMNS : 'inline-flex', className)}
    >
      {split ? (
        <>
          <span>{usdRate(price.input)}</span>
          <span>{usdRate(price.output)}</span>
        </>
      ) : (
        priceText(price)
      )}
    </DetailTip>
  )
}
