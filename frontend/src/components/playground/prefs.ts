import { useEffect, useState } from 'react'
import type { CatalogModel } from '@/lib/types'
import type { ChatMessage, ChatParams, Protocol } from './stream'

export interface Prefs {
  model: string
  thinking: boolean
  effort: string
  protocol: Protocol
  system: string
  temperature: number
  maxTokens: number
  stream: boolean
}
export type SetPref = <K extends keyof Prefs>(key: K, value: Prefs[K]) => void

export const FORMATS: Record<Protocol, string> = { anthropic: 'Anthropic', openai: 'OpenAI' }

/** The public endpoint of each format. */
export const PATHS: Record<Protocol, string> = { anthropic: '/v1/messages', openai: '/v1/chat/completions' }

const STORE = 'kiro_playground'
const DEFAULTS: Prefs = {
  model: '',
  thinking: false,
  effort: 'auto',
  protocol: 'anthropic',
  system: '',
  temperature: 0.7,
  maxTokens: 4096,
  stream: true,
}

function load(): Partial<Prefs> {
  try {
    return JSON.parse(localStorage.getItem(STORE) || '{}')
  } catch {
    return {}
  }
}

/** The request settings, kept in this browser. `model` (from the URL) wins over the stored one. */
export function usePrefs(model?: string) {
  const [prefs, setPrefs] = useState<Prefs>(() => ({ ...DEFAULTS, ...load(), ...(model ? { model } : {}) }))
  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(prefs))
    } catch {
      /* storage unavailable */
    }
  }, [prefs])
  const set: SetPref = (key, value) => setPrefs((p) => ({ ...p, [key]: value }))
  return { prefs, set, setPrefs }
}

const FALLBACK_LEVELS = ['low', 'medium', 'high']

/** The reasoning efforts to choose from; "auto" leaves it to the model. */
export const effortOptions = (model?: CatalogModel) => ['auto', ...(model?.effortLevels?.length ? model.effortLevels : FALLBACK_LEVELS)]

/** The settings as `model` accepts them. The stored ones stay as they are, for a switch back to a model that allows more. */
export const resolvePrefs = (prefs: Prefs, model?: CatalogModel): Prefs => ({
  ...prefs,
  effort: effortOptions(model).includes(prefs.effort) ? prefs.effort : 'auto',
  maxTokens: Math.min(prefs.maxTokens, model?.maxOutputTokens || Infinity),
})

export const chatParams = (prefs: Prefs, messages: ChatMessage[]): ChatParams => ({ ...prefs, messages })
