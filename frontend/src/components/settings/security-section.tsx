import { AlertTriangle, Check } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { TextLink } from '@/components/app/text-link'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Switch } from '@/components/ui/switch'
import { withReauth } from '@/lib/api'
import { useI18n } from '@/lib/i18n'
import { useStatus } from '@/lib/queries'
import { useApiKeys, useSaveSettings, useSettings } from '@/lib/queries.settings'
import { cn } from '@/lib/utils'
import { PasswordInput } from './password-input'
import { SectionCard, SettingRow, SettingRows, runSave, useDraft } from './section-card'
import { useConfirm } from '@/components/app/confirm'

export function ApiAccessCard() {
  const { t } = useI18n()
  const confirm = useConfirm()
  const settings = useSettings()
  const status = useStatus()
  const keys = useApiKeys()
  const save = useSaveSettings()
  const server = settings.data ? { requireApiKey: settings.data.requireApiKey } : undefined
  const { draft, setDraft, dirty, reset, commit } = useDraft(server)
  const enabledKeys = (keys.data ?? []).filter((k) => k.enabled).length

  const onSave = async () => {
    if (!draft) return
    if (draft.requireApiKey && keys.data && enabledKeys === 0) {
      const ok = await confirm({
        title: t('settings.requireNoKeysTitle'),
        description: t('settings.requireNoKeysBody'),
        confirmLabel: t('settings.requireAnyway'),
        destructive: true,
      })
      if (!ok) return
    }
    if (await runSave(() => save.mutateAsync({ requireApiKey: draft.requireApiKey }), t('settings.saved'))) commit()
  }

  return (
    <SectionCard
      title={t('settings.apiAccess')}
      description={t('settings.apiAccessDesc')}
      loading={!draft}
      dirty={dirty}
      saving={save.isPending}
      onSave={onSave}
      onReset={reset}
    >
      {draft && (
        <div className="space-y-5">
          {status.data?.apiOpen && !draft.requireApiKey && (
            <Alert className="border-transparent bg-warning-soft">
              <AlertTriangle className="!text-warning" />
              <AlertTitle className="line-clamp-none">{t('settings.apiOpenTitle')}</AlertTitle>
              <AlertDescription className="text-foreground/85">{t('settings.apiOpenBody')}</AlertDescription>
            </Alert>
          )}
          <SettingRows>
            <SettingRow
              id="require-key"
              label={t('settings.requireApiKey')}
              hint={draft.requireApiKey ? t('settings.requireOnHint') : t('settings.requireOffHint')}
            >
              <Switch
                id="require-key"
                aria-describedby="require-key-hint"
                checked={draft.requireApiKey}
                onCheckedChange={(v) => setDraft((d) => ({ ...d, requireApiKey: v }))}
              />
            </SettingRow>
            <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-3 sm:flex-nowrap">
              <div className="min-w-0">
                <p className="text-sm font-medium">{t('settings.keyHeaders')}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                  <code className="font-mono text-xs whitespace-nowrap text-foreground">Authorization: Bearer &lt;key&gt;</code> {t('settings.keyHeadersOr')}{' '}
                  <code className="font-mono text-xs whitespace-nowrap text-foreground">x-api-key: &lt;key&gt;</code>
                </p>
              </div>
              <TextLink to="/keys" className="shrink-0">{t('settings.manageKeys', { n: enabledKeys })}</TextLink>
            </div>
          </SettingRows>
        </div>
      )}
    </SectionCard>
  )
}

function strength(pw: string): 0 | 1 | 2 | 3 | 4 {
  if (!pw) return 0
  let s = 0
  if (pw.length >= 8) s++
  if (pw.length >= 14) s++
  if (pw.length >= 20) s++
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length
  if (classes >= 3) s++
  if (classes === 4 && pw.length >= 12) s++
  if (pw.trim().length < 8 || pw === 'changeme') return 1
  return Math.max(1, Math.min(4, s)) as 1 | 2 | 3 | 4
}

export function PasswordCard() {
  const { t } = useI18n()
  const save = useSaveSettings()
  const [pw, setPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [confirmDone, setConfirmDone] = useState(false)
  const [show, setShow] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const s = strength(pw)
  const tooShort = pw.length > 0 && pw.trim().length < 8
  const isDefault = pw === 'changeme'
  // Not a mistake while the repeat is still being typed.
  const mismatch = confirmPw.length > 0 && (confirmPw.length >= pw.length || confirmDone) && pw !== confirmPw
  const valid = pw.length > 0 && !tooShort && !isDefault && pw === confirmPw
  const labels = ['', t('settings.pwWeak'), t('settings.pwFair'), t('settings.pwGood'), t('settings.pwStrong')]

  const onSave = async () => {
    setServerError(null)
    try {
      // Changing the password ends every session; sign this one in again.
      await withReauth(pw, () => save.mutateAsync({ password: pw }))
    } catch (e) {
      setServerError(e instanceof Error ? e.message : String(e))
      return
    }
    setPw('')
    setConfirmPw('')
    toast.success(t('settings.pwChanged'))
  }

  const hint = isDefault
    ? t('settings.pwDefault')
    : pw && tooShort
      ? t('settings.pwMore', { n: 8 - pw.trim().length })
      : pw
        ? t('settings.pwStrength', { level: labels[s] })
        : t('settings.pwMin')

  return (
    <SectionCard
      title={t('settings.password')}
      description={t('settings.passwordDesc')}
      dirty={pw.length > 0 || confirmPw.length > 0}
      saving={save.isPending}
      saveDisabled={!valid}
      saveBlocked={pw && !tooShort && !isDefault ? t('settings.pwRepeat') : t('settings.pwIncomplete')}
      onSave={onSave}
      onReset={() => {
        setPw('')
        setConfirmPw('')
        setServerError(null)
      }}
      error={serverError}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) onSave()
        }}
      >
        <input type="text" name="username" autoComplete="username" value="admin" readOnly hidden />
        <SettingRows>
          <SettingRow field id="new-pw" label={t('settings.newPassword')} hint={t('settings.pwHint')}>
            <PasswordInput
              id="new-pw"
              autoComplete="new-password"
              show={show}
              onShow={setShow}
              value={pw}
              onChange={(e) => {
                setPw(e.target.value)
                setServerError(null)
              }}
              aria-invalid={isDefault}
              aria-describedby="new-pw-feedback"
            />
            <div className="mt-2.5 flex items-center gap-3">
              <p id="new-pw-feedback" aria-live="polite" className={cn('flex-1 text-[13px] text-muted-foreground', isDefault && 'text-destructive')}>
                {hint}
              </p>
              {pw && (
                <div className="flex w-20 gap-1" aria-hidden>
                  {[1, 2, 3, 4].map((i) => (
                    <span
                      key={i}
                      className={cn('h-1.5 flex-1 rounded-full bg-tile-strong transition-colors', s >= i && (s <= 2 ? 'bg-warning-fill' : 'bg-success-fill'))}
                    />
                  ))}
                </div>
              )}
            </div>
          </SettingRow>
          <SettingRow field id="confirm-pw" label={t('settings.confirmPassword')} hint={t('settings.pwEnvNote')}>
            <PasswordInput
              id="confirm-pw"
              autoComplete="new-password"
              show={show}
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              onFocus={() => setConfirmDone(false)}
              onBlur={() => setConfirmDone(true)}
              aria-invalid={mismatch}
              aria-describedby="confirm-pw-feedback"
            />
            <p id="confirm-pw-feedback" aria-live="polite" className={cn('mt-2.5 text-[13px] empty:mt-0', mismatch ? 'text-destructive' : 'text-success')}>
              {mismatch ? (
                t('settings.pwMismatch')
              ) : valid ? (
                <span className="inline-flex items-center gap-1.5">
                  <Check aria-hidden className="size-4" />
                  {t('settings.pwMatch')}
                </span>
              ) : null}
            </p>
          </SettingRow>
        </SettingRows>
        {/* Enter submits the form; the visible Save is in the card's save bar. */}
        <button type="submit" hidden tabIndex={-1} />
      </form>
    </SectionCard>
  )
}
