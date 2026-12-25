import { describe, expect, it } from 'vitest'
import { validateLogsSearch } from './search'

/** What ends up in the URL: keys without a value are left out. */
const kept = (s: Record<string, unknown>) => JSON.parse(JSON.stringify(validateLogsSearch(s)))

describe('validateLogsSearch', () => {
  it('leaves defaults, blanks and unknown values out', () => {
    expect(kept({})).toEqual({})
    expect(kept({ tab: 'requests', q: '  ', status: 'all', model: 'all', endpoint: 'nope', errorType: 7, kind: 'x', other: 1 })).toEqual({})
  })

  it('keeps every valid value', () => {
    const search = {
      tab: 'audit',
      conversation: 'sess_1',
      q: 'opus',
      status: 'error',
      model: 'claude-opus-5.5',
      account: 'a1',
      apiKey: 'k1',
      endpoint: 'claude',
      errorType: 'quota',
      conversationQ: 'cli',
      auditQ: 'login',
      kind: 'security',
    }
    expect(kept(search)).toEqual(search)
  })

  it('takes a number from the address bar as text', () => {
    expect(kept({ q: 529, auditQ: true, conversationQ: {} })).toEqual({ q: '529', auditQ: 'true' })
  })
})
