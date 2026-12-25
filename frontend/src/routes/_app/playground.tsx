import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { useEffect, useMemo, useRef } from 'react'
import { toast } from 'sonner'
import { CurlButton, SettingsSheet, SettingsTile } from '@/components/playground/controls'
import { Composer } from '@/components/playground/composer'
import { Conversation } from '@/components/playground/conversation'
import { clearConversation, clearOnSignOut, setConversation, useConversation } from '@/components/playground/conversation-store'
import { curlCommand } from '@/components/playground/curl'
import { chatParams, resolvePrefs, usePrefs } from '@/components/playground/prefs'
import { takePrefill } from '@/components/playground/prefill'
import { SettingsPanel } from '@/components/playground/settings-panel'
import { StartHeading, Suggestions } from '@/components/playground/start'
import { historyOf, useChat } from '@/components/playground/use-chat'
import { useCopy } from '@/hooks/use-copy'
import { useI18n } from '@/lib/i18n'
import { useModels } from '@/lib/queries'
import { cn } from '@/lib/utils'

/** On touch screens, focus would open the keyboard over the page. */
const finePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches

export const Route = createFileRoute('/_app/playground')({
  validateSearch: (s: Record<string, unknown>): { model?: string; prefill?: number } => ({
    ...(typeof s.model === 'string' ? { model: s.model } : {}),
    // Set by "Open in Playground" in Request logs; the content itself is in sessionStorage.
    ...(s.prefill ? { prefill: 1 } : {}),
  }),
  component: PlaygroundPage,
})

function PlaygroundPage() {
  const { t } = useI18n()
  const search = Route.useSearch()
  const navigate = useNavigate()
  const { data: catalog } = useModels()
  const models = useMemo(() => (catalog?.models ?? []).filter((m) => m.enabled).map((m) => m.id), [catalog])
  const { prefs: stored, set, setPrefs } = usePrefs(search.model)
  const model = catalog?.models.find((m) => m.id === stored.model)
  // What the page shows, sends and copies is what this model accepts.
  const prefs = resolvePrefs(stored, model)
  const { turns, busy, send, regenerate, stop } = useChat(prefs)
  const { input } = useConversation()
  const setInput = (text: string) => setConversation({ input: text })
  const field = useRef<HTMLTextAreaElement>(null)
  const empty = !turns.length
  const router = useRouter()
  useEffect(() => clearOnSignOut(router), [router])

  // A model that is no longer listed is replaced, unless it came with a request from Request logs.
  const handedOver = useRef<string | null>(null)
  useEffect(() => {
    if (!models.length) return
    setPrefs((prev) =>
      models.includes(prev.model) || prev.model === handedOver.current
        ? prev
        : { ...prev, model: models.find((m) => m.includes('sonnet')) ?? models[0] },
    )
  }, [models]) // eslint-disable-line react-hooks/exhaustive-deps

  const focusField = () => {
    if (finePointer()) field.current?.focus()
  }
  useEffect(focusField, [])
  /** For actions whose button goes away: the focus moves on to the message field. */
  const thenFocus = (action: () => void) => () => {
    action()
    focusField()
  }

  // "Open in Playground": load the hand-over once, then drop the search flag.
  const prefillRead = useRef(false)
  useEffect(() => {
    if (!search.prefill || prefillRead.current) return
    prefillRead.current = true
    const p = takePrefill()
    navigate({ to: '/playground', search: {}, replace: true })
    if (!p) {
      toast.error(t('playground.prefillMissing'))
      return
    }
    const msgs = [...p.messages]
    // A trailing user message goes into the composer, ready to send or edit.
    const pending = msgs.length && msgs[msgs.length - 1].role === 'user' ? msgs.pop()!.content : ''
    handedOver.current = p.model || null
    setPrefs((prev) => ({ ...prev, model: p.model || prev.model, protocol: p.protocol, system: p.system }))
    setConversation({ turns: msgs, input: pending })
    toast.success(t('playground.prefilled', { n: p.messages.length }), {
      description: p.stripped ? t('playground.prefillStripped', { n: p.stripped }) : undefined,
    })
  }, [search.prefill]) // eslint-disable-line react-hooks/exhaustive-deps

  const sendInput = () => {
    if (!send(input)) return
    setInput('')
    field.current?.focus()
  }

  const copyText = useCopy()
  const copyCurl = async () => {
    const messages = historyOf(turns)
    if (input.trim()) messages.push({ role: 'user', content: input.trim() })
    await copyText(curlCommand(chatParams(prefs, messages.length ? messages : [{ role: 'user', content: 'Hello' }]), window.location.origin))
  }

  const settings = <SettingsPanel prefs={prefs} set={set} model={model} />

  return (
    // The page is as tall as the space under the header (4rem) and inside the page padding.
    <div className="flex h-[calc(100svh-7rem)] min-h-64 gap-10 lg:h-[calc(100svh-8rem)]">
      <div className={cn('flex min-w-0 flex-1 flex-col', empty && '-mx-1 gap-6 overflow-y-auto px-1 sm:gap-7')}>
        {empty ? (
          <div className="mt-auto">
            <StartHeading noModels={!!catalog && !models.length} />
          </div>
        ) : (
          <Conversation turns={turns} busy={busy} onRetry={thenFocus(regenerate)} onClear={thenFocus(clearConversation)} />
        )}
        <Composer
          inputRef={field}
          value={input}
          onChange={setInput}
          onSend={sendInput}
          onStop={thenFocus(stop)}
          busy={busy}
          large={empty}
          prefs={prefs}
          models={models}
          onModel={(v) => set('model', v)}
          actions={
            <>
              <SettingsSheet>{settings}</SettingsSheet>
              <CurlButton onClick={copyCurl} />
            </>
          }
        />
        {empty && <div className="mb-auto">{models.length > 0 && <Suggestions onPick={(text) => thenFocus(() => send(text))()} />}</div>}
        <p role="status" className="sr-only">
          {busy ? t('playground.replying') : ''}
        </p>
      </div>

      <SettingsTile>{settings}</SettingsTile>
    </div>
  )
}
