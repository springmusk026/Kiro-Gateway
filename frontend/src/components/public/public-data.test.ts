import { describe, expect, it } from 'vitest'
import { splitThinking } from './public-data'

describe('splitThinking', () => {
  it('lists each model once and finds a custom suffix', () => {
    const r = splitThinking([
      { id: 'claude-a', name: 'Claude A' },
      { id: 'claude-a:deep', name: 'Claude A' },
      { id: 'claude-b', name: 'Claude B' },
      { id: 'claude-b:deep', name: 'Claude B' },
      { id: 'gpt-4', display_name: 'gpt-4' },
      { id: 'gpt-4o', display_name: 'gpt-4o' },
    ])
    expect(r.suffix).toBe(':deep')
    expect(r.models.map((m) => m.id)).toEqual(['claude-a', 'claude-b', 'gpt-4', 'gpt-4o'])
  })

  it('knows the usual suffix of models without a name', () => {
    const r = splitThinking([{ id: 'claude-sonnet-4' }, { id: 'claude-sonnet-4-thinking' }, { id: 'claude-sonnet-4.5' }])
    expect(r.models.map((m) => m.id)).toEqual(['claude-sonnet-4', 'claude-sonnet-4.5'])
  })

  it('keeps everything when there are no variants', () => {
    const list = [{ id: 'gpt-5', name: 'GPT 5' }, { id: 'gpt-5-mini', name: 'GPT 5 mini' }]
    expect(splitThinking(list)).toEqual({ models: list, suffix: '' })
  })
})
