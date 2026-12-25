import { Brain } from 'lucide-react'
import { useMemo } from 'react'
import { CodeBlock } from '@/components/app/code-block'
import { RuleList, RuleRow, StatusText, Tile } from '@/components/app/figure'
import { LoadFailed } from '@/components/models/load-failed'
import { RadioRows, runSave, SectionCard, SettingRow, SettingRows, useDraft } from '@/components/settings/section-card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { count } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { useModels } from '@/lib/queries'
import { useSaveThinking, useThinking } from '@/lib/queries.settings'
import type { ThinkingConfig, ThinkingFormat, ThinkingMode } from '@/lib/types'
import { cn } from '@/lib/utils'

const MODES: ThinkingMode[] = ['auto', 'always', 'never']
const FORMATS: ThinkingFormat[] = ['reasoning_content', 'thinking', 'think']
const DEFAULT_SUFFIX = '-thinking'
const MIN_BUDGET = 1024
const DEFAULT_BUDGET = 200000
/** The card is narrow beside the example, so the text gets more of it than in Settings. */
const ROW = 'sm:grid-cols-[minmax(0,1fr)_minmax(0,15rem)]'

type Client = 'openai' | 'claude'

export function ThinkingTab() {
  const { t } = useI18n()
  const q = useThinking()
  const save = useSaveThinking()
  // An empty field means the default, so only a number typed here shows as one.
  const server = useMemo(() => q.data && { ...q.data, budget: q.data.budget === DEFAULT_BUDGET ? 0 : q.data.budget }, [q.data])
  const { draft, setDraft, dirty, reset, commit } = useDraft<ThinkingConfig>(server)
  const budget = draft?.budget ?? 0
  const suffixInvalid = !!draft?.suffix && /\s/.test(draft.suffix)
  const budgetInvalid = budget !== 0 && (budget < MIN_BUDGET || budget > DEFAULT_BUDGET)
  const set = (patch: Partial<ThinkingConfig>) => setDraft((d) => ({ ...d, ...patch }))

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
      <h2 id="th-title" className="sr-only">
        {t('models.tabThinking')}
      </h2>
      <SectionCard
        icon={Brain}
        title={t('models.think')}
        description={t('models.thinkHint')}
        loading={!draft && !q.isError}
        dirty={dirty}
        saving={save.isPending}
        saveDisabled={suffixInvalid || budgetInvalid}
        onReset={reset}
        onSave={async () => {
          if (draft && (await runSave(() => save.mutateAsync(draft), t('settings.saved')))) commit()
        }}
      >
        {draft ? (
          <>
            <RadioRows
              name="th-mode"
              labelledBy="th-title"
              value={draft.mode || 'auto'}
              onChange={(mode) => set({ mode })}
              options={MODES.map((m) => ({ id: m, label: t(`settings.mode.${m}`), hint: t(`models.mode.${m}`) }))}
            />
            <SettingRow
              className={cn(ROW, 'mt-3 border-t pt-5')}
              field
              id="th-budget"
              label={t('settings.thinkingBudget')}
              hint={t('models.budgetHint')}
              error={budgetInvalid ? t('settings.thinkingBudgetInvalid') : undefined}
            >
              <div className="relative">
                <Input
                  id="th-budget"
                  type="number"
                  inputMode="numeric"
                  min={MIN_BUDGET}
                  max={DEFAULT_BUDGET}
                  step={MIN_BUDGET}
                  className="pr-16 tabular"
                  placeholder={count(DEFAULT_BUDGET)}
                  value={budget || ''}
                  aria-invalid={budgetInvalid}
                  aria-describedby="th-budget-hint"
                  onChange={(e) => set({ budget: e.target.value ? Math.round(Number(e.target.value)) : 0 })}
                />
                <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">
                  {t('models.tokens')}
                </span>
              </div>
            </SettingRow>

            <div className="mt-6 border-t pt-6">
              <h4 className="font-display text-sm font-medium">{t('models.compat')}</h4>
              <p className="mt-1 text-[13px] text-muted-foreground">{t('models.compatHint')}</p>
              <SettingRows className="mt-5">
                <SettingRow
                  field
                  className={ROW}
                  id="th-suffix"
                  label={t('models.suffix')}
                  hint={t('models.suffixHint')}
                  error={suffixInvalid ? t('settings.suffixWhitespace') : undefined}
                >
                  <Input
                    id="th-suffix"
                    className="font-mono md:text-[13px]"
                    placeholder={DEFAULT_SUFFIX}
                    value={draft.suffix}
                    aria-invalid={suffixInvalid}
                    aria-describedby="th-suffix-hint"
                    onChange={(e) => set({ suffix: e.target.value })}
                  />
                </SettingRow>
                <SettingRow
                  field
                  className={ROW}
                  id="th-openai"
                  label={t('models.openaiFormat')}
                  hint={t(`models.openai.${draft.openaiFormat || 'reasoning_content'}`)}
                >
                  <FormatSelect id="th-openai" value={draft.openaiFormat || 'reasoning_content'} onChange={(openaiFormat) => set({ openaiFormat })} />
                </SettingRow>
                <SettingRow field className={ROW} id="th-claude" label={t('models.claudeFormat')} hint={t(`models.claude.${draft.claudeFormat || 'thinking'}`)}>
                  <FormatSelect id="th-claude" value={draft.claudeFormat || 'thinking'} onChange={(claudeFormat) => set({ claudeFormat })} />
                </SettingRow>
              </SettingRows>
            </div>
          </>
        ) : (
          <LoadFailed error={q.error} retry={() => q.refetch()} />
        )}
      </SectionCard>
      {draft && <Example config={draft} />}
    </div>
  )
}

function FormatSelect({ id, value, onChange }: { id: string; value: ThinkingFormat; onChange: (v: ThinkingFormat) => void }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as ThinkingFormat)}>
      <SelectTrigger id={id} aria-describedby={`${id}-hint`} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {FORMATS.map((f) => (
          <SelectItem key={f} value={f}>
            <span className="font-mono text-[13px]">{f}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

const THOUGHT = '7 times 6…'
const ANSWER = 'It is 42.'

/** What a client receives, in the shape the gateway builds for each format. */
export function exampleReply(client: Client, format: ThinkingFormat, thinks: boolean): string {
  const tagged = (tag: string) => `<${tag}>${THOUGHT}</${tag}>${ANSWER}`
  let body: unknown
  if (client === 'openai') {
    if (!thinks) body = { content: ANSWER }
    else if (format === 'reasoning_content') body = { reasoning_content: THOUGHT, content: ANSWER }
    else body = { content: tagged(format) }
  } else {
    const text = (s: string) => ({ type: 'text', text: s })
    if (!thinks) body = [text(ANSWER)]
    else if (format === 'thinking') body = [{ type: 'thinking', thinking: THOUGHT }, text(ANSWER)]
    else body = [text(format === 'think' ? tagged('think') : THOUGHT + ANSWER)]
  }
  return JSON.stringify(body, null, 2)
}

/** The settings applied to three requests, updated as they are edited. */
function Example({ config }: { config: ThinkingConfig }) {
  const { t } = useI18n()
  const models = useModels().data?.models
  const model = models?.find((m) => m.enabled && m.id.startsWith('claude'))?.id ?? 'claude-sonnet-4.5'
  const mode = config.mode || 'auto'
  const asked = mode !== 'never'
  const state = (on: boolean) => <StatusText tone={on ? 'info' : 'muted'}>{t(on ? 'models.thinks' : 'models.thinksNot')}</StatusText>

  return (
    <Tile className="min-w-0 space-y-5">
      <div>
        <h3 className="font-display text-base leading-tight font-medium tracking-[-0.01em]">{t('models.example')}</h3>
        <RuleList className="mt-4">
          <RuleRow label={t('models.exPlain')} className="items-center">
            {state(mode === 'always')}
          </RuleRow>
          <RuleRow label={t('models.exAsks')} className="items-center">
            {state(asked)}
          </RuleRow>
          <RuleRow
            className="items-center"
            label={
              <>
                {t('models.exSuffix')}
                <span className="mt-0.5 block font-mono text-xs break-all text-foreground">
                  {model}
                  <span className="text-primary">{config.suffix || DEFAULT_SUFFIX}</span>
                </span>
              </>
            }
          >
            {state(asked)}
          </RuleRow>
        </RuleList>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{t('settings.effortNote')}</p>
      </div>
      <div className="space-y-3">
        <h4 className="text-[13px] text-muted-foreground">{t(asked ? 'models.exReply' : 'models.exReplyOff')}</h4>
        <CodeBlock title="OpenAI" code={exampleReply('openai', config.openaiFormat || 'reasoning_content', asked)} />
        <CodeBlock title="Anthropic" code={exampleReply('claude', config.claudeFormat || 'thinking', asked)} />
      </div>
    </Tile>
  )
}
