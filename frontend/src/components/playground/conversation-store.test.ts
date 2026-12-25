import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { CatalogModel } from '@/lib/types'
import { clearConversation, setConversation, updateReply, useConversation } from './conversation-store'
import { resolvePrefs, type Prefs } from './prefs'

afterEach(clearConversation)

describe('conversation store', () => {
  it('keeps the conversation when the page goes away and comes back', () => {
    const first = renderHook(useConversation)
    act(() => setConversation({ turns: [{ role: 'user', content: 'Hi' }], input: 'draft' }))
    first.unmount()
    const { result } = renderHook(useConversation)
    expect(result.current).toEqual({ turns: [{ role: 'user', content: 'Hi' }], input: 'draft' })
    act(clearConversation)
    expect(result.current).toEqual({ turns: [], input: '' })
  })

  it('changes only a reply that is still arriving', () => {
    const { result } = renderHook(useConversation)
    act(() => setConversation({ turns: [{ role: 'assistant', content: 'a', pending: true }] }))
    act(() => updateReply({ pending: false, stopped: true }))
    act(() => updateReply({ content: 'late' }))
    expect(result.current.turns).toEqual([{ role: 'assistant', content: 'a', pending: false, stopped: true }])
  })
})

describe('resolvePrefs', () => {
  const prefs = { effort: 'max', maxTokens: 128000 } as Prefs
  const model = (o: Partial<CatalogModel>) => o as CatalogModel

  it('stays within what the model accepts', () => {
    expect(resolvePrefs(prefs, model({ maxOutputTokens: 64000 }))).toMatchObject({ effort: 'auto', maxTokens: 64000 })
    expect(resolvePrefs({ ...prefs, effort: 'low' }, model({ maxOutputTokens: 64000 }))).toMatchObject({ effort: 'low' })
  })

  it('keeps what the model accepts', () => {
    expect(resolvePrefs(prefs, model({ maxOutputTokens: 128000, effortLevels: ['low', 'max'] }))).toEqual(prefs)
  })
})
