import { X } from 'lucide-react'
import { useRef } from 'react'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** The model ids in "a, b, c", in order. */
export const splitIds = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)

/** Ids as the field stores them: each one ends in a comma, and what follows the last comma is still being typed. */
export function joinIds(ids: string[], typing = ''): string {
  const seen = new Set<string>()
  const once = ids.filter((id) => !seen.has(id.toLowerCase()) && seen.add(id.toLowerCase()))
  return once.map((id) => `${id}, `).join('') + typing
}

/** An ordered list of model ids that wraps, so every id can be read in full. */
export function ModelChips({
  value,
  onChange,
  onBlur,
  label,
  placeholder,
  listId,
  invalid,
  describedBy,
  isOff,
}: {
  value: string
  onChange: (next: (value: string) => string) => void
  onBlur: () => void
  label: string
  placeholder: string
  /** The datalist with suggestions. */
  listId: string
  invalid: boolean
  describedBy?: string
  isOff: (id: string) => boolean
}) {
  const { t } = useI18n()
  const input = useRef<HTMLInputElement>(null)
  const cut = value.lastIndexOf(',') + 1
  const ids = splitIds(value.slice(0, cut))
  const typing = value.slice(cut).trimStart()
  const set = (chosen: string[], rest = '') => onChange(() => joinIds(chosen, rest))
  const finish = () => onChange((v) => joinIds(splitIds(v)))

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'flex min-h-10 cursor-text flex-wrap items-center gap-1 rounded-lg border border-input bg-card p-[3px] transition-[border-color,box-shadow] duration-150 hover:border-stone-300 has-[input:focus]:border-ring has-[input:focus]:ring-2 has-[input:focus]:ring-ring/30 dark:bg-input/20 dark:hover:border-stone-600',
        invalid && 'border-destructive has-[input:focus]:ring-destructive/20',
      )}
      onClick={(e) => e.target === e.currentTarget && input.current?.focus()}
    >
      {ids.map((id) => (
        <span key={id} className="inline-flex max-w-full items-center rounded-md bg-tile-strong pl-2.5 dark:bg-stone-700 font-mono text-[13px]">
          <span className={cn('min-w-0 break-all', isOff(id) && 'text-muted-foreground line-through')}>{id}</span>
          <button
            type="button"
            aria-label={t('models.removeRow', { name: id })}
            className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:text-destructive"
            onClick={() => {
              set(
                ids.filter((x) => x !== id),
                typing,
              )
              input.current?.focus()
            }}
          >
            <X aria-hidden className="size-3.5" />
          </button>
        </span>
      ))}
      <input
        ref={input}
        aria-label={label}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        autoComplete="off"
        spellCheck={false}
        list={listId}
        value={typing}
        placeholder={ids.length ? t('models.addAnother') : placeholder}
        className="h-8 min-w-28 flex-1 bg-transparent px-2 font-mono text-base outline-none placeholder:font-sans placeholder:text-muted-foreground/80 md:text-[13px]"
        onChange={(e) => {
          const parts = e.target.value.split(',')
          // Picking a suggestion replaces the text at once: that id is complete.
          const picked = (e.nativeEvent as InputEvent).inputType === 'insertReplacementText'
          const rest = picked ? '' : (parts.pop() ?? '').trimStart()
          set([...ids, ...splitIds(parts.join(','))], rest)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            finish()
          } else if (e.key === 'Backspace' && !typing && ids.length) {
            // Takes the last id back into the text, to be corrected.
            e.preventDefault()
            set(ids.slice(0, -1), ids[ids.length - 1])
          }
        }}
        onBlur={() => {
          // One more chip can add a line and move what is below, so the click that left the field goes first.
          setTimeout(() => document.activeElement !== input.current && finish(), 200)
          onBlur()
        }}
      />
    </div>
  )
}
