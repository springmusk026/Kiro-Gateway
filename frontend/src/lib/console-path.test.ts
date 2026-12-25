import { describe, expect, it } from 'vitest'
import { consolePath } from './console-path'

describe('consolePath', () => {
  it('keeps paths of the console with their search and hash', () => {
    for (const p of ['/', '/keys', '/logs?tab=audit&q=a%2Fb', '/settings#budgets']) expect(consolePath(p)).toBe(p)
  })

  it('refuses everything that could lead to another site', () => {
    for (const p of [
      'https://example.com/',
      '//example.com',
      '/\\example.com',
      '\\\\example.com',
      '/\t/example.com',
      '/\n/example.com',
      'javascript:alert(1)',
      ' https://example.com',
      'keys',
      '',
      undefined,
      ['https://example.com'],
    ])
      expect(consolePath(p)).toBeUndefined()
  })
})
