import { X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type Ref } from 'react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { AnalyticsFilters, AnalyticsReport } from '@/lib/types'
import { ANALYTICS_RANGES, FILTER_DIMS, useDimLabels, type AnalyticsRange, type FilterDim } from './lib'

const ALL = '__all__'

/** True while the bar is held under the header: its sentinel has scrolled out of view. */
function useStuck() {
  const sentinel = useRef<HTMLDivElement>(null)
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const el = sentinel.current
    if (!el) return
    const seen = new IntersectionObserver((entries) => setStuck(!entries[entries.length - 1].isIntersecting), { rootMargin: '-64px 0px 0px' })
    seen.observe(el)
    return () => seen.disconnect()
  }, [])
  return { sentinel, stuck }
}

/** Range toggle + dimension selects in one row. Options come from the unfiltered report. */
export function AnalyticsFilterBar({
  ref,
  range,
  onRange,
  filters,
  onFilter,
  onClear,
  options,
}: {
  ref?: Ref<HTMLDivElement>
  range: AnalyticsRange
  onRange: (r: AnalyticsRange) => void
  filters: AnalyticsFilters
  onFilter: (dim: FilterDim, value: string | undefined) => void
  onClear: () => void
  options: AnalyticsReport | undefined
}) {
  const { t } = useI18n()
  const label = useDimLabels(t)
  const { sentinel, stuck } = useStuck()
  const active = FILTER_DIMS.some((d) => filters[d])

  const opts = useMemo(() => {
    const out = {} as Record<FilterDim, { value: string; text: string }[]>
    for (const d of FILTER_DIMS) {
      const rows = (options?.breakdowns?.[d] ?? []).filter((g) => g.key)
      const list = rows.map((g) => ({ value: g.key, text: label(d, g.key, g.label).text }))
      // A value from a shared link may not be in this window's top rows: keep it selectable.
      const cur = filters[d]
      if (cur && !list.some((o) => o.value === cur)) list.unshift({ value: cur, text: label(d, cur).text })
      out[d] = list
    }
    return out
  }, [options, filters, label])

  return (
    <>
      <div ref={sentinel} className="-mb-4 h-px" aria-hidden />
      {/* It stays in view only where it fits on one row; on smaller screens it would cover too much of the page. */}
      <div
        ref={ref}
        className={cn(
          'flex flex-wrap items-center gap-2 border-b border-transparent py-3 transition-colors xl:sticky xl:top-16 xl:z-20 xl:-mx-8 xl:flex-nowrap xl:bg-background xl:px-8',
          stuck && 'xl:border-border',
        )}
      >
        <ToggleGroup type="single" value={range} onValueChange={(v) => v && onRange(v as AnalyticsRange)} aria-label={t('analytics.range')} className="shrink-0 sm:mr-2">
          {(Object.keys(ANALYTICS_RANGES) as AnalyticsRange[]).map((r) => (
            <ToggleGroupItem key={r} value={r} className="tabular">
              {t(`analytics.range.${r}` as const)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap xl:min-w-0 xl:flex-nowrap">
          {FILTER_DIMS.map((d) => (
            <Select key={d} value={filters[d] ?? ALL} onValueChange={(v) => onFilter(d, v === ALL ? undefined : v)}>
              <SelectTrigger
                size="pill"
                title={opts[d].find((o) => o.value === filters[d])?.text}
                className="w-full min-w-0 *:data-[slot=select-value]:block *:data-[slot=select-value]:truncate xl:data-[active=false]:shrink-0 data-[active=true]:border-primary data-[active=true]:bg-accent data-[active=true]:text-accent-foreground sm:w-auto sm:max-w-56"
                data-active={!!filters[d]}
                aria-label={t(`analytics.filter.${d}Label` as const)}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-80">
                <SelectItem value={ALL}>{t(`analytics.filter.${d}` as const)}</SelectItem>
                {opts[d].map((o) => (
                  <SelectItem key={o.value} value={o.value} className={d === 'model' || d === 'apiKey' ? 'font-mono text-[13px]' : undefined}>
                    {o.text}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ))}
        </div>
        {active && (
          <Button variant="ghost" size="sm" onClick={onClear} className="h-9 shrink-0">
            <X />
            {t('analytics.clear')}
          </Button>
        )}
      </div>
    </>
  )
}
