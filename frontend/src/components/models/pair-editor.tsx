import { ArrowRight, Plus, Trash2 } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode, type Ref } from 'react'
import { ModelChips } from '@/components/models/model-chips'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** Text under a field: an error blocks saving, a warning does not. */
export type FieldNote = { tone: 'error' | 'warning'; text: string }
export type Pair = { key: string; from: string; to: string }
export type PairNotes = { from?: FieldNote; to?: FieldNote }

type Side = {
  label: string
  placeholder: string
  suggest?: boolean
  /** The field holds an ordered list of ids; `isOff` marks the ones that are skipped. */
  list?: { isOff: (id: string) => boolean }
}

const COLUMNS = 'grid grid-cols-[1.5rem_minmax(0,1fr)_2.25rem] gap-x-2'
const EVEN = 'sm:grid-cols-[minmax(0,1fr)_1.5rem_minmax(0,1fr)_2.25rem]'
const WIDE_TO = 'sm:grid-cols-[minmax(0,1fr)_1.5rem_minmax(0,1.8fr)_2.25rem]'

let seq = 0
const newPair = (): Pair => ({ key: `n${Date.now().toString(36)}${seq++}`, from: '', to: '' })
/** Added here and not saved yet. */
export const isNewPair = (p: Pair) => p.key.startsWith('n')

/** Edits a list of "asked for → served by" pairs of model ids. */
export function PairEditor({
  rows,
  onChange,
  onLeave,
  notes,
  ref,
  from,
  to,
  models,
  max,
  addLabel,
  empty,
  footnote,
}: {
  rows: Pair[]
  onChange: (fn: (rows: Pair[]) => Pair[]) => void
  /** The focus left a field of a row. */
  onLeave: (row: Pair, side: 'from' | 'to') => void
  notes: Record<string, PairNotes>
  ref: Ref<HTMLDivElement>
  from: Side
  to: Side
  /** Catalog ids, offered as suggestions. */
  models: string[]
  max: number
  addLabel: string
  empty: { text: string; from: string; to: string }
  footnote?: ReactNode
}) {
  const { t } = useI18n()
  const listId = useId()
  // Only a row added here takes the focus, not the rows that load with the page.
  const added = useRef<string | null>(null)
  // A removed row takes the focus with it: go to the row in its place, or to the Add button.
  const removed = useRef<number | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (removed.current === null) return
    const buttons = list.current?.querySelectorAll<HTMLElement>('[data-remove-row]')
    ;(buttons?.[Math.min(removed.current, buttons.length - 1)] ?? addButton.current)?.focus()
    removed.current = null
  }, [rows])
  const columns = cn(COLUMNS, to.list ? WIDE_TO : EVEN)
  const add = () => {
    const row = newPair()
    added.current = row.key
    onChange((r) => [...r, row])
  }
  const update = (key: string, patch: Partial<Pair>) => onChange((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)))

  const field = (row: Pair, n: number, name: 'from' | 'to', side: Side) => {
    const note = notes[row.key]?.[name]
    const noteId = `${listId}-${row.key}-${name}`
    const shared = {
      label: t('models.rowLabel', { label: side.label, n }),
      invalid: note?.tone === 'error',
      describedBy: note ? noteId : undefined,
      onBlur: () => onLeave(row, name),
    }
    return (
      <>
        {side.list ? (
          <ModelChips
            {...shared}
            value={row[name]}
            onChange={(next) => onChange((r) => r.map((x) => (x.key === row.key ? { ...x, [name]: next(x[name]) } : x)))}
            placeholder={side.placeholder}
            listId={listId}
            isOff={side.list.isOff}
          />
        ) : (
          <Input
            aria-label={shared.label}
            aria-invalid={shared.invalid}
            aria-describedby={shared.describedBy}
            autoFocus={name === 'from' && added.current === row.key}
            autoComplete="off"
            spellCheck={false}
            className="font-mono md:text-[13px]"
            placeholder={side.placeholder}
            list={side.suggest ? listId : undefined}
            value={row[name]}
            onChange={(e) => update(row.key, { [name]: e.target.value })}
            onBlur={shared.onBlur}
          />
        )}
        {note && (
          <p id={noteId} className={cn('mt-1.5 text-xs', note.tone === 'error' ? 'text-destructive' : 'text-warning')}>
            {note.text}
          </p>
        )}
      </>
    )
  }

  return (
    <div ref={ref} className="space-y-4">
      <datalist id={listId}>
        {models.map((id) => (
          <option key={id} value={id} />
        ))}
      </datalist>
      {rows.length === 0 ? (
        <div className="border-y py-4">
          <p className="text-sm">{empty.text}</p>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            {t('models.forExample')}
            <PairText from={empty.from} to={empty.to} />
          </p>
        </div>
      ) : (
        <div>
          <div aria-hidden className={cn(columns, 'max-sm:hidden pb-2 text-xs text-muted-foreground')}>
            <span>{from.label}</span>
            <span />
            <span>{to.label}</span>
          </div>
          <ul ref={list} className="space-y-2 max-sm:divide-y max-sm:border-y max-sm:[&>li]:py-3 max-sm:[&>li]:m-0">
            {rows.map((r, i) => (
              <li key={r.key} className={cn(columns, 'items-start gap-y-2')}>
                <div className="max-sm:col-span-2">
                  <span aria-hidden className="mb-1.5 block text-xs text-muted-foreground sm:hidden">
                    {from.label}
                  </span>
                  {field(r, i + 1, 'from', from)}
                </div>
                <ArrowRight aria-hidden className="mt-3 size-4 justify-self-center text-muted-foreground max-sm:order-2" />
                <div className="max-sm:order-3 max-sm:col-span-2">{field(r, i + 1, 'to', to)}</div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="mt-0.5 text-muted-foreground hover:text-destructive max-sm:order-1 max-sm:mt-6"
                  aria-label={t('models.removeRow', { name: r.from.trim() || String(i + 1) })}
                  data-remove-row
                  onClick={() => {
                    removed.current = i
                    onChange((x) => x.filter((y) => y.key !== r.key))
                  }}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button ref={addButton} type="button" variant="outline" size="sm" disabled={rows.length >= max} onClick={add}>
          <Plus />
          {addLabel}
        </Button>
        {rows.length > 0 && <span className="text-xs text-muted-foreground tabular">{t('models.countOf', { n: rows.length, max })}</span>}
      </div>
      {footnote && <p className="text-xs leading-relaxed text-muted-foreground">{footnote}</p>}
    </div>
  )
}

/** "gpt-4o → claude-sonnet-5.5", in text. */
export function PairText({ from, to }: { from: string; to: string }) {
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-x-2 font-mono text-[13px] text-foreground">
      {from}
      <ArrowRight aria-hidden className="size-3.5 text-muted-foreground" />
      {to}
    </span>
  )
}
