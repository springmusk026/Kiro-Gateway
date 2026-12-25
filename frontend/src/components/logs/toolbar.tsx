import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { Eye, EyeOff, Loader2, RefreshCw, Search, SlidersHorizontal, Trash2, X, type LucideIcon } from 'lucide-react'
import { useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import { toast } from 'sonner'
import { useConfirm } from '@/components/app/confirm'
import { usePrivacyMode } from '@/components/accounts/lib'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useI18n } from '@/lib/i18n'
import { useClearLogs } from '@/lib/queries.settings'
import { cn } from '@/lib/utils'
import { RANGES, type RangeId } from './history-bits'
import { usePhone } from './hooks'

/** One filter of a log. The value `all` means it is not set. */
export interface FilterDef {
  id: string
  label: string
  all: string
  options: { value: string; label: string; icon?: LucideIcon }[]
  /** Model ids are set in mono. */
  mono?: boolean
}
export type FilterValues = Record<string, string>

export const isSet = (v: string | undefined) => !!v && v !== 'all'

/**
 * Clearing filters removes the control that did it, so focus moves to the
 * search. Not on a touch screen, where that would open the keyboard.
 */
export function focusSearch(search: RefObject<HTMLInputElement | null>) {
  if (!matchMedia('(pointer: coarse)').matches) search.current?.focus()
}

interface ToolbarProps {
  search: string
  onSearch: (v: string) => void
  searchRef: RefObject<HTMLInputElement | null>
  /** What the search covers. */
  placeholder: string
  /** Fits beside the buttons on a phone. */
  shortPlaceholder: string
  filters: ReactNode
  /** Stays beside the search when the filters move below it. */
  more?: ReactNode
  actions: ReactNode
}

/**
 * The one line above a log: search, filters, then quiet actions. Below the
 * width where all of it fits, the filters move to a strip under the search.
 */
export function Toolbar({ search, onSearch, searchRef, placeholder, shortPlaceholder, filters, more, actions }: ToolbarProps) {
  const { t } = useI18n()
  const phone = usePhone()
  const clear = () => {
    onSearch('')
    searchRef.current?.focus()
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-0 flex-1 xl:min-w-[200px]">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={searchRef}
          className={cn('h-9 rounded-full border-border pl-10 text-ellipsis', search && 'pr-9')}
          placeholder={phone ? shortPlaceholder : placeholder}
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          aria-label={placeholder}
        />
        {search && (
          <Button variant="ghost" size="icon-sm" className="absolute top-0.5 right-0.5" onClick={clear} aria-label={t('logs.clearSearch')}>
            <X />
          </Button>
        )}
      </div>
      {/* The padding leaves room for focus rings inside the scrolling strip. */}
      <div className="scroll-strip order-last -m-1 flex basis-[calc(100%+8px)] items-center gap-2 p-1 xl:order-none xl:basis-auto">{filters}</div>
      {more}
      <div className="flex items-center gap-0.5">{actions}</div>
    </div>
  )
}

function Options({ def }: { def: FilterDef }) {
  return (
    <SelectContent position="popper" align="start">
      <SelectItem value="all">{def.all}</SelectItem>
      {def.options.map((o) => (
        <SelectItem key={o.value} value={o.value} className={cn(def.mono && 'font-mono text-[13px]')}>
          {o.icon && <o.icon />}
          {o.label}
        </SelectItem>
      ))}
    </SelectContent>
  )
}

export function FilterPill({ def, value, onChange }: { def: FilterDef; value: string; onChange: (v: string) => void }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size="pill" aria-label={def.label} className={cn('max-w-[200px] shrink-0', isSet(value) && 'border-foreground/40 bg-tile')}>
        <SelectValue />
      </SelectTrigger>
      <Options def={def} />
    </Select>
  )
}

export function RangePill({ value, onChange, ranges = RANGES }: { value: RangeId; onChange: (v: RangeId) => void; ranges?: typeof RANGES }) {
  const { t } = useI18n()
  return (
    <Select value={value} onValueChange={(v) => onChange(v as RangeId)}>
      <SelectTrigger size="pill" className="shrink-0" aria-label={t('logs.h.range')}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="start">
        {ranges.map((r) => (
          <SelectItem key={r.id} value={r.id}>
            {t(r.label)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** The filters that are used less often. */
export function MoreFilters({ defs, values, onChange }: { defs: FilterDef[]; values: FilterValues; onChange: (id: string, v: string) => void }) {
  const { t } = useI18n()
  const uid = useId()
  const count = defs.filter((d) => isSet(values[d.id])).length
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="relative h-9 gap-1.5 px-3.5 text-[13px] font-medium has-[>svg]:px-3.5 max-sm:w-9 max-sm:px-0 max-sm:has-[>svg]:px-0">
          <SlidersHorizontal className="text-muted-foreground" />
          <span className="max-sm:sr-only">{t('logs.filters')}</span>
          {count > 0 && (
            <span className="grid size-5 place-items-center rounded-full bg-ink text-[11px] text-ink-foreground tabular max-sm:absolute max-sm:-top-1.5 max-sm:-right-1.5">{count}</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="w-[300px] space-y-4" aria-label={t('logs.filters')}>
        {defs.map((d) => (
          <div key={d.id} className="space-y-1.5">
            <Label htmlFor={uid + d.id}>{d.label}</Label>
            <Select value={values[d.id]} onValueChange={(v) => onChange(d.id, v)}>
              <SelectTrigger id={uid + d.id} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <Options def={d} />
            </Select>
          </div>
        ))}
      </PopoverContent>
    </Popover>
  )
}

/** What narrows the list right now, each removable on its own. `onClear` takes the focus with it. */
export function FilterChips({ defs, values, searchRef, onRemove, onClear }: { defs: FilterDef[]; values: FilterValues; searchRef: RefObject<HTMLInputElement | null>; onRemove: (id: string) => void; onClear: () => void }) {
  const { t } = useI18n()
  const list = useRef<HTMLUListElement>(null)
  const active = defs.filter((d) => isSet(values[d.id]))
  if (!active.length) return null
  const remove = (i: number) => {
    const buttons = list.current?.querySelectorAll('button')
    const neighbour = buttons?.[i + 1] ?? buttons?.[i - 1]
    onRemove(active[i].id)
    if (neighbour) neighbour.focus()
    else focusSearch(searchRef)
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ul ref={list} aria-label={t('logs.activeFilters')} className="contents">
        {active.map((d, i) => {
          const label = d.options.find((o) => o.value === values[d.id])?.label ?? values[d.id]
          return (
            <li key={d.id} className="flex h-8 max-w-full items-center rounded-full bg-tile-strong pl-3 text-[13px]">
              <span className="truncate">
                <span className="text-muted-foreground">{d.label}: </span>
                <span className="font-medium">{label}</span>
              </span>
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={t('logs.removeFilter', { name: d.label })}
                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
              >
                <X aria-hidden className="size-3.5" />
              </button>
            </li>
          )
        })}
      </ul>
      <Button variant="ghost" size="sm" onClick={onClear}>
        {t('logs.resetFilters')}
      </Button>
    </div>
  )
}

/* ---------- quiet actions ---------- */

export function IconAction({ label, tooltip = label, children, ...props }: { label: string; tooltip?: string; children: ReactNode } & React.ComponentProps<typeof Button>) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label} {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  )
}

export function LiveToggle({ live, onChange }: { live: boolean; onChange: (v: boolean) => void }) {
  const { t } = useI18n()
  const word = live ? t('logs.live') : t('logs.paused')
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          role="switch"
          aria-checked={live}
          aria-label={`${word}. ${t('logs.autoRefresh')}`}
          onClick={() => onChange(!live)}
          className="h-9 min-w-9 gap-2 px-3 text-[13px] font-medium"
        >
          <span aria-hidden className={cn('size-2 rounded-full', live ? 'animate-pulse-ring bg-success-fill text-success-fill' : 'border-2 border-stone-400')} />
          <span className="max-sm:sr-only">{word}</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{t('logs.autoRefresh')}</TooltipContent>
    </Tooltip>
  )
}

export function RefreshAction({ keys }: { keys: readonly QueryKey[] }) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  const refresh = async () => {
    setBusy(true)
    try {
      await Promise.all(keys.map((queryKey) => qc.invalidateQueries({ queryKey })))
    } finally {
      setBusy(false)
    }
  }
  return (
    <IconAction label={t('common.refresh')} onClick={refresh} disabled={busy}>
      <RefreshCw className={cn(busy && 'animate-spin')} />
    </IconAction>
  )
}

/** Page-level actions: mask account emails, clear the log. */
export function LogPageActions({ clearBody, canClear = true }: { clearBody: string; canClear?: boolean }) {
  const { t } = useI18n()
  const confirm = useConfirm()
  const clear = useClearLogs()
  const [privacy, setPrivacy] = usePrivacyMode()
  const privacyLabel = privacy ? t('logs.showEmails') : t('logs.hideEmails')

  const onClear = async () => {
    const ok = await confirm({ title: t('logs.clearTitle'), description: clearBody, confirmLabel: t('logs.clear'), destructive: true })
    if (!ok) return
    try {
      await clear.mutateAsync()
      toast.success(t('logs.cleared'))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <>
      <IconAction label={privacyLabel} variant="outline" onClick={() => setPrivacy(!privacy)}>
        {privacy ? <EyeOff /> : <Eye />}
      </IconAction>
      <Button variant="outline" className="h-9 text-[13px]" onClick={onClear} disabled={clear.isPending || !canClear}>
        {clear.isPending ? <Loader2 className="animate-spin" /> : <Trash2 />}
        {t('logs.clear')}
      </Button>
    </>
  )
}
