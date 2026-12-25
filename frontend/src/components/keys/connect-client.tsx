import { useRouterState } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CodeBlock } from '@/components/app/code-block'
import { SectionTitle, Tile } from '@/components/app/figure'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useI18n } from '@/lib/i18n'
import { useModels } from '@/lib/queries'
import { useApiKeys, useSettings } from '@/lib/queries.settings'
import { origin } from './endpoints'
import { buildSnippets } from './snippets'

const KEY_PLACEHOLDER = 'sk-your-gateway-key'

function pick(ids: string[], ...prefs: string[]) {
  for (const p of prefs) {
    const hit = ids.find((id) => id.includes(p))
    if (hit) return hit
  }
  return ids[0]
}

function ModelSelect({ id, label, value, onChange, ids }: { id: string; label: string; value: string; onChange: (v: string) => void; ids: string[] }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full font-mono text-[13px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {ids.map((m) => (
            <SelectItem key={m} value={m} className="font-mono text-[13px]">
              {m}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

/** Picks between versions of one client's setup: shell or file, Python or TypeScript, which API. */
function Variant({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { id: string; label: string }[] }) {
  const { t } = useI18n()
  return (
    <ToggleGroup type="single" value={value} onValueChange={(v) => v && onChange(v)} aria-label={t('keys.variant')} className="scroll-strip max-w-full">
      {options.map((o) => (
        <ToggleGroupItem key={o.id} value={o.id}>
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

const Hint = ({ children }: { children: ReactNode }) => <p className="text-xs leading-relaxed text-muted-foreground">{children}</p>

/** The section of API & Keys: the setup, filled from what the console knows. */
export function ConnectClient({ sessionKey }: { sessionKey: string }) {
  const { t } = useI18n()
  const models = useModels()
  const settings = useSettings()
  const section = useRef<HTMLElement>(null)
  const linked = useRouterState({ select: (s) => s.location.hash === 'connect' })
  const keysPending = useApiKeys().isLoading
  useEffect(() => {
    // The list above has its final height only once the keys are in.
    if (linked && !keysPending) section.current?.scrollIntoView()
  }, [linked, keysPending])
  const ids = useMemo(() => {
    return (models.data?.models ?? []).filter((m) => m.enabled).map((m) => m.id)
  }, [models.data])
  return (
    <section ref={section} id="connect" className="scroll-mt-20 space-y-5">
      <SectionTitle title={t('keys.connect')} description={t('keys.connectDesc')} />
      <Tile className="p-4 sm:p-6">
        <ClientSetup ids={ids} sessionKey={sessionKey} keyHint={settings.data && !settings.data.requireApiKey ? t('keys.snippetKeyOpen') : t('keys.snippetKeyHint')} />
      </Tile>
    </section>
  )
}

const FALLBACK = ['claude-sonnet-4.5', 'claude-haiku-4.5']

/** Setup text for each client. Asks the gateway for nothing, so public pages can use it. */
export function ClientSetup({ ids: served, sessionKey = '', keyHint: hint }: { ids: string[]; sessionKey?: string; keyHint: string }) {
  const { t } = useI18n()
  const ids = served.length ? served : FALLBACK
  const [tool, setTool] = useState('claude-code')
  const [model, setModel] = useState('')
  const [fast, setFast] = useState('')
  const [think, setThink] = useState(false)
  const [key, setKey] = useState('')
  const [ccVariant, setCcVariant] = useState('shell')
  const [sdkLang, setSdkLang] = useState('python')
  const [curlApi, setCurlApi] = useState('openai')

  useEffect(() => {
    if (sessionKey) setKey(sessionKey)
  }, [sessionKey])
  useEffect(() => {
    if (!ids.includes(model)) setModel(pick(ids, 'sonnet', 'claude') ?? '')
    if (!ids.includes(fast)) setFast(pick(ids, 'haiku', 'sonnet') ?? '')
  }, [ids, model, fast])

  const s = buildSnippets({ base: origin(), key: key.trim() || KEY_PLACEHOLDER, model, fast, think })
  const keyHint = sessionKey && key === sessionKey ? t('keys.snippetKeyFilled') : hint

  return (
    <Tabs value={tool} onValueChange={setTool} className="gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList className="scroll-strip max-w-full justify-start max-sm:*:px-2" aria-label={t('keys.client')}>
          <TabsTrigger value="claude-code">Claude Code</TabsTrigger>
          <TabsTrigger value="codex">Codex CLI</TabsTrigger>
          <TabsTrigger value="sdk">OpenAI SDK</TabsTrigger>
          <TabsTrigger value="curl">curl</TabsTrigger>
        </TabsList>
        {tool === 'claude-code' && (
          <Variant
            value={ccVariant}
            onChange={setCcVariant}
            options={[
              { id: 'shell', label: t('keys.ccShell') },
              { id: 'json', label: t('keys.ccFile') },
            ]}
          />
        )}
        {tool === 'sdk' && (
          <Variant
            value={sdkLang}
            onChange={setSdkLang}
            options={[
              { id: 'python', label: 'Python' },
              { id: 'ts', label: 'TypeScript' },
            ]}
          />
        )}
        {tool === 'curl' && (
          <Variant
            value={curlApi}
            onChange={setCurlApi}
            options={[
              { id: 'openai', label: t('keys.epChat') },
              { id: 'anthropic', label: t('keys.epMessages') },
              { id: 'responses', label: t('keys.epResponses') },
            ]}
          />
        )}
      </div>
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)]">
        <div className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="cx-key">{t('keys.snippetKey')}</Label>
            <Input
              id="cx-key"
              className="font-mono md:text-[13px]"
              placeholder={KEY_PLACEHOLDER}
              value={key}
              autoComplete="off"
              spellCheck={false}
              aria-describedby="cx-key-hint"
              onChange={(e) => setKey(e.target.value)}
            />
            <p id="cx-key-hint" className="text-xs leading-relaxed text-muted-foreground">
              {keyHint}
            </p>
          </div>
          <ModelSelect id="cx-model" label={t('keys.snippetModel')} value={model} onChange={setModel} ids={ids} />
          {/* Only Claude Code uses a second model for background work. */}
          {tool === 'claude-code' && <ModelSelect id="cx-fast" label={t('keys.snippetFast')} value={fast} onChange={setFast} ids={ids} />}
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <Label htmlFor="cx-think">{t('keys.snippetThinking')}</Label>
              <p id="cx-think-hint" className="text-xs leading-relaxed text-muted-foreground">
                {t('keys.snippetThinkingHint')}
              </p>
            </div>
            <Switch id="cx-think" className="mt-0.5" checked={think} onCheckedChange={setThink} aria-describedby="cx-think-hint" />
          </div>
        </div>

        <div className="min-w-0">
          <TabsContent value="claude-code" className="space-y-3">
            {ccVariant === 'shell' ? <CodeBlock code={s.ccShell} /> : <CodeBlock title="~/.claude/settings.json" code={s.ccJson} />}
            <Hint>{ccVariant === 'shell' ? t('keys.ccHint') : t('keys.ccFileHint')}</Hint>
          </TabsContent>
          <TabsContent value="codex" className="space-y-3">
            <CodeBlock title="~/.codex/config.toml" code={s.codexToml} />
            <CodeBlock code={s.codexEnv} />
            <Hint>{t('keys.codexHint')}</Hint>
          </TabsContent>
          <TabsContent value="sdk" className="space-y-3">
            <CodeBlock title={sdkLang === 'python' ? 'python' : 'typescript'} code={sdkLang === 'python' ? s.py : s.ts} />
            <Hint>
              {t('keys.sdkInstall')} <code className="font-mono text-foreground">{sdkLang === 'python' ? 'pip install openai' : 'npm install openai'}</code>
            </Hint>
          </TabsContent>
          <TabsContent value="curl">
            <CodeBlock code={curlApi === 'openai' ? s.curlOpenai : curlApi === 'anthropic' ? s.curlAnthropic : s.curlResponses} />
          </TabsContent>
        </div>
      </div>
    </Tabs>
  )
}
