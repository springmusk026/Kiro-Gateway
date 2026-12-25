import { useMemo } from 'react'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useI18n } from '@/lib/i18n'
import { useBudgets, useSaveBudgets } from '@/lib/queries.cost'
import { useEndpointConfig, useSaveEndpoint, useSaveSettings, useSettings } from '@/lib/queries.settings'
import type { EndpointConfig } from '@/lib/types'
import type { MessageKey } from '@/locales/en'
import { RadioRows, SectionCard, SettingRow, SettingRows, describedBy, runSave, useDraft } from './section-card'

const PROTOCOLS: { id: EndpointConfig['upstreamProtocol']; label: MessageKey; hint: MessageKey }[] = [
  { id: 'auto', label: 'settings.protoAuto', hint: 'settings.protoAutoHint' },
  { id: 'responses', label: 'settings.protoResponses', hint: 'settings.protoResponsesHint' },
  { id: 'legacy', label: 'settings.protoLegacy', hint: 'settings.protoLegacyHint' },
]
const ENDPOINTS: { id: EndpointConfig['preferredEndpoint']; label: MessageKey }[] = [
  { id: 'auto', label: 'settings.epAuto' },
  { id: 'kiro', label: 'settings.epKiro' },
  { id: 'codewhisperer', label: 'settings.epCodeWhisperer' },
  { id: 'amazonq', label: 'settings.epAmazonQ' },
]

export function EndpointCard() {
  const { t } = useI18n()
  const q = useEndpointConfig()
  const save = useSaveEndpoint()
  const { draft, setDraft, dirty, reset, commit } = useDraft(q.data)
  const autoEndpoint = (draft?.preferredEndpoint || 'auto') === 'auto'

  return (
    <SectionCard
      title={t('settings.upstream')}
      description={t('settings.upstreamDesc')}
      loading={!draft}
      dirty={dirty}
      saving={save.isPending}
      onReset={reset}
      onSave={async () => {
        if (draft && (await runSave(() => save.mutateAsync(draft), t('settings.saved')))) commit()
      }}
    >
      {draft && (
        <SettingRows>
          <div className="space-y-3">
            <div>
              <p id="protocol-label" className="text-sm font-medium">
                {t('settings.protocol')}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{t('settings.protocolEnv')}</p>
            </div>
            <RadioRows
              name="protocol"
              labelledBy="protocol-label"
              value={draft.upstreamProtocol || 'auto'}
              options={PROTOCOLS.map((p) => ({ id: p.id, label: t(p.label), hint: t(p.hint) }))}
              onChange={(v) => setDraft((d) => ({ ...d, upstreamProtocol: v }))}
            />
          </div>
          <SettingRow field id="pref-ep" label={t('settings.preferredEndpoint')} hint={t('settings.preferredEndpointHint')}>
            <Select
              value={draft.preferredEndpoint || 'auto'}
              onValueChange={(v) => setDraft((d) => ({ ...d, preferredEndpoint: v as EndpointConfig['preferredEndpoint'] }))}
            >
              <SelectTrigger id="pref-ep" className="w-full" aria-describedby="pref-ep-hint">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ENDPOINTS.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {t(e.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingRow>
          <SettingRow
            id="ep-fallback"
            label={t('settings.fallback')}
            hint={autoEndpoint ? t('settings.fallbackAutoHint') : t('settings.fallbackHint')}
          >
            <Switch
              id="ep-fallback"
              aria-describedby="ep-fallback-hint"
              checked={draft.endpointFallback}
              disabled={autoEndpoint}
              onCheckedChange={(v) => setDraft((d) => ({ ...d, endpointFallback: v }))}
            />
          </SettingRow>
          <p className="text-[13px] leading-relaxed text-muted-foreground">{t('settings.apiKeyAccountsNote')}</p>
        </SettingRows>
      )}
    </SectionCard>
  )
}

const PERCENT = /^\d*\.?\d+$/

/**
 * What happens as an account nears and passes its limit. The two settings are
 * stored by different endpoints; Save sends only the one that changed.
 */
export function AccountUsageCard() {
  const { t } = useI18n()
  const settings = useSettings()
  const budgets = useBudgets(false)
  const saveSettings = useSaveSettings()
  const saveBudgets = useSaveBudgets()
  const over = useDraft(settings.data ? { allowOverUsage: settings.data.allowOverUsage } : undefined)
  const threshold = useDraft(
    useMemo(() => (budgets.data ? { pct: String(Math.round(budgets.data.usageRoutingThreshold * 1000) / 10) } : undefined), [budgets.data]),
  )
  const fromEnv = budgets.data?.thresholdFromEnv
  const raw = threshold.draft?.pct.trim() ?? ''
  const pct = Number(raw)
  const invalid = !!threshold.draft && (!PERCENT.test(raw) || pct < 1 || pct > 100)

  return (
    <SectionCard
      title={t('settings.usage')}
      description={t('settings.usageDesc')}
      loading={!over.draft || !threshold.draft}
      dirty={over.dirty || threshold.dirty}
      saving={saveSettings.isPending || saveBudgets.isPending}
      saveDisabled={invalid}
      onReset={() => {
        over.reset()
        threshold.reset()
      }}
      onSave={() =>
        runSave(async () => {
          if (threshold.dirty) {
            await saveBudgets.mutateAsync({ usageRoutingThreshold: pct / 100 })
            threshold.commit()
          }
          if (over.dirty && over.draft) {
            await saveSettings.mutateAsync({ allowOverUsage: over.draft.allowOverUsage })
            over.commit()
          }
        }, t('settings.saved'))
      }
    >
      {over.draft && threshold.draft && (
        <SettingRows>
          <SettingRow
            field="narrow"
            id="usage-threshold"
            label={t('cost.threshold')}
            hint={
              <>
                {t('cost.thresholdHint')}
                {fromEnv && <span className="mt-1 block text-warning">{t('cost.thresholdEnv')}</span>}
              </>
            }
            error={invalid && t('cost.thresholdInvalid')}
          >
            <div className="flex items-center gap-2">
              <Input
                id="usage-threshold"
                inputMode="decimal"
                className="w-24 text-right tabular"
                value={threshold.draft.pct}
                aria-invalid={invalid}
                aria-describedby={describedBy('usage-threshold', invalid)}
                disabled={fromEnv}
                onChange={(e) => threshold.setDraft(() => ({ pct: e.target.value }))}
              />
              <span className="text-sm text-muted-foreground">%</span>
            </div>
          </SettingRow>
          <SettingRow id="over-usage" label={t('settings.allowOverUsage')} hint={t('settings.allowOverUsageHint')}>
            <Switch
              id="over-usage"
              aria-describedby="over-usage-hint"
              checked={over.draft.allowOverUsage}
              onCheckedChange={(v) => over.setDraft((d) => ({ ...d, allowOverUsage: v }))}
            />
          </SettingRow>
        </SettingRows>
      )}
    </SectionCard>
  )
}
