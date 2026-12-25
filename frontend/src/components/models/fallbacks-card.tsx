import { LifeBuoy } from 'lucide-react'
import { useMemo } from 'react'
import { LoadFailed } from '@/components/models/load-failed'
import { joinIds, splitIds } from '@/components/models/model-chips'
import { PairEditor, type Pair } from '@/components/models/pair-editor'
import { usePairForm, type PairErrors } from '@/components/models/use-pair-form'
import { runSave, SectionCard } from '@/components/settings/section-card'
import { useI18n } from '@/lib/i18n'
import { useModels } from '@/lib/queries'
import { useModelFallbacks, useSaveModelFallbacks } from '@/lib/queries.cost'

const MAX_ROWS = 200
const MAX_FALLBACKS = 5
// eslint-disable-next-line no-control-regex
const BAD_ID = /[\s\u0000-\u001f\u007f]/

function validate(rows: Pair[]): PairErrors {
  const out: PairErrors = {}
  const seen = new Set<string>()
  for (const r of rows) {
    const e: PairErrors[string] = {}
    const model = r.from.trim()
    const fbs = splitIds(r.to)
    if (!model) e.from = 'cost.fbRequired'
    else if (BAD_ID.test(model)) e.from = 'cost.fbInvalid'
    else if (seen.has(model.toLowerCase())) e.from = 'cost.fbDuplicate'
    if (model) seen.add(model.toLowerCase())
    if (!fbs.length) e.to = 'cost.fbRequired'
    else if (fbs.some((f) => BAD_ID.test(f))) e.to = 'cost.fbInvalid'
    else if (fbs.some((f) => f.toLowerCase() === model.toLowerCase())) e.to = 'cost.fbSelf'
    else if (fbs.length > MAX_FALLBACKS) e.to = 'cost.fbTooMany'
    if (e.from || e.to) out[r.key] = e
  }
  return out
}

/** Ordered fallback models per model (Models → Aliases). */
export function FallbacksCard() {
  const { t } = useI18n()
  const q = useModelFallbacks()
  const catalog = useModels().data?.models ?? []
  const save = useSaveModelFallbacks()
  const server = useMemo(() => q.data?.map((f, i) => ({ key: `s${i}`, from: f.model, to: joinIds(f.fallbacks) })), [q.data])
  const find = (id: string) => catalog.find((m) => m.id.toLowerCase() === id.toLowerCase())
  const isOff = (id: string) => find(id)?.enabled === false
  const warn = (row: Pair, side: 'from' | 'to') => {
    if (!catalog.length) return
    if (side === 'from') {
      const model = find(row.from.trim())
      return !model ? t('cost.fbUnknown') : model.enabled ? undefined : t('models.fallbackFromOff')
    }
    const list = splitIds(row.to)
    const unknown = list.filter((id) => !find(id))
    const off = list.filter(isOff)
    return [unknown.length && `${t('cost.fbUnknown')}: ${unknown.join(', ')}`, off.length && t('models.fallbackOff', { names: off.join(', ') })]
      .filter(Boolean)
      .join(' · ')
  }
  const { draft, setDraft, dirty, reset, commit, editor, notes, hasError, leave, check } = usePairForm(server, validate, warn)
  const enabled = catalog.filter((m) => m.enabled && m.id !== 'auto').map((m) => m.id)

  return (
    <SectionCard
      icon={LifeBuoy}
      title={t('models.fallbacks')}
      description={t('models.fallbacksHint')}
      loading={!draft && !q.isError}
      dirty={dirty}
      saving={save.isPending}
      saveDisabled={hasError}
      onReset={reset}
      error={dirty && hasError ? t('cost.fbFix') : null}
      onSave={async () => {
        if (!draft || !check()) return
        const tidy = draft.map((r) => ({ ...r, to: joinIds(splitIds(r.to)) }))
        const payload = tidy.map((r) => ({ model: r.from.trim(), fallbacks: splitIds(r.to) }))
        if (await runSave(() => save.mutateAsync(payload), t('settings.saved'))) commit(tidy)
      }}
    >
      {draft ? (
        <PairEditor
          rows={draft}
          onChange={setDraft}
          onLeave={leave}
          notes={notes}
          ref={editor}
          from={{ label: t('models.whenDown'), placeholder: 'claude-opus-4.5', suggest: true }}
          to={{ label: t('models.retryOn'), placeholder: t('cost.fbFallbacksPlaceholder'), list: { isOff } }}
          models={catalog.map((m) => m.id)}
          max={MAX_ROWS}
          addLabel={t('cost.fbAdd')}
          empty={{ text: t('models.noFallbacks'), from: enabled[1] ?? 'claude-opus-4.5', to: enabled[2] ?? 'claude-sonnet-4.5' }}
          footnote={t('models.fallbacksNote')}
        />
      ) : (
        <LoadFailed error={q.error} retry={() => q.refetch()} />
      )}
    </SectionCard>
  )
}
