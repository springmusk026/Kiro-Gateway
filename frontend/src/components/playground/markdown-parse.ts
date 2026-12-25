/**
 * A small Markdown reader for model replies: fenced code, headings, nested
 * lists, quotes, tables, rules and paragraphs. It works line by line, so a
 * reply that is still streaming (an open fence, half a table) stays readable.
 */
export type Block =
  | { type: 'code'; lang: string; code: string }
  | { type: 'heading'; level: number; text: string }
  | { type: 'list'; ordered: boolean; start: number; items: Block[][] }
  | { type: 'quote'; blocks: Block[] }
  | { type: 'table'; head: string[]; rows: string[][] }
  | { type: 'rule' }
  | { type: 'text'; lines: string[] }

const FENCE = /^\s*(`{3,}|~{3,})\s*([^\s`]*)[^`]*$/
const HEADING = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*$/
const ITEM = /^(\s*)([-*+]|\d{1,9}[.)])(\s+)(.*)$/
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/
const QUOTE = /^\s{0,3}>\s?/
const DIVIDER = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/

const indentOf = (s: string) => s.length - s.trimStart().length
const cells = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, '|'))
const isTable = (lines: string[], i: number) => lines[i].includes('|') && !!lines[i + 1]?.includes('-') && lines[i + 1].includes('|') && DIVIDER.test(lines[i + 1])

export function parseMarkdown(text: string): Block[] {
  return parse(text.replace(/\r\n?/g, '\n').split('\n'))
}

function parse(lines: string[]): Block[] {
  const out: Block[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) {
      i++
      continue
    }
    const fence = line.match(FENCE)
    if (fence) {
      const indent = indentOf(line)
      const end = new RegExp(`^\\s*${fence[1][0]}{${fence[1].length},}\\s*$`)
      const code: string[] = []
      for (i++; i < lines.length && !end.test(lines[i]); i++) code.push(lines[i].slice(Math.min(indent, indentOf(lines[i]))))
      i++
      out.push({ type: 'code', lang: fence[2], code: code.join('\n') })
      continue
    }
    const heading = line.match(HEADING)
    if (heading) {
      out.push({ type: 'heading', level: heading[1].length, text: heading[2] })
      i++
      continue
    }
    if (RULE.test(line)) {
      out.push({ type: 'rule' })
      i++
      continue
    }
    if (QUOTE.test(line)) {
      const inner: string[] = []
      for (; i < lines.length && QUOTE.test(lines[i]); i++) inner.push(lines[i].replace(QUOTE, ''))
      out.push({ type: 'quote', blocks: parse(inner) })
      continue
    }
    if (isTable(lines, i)) {
      const head = cells(line)
      const rows: string[][] = []
      for (i += 2; i < lines.length && lines[i].includes('|'); i++) rows.push(cells(lines[i]))
      out.push({ type: 'table', head, rows })
      continue
    }
    const item = line.match(ITEM)
    if (item) {
      const [list, next] = parseList(lines, i, item)
      out.push(list)
      i = next
      continue
    }
    const para: string[] = []
    do para.push(lines[i++])
    while (i < lines.length && lines[i].trim() && !startsBlock(lines, i))
    out.push({ type: 'text', lines: para })
  }
  return out
}

const startsBlock = (lines: string[], i: number) =>
  [FENCE, HEADING, ITEM, RULE, QUOTE].some((re) => re.test(lines[i])) || isTable(lines, i)

function parseList(lines: string[], i: number, first: RegExpMatchArray): [Block, number] {
  const base = first[1].length
  const ordered = /\d/.test(first[2])
  const items: string[][] = []
  while (i < lines.length) {
    const line = lines[i]
    const m = line.match(ITEM)
    if (m && m[1].length < base + 2 && !RULE.test(line)) {
      if (m[1].length < base || /\d/.test(m[2]) !== ordered) break
      items.push([m[4]])
    } else if (!line.trim()) {
      // A blank line ends the list unless more of it follows.
      const next = lines.slice(i + 1).find((l) => l.trim())
      if (!next || (indentOf(next) <= base && !ITEM.test(next))) break
      items[items.length - 1].push('')
    } else if (indentOf(line) > base) {
      const content = base + first[2].length + 1
      items[items.length - 1].push(line.slice(Math.min(indentOf(line), content)))
    } else break
    i++
  }
  return [{ type: 'list', ordered, start: ordered ? parseInt(first[2], 10) : 1, items: items.map(parse) }, i]
}
