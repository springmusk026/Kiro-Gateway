/** GET /v1/usage (authenticated with the API key itself). */
export interface KeyUsage {
  key: { name: string; keyHint: string; enabled: boolean; createdAt: number; lastUsedAt?: number; expiresAt?: number; expired: boolean }
  limits: { tokenLimit: number; creditLimit: number; dailyCreditLimit: number; rpmLimit: number; allowedModels: string[] | null }
  period: { requests: number; tokens: number; credits: number }
  today: {
    day: string
    resetsAt: string
    requests: number
    inputTokens: number
    outputTokens: number
    tokens: number
    credits: number
    dailyCredits: number
  }
  timeZone: string
  history: boolean
  /** costUsd: API list-price equivalent (0 when unknown). */
  daily: { day: string; requests: number; errors: number; inputTokens: number; outputTokens: number; credits: number; costUsd?: number }[] | null
  recent:
    | {
        time: string
        endpoint: string
        model: string
        status: string
        httpStatus: number
        inputTokens: number
        outputTokens: number
        credits: number
        durationMs: number
      }[]
    | null
}

export class UsageError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
  }
}

// The key lives in sessionStorage only: gone when the tab closes.
const KEY_STORE = 'kiro_usage_key'
export function readKey(): string {
  try {
    return sessionStorage.getItem(KEY_STORE) ?? ''
  } catch {
    return ''
  }
}
export function storeKey(v: string) {
  try {
    if (v) sessionStorage.setItem(KEY_STORE, v)
    else sessionStorage.removeItem(KEY_STORE)
  } catch {
    /* storage unavailable: the key is kept in memory for this visit */
  }
}

// This page is for key holders, not admins: it calls the public API with the
// key, never the admin API (so no session cookie is involved).
export async function fetchUsage(key: string): Promise<KeyUsage> {
  const res = await fetch('/v1/usage', { headers: { Authorization: `Bearer ${key}` }, credentials: 'omit', cache: 'no-store' })
  const text = await res.text()
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    body = undefined
  }
  if (!res.ok) {
    const err = (body as { error?: { message?: string } | string } | undefined)?.error
    const msg = typeof err === 'string' ? err : (err?.message ?? `HTTP ${res.status}`)
    throw new UsageError(msg, res.status)
  }
  return body as KeyUsage
}
