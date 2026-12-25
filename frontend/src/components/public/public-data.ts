import { useQuery } from '@tanstack/react-query'

/** An entry of GET /v1/models, which needs no key. */
export type ServedModel = {
  id: string
  name?: string
  display_name?: string
  description?: string
  owned_by?: string
  supports_image?: boolean
  context_length?: number
  max_output_tokens?: number
  rate_multiplier?: number
  supported_reasoning_efforts?: string[]
}

async function json<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return (await res.json()) as T
}

export const useServedModels = () =>
  useQuery({
    queryKey: ['public', 'models'],
    queryFn: async () => (await json<{ data?: ServedModel[] }>('/v1/models')).data ?? [],
    staleTime: 60_000,
    networkMode: 'always',
  })

export const useHealth = () =>
  useQuery({
    queryKey: ['public', 'health'],
    queryFn: () => json<{ status: string; version: string; uptime: number }>('/health'),
    refetchInterval: 30_000,
    networkMode: 'always',
  })

/**
 * The list holds each model twice: as it is, and with the thinking suffix the
 * administrator chose. Returns the models once, and that suffix.
 */
export function splitThinking(models: ServedModel[]): { models: ServedModel[]; suffix: string } {
  const byId = new Map(models.map((m) => [m.id, m]))
  const votes = new Map<string, number>()
  for (const m of models) {
    for (let i = 1; i < m.id.length; i++) {
      const base = byId.get(m.id.slice(0, i))
      // A variant repeats its model's name; unnamed ones are only known by the usual suffix.
      if (base && (m.name ? m.name === base.name : m.id.slice(i) === '-thinking')) {
        votes.set(m.id.slice(i), (votes.get(m.id.slice(i)) ?? 0) + 1)
      }
    }
  }
  const suffix = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
  if (!suffix) return { models, suffix }
  return { models: models.filter((m) => !(m.id.endsWith(suffix) && byId.has(m.id.slice(0, -suffix.length)))), suffix }
}
