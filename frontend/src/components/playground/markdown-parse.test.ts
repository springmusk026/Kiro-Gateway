import { describe, expect, it } from 'vitest'
import { parseMarkdown } from './markdown-parse'

const text = (...lines: string[]) => ({ type: 'text', lines })

describe('parseMarkdown', () => {
  it('separates a list from the paragraph above it', () => {
    expect(parseMarkdown('Do this:\n- one\n- two\n\nDone.')).toEqual([
      text('Do this:'),
      { type: 'list', ordered: false, start: 1, items: [[text('one')], [text('two')]] },
      text('Done.'),
    ])
  })

  it('keeps one numbered list across blank lines and nested blocks', () => {
    const md = '1. First\n\n   ```go\n   x := 1\n     y\n   ```\n\n2. Second\n   - inner\n   - more\n3. Third'
    expect(parseMarkdown(md)).toEqual([
      {
        type: 'list',
        ordered: true,
        start: 1,
        items: [
          [text('First'), { type: 'code', lang: 'go', code: 'x := 1\n  y' }],
          [text('Second'), { type: 'list', ordered: false, start: 1, items: [[text('inner')], [text('more')]] }],
          [text('Third')],
        ],
      },
    ])
  })

  it('shows an unfinished fence as code while a reply is streaming', () => {
    expect(parseMarkdown('```ts\nconst a = 1\n# not a heading')).toEqual([{ type: 'code', lang: 'ts', code: 'const a = 1\n# not a heading' }])
  })

  it('reads headings, tables, quotes and rules', () => {
    expect(parseMarkdown('## Title\ntext\n\n| a | b |\n|---|--:|\n| 1 | 2 |\n\n> note\n\n---')).toEqual([
      { type: 'heading', level: 2, text: 'Title' },
      text('text'),
      { type: 'table', head: ['a', 'b'], rows: [['1', '2']] },
      { type: 'quote', blocks: [text('note')] },
      { type: 'rule' },
    ])
  })

  it('always finishes, whatever the input', () => {
    for (const s of ['', '\n\n', '-', '- ', '|', '|\n|', '*** x', '>', '1.\n2.', '- a\n* b\n  1. c\n d', '```', '- a\n\n\n']) expect(Array.isArray(parseMarkdown(s))).toBe(true)
  })
})
