import { Fragment, memo, type ReactNode } from 'react'
import { CodeBlock } from '@/components/app/code-block'
import { cn } from '@/lib/utils'
import { parseMarkdown, type Block } from './markdown-parse'

/**
 * A model reply. Everything is rendered as React text, never as HTML, so a
 * reply cannot inject markup. Text keeps a readable measure; code and tables
 * may use the full column.
 */
export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <div className="space-y-4 text-[15px] leading-[1.7] wrap-anywhere">
      <Blocks blocks={parseMarkdown(text)} />
    </div>
  )
})

const MEASURE = 'max-w-[35rem]'

function Blocks({ blocks }: { blocks: Block[] }) {
  return blocks.map((b, i) => <BlockView key={i} block={b} />)
}

function BlockView({ block: b }: { block: Block }) {
  switch (b.type) {
    case 'code':
      return <CodeBlock code={b.code} title={b.lang || 'text'} />
    case 'heading':
      // Not an <h*>: headings inside a reply are not part of the page outline.
      return <p className={cn(MEASURE, 'pt-1 font-display font-medium tracking-[-0.015em]', b.level <= 2 ? 'text-lg' : 'text-base')}>{inline(b.text)}</p>
    case 'rule':
      return <hr className="border-border" />
    case 'quote':
      return (
        <blockquote className={cn(MEASURE, 'space-y-3 border-l-2 border-border pl-4 text-muted-foreground')}>
          <Blocks blocks={b.blocks} />
        </blockquote>
      )
    case 'table':
      return (
        <div className="overflow-x-auto" tabIndex={0}>
          <table className="min-w-full text-left text-sm wrap-normal">
            <thead>
              <tr className="border-b border-border">
                {b.head.map((c, i) => (
                  <th key={i} className="py-2 pr-6 font-medium">{inline(c)}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {b.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j} className="py-2 pr-6 align-top">{inline(c)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    case 'list': {
      const List = b.ordered ? 'ol' : 'ul'
      return (
        <List start={b.ordered && b.start !== 1 ? b.start : undefined} className={cn('space-y-1.5 pl-6 marker:text-muted-foreground', b.ordered ? 'list-decimal' : 'list-disc')}>
          {b.items.map((item, i) => (
            <li key={i} className="space-y-1.5 pl-1">
              <Blocks blocks={item} />
            </li>
          ))}
        </List>
      )
    }
    case 'text':
      return (
        <p className={MEASURE}>
          {b.lines.map((l, i) => (
            <Fragment key={i}>
              {i > 0 && <br />}
              {inline(l)}
            </Fragment>
          ))}
        </p>
      )
  }
}

const INLINE = /(`[^`]+`|\*\*(?:[^*`]|`[^`]+`)+\*\*|(?<![\w*])\*[^\s*][^*]*\*(?![\w*])|~~[^~]+~~|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g

/** Bold, italic and link text may hold more of the same, such as code; it is always shorter, so this ends. */
function inline(s: string): ReactNode[] {
  return s.split(INLINE).map((tok, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{tok}</Fragment>
    if (tok.startsWith('`')) return <code key={i} className="rounded bg-tile-strong px-1.5 py-0.5 font-mono text-[0.85em]">{tok.slice(1, -1)}</code>
    if (tok.startsWith('**')) return <strong key={i} className="font-semibold">{inline(tok.slice(2, -2))}</strong>
    if (tok.startsWith('*')) return <em key={i}>{inline(tok.slice(1, -1))}</em>
    if (tok.startsWith('~~')) return <del key={i}>{inline(tok.slice(2, -2))}</del>
    const at = tok.indexOf('](')
    return (
      <a key={i} href={tok.slice(at + 2, -1)} target="_blank" rel="noreferrer noopener" className="text-primary underline underline-offset-4">
        {inline(tok.slice(1, at))}
      </a>
    )
  })
}
