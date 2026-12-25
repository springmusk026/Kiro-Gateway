import { useMemo, useRef, useState } from 'react'
import { isNewPair, type FieldNote, type Pair, type PairNotes } from '@/components/models/pair-editor'
import { useDraft } from '@/components/settings/section-card'
import { useI18n } from '@/lib/i18n'
import type { MessageKey } from '@/locales/en'

type Side = 'from' | 'to'
export type PairErrors = Record<string, { from?: MessageKey; to?: MessageKey }>

/**
 * A draft of pairs with its errors. A field of a new row says nothing until it
 * has been left or a save was tried, so an empty row does not start out red.
 */
export function usePairForm(server: Pair[] | undefined, validate: (rows: Pair[]) => PairErrors, warn: (row: Pair, side: Side) => string | undefined) {
  const { t } = useI18n()
  const { draft, ...form } = useDraft<Pair[]>(server)
  const editor = useRef<HTMLDivElement>(null)
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set())
  const errors = useMemo(() => (draft ? validate(draft) : {}), [draft, validate])
  const mark = (keys: string[]) => setLeft((s) => new Set([...s, ...keys]))

  const note = (row: Pair, side: Side): FieldNote | undefined => {
    if (isNewPair(row) && !left.has(`${row.key}.${side}`)) return
    const error = errors[row.key]?.[side]
    if (error) return { tone: 'error', text: t(error) }
    const warning = warn(row, side)
    return warning ? { tone: 'warning', text: warning } : undefined
  }
  const notes: Record<string, PairNotes> = Object.fromEntries((draft ?? []).map((r) => [r.key, { from: note(r, 'from'), to: note(r, 'to') }]))

  return {
    ...form,
    draft,
    editor,
    notes,
    /** An error is on screen. */
    hasError: Object.values(notes).some((n) => n.from?.tone === 'error' || n.to?.tone === 'error'),
    // The note moves what is below it. Waiting lets the click that left the field land first.
    leave: (row: Pair, side: Side) => void setTimeout(() => mark([`${row.key}.${side}`]), 200),
    /** Whether the draft can be saved. If not, shows every error and goes to the first. */
    check: () => {
      if (!Object.keys(errors).length) return true
      mark((draft ?? []).flatMap((r) => [`${r.key}.from`, `${r.key}.to`]))
      requestAnimationFrame(() => editor.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return false
    },
  }
}
