import { Shuffle } from 'lucide-react'
import { useMemo } from 'react'
import { LoadFailed } from '@/components/models/load-failed'
import { PairEditor, type Pair } from '@/components/models/pair-editor'
import { usePairForm, type PairErrors } from '@/components/models/use-pair-form'
import { runSave, SectionCard } from '@/components/settings/section-card'
import { useI18n } from '@/lib/i18n'
import { useModels } from '@/lib/queries'
import { useModelMappings, useSaveModelMappings } from '@/lib/queries.settings'
import type { MessageKey } from '@/locales/en'

const MAX_ALIASES = 200
const MAX_ID_BYTES = 256
// eslint-disable-next-line no-control-regex
const BAD_ID = /[\s\u0000-\u001f\u007f]/

function validate(rows: Pair[]): PairErrors {
  const out: PairErrors = {}
  const set = (k: string, f: 'from' | 'to', msg: MessageKey) => {
    out[k] = { ...out[k], [f]: out[k]?.[f] ?? msg }
  }
  const bad = (s: string) => BAD_ID.test(s) || new TextEncoder().encode(s).length > MAX_ID_BYTES
  const names = new Set<string>()
  for (const r of rows) {
    const from = r.from.trim()
    const to = r.to.trim()
    if (!from) set(r.key, 'from', 'settings.mapRequired')
    else if (bad(from)) set(r.key, 'from', 'settings.mapInvalidId')
    if (!to) set(r.key, 'to', 'settings.mapRequired')
    else if (bad(to)) set(r.key, 'to', 'settings.mapInvalidId')
    if (from && from.toLowerCase() === to.toLowerCase()) set(r.key, 'to', 'settings.mapSame')
    if (from) {
      if (names.has(from.toLowerCase())) set(r.key, 'from', 'settings.mapDuplicate')
      names.add(from.toLowerCase())
    }
  }
  for (const r of rows) {
    const to = r.to.trim().toLowerCase()
    if (to && names.has(to) && to !== r.from.trim().toLowerCase()) set(r.key, 'to', 'models.aliasChain')
  }
  return out
}

/** Names that clients may ask for, each served by one model (Models → Aliases). */
export function AliasesCard() {
  const { t } = useI18n()
  const q = useModelMappings()
  const catalog = useModels().data?.models ?? []
  const save = useSaveModelMappings()
  const server = useMemo(() => q.data?.map((m, i) => ({ key: `s${i}`, from: m.source, to: m.target })), [q.data])
  const warn = (row: Pair, side: 'from' | 'to') => {
    const id = row.to.trim().toLowerCase()
    if (side === 'from' || !id || !catalog.length) return
    const model = catalog.find((m) => m.id.toLowerCase() === id)
    return !model ? t('settings.mapUnknownTarget') : model.enabled ? undefined : t('models.aliasOff')
  }
  const { draft, setDraft, dirty, reset, commit, editor, notes, hasError, leave, check } = usePairForm(server, validate, warn)
  const tooMany = (draft?.length ?? 0) > MAX_ALIASES

  return (
    <SectionCard
      icon={Shuffle}
      title={t('models.aliases')}
      description={t('models.aliasesHint')}
      loading={!draft && !q.isError}
      dirty={dirty}
      saving={save.isPending}
      saveDisabled={tooMany || hasError}
      onReset={reset}
      error={!dirty ? null : tooMany ? t('settings.mapTooMany') : hasError ? t('settings.mapFix') : null}
      onSave={async () => {
        if (!draft || !check()) return
        const payload = draft.map((r) => ({ source: r.from.trim(), target: r.to.trim() }))
        if (await runSave(() => save.mutateAsync(payload), t('settings.saved'))) commit()
      }}
    >
      {draft ? (
        <PairEditor
          rows={draft}
          onChange={setDraft}
          onLeave={leave}
          notes={notes}
          ref={editor}
          from={{ label: t('models.askedFor'), placeholder: 'gpt-4o' }}
          to={{ label: t('models.servedBy'), placeholder: 'claude-sonnet-4.5', suggest: true }}
          models={catalog.map((m) => m.id)}
          max={MAX_ALIASES}
          addLabel={t('models.addAlias')}
          empty={{
            text: t('models.noAliases'),
            from: 'gpt-4o',
            to: catalog.find((m) => m.enabled && m.id.includes('sonnet'))?.id ?? 'claude-sonnet-4.5',
          }}
        />
      ) : (
        <LoadFailed error={q.error} retry={() => q.refetch()} />
      )}
    </SectionCard>
  )
}
