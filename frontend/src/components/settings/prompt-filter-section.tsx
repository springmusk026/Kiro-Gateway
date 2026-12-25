import { ArrowDown, ArrowUp, Plus, Regex, TextSearch, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useI18n } from '@/lib/i18n'
import type { MessageKey } from '@/locales/en'
import { usePromptFilter, useSavePromptFilter } from '@/lib/queries.settings'
import type { PromptFilterConfig, PromptFilterRule } from '@/lib/types'
import { cn } from '@/lib/utils'
import { SectionCard, SettingRow, SettingRows, focusFirst, runSave, useDraft } from './section-card'

const BUILTINS: { key: 'filterClaudeCode' | 'filterEnvNoise' | 'filterStripBoundaries'; label: MessageKey; hint: MessageKey }[] = [
  { key: 'filterClaudeCode', label: 'settings.pfClaudeCode', hint: 'settings.pfClaudeCodeHint' },
  { key: 'filterEnvNoise', label: 'settings.pfEnvNoise', hint: 'settings.pfEnvNoiseHint' },
  { key: 'filterStripBoundaries', label: 'settings.pfBoundaries', hint: 'settings.pfBoundariesHint' },
]

/** Go RE2 is stricter than JS in places (no lookaround/backrefs); JS parse catches the common mistakes. */
function regexError(src: string): string | null {
  if (!src) return null
  // Translate RE2-only syntax JS does not parse: inline flags and (?P<name>…).
  const js = src
    .replace(/\(\?[imsU]+\)/g, '')
    .replace(/\(\?[imsU]*-?[imsU]*:/g, '(?:')
    .replace(/\(\?P</g, '(?<')
  try {
    new RegExp(js)
  } catch (e) {
    return e instanceof Error ? e.message.replace(/^Invalid regular expression: /, '') : String(e)
  }
  if (/\(\?<?[=!]/.test(src) || /\\[1-9]/.test(src)) return 'RE2'
  return null
}

export function PromptFilterCard() {
  const { t } = useI18n()
  const q = usePromptFilter()
  const save = useSavePromptFilter()
  const { draft, setDraft, dirty, reset, commit } = useDraft<PromptFilterConfig>(q.data)

  // A new rule starts empty; that is a mistake only once its field has been left.
  const [untouched, setUntouched] = useState<string | null>(null)
  const added = useRef<string | null>(null)

  const errors = useMemo(() => {
    const out: Record<string, string> = {}
    for (const r of draft?.rules ?? []) {
      if (!r.match.trim()) out[r.id] = t('settings.pfMatchRequired')
      else if (r.type === 'regex') {
        const e = regexError(r.match)
        if (e) out[r.id] = e === 'RE2' ? t('settings.pfRe2') : t('settings.pfInvalidRegex', { msg: e })
      }
    }
    return out
  }, [draft, t])
  const errorIds = Object.keys(errors)
  const visibleErrors = errorIds.some((id) => id !== untouched)

  const updateRule = (id: string, patch: Partial<PromptFilterRule>) =>
    setDraft((d) => ({ ...d, rules: d.rules.map((r) => (r.id === id ? { ...r, ...patch } : r)) }))
  // Moving and removing can disable or remove the button in use, so focus is placed by hand.
  const move = (i: number, dir: -1 | 1) => {
    if (!draft) return
    const rules = [...draft.rules]
    const j = i + dir
    if (j < 0 || j >= rules.length) return
    ;[rules[i], rules[j]] = [rules[j], rules[i]]
    flushSync(() => setDraft((d) => ({ ...d, rules })))
    const { id } = rules[j]
    if (dir < 0) focusFirst(`pf-up-${id}`, `pf-down-${id}`)
    else focusFirst(`pf-down-${id}`, `pf-up-${id}`)
  }
  const removeRule = (i: number) => {
    if (!draft) return
    const rules = draft.rules.filter((_, x) => x !== i)
    flushSync(() => setDraft((d) => ({ ...d, rules })))
    const next = rules[i] ?? rules[i - 1]
    focusFirst(next ? `pf-del-${next.id}` : 'pf-add')
  }
  const addRule = (type: PromptFilterRule['type']) => {
    const id = `rule-${Date.now()}`
    added.current = id
    setUntouched(id)
    setDraft((d) => ({ ...d, rules: [...d.rules, { id, name: '', type, match: '', replace: '', enabled: true }] }))
  }

  return (
    <SectionCard
      loading={!draft}
      dirty={dirty}
      saving={save.isPending}
      saveDisabled={errorIds.length > 0}
      saveBlocked={t('settings.pfFinish')}
      onReset={reset}
      error={dirty && visibleErrors ? t('settings.pfFix') : null}
      onSave={async () => {
        if (!draft) return
        const payload: PromptFilterConfig = {
          ...draft,
          rules: draft.rules.map((r) => {
            const base = { id: r.id, name: r.name.trim(), type: r.type, match: r.match, enabled: r.enabled }
            return r.type === 'regex' && r.replace ? { ...base, replace: r.replace } : base
          }),
        }
        if (await runSave(() => save.mutateAsync(payload), t('settings.saved'))) commit()
      }}
    >
      {draft && (
        <SettingRows>
          {BUILTINS.map((b) => (
            <SettingRow key={b.key} id={`pf-${b.key}`} label={t(b.label)} hint={t(b.hint)}>
              <Switch
                id={`pf-${b.key}`}
                aria-describedby={`pf-${b.key}-hint`}
                checked={draft[b.key]}
                onCheckedChange={(v) => setDraft((d) => ({ ...d, [b.key]: v }))}
              />
            </SettingRow>
          ))}
          <div>
            <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-3 sm:flex-nowrap">
              <div className="min-w-0">
                <h3 className="font-sans text-sm tracking-normal">{t('settings.pfRules')}</h3>
                <p className="mt-1 max-w-prose text-[13px] leading-relaxed text-muted-foreground">{t('settings.pfRulesHint')}</p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button id="pf-add" type="button" variant="outline" size="sm">
                    <Plus />
                    {t('settings.pfAddRule')}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  onCloseAutoFocus={(e) => {
                    if (!added.current) return
                    e.preventDefault()
                    focusFirst(`pf-m-${added.current}`)
                    added.current = null
                  }}
                >
                  <DropdownMenuItem onSelect={() => addRule('regex')}>
                    <Regex />
                    {t('settings.pfTypeRegex')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => addRule('lines-containing')}>
                    <TextSearch />
                    {t('settings.pfTypeLines')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            {draft.rules.length === 0 ? (
              <p className="mt-3 text-[13px] text-muted-foreground">{t('settings.pfNoRules')}</p>
            ) : (
              <ol className="mt-4 divide-y divide-border border-t border-border">
                {draft.rules.map((r, i) => (
                  <RuleRow
                    key={r.id}
                    rule={r}
                    index={i}
                    last={i === draft.rules.length - 1}
                    error={r.id === untouched ? undefined : errors[r.id]}
                    onMatchBlur={() => setUntouched((id) => (id === r.id ? null : id))}
                    onChange={(patch) => updateRule(r.id, patch)}
                    onMove={(dir) => move(i, dir)}
                    onRemove={() => removeRule(i)}
                  />
                ))}
              </ol>
            )}
          </div>
        </SettingRows>
      )}
    </SectionCard>
  )
}

/** One custom rule: what it is and its order on the first line, what it matches below. */
function RuleRow({
  rule: r,
  index,
  last,
  error,
  onMatchBlur,
  onChange,
  onMove,
  onRemove,
}: {
  rule: PromptFilterRule
  index: number
  last: boolean
  error?: string
  onMatchBlur: () => void
  onChange: (patch: Partial<PromptFilterRule>) => void
  onMove: (dir: -1 | 1) => void
  onRemove: () => void
}) {
  const { t } = useI18n()
  const regex = r.type === 'regex'
  const name = r.name.trim() || t('settings.pfRuleN', { n: index + 1 })
  return (
    <li aria-label={name} className="space-y-4 py-5 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Switch checked={r.enabled} aria-label={`${name}: ${t('common.enabled')}`} onCheckedChange={(v) => onChange({ enabled: v })} />
        <Input
          aria-label={`${t('settings.pfName')}, ${t('settings.pfRuleN', { n: index + 1 })}`}
          placeholder={t('settings.pfNamePlaceholder')}
          value={r.name}
          onChange={(e) => onChange({ name: e.target.value })}
          className="min-w-0 flex-1 basis-36"
        />
        <span className="text-[13px] text-muted-foreground max-sm:order-last max-sm:w-full">{regex ? t('settings.pfTypeRegex') : t('settings.pfTypeLines')}</span>
        <div className="flex items-center text-muted-foreground">
          <Button type="button" variant="ghost" size="icon-sm" disabled={index === 0} onClick={() => onMove(-1)} id={`pf-up-${r.id}`} aria-label={`${name}: ${t('settings.moveUp')}`}>
            <ArrowUp />
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" disabled={last} onClick={() => onMove(1)} id={`pf-down-${r.id}`} aria-label={`${name}: ${t('settings.moveDown')}`}>
            <ArrowDown />
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" className="hover:text-destructive" onClick={onRemove} id={`pf-del-${r.id}`} aria-label={`${name}: ${t('settings.remove')}`}>
            <Trash2 />
          </Button>
        </div>
      </div>
      <div className={cn('grid gap-4 sm:pl-12', regex && 'sm:grid-cols-2')}>
        <div className="space-y-2">
          <Label htmlFor={`pf-m-${r.id}`} className="text-[13px] font-normal text-muted-foreground">
            {regex ? t('settings.pfPattern') : t('settings.pfContains')}
          </Label>
          <Input
            id={`pf-m-${r.id}`}
            className="font-mono text-[13px]"
            spellCheck={false}
            value={r.match}
            aria-invalid={!!error}
            aria-describedby={error && `pf-m-${r.id}-error`}
            placeholder={regex ? '(?i)some\\s+noise' : '<system-reminder>'}
            onChange={(e) => onChange({ match: e.target.value })}
            onBlur={onMatchBlur}
          />
          {error && (
            <p id={`pf-m-${r.id}-error`} className="text-[13px] text-destructive">
              {error}
            </p>
          )}
        </div>
        {regex && (
          <div className="space-y-2">
            <Label htmlFor={`pf-r-${r.id}`} className="text-[13px] font-normal text-muted-foreground">
              {t('settings.pfReplace')}
            </Label>
            <Input
              id={`pf-r-${r.id}`}
              className="font-mono text-[13px]"
              spellCheck={false}
              value={r.replace ?? ''}
              placeholder={t('settings.pfReplacePlaceholder')}
              onChange={(e) => onChange({ replace: e.target.value })}
            />
          </div>
        )}
      </div>
    </li>
  )
}
