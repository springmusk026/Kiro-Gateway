import { useSyncExternalStore } from 'react'
import type { Turn } from './use-chat'

interface Conversation {
  turns: Turn[]
  /** The text in the message field that has not been sent. */
  input: string
}

/**
 * The conversation outlives the page, so a look at another page does not lose
 * it. It is kept in memory only: prompts are never written to browser storage.
 */
const EMPTY: Conversation = { turns: [], input: '' }
let current = EMPTY
const listeners = new Set<() => void>()

const read = () => current
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function setConversation(patch: Partial<Conversation>) {
  current = { ...current, ...patch }
  listeners.forEach((listener) => listener())
}

export const clearConversation = () => setConversation(EMPTY)

/** Changes the reply that is still arriving; does nothing once it is over or gone. */
export function updateReply(patch: Partial<Turn>) {
  setConversation({ turns: current.turns.map((x, i) => (x.pending && i === current.turns.length - 1 ? { ...x, ...patch } : x)) })
}

export const useConversation = () => useSyncExternalStore(subscribe, read, read)

interface RouterEvents {
  subscribe: (type: 'onBeforeNavigate', fn: (e: { toLocation: { pathname: string } }) => void) => unknown
}
let watching = false
/** Signing out and an expired session both lead to the sign-in page, from any page. */
export function clearOnSignOut(router: RouterEvents) {
  if (watching) return
  watching = true
  router.subscribe('onBeforeNavigate', ({ toLocation }) => {
    if (toLocation.pathname === '/login') clearConversation()
  })
}
