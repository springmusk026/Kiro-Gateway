import { Boxes, ChevronDown, Eye, EyeOff, Loader2, Search } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { useConfirm } from '@/components/app/confirm'
import { EmptyState } from '@/components/app/empty-state'
import { Figure, Spec, SpecGrid, Tile } from '@/components/app/figure'
import { TablePagination } from '@/components/app/table-pagination'
import { aliasesOf, ModelList } from '@/components/models/model-list'
import { formatRate } from '@/components/models/model-facts'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { usePagination } from '@/hooks/use-pagination'
import { timeAgo } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { pricesFetchedAt, pricesLoaded } from '@/lib/pricing'
import { useModels, useToggleModel } from '@/lib/queries'
import type { CatalogModel, ModelsCatalog } from '@/lib/types'

type Filter = 'all' | 'enabled' | 'disabled'

export function CatalogTab() {
  const { t } = useI18n()
  const { data, isLoading, error, refetch } = useModels()
  const toggle = useToggleModel()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  const search = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)

  const models = data?.models
  const mappings = useMemo(() => data?.mappings ?? [], [data?.mappings])
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (models ?? []).filter(
      (m) =>
        (filter === 'all' || (filter === 'enabled' ? m.enabled : !m.enabled)) &&
        (!needle || `${m.id} ${m.name ?? ''} ${m.description ?? ''} ${aliasesOf(mappings, m.id).join(' ')}`.toLowerCase().includes(needle)),
    )
  }, [models, mappings, q, filter])
  const pg = usePagination(shown, { storageKey: 'models', resetKey: q + '|' + filter })

  // A model that no longer matches the filter leaves the list with its switch: go on to the next one.
  const left = useRef<number | null>(null)
  useEffect(() => {
    if (left.current === null) return
    const row = left.current
    left.current = null
    if (document.activeElement !== document.body) return
    // The list holds two layouts, one of them hidden.
    const switches = [...(list.current?.querySelectorAll<HTMLElement>('[role="switch"]') ?? [])].filter((s) => s.offsetParent)
    ;(switches[Math.min(row, switches.length - 1)] ?? search.current)?.focus()
  }, [shown])

  const onToggle = (m: CatalogModel, enabled: boolean) => {
    if (filter !== 'all') left.current = pg.pageItems.findIndex((x) => x.id === m.id)
    toggle.mutate(
      { id: m.id, enabled },
      {
        onSuccess: () => toast.success(t(enabled ? 'models.enabledToast' : 'models.disabledToast', { id: m.id })),
        onError: (e) => toast.error(t('models.toggleFailed', { id: m.id }), { description: e.message }),
      },
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="sr-only">{t('models.tabCatalog')}</h2>
      {isLoading ? <Skeleton className="h-[142px] w-full rounded-2xl max-sm:hidden" /> : !!data?.models.length && <CatalogSummary data={data} />}

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3 border-b p-4">
          <div className="relative min-w-0 flex-1 basis-full sm:max-w-sm sm:basis-56">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={search}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('models.search')}
              aria-label={t('models.search')}
              className="h-9 rounded-full border-border pl-10 text-[13px]"
            />
          </div>
          <ToggleGroup type="single" value={filter} onValueChange={(v) => v && setFilter(v as Filter)} aria-label={t('models.filterLabel')}>
            <ToggleGroupItem value="all">{t('models.filterAll')}</ToggleGroupItem>
            <ToggleGroupItem value="enabled">{t('models.filterEnabled')}</ToggleGroupItem>
            <ToggleGroupItem value="disabled">{t('models.filterDisabled')}</ToggleGroupItem>
          </ToggleGroup>
          <BulkMenu shown={shown} />
        </div>

        {isLoading ? (
          <div className="divide-y px-4">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-6 py-4">
                <div className="space-y-2">
                  <Skeleton className="h-3.5 w-40" />
                  <Skeleton className="h-3 w-28" />
                </div>
                <Skeleton className="h-5 w-9 rounded-full" />
              </div>
            ))}
          </div>
        ) : error ? (
          <EmptyState
            icon={Boxes}
            title={t('common.error')}
            description={error.message}
            action={
              <Button variant="outline" onClick={() => refetch()}>
                {t('common.retry')}
              </Button>
            }
          />
        ) : !models?.length ? (
          <EmptyState
            icon={Boxes}
            title={t('models.empty')}
            description={t('models.emptyHint')}
            action={
              <Button asChild variant="outline">
                <Link to="/accounts">{t('models.addAccount')}</Link>
              </Button>
            }
          />
        ) : !shown.length ? (
          <EmptyState
            icon={Search}
            title={t('models.noMatch')}
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQ('')
                  setFilter('all')
                  search.current?.focus()
                }}
              >
                {t('models.clearFilters')}
              </Button>
            }
          />
        ) : (
          <div ref={list}>
            <ModelList models={pg.pageItems} catalog={models} mappings={mappings} onToggle={onToggle} />
            <TablePagination
              page={pg.page}
              pageCount={pg.pageCount}
              pageSize={pg.pageSize}
              total={pg.total}
              onPage={pg.setPage}
              onPageSize={pg.setPageSize}
            />
          </div>
        )}
      </Card>
    </div>
  )
}

/** What clients can use now, what it costs in credits, and how fresh the facts are. On phones it follows the list. */
function CatalogSummary({ data }: { data: ModelsCatalog }) {
  const { t, lang } = useI18n()
  const { models, pricing } = data
  const rates = models.flatMap((m) => (m.rateMultiplier ? [m.rateMultiplier] : []))
  const [min, max] = [Math.min(...rates), Math.max(...rates)]
  const fetchedAt = pricesFetchedAt(pricing)
  const ago = (at: number) => t('models.updatedAgo', { ago: timeAgo(at, lang) })

  return (
    <Tile className="flex flex-col gap-x-10 max-sm:order-last gap-y-6 sm:px-6 xl:flex-row xl:items-start">
      <Figure
        className="xl:w-80 xl:shrink-0"
        label={t('models.available')}
        value={models.filter((m) => m.enabled).length}
        unit={t('models.ofTotal', { n: models.length })}
        hint={t('models.disabledHelp')}
      />
      <SpecGrid className="flex-1 gap-y-5 sm:grid-cols-3 xl:border-l xl:pl-10">
        {rates.length > 0 && (
          <Fact label={t('models.rates')} hint={t('models.ratesHint')}>
            {min === max ? formatRate(min) : t('models.rateRange', { min: formatRate(min), max: formatRate(max) })}
          </Fact>
        )}
        <Fact label={t('models.source')} hint={t('models.every', { min: Math.round((data.ttlSeconds || 1800) / 60) })}>
          {data.cachedAt ? ago(data.cachedAt) : t('models.never')}
        </Fact>
        {pricing && (
          <Fact
            label={t('pricing.colPrice')}
            hint={!pricing.enabled ? 'KIRO_PRICING=off' : pricesLoaded(pricing) ? t('models.pricesFrom') : t('models.pricesDaily')}
          >
            {!pricing.enabled ? t('models.pricesOff') : pricesLoaded(pricing) && fetchedAt ? ago(fetchedAt) : t('models.never')}
          </Fact>
        )}
      </SpecGrid>
    </Tile>
  )
}

function Fact({ label, hint, children }: { label: ReactNode; hint: ReactNode; children: ReactNode }) {
  return (
    <Spec label={label} className="[&>dd]:whitespace-normal">
      {children}
      <span className="mt-1 block text-xs leading-relaxed font-normal whitespace-normal text-muted-foreground">{hint}</span>
    </Spec>
  )
}

/** Switches every model that matches the filters, on all pages. */
function BulkMenu({ shown }: { shown: CatalogModel[] }) {
  const { t } = useI18n()
  const toggle = useToggleModel()
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)
  const off = shown.filter((m) => !m.enabled)
  const on = shown.filter((m) => m.enabled)

  const button = useRef<HTMLButtonElement>(null)
  const run = async (targets: CatalogModel[], enabled: boolean) => {
    if (!enabled) {
      const ok = await confirm({
        title: t('models.bulkOffTitle', { n: targets.length }),
        description: t('models.bulkOffText'),
        confirmLabel: t('common.disable'),
        destructive: true,
      })
      if (!ok) return
    }
    setBusy(true)
    try {
      for (const m of targets) await toggle.mutateAsync({ id: m.id, enabled })
      toast.success(t('models.bulkDone', { n: targets.length }))
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button ref={button} variant="outline" className="h-9 px-4 text-[13px] sm:ml-auto" aria-busy={busy}>
          {busy && <Loader2 className="animate-spin" />}
          {t('models.bulk')}
          <ChevronDown className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem disabled={busy || !off.length} onSelect={() => run(off, true)}>
          <Eye />
          {t('models.enableAll', { n: off.length })}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={busy || !on.length} onSelect={() => run(on, false)}>
          <EyeOff />
          {t('models.disableAll', { n: on.length })}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
