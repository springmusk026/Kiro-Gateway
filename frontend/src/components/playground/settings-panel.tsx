import { useId, useState, type ReactNode } from 'react'
import { Spec, SpecGrid } from '@/components/app/figure'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { compact, usdRate } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import type { CatalogModel } from '@/lib/types'
import { FORMATS, PATHS, type Prefs, type SetPref } from './prefs'
import type { Protocol } from './stream'

/** Everything about the next request, in three groups. The model itself is picked in the composer. */
export function SettingsPanel({ prefs, set, model }: { prefs: Prefs; set: SetPref; model?: CatalogModel }) {
  const { t } = useI18n()
  const id = useId()
  return (
    <div className="divide-y divide-border">
      <Group title={t('playground.model')}>
        {model && <ModelFacts model={model} />}
        <div>
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor={`${id}-thinking`}>{t('playground.thinking')}</Label>
            <Switch id={`${id}-thinking`} aria-describedby={`${id}-thinking-hint`} checked={prefs.thinking} onCheckedChange={(v) => set('thinking', v)} />
          </div>
          <p id={`${id}-thinking-hint`} className="mt-1 text-xs text-muted-foreground">
            {t('playground.thinkingHint')}
          </p>
        </div>
        {prefs.thinking && <EffortSelect id={`${id}-effort`} value={prefs.effort} levels={model?.effortLevels} onChange={(v) => set('effort', v)} />}
      </Group>

      <Group title={t('playground.behaviour')}>
        <div className="space-y-2">
          <Label htmlFor={`${id}-system`}>{t('playground.system')}</Label>
          <Textarea
            id={`${id}-system`}
            rows={2}
            value={prefs.system}
            onChange={(e) => set('system', e.target.value)}
            placeholder={t('playground.systemPlaceholder')}
            className="max-h-40 min-h-14 resize-none"
          />
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label id={`${id}-temperature`}>{t('playground.temperature')}</Label>
            <span className="text-sm text-muted-foreground tabular">{prefs.temperature.toFixed(2)}</span>
          </div>
          <Slider aria-labelledby={`${id}-temperature`} min={0} max={1} step={0.05} value={[prefs.temperature]} onValueChange={([v]) => set('temperature', v)} />
        </div>
        <TokensField id={`${id}-max`} value={prefs.maxTokens} max={model?.maxOutputTokens} onChange={(v) => set('maxTokens', v)} />
      </Group>

      <Group title={t('playground.request')} note={<span className="font-mono">{PATHS[prefs.protocol]}</span>}>
        <div className="flex items-center justify-between gap-3">
          <Label id={`${id}-format`}>{t('playground.format')}</Label>
          <ToggleGroup
            type="single"
            aria-labelledby={`${id}-format`}
            value={prefs.protocol}
            onValueChange={(v) => v && set('protocol', v as Protocol)}
          >
            <ToggleGroupItem value="anthropic">{FORMATS.anthropic}</ToggleGroupItem>
            <ToggleGroupItem value="openai">{FORMATS.openai}</ToggleGroupItem>
          </ToggleGroup>
        </div>
        <div className="flex items-center justify-between gap-4">
          <Label htmlFor={`${id}-stream`}>{t('playground.stream')}</Label>
          <Switch id={`${id}-stream`} checked={prefs.stream} onCheckedChange={(v) => set('stream', v)} />
        </div>
      </Group>
    </div>
  )
}

function Group({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3 py-4 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base leading-tight">{title}</h2>
        {note && <span className="truncate text-xs text-muted-foreground">{note}</span>}
      </div>
      {children}
    </section>
  )
}

function ModelFacts({ model }: { model: CatalogModel }) {
  const { t } = useI18n()
  const { contextLength, maxOutputTokens, listPrice } = model
  if (!contextLength && !maxOutputTokens && !listPrice) return null
  return (
    <SpecGrid className="grid-cols-[auto_auto_auto] justify-between gap-x-3">
      <Spec label={t('playground.context')}>{contextLength ? compact(contextLength) : '–'}</Spec>
      <Spec label={t('playground.maxOutput')}>{maxOutputTokens ? compact(maxOutputTokens) : '–'}</Spec>
      <Spec label={t('playground.price')}>
        {listPrice ? t('playground.priceValue', { in: usdRate(listPrice.input), out: usdRate(listPrice.output) }) : '–'}
      </Spec>
    </SpecGrid>
  )
}

const FALLBACK_LEVELS = ['low', 'medium', 'high']

function EffortSelect({ id, value, levels, onChange }: { id: string; value: string; levels?: string[]; onChange: (v: string) => void }) {
  const { t } = useI18n()
  const options = ['auto', ...(levels?.length ? levels : FALLBACK_LEVELS)]
  return (
    <div className="flex items-center justify-between gap-4 animate-panel-in">
      <Label htmlFor={id}>{t('playground.effort')}</Label>
      <Select value={options.includes(value) ? value : 'auto'} onValueChange={onChange}>
        <SelectTrigger id={id} size="pill" className="w-32">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" align="end">
          {options.map((l) => (
            <SelectItem key={l} value={l}>
              {l === 'auto' ? t('playground.effortAuto') : l[0].toUpperCase() + l.slice(1)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

/** May be empty while typing; what is sent stays between 1 and the model's limit. */
function TokensField({ id, value, max, onChange }: { id: string; value: number; max?: number; onChange: (v: number) => void }) {
  const { t, lang } = useI18n()
  const [draft, setDraft] = useState<string | null>(null)
  const over = !!max && Number(draft ?? value) > max
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor={id}>{t('playground.maxTokens')}</Label>
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={1}
          max={max}
          value={draft ?? value}
          aria-invalid={over || undefined}
          aria-describedby={over ? `${id}-limit` : undefined}
          onChange={(e) => {
            setDraft(e.target.value)
            const n = Math.floor(Number(e.target.value))
            if (n >= 1) onChange(Math.min(n, max || n))
          }}
          onBlur={() => setDraft(null)}
          className="h-9 w-32 text-right tabular"
        />
      </div>
      {over && (
        <p id={`${id}-limit`} role="status" className="mt-1.5 text-right text-xs text-destructive">
          {t('playground.tokensLimit', { n: max.toLocaleString(lang) })}
        </p>
      )}
    </div>
  )
}
