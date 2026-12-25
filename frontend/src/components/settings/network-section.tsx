import { useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useI18n } from '@/lib/i18n'
import type { MessageKey } from '@/locales/en'
import { useProxyConfig, useSaveProxy } from '@/lib/queries.settings'
import { PasswordInput } from './password-input'
import { SectionCard, SettingRow, SettingRows, describedBy, focusFirst, runSave, useDraft } from './section-card'

export type ProxyScheme = 'none' | 'http' | 'https' | 'socks5' | 'socks5h'
export interface ProxyParts {
  type: ProxyScheme
  host: string
  port: string
  user: string
  pass: string
}

const SCHEMES: { id: ProxyScheme; label: MessageKey }[] = [
  { id: 'none', label: 'settings.proxyNone' },
  { id: 'http', label: 'settings.proxyHttp' },
  { id: 'https', label: 'settings.proxyHttps' },
  { id: 'socks5', label: 'settings.proxySocks5' },
  { id: 'socks5h', label: 'settings.proxySocks5h' },
]
const DEFAULT_PORT: Record<ProxyScheme, string> = { none: '', http: '8080', https: '443', socks5: '1080', socks5h: '1080' }

const dec = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/** Parse a proxy URL without `new URL` (which mangles non-special schemes in some browsers). */
export function parseProxyURL(url: string): ProxyParts | null {
  const empty: ProxyParts = { type: 'none', host: '', port: '', user: '', pass: '' }
  if (!url.trim()) return empty
  const m = /^(https?|socks5h?):\/\/(?:([^@/]*)@)?(\[[^\]]+\]|[^:/?#]+)(?::(\d+))?\/?$/i.exec(url.trim())
  if (!m) return null
  const [, scheme, auth, host, port] = m
  let user = ''
  let pass = ''
  if (auth !== undefined) {
    const i = auth.indexOf(':')
    user = dec(i === -1 ? auth : auth.slice(0, i))
    pass = i === -1 ? '' : dec(auth.slice(i + 1))
  }
  return { type: scheme.toLowerCase() as ProxyScheme, host, port: port ?? '', user, pass }
}

export function buildProxyURL(p: ProxyParts, maskPassword = false): string {
  if (p.type === 'none') return ''
  let auth = ''
  if (p.user || p.pass) {
    auth = encodeURIComponent(p.user)
    if (p.pass) auth += ':' + (maskPassword ? '••••••' : encodeURIComponent(p.pass))
    auth += '@'
  }
  const host = p.host.trim()
  return `${p.type}://${auth}${host}${p.port ? ':' + p.port.trim() : ''}`
}

type Draft = { parts: ProxyParts; raw: string | null }

export function ProxyCard() {
  const { t } = useI18n()
  const q = useProxyConfig()
  const save = useSaveProxy()
  const [showPass, setShowPass] = useState(false)
  const server = useMemo<Draft | undefined>(() => {
    if (!q.data) return undefined
    const parts = parseProxyURL(q.data.proxyURL ?? '')
    return parts ? { parts, raw: null } : { parts: { type: 'none', host: '', port: '', user: '', pass: '' }, raw: q.data.proxyURL }
  }, [q.data])
  const { draft, setDraft, dirty, reset, commit } = useDraft<Draft>(server)

  const p = draft?.parts
  const hostErr = p && p.type !== 'none' && !p.host.trim() ? t('settings.proxyHostRequired') : null
  const portRequired = p?.type === 'socks5' || p?.type === 'socks5h'
  const portErr =
    p && p.type !== 'none' && (p.port.trim() ? +p.port < 1 || +p.port > 65535 : portRequired)
      ? t('settings.proxyPortInvalid')
      : null
  const hostBad = p && /[\s/@]/.test(p.host.trim()) ? t('settings.proxyHostInvalid') : null
  const invalid = draft?.raw == null && !!(hostErr || portErr || hostBad)
  const set = (patch: Partial<ProxyParts>) => setDraft((d) => ({ ...d, parts: { ...d.parts, ...patch } }))

  return (
    <SectionCard
      title={t('settings.proxy')}
      description={t('settings.proxyDesc')}
      loading={!draft}
      dirty={dirty}
      saving={save.isPending}
      saveDisabled={invalid}
      onReset={reset}
      onSave={async () => {
        if (!draft) return
        const url = draft.raw ?? buildProxyURL(draft.parts)
        if (await runSave(() => save.mutateAsync({ proxyURL: url }), t('settings.proxySaved'))) commit()
      }}
    >
      {draft && p && (
        <SettingRows>
          {draft.raw != null && (
            <div>
              <div className="space-y-2.5 rounded-xl bg-warning-soft p-4 text-sm">
                <p>{t('settings.proxyUnparsed')}</p>
                <code className="block font-mono text-xs break-all">{draft.raw.replace(/:[^:@/]*@/, ':••••••@')}</code>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="bg-card"
                  onClick={() => {
                    // This button goes away with the notice; go on to the first field.
                    flushSync(() => setDraft((d) => ({ ...d, raw: null })))
                    focusFirst('px-type')
                  }}
                >
                  {t('settings.proxyReplace')}
                </Button>
              </div>
            </div>
          )}
          {draft.raw == null && (
            <SettingRow field id="px-type" label={t('settings.proxyType')} hint={t('settings.proxyHint')}>
              <Select
                value={p.type}
                onValueChange={(v) =>
                  setDraft((d) => ({
                    ...d,
                    parts: {
                      ...d.parts,
                      type: v as ProxyScheme,
                      port: d.parts.port || DEFAULT_PORT[v as ProxyScheme],
                    },
                  }))
                }
              >
                <SelectTrigger id="px-type" className="w-full" aria-describedby="px-type-hint">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SCHEMES.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {t(s.label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </SettingRow>
          )}
          {p.type !== 'none' && (
            <>
              <SettingRow field id="px-host" label={t('settings.proxyHost')} hint={t('settings.proxyHostHint')} error={hostErr || hostBad}>
                <Input
                  id="px-host"
                  className="font-mono text-[13px]"
                  placeholder="127.0.0.1"
                  spellCheck={false}
                  value={p.host}
                  aria-invalid={!!(hostErr || hostBad)}
                  aria-describedby={describedBy('px-host', hostErr || hostBad)}
                  onChange={(e) => set({ host: e.target.value })}
                />
              </SettingRow>
              <SettingRow
                field
                id="px-port"
                label={t('settings.proxyPort')}
                hint={portRequired ? t('settings.proxyPortHintSocks') : t('settings.proxyPortHint')}
                error={portErr}
              >
                <Input
                  id="px-port"
                  className="w-28 font-mono text-[13px] tabular"
                  inputMode="numeric"
                  value={p.port}
                  aria-invalid={!!portErr}
                  aria-describedby={describedBy('px-port', portErr)}
                  onChange={(e) => set({ port: e.target.value.replace(/[^\d]/g, '') })}
                />
              </SettingRow>
              <SettingRow field id="px-user" label={t('settings.proxyUser')} hint={t('settings.proxyUserHint')}>
                <Input
                  id="px-user"
                  autoComplete="off"
                  value={p.user}
                  aria-describedby="px-user-hint"
                  onChange={(e) => set({ user: e.target.value })}
                />
              </SettingRow>
              <SettingRow field id="px-pass" label={t('settings.proxyPass')}>
                <PasswordInput
                  id="px-pass"
                  autoComplete="new-password"
                  show={showPass}
                  onShow={setShowPass}
                  value={p.pass}
                  onChange={(e) => set({ pass: e.target.value })}
                />
              </SettingRow>
            </>
          )}
          <div className="grid gap-x-10 gap-y-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
            <p className="text-sm font-medium">{t('settings.proxyPreview')}</p>
            <code className="font-mono text-[13px] leading-5 break-all text-muted-foreground">
              {draft.raw != null ? t('settings.proxyKeep') : buildProxyURL(p, true) || t('settings.proxyDirect')}
            </code>
          </div>
        </SettingRows>
      )}
    </SectionCard>
  )
}
