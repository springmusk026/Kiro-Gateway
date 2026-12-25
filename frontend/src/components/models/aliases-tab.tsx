import { Tile } from '@/components/app/figure'
import { AliasesCard } from '@/components/models/aliases-card'
import { FallbacksCard } from '@/components/models/fallbacks-card'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n } from '@/lib/i18n'
import { useModels } from '@/lib/queries'
import { useModelFallbacks } from '@/lib/queries.cost'
import { useModelMappings } from '@/lib/queries.settings'

export function AliasesTab() {
  const { t } = useI18n()
  return (
    <div className="flex flex-col gap-4">
      <h2 className="sr-only">{t('models.aliasesTitle')}</h2>
      <RequestPath />
      <AliasesCard />
      <FallbacksCard />
    </div>
  )
}

/** Follows one saved alias through both lists, so their order is clear. On phones it comes after them. */
function RequestPath() {
  const { t } = useI18n()
  const models = useModels()
  const aliases = useModelMappings()
  const fallbacks = useModelFallbacks()
  if (models.isError || aliases.isError || fallbacks.isError) return null
  if (!models.data || !aliases.data || !fallbacks.data) return <Skeleton className="h-[152px] w-full rounded-2xl max-sm:hidden" />

  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
  const isOff = (id: string) => models.data.models.some((m) => !m.enabled && same(m.id, id))
  const alias = aliases.data[0]
  const model = alias?.target ?? fallbacks.data[0]?.model ?? models.data.models.find((m) => m.enabled && m.id !== 'auto')?.id
  if (!model) return null
  // The gateway takes the first fallback that is switched on.
  const listed = fallbacks.data.find((f) => same(f.model, model))?.fallbacks ?? []
  const next = listed.find((f) => !isOff(f))

  const last = isOff(model)
    ? { label: t('models.pathOff') }
    : next
      ? { label: t('models.pathFallback'), id: next }
      : { label: t(listed.length ? 'models.pathFallbacksOff' : 'models.pathNoFallback') }
  const steps: { label: string; id?: string }[] = [
    { label: t('models.pathAsk'), id: alias?.source ?? model },
    { label: t(alias ? 'models.pathAlias' : 'models.pathDirect'), id: model },
    last,
  ]
  return (
    <Tile className="max-sm:order-last sm:px-6">
      <h3 className="font-display text-base leading-tight font-medium tracking-[-0.01em]">{t('models.pathTitle')}</h3>
      <ol className="mt-4 grid md:grid-cols-3">
        {steps.map((s, i) => (
          <li key={i} className="relative flex gap-3 pb-5 last:pb-0 md:block md:pr-8 md:pb-0">
            {i < steps.length - 1 && (
              <span
                aria-hidden
                className="absolute top-6 bottom-0 left-[11px] w-px bg-stone-300 md:top-3 md:right-2 md:bottom-auto md:left-8 md:h-px md:w-auto dark:bg-stone-600"
              />
            )}
            <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full border bg-card text-xs font-medium tabular">
              {i + 1}
            </span>
            <div className="min-w-0 pt-0.5 md:pt-2.5">
              <p className="text-[13px] leading-snug text-pretty text-muted-foreground">{s.label}</p>
              {s.id && <p className="mt-1 font-mono text-[13px] font-medium break-all">{s.id}</p>}
            </div>
          </li>
        ))}
      </ol>
    </Tile>
  )
}
