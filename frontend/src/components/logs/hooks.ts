import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { maskEmail } from '@/lib/format'
import { useAccountLookup, useApiKeys } from '@/lib/queries.settings'
import type { RequestRecord } from '@/lib/types'
import { readLocal, writeLocal } from './history-bits'

const LIVE_KEY = 'kiro_logs_live'

export function useLive() {
  const [live, set] = useState(() => readLocal(LIVE_KEY) !== 'false')
  const setLive = (v: boolean) => {
    set(v)
    writeLocal(LIVE_KEY, String(v))
  }
  return [live, setLive] as const
}

export function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return v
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
    if (!prev || prev.scope !== scope) return
    const added = keys.filter((k) => !prev.keys.has(k))
    if (!added.length) return
    setFresh(new Set(added))
    const id = setTimeout(() => setFresh(new Set()), 2600)
    return () => clearTimeout(id)
  }, [keys, scope])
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
