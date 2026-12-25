import { useSyncExternalStore } from 'react'

/*
 * The gateway does not store why a refresh failed, so the console remembers it
 * for as long as it is open. The time of the last good refresh is kept with the
 * reason: once an account reports a newer one, the failure is out of date.
 */
export interface RefreshFailure {
  error: string
  lastRefresh: number
}

let failures: ReadonlyMap<string, RefreshFailure> = new Map()
const listeners = new Set<() => void>()

function commit(change: (m: Map<string, RefreshFailure>) => void) {
  const next = new Map(failures)
  change(next)
  failures = next
  listeners.forEach((l) => l())
}

export const recordRefreshFailure = (id: string, failure: RefreshFailure) => commit((m) => m.set(id, failure))
export const clearRefreshFailure = (id: string) => {
  if (failures.has(id)) commit((m) => m.delete(id))
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => void listeners.delete(cb)
}
const snapshot = () => failures

export const useRefreshFailures = () => useSyncExternalStore(subscribe, snapshot, snapshot)
