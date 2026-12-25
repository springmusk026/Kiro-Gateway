import { useNavigate } from '@tanstack/react-router'
import { ChevronDown, FlaskConical } from 'lucide-react'
import { useId, useState } from 'react'
import { CopyButton } from '@/components/app/copy-button'
import { Spec, SpecGrid } from '@/components/app/figure'
import { ListPriceCell, PRICE_COLUMNS, priceLines, priceText } from '@/components/models/list-price'
import { Capabilities, capabilityLines, DetailTip, formatRate, RateBar } from '@/components/models/model-facts'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { compact } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import type { CatalogModel, ModelMapping } from '@/lib/types'
import { cn } from '@/lib/utils'

type RowProps = {
  model: CatalogModel
  /** The dearest credit rate of the whole catalog: the full length of a rate bar. */
  maxRate: number
  aliases: string[]
  onToggle: (m: CatalogModel, enabled: boolean) => void
}

/** The names that clients can use for a model besides its id. */
export const aliasesOf = (mappings: ModelMapping[], id: string) =>
  mappings.filter((x) => x.target?.toLowerCase() === id.toLowerCase()).map((x) => x.source)

/** Columns that a narrow table leaves out; their facts are in the details of the Supports column. */
const WIDE = 'hidden @4xl:table-cell'

/** The catalog: a table where there is room for its columns, otherwise rows that open for the details. */
export function ModelList({
  models,
  catalog,
  mappings,
  onToggle,
}: {
  models: CatalogModel[]
  catalog: CatalogModel[]
  mappings: ModelMapping[]
  onToggle: RowProps['onToggle']
}) {
  const { t } = useI18n()
  const maxRate = Math.max(1, ...catalog.map((m) => m.rateMultiplier ?? 0))
  const row = (m: CatalogModel): RowProps => ({
    model: m,
    maxRate,
    onToggle,
    aliases: aliasesOf(mappings, m.id),
  })
  return (
    <div className="@container">
      <table className="hidden w-full text-sm @2xl:table">
        <thead>
          <tr className="border-b text-left text-xs whitespace-nowrap text-muted-foreground [&>th]:py-2.5 [&>th]:align-bottom [&>th]:font-medium">
            <th className="pr-4 pl-4">{t('models.colModel')}</th>
            <th className="px-2 text-right @4xl:px-3">{t('models.colContext')}</th>
            <th className={cn(WIDE, 'px-3 text-right')}>{t('models.colOutput')}</th>
            <th className="px-2">
              <span className="block px-2 text-right font-normal">{t('models.perMillion')}</span>
              <span className={cn(PRICE_COLUMNS, 'px-2 pt-0.5')}>
                <span>{t('models.priceIn')}</span>
                <span>{t('models.priceOut')}</span>
              </span>
            </th>
            <th className="px-2 text-right @4xl:px-3 @4xl:text-left">{t('models.colRate')}</th>
            <th className="px-3">{t('models.colCan')}</th>
            <th className={cn(WIDE, 'px-3 text-right')}>{t('models.colAccounts')}</th>
            <th className="pr-4 pl-3 text-right">{t('models.colEnabled')}</th>
          </tr>
        </thead>
        <tbody>
          {models.map((m) => (
            <TableRow key={m.id} {...row(m)} />
          ))}
        </tbody>
      </table>
      <ul className="divide-y @2xl:hidden">
        {models.map((m) => (
          <ListRow key={m.id} {...row(m)} />
        ))}
      </ul>
    </div>
  )
}

function TableRow({ model: m, maxRate, aliases, onToggle }: RowProps) {
  const { t } = useI18n()
  return (
    <tr className={cn('group border-b transition-colors last:border-0 hover:bg-muted/40', !m.enabled && 'text-muted-foreground')}>
      <td className="w-full max-w-0 py-3 pr-2 pl-4">
        <div className="flex h-9 items-center justify-between gap-1">
          <Name model={m} aliases={aliases} className="flex-1" />
          {/* Takes room only while the row is in use, so names have the full column the rest of the time. */}
          <div
            role="group"
            aria-label={m.id}
            className="flex w-0 shrink-0 overflow-hidden opacity-0 group-focus-within:w-auto group-focus-within:overflow-visible group-focus-within:opacity-100 group-hover:w-auto group-hover:overflow-visible group-hover:opacity-100 [@media(hover:none)]:w-auto [@media(hover:none)]:opacity-100"
          >
            <CopyButton value={m.id} />
            <TryButton model={m} />
          </div>
        </div>
      </td>
      <td className="px-2 text-right tabular @4xl:px-3">{compact(m.contextLength)}</td>
      <td className={cn(WIDE, 'px-3 text-right tabular')}>{compact(m.maxOutputTokens)}</td>
      <td className="px-2">
        <ListPriceCell split price={m.listPrice} source={m.priceSource} />
      </td>
      <td className="px-2 @4xl:px-3">
        <div className="flex items-center justify-end gap-2.5 @4xl:justify-start">
          <span className="w-11 shrink-0 text-right font-medium tabular">{m.rateMultiplier ? formatRate(m.rateMultiplier) : '–'}</span>
          <RateBar rate={m.rateMultiplier} max={maxRate} className="hidden w-16 @4xl:block @6xl:w-24" />
        </div>
      </td>
      <td className="px-1">
        <Capabilities model={m} />
      </td>
      <td className={cn(WIDE, 'px-3 text-right tabular')}>
        {m.accounts || (
          <DetailTip lines={[t('models.noAccounts')]} label={`0. ${t('models.noAccounts')}`} className="-mr-2 h-8 px-2 text-warning">
            0
          </DetailTip>
        )}
      </td>
      <td className="pr-4 pl-3 text-right">
        <AvailableSwitch model={m} onToggle={onToggle} />
      </td>
    </tr>
  )
}

function ListRow({ model: m, maxRate, aliases, onToggle }: RowProps) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const panel = useId()
  return (
    <li className={cn(!m.enabled && 'text-muted-foreground')}>
      <div className="flex items-center gap-3 pr-4">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => setOpen((v) => !v)}
          className="flex min-w-0 flex-1 items-center gap-3 py-3.5 pl-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <Name model={m} aliases={aliases} className="flex-1" />
          <span className="w-16 shrink-0 space-y-1.5 text-right sm:w-24">
            <span className="sr-only">{t('models.colRate')}</span>
            <span className="block text-sm font-medium tabular">{m.rateMultiplier ? formatRate(m.rateMultiplier) : '–'}</span>
            <RateBar rate={m.rateMultiplier} max={maxRate} />
          </span>
          <ChevronDown aria-hidden className={cn('size-4 shrink-0 text-muted-foreground transition-transform duration-150', open && 'rotate-180')} />
        </button>
        <AvailableSwitch model={m} onToggle={onToggle} />
      </div>
      {open && (
        <div id={panel} className="animate-panel-in space-y-4 px-4 pb-4">
          <SpecGrid className="sm:grid-cols-4">
            <Spec label={t('models.colContext')}>{compact(m.contextLength)}</Spec>
            <Spec label={t('models.colOutput')}>{compact(m.maxOutputTokens)}</Spec>
            <Spec label={t('models.perMillion')}>{m.listPrice ? priceText(m.listPrice) : '–'}</Spec>
            <Spec label={t('models.colAccounts')} tone={m.accounts ? 'default' : 'warning'}>
              {m.accounts}
            </Spec>
          </SpecGrid>
          <ul className="space-y-1 text-xs leading-relaxed text-muted-foreground">
            {[...(m.listPrice ? priceLines(t, m.listPrice, m.priceSource).slice(1) : [t('pricing.none')]), ...capabilityLines(t, m)].map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <div className="-ml-3 flex flex-wrap gap-x-2">
            <CopyButton value={m.id} label={t('models.copyId')} />
            <TryButton model={m} label />
          </div>
        </div>
      )}
    </li>
  )
}

/** The id clients send, and below it the readable name and any aliases. */
function Name({ model: m, aliases, className }: { model: CatalogModel; aliases: string[]; className?: string }) {
  const { t } = useI18n()
  const name = m.name && m.name !== m.id ? m.name : m.description
  const alias = aliases.length > 0 && t('models.alsoAs', { names: aliases.join(', ') })
  const second = [name, alias].filter(Boolean).join(' · ')
  return (
    <span className={cn('block min-w-0', className)}>
      <span className="block truncate font-mono text-[13px] font-medium" title={m.id}>
        {m.id}
      </span>
      {second && (
        <span className="mt-0.5 block truncate text-xs text-muted-foreground" title={[second, m.description].filter(Boolean).join('\n')}>
          {second}
        </span>
      )}
    </span>
  )
}

function TryButton({ model: m, label }: { model: CatalogModel; label?: boolean }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const button = (
    <Button
      variant="ghost"
      size={label ? 'sm' : 'icon-sm'}
      aria-label={t('models.tryNamed', { id: m.id })}
      disabled={!m.enabled}
      onClick={() => navigate({ to: '/playground', search: { model: m.id } })}
    >
      <FlaskConical />
      {label && t('models.try')}
    </Button>
  )
  if (label) return button
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{t('models.try')}</TooltipContent>
    </Tooltip>
  )
}

function AvailableSwitch({ model: m, onToggle }: Pick<RowProps, 'model' | 'onToggle'>) {
  const { t } = useI18n()
  return (
    <Switch
      checked={m.enabled}
      onCheckedChange={(v) => onToggle(m, v)}
      aria-label={`${m.id} ${t('models.colEnabled')}`}
      // The control is 20px high; the pseudo-element makes the target 36px.
      className="relative align-middle after:absolute after:inset-x-0 after:-inset-y-2"
    />
  )
}
