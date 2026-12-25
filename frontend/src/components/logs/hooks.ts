import { getRouteApi } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { maskEmail } from '@/lib/format'
import { useAccountLookup, useApiKeys } from '@/lib/queries.settings'
import type { RequestRecord } from '@/lib/types'
import { readLocal, writeLocal } from './history-bits'
import type { LogsSearch } from './search'

const LIVE_KEY = 'kiro_logs_live'

export function useLive() {
  const [live, set] = useState(() => readLocal(LIVE_KEY) !== 'false')
  const setLive = (v: boolean) => {
    set(v)
    writeLocal(LIVE_KEY, String(v))
  }
  return [live, setLive] as const
}

const route = getRouteApi('/_app/logs')

/** What the URL says about the page, and a way to change parts of it without a new history entry. */
export function useLogsSearch() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const update = (patch: LogsSearch) => void navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false })
  return { search, update }
}

/** The text of a search field that is kept in the URL, written there once typing pauses. */
export function useSearchText(param: 'q' | 'conversationQ' | 'auditQ') {
  const { search, update } = useLogsSearch()
  const value = search[param] ?? ''
  const [text, setText] = useState(value)
  const synced = useRef(value)
  // Changed from outside: Back, a link to the page, or "Clear filters".
  useEffect(() => {
    if (value === synced.current) return
    synced.current = value
    setText(value)
  }, [value])
  useEffect(() => {
    const next = text.trim()
    if (next === synced.current) return
    const id = setTimeout(() => {
      synced.current = next
      update({ [param]: next || undefined })
    }, 300)
    return () => clearTimeout(id)
  }, [text])
  return [text, setText] as const
}

/** The filters `ids` from the URL, where a filter that is not set reads `all`. */
export function useUrlFilters<K extends 'status' | 'model' | 'account' | 'apiKey' | 'endpoint' | 'errorType'>(ids: readonly K[]) {
  const { search, update } = useLogsSearch()
  const values = Object.fromEntries(ids.map((id) => [id, search[id] ?? 'all'])) as Record<K, string>
  const setValue = (id: string, v: string) => update({ [id]: v === 'all' ? undefined : v })
  /** Removes them all, and the search with them. */
  const clear = () => update({ q: undefined, ...Object.fromEntries(ids.map((id) => [id, undefined])) })
  return { values, setValue, clear }
}

const PHONE = '(max-width: 639px)'
const onPhoneChange = (cb: () => void) => {
  const m = matchMedia(PHONE)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}
export const usePhone = () =>
  useSyncExternalStore(
    onPhoneChange,
    () => matchMedia(PHONE).matches,
    () => false,
  )

/** Names for the ids in a record, masked in privacy mode. */
export function useRecordLabels(privacy: boolean) {
  const accounts = useAccountLookup()
  const keys = useApiKeys()
  const keyNames = useMemo(() => {
    const m: Record<string, string> = {}
    for (const k of keys.data ?? []) m[k.id] = k.name || k.keyHint
    return m
  }, [keys.data])
  const email = (v: string) => (privacy ? maskEmail(v) : v)
  return {
    accounts: accounts.data ?? {},
    keys: keys.data ?? [],
    email,
    account: (r: Pick<RequestRecord, 'accountId' | 'accountEmail'>) => {
      const v = r.accountEmail || (r.accountId ? accounts.data?.[r.accountId] : '')
      if (v) return email(v)
      return r.accountId ? r.accountId.slice(0, 8) : '–'
    },
    apiKey: (id: string | undefined) => (id ? keyNames[id] || id.slice(0, 8) : '–'),
  }
}
export type RecordLabels = ReturnType<typeof useRecordLabels>

/**
 * Keys that arrived since the previous update of the same list, for a short
 * highlight. `scope` names the list: a new filter starts over without one.
 */
export function useFresh(keys: string[] | undefined, scope: string) {
  const known = useRef<{ scope: string; keys: Set<string> } | null>(null)
  const [fresh, setFresh] = useState<Set<string>>(new Set())
  useEffect(() => {
    if (!keys) return
    const prev = known.current
    known.current = { scope, keys: new Set(keys) }
    if (!prev || prev.scope !== scope) {
      setFresh(new Set())
      return
    }
    const added = keys.filter((k) => !prev.keys.has(k))
    if (added.length) setFresh(new Set(added))
  }, [keys, scope])
  // On its own, so that a refresh without news does not cancel the end of the highlight.
  useEffect(() => {
    if (!fresh.size) return
    const id = setTimeout(() => setFresh(new Set()), 2600)
    return () => clearTimeout(id)
  }, [fresh])
  return fresh
}

/** Pages of a keyset-paged list: a stack of cursors that starts over when `resetKey` changes. */
export function useCursorPages(storageKey: string, fallback: number, resetKey: string) {
  const key = 'kiro_page_size:' + storageKey
  const [pageSize, setSize] = useState(() => {
    const v = Number(readLocal(key))
    return [25, 50, 100].includes(v) ? v : fallback
  })
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined])
  useEffect(() => setCursors([undefined]), [resetKey, pageSize])
  const index = cursors.length - 1
  return {
    index,
    cursor: cursors[index],
    pageSize,
    setPageSize: (n: number) => {
      setSize(n)
      writeLocal(key, String(n))
    },
    /** Go to page `p` (from 1): back to any page, forward by one from the last row shown. */
    goTo: (p: number, lastId: string | undefined, hasMore: boolean | undefined) => {
      if (p <= 0) return
      if (p - 1 < index) setCursors((c) => c.slice(0, p))
      else if (p - 1 === index + 1 && hasMore && lastId) setCursors((c) => [...c, lastId])
    },
  }
}
