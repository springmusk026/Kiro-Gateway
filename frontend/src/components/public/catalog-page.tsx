import { Boxes, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CopyButton } from '@/components/app/copy-button'
import { EmptyState } from '@/components/app/empty-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { compact, count } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { splitThinking, useServedModels, type ServedModel } from './public-data'
import { PublicPage } from './public-page'

const ROW = 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 px-5 py-3.5 md:grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_5.5rem_11rem_2.5rem] sm:px-7'

const label = (m: ServedModel) => m.name || (m.display_name !== m.id ? m.display_name : '') || ''

export function CatalogPage() {
  const { t } = useI18n()
  const q = useServedModels()
  const [search, setSearch] = useState('')
  const { models, suffix } = useMemo(() => splitThinking(q.data ?? []), [q.data])
  const s = search.trim().toLowerCase()
  const list = models.filter((m) => !s || m.id.toLowerCase().includes(s) || label(m).toLowerCase().includes(s))
  return (
    <PublicPage
      title={t('public.modelsTitle')}
      text={t('public.modelsText')}
      strip={
        <div className="-mx-5 -my-5 sm:-mx-7 sm:-my-6">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-7">
            <div className="relative w-full sm:w-80">
              <Search aria-hidden className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="h-9 rounded-full pl-10" placeholder={t('public.searchModels')} aria-label={t('public.searchModels')} value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            {q.data && (
              <p role="status" className="text-[13px] text-muted-foreground tabular">
                {t('public.nModels', { n: count(list.length) })}
              </p>
            )}
          </div>
          {q.isLoading ? (
            <div className="space-y-3 border-t px-5 py-5 sm:px-7">
              {[0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : !q.data ? (
            <div className="border-t">
              <EmptyState icon={Boxes} title={t('public.modelsFailed')} action={<Button onClick={() => q.refetch()}>{t('common.retry')}</Button>} />
            </div>
          ) : list.length === 0 ? (
            <div className="border-t">
              <EmptyState icon={Search} title={t('keys.modelsEmpty')} />
            </div>
          ) : (
            <>
              <div aria-hidden className={`${ROW} border-t py-2.5 text-xs text-muted-foreground max-md:hidden`}>
                <span>{t('public.colModel')}</span>
                <span className="text-right">{t('public.colContext')}</span>
                <span className="text-right">{t('public.colOutput')}</span>
                <span className="text-right">{t('public.colRate')}</span>
                <span>{t('public.colSupports')}</span>
                <span />
              </div>
              <ul className="divide-y border-t">
                {list.map((m) => (
                  <ModelRow key={m.id} m={m} />
                ))}
              </ul>
            </>
          )}
        </div>
      }
    >
      <div className="max-w-2xl space-y-2 text-sm leading-relaxed text-muted-foreground">
        {models.some((m) => m.rate_multiplier) && <p>{t('public.rateNote')}</p>}
        {suffix && (
          <p>
            {t('public.thinkingNote')} <code className="font-mono text-[13px] text-foreground">{suffix}</code>
          </p>
        )}
        <p>{t('public.keyNote')}</p>
      </div>
    </PublicPage>
  )
}

function ModelRow({ m }: { m: ServedModel }) {
  const { t } = useI18n()
  const context = m.context_length ? compact(m.context_length) : '–'
  const output = m.max_output_tokens ? compact(m.max_output_tokens) : '–'
  const rate = m.rate_multiplier ? `${count(m.rate_multiplier, { maximumFractionDigits: 2 })}×` : '–'
  const supports = [m.supports_image && t('public.images'), m.supported_reasoning_efforts?.length && t('public.effort')].filter(Boolean).join(', ') || '–'
  return (
    <li className={ROW}>
      <div className="min-w-0">
        <code className="block font-mono text-[13px] break-all">{m.id}</code>
        {label(m) && <span className="block truncate text-xs text-muted-foreground">{label(m)}</span>}
        <span className="mt-1 block text-xs text-muted-foreground tabular md:hidden">
          {[
            m.context_length && `${t('public.colContext')} ${context}`,
            m.max_output_tokens && `${t('public.colOutput')} ${output}`,
            m.rate_multiplier && `${t('public.colRate')} ${rate}`,
            supports !== '–' && supports,
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </div>
      {[context, output, rate].map((v, i) => (
        <span key={i} className="text-right text-sm tabular max-md:hidden">
          <span className="sr-only">{t((['public.colContext', 'public.colOutput', 'public.colRate'] as const)[i])} </span>
          {v}
        </span>
      ))}
      <span className="text-sm max-md:hidden">{supports}</span>
      <CopyButton value={m.id} name={m.id} />
    </li>
  )
}
