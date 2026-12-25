import { useEffect, useRef, useState } from 'react'
import { chatParams, type Prefs } from './prefs'
import { runChat, type ChatMessage } from './stream'

export interface Turn extends ChatMessage {
  thinking?: string
  error?: string
  /** The reply was cut off with Stop. */
  stopped?: boolean
  pending?: boolean
  /** The model that wrote the reply; unknown for messages loaded from Request logs. */
  model?: string
  metrics?: { ttft?: number; total: number; input?: number; output?: number }
}

/** What goes into the next request: failed and empty replies are left out. */
export const historyOf = (turns: Turn[]): ChatMessage[] =>
  turns.filter((x) => !x.error && x.content).map(({ role, content }) => ({ role, content }))

export function useChat(prefs: Prefs) {
  const [turns, setTurns] = useState<Turn[]>([])
  const ctrl = useRef<AbortController | null>(null)
  const busy = turns.some((x) => x.pending)

  // A reply nobody can see any more should not keep using credits.
  useEffect(() => () => ctrl.current?.abort(), [])

  /** Sends a message; false when there is nothing to send or a reply is still arriving. */
  const send = (text: string, history: Turn[] = turns): boolean => {
    if (!text.trim() || busy || !prefs.model) return false
    const base: Turn[] = [...history, { role: 'user', content: text.trim() }]
    setTurns([...base, { role: 'assistant', content: '', thinking: '', pending: true, model: prefs.model }])
    void receive(base)
    return true
  }

  const receive = async (base: Turn[]) => {
    const started = performance.now()
    let first = 0
    let content = ''
    let thinking = ''
    const usage: { input?: number; output?: number } = {}
    const update = (patch: Partial<Turn>) => setTurns((all) => all.map((x, i) => (i === all.length - 1 ? { ...x, ...patch } : x)))
    ctrl.current = new AbortController()
    try {
      await runChat(
        chatParams(prefs, historyOf(base)),
        {
          onText: (d) => {
            first ||= performance.now()
            content += d
            update({ content })
          },
          onThinking: (d) => {
            first ||= performance.now()
            thinking += d
            update({ thinking })
          },
          onUsage: (u) => Object.assign(usage, Object.fromEntries(Object.entries(u).filter(([, v]) => v != null))),
        },
        ctrl.current.signal,
      )
      update({ pending: false, metrics: { ttft: first ? first - started : undefined, total: performance.now() - started, ...usage } })
    } catch (e) {
      const { name, message } = e as Error
      update({
        pending: false,
        metrics: { total: performance.now() - started },
        ...(name === 'AbortError' ? { stopped: true } : { error: message }),
      })
    } finally {
      ctrl.current = null
    }
  }

  /** Asks the last question again, replacing its reply. */
  const regenerate = () => {
    const at = turns.map((x) => x.role).lastIndexOf('user')
    if (at >= 0) send(turns[at].content, turns.slice(0, at))
  }

  return { turns, setTurns, busy, send, regenerate, stop: () => ctrl.current?.abort() }
}
