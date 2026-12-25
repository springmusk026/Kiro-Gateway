import { Brain, DatabaseZap, Image, type LucideIcon } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { compact } from '@/lib/format'
import { useI18n, type TFn } from '@/lib/i18n'
import type { CatalogModel } from '@/lib/types'
import { cn } from '@/lib/utils'

export const formatRate = (n: number) => `${n}×`

/** A value whose details open on hover, on keyboard focus and on tap. */
export function DetailTip({ lines, label, className, children }: { lines: string[]; label?: string; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  // The tooltip closes on press and knows nothing of touch, so a tap toggles it here.
  const press = useRef({ touch: false, wasOpen: false })
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          onPointerDown={(e) => {
            press.current = { touch: e.pointerType !== 'mouse', wasOpen: open }
          }}
          onClick={(e) => {
            e.preventDefault()
            setOpen(!(press.current.touch && press.current.wasOpen))
          }}
          className={cn(
            'cursor-default rounded-md transition-colors outline-none hover:bg-tile-strong focus-visible:ring-2 focus-visible:ring-ring',
            className,
          )}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs text-wrap">
        <ul className="space-y-1">
          {lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  )
}

/**
 * The credit rate as a bar against the dearest model of the catalog. The bar
 * is linear, so a model that costs half as much is half as long.
 */
export function RateBar({ rate, max, className }: { rate?: number; max: number; className?: string }) {
  return (
    <span aria-hidden className={cn('block h-1.5 overflow-hidden rounded-full bg-tile-strong', className)}>
      {!!rate && <span className="block h-full min-w-1 rounded-full bg-primary" style={{ width: `${(100 * rate) / max}%` }} />}
    </span>
  )
}

/** What a model can do and who serves it, in words: the columns a narrow table leaves out are here too. */
export function capabilityLines(t: TFn, m: CatalogModel): string[] {
  const lines = [t(m.vision ? 'models.readsImages' : 'models.readsText')]
  if (m.maxOutputTokens) lines.push(t('models.outputLine', { n: compact(m.maxOutputTokens) }))
  if (m.effortLevels?.length) lines.push(t('models.effort', { levels: m.effortLevels.join(', ') }))
  if (m.promptCaching) lines.push(m.cacheMinTokens ? t('models.cachingHint', { n: compact(m.cacheMinTokens) }) : t('models.caching'))
  if (m.accounts) lines.push(t('models.accountsLine', { n: m.accounts }))
  else lines.push(t('models.noAccounts'))
  return lines
}

/** What a model can do beyond text. Each icon keeps its own slot, so a column of them can be compared. */
export function Capabilities({ model: m, className }: { model: CatalogModel; className?: string }) {
  const { t } = useI18n()
  const slots: [LucideIcon, boolean][] = [
    [Image, m.vision],
    [Brain, !!m.effortLevels?.length],
    [DatabaseZap, !!m.promptCaching],
  ]
  const lines = capabilityLines(t, m)
  return (
    <DetailTip lines={lines} label={lines.join(' ')} className={cn('inline-flex h-8 items-center gap-3 px-2', className)}>
      {slots.map(([Icon, has], i) => (
        <span key={i} className="grid size-4 place-items-center">
          {has ? <Icon className="size-4" /> : <span className="h-px w-2 bg-stone-400" />}
        </span>
      ))}
    </DetailTip>
  )
}
