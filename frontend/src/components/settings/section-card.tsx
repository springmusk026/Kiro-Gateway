import { Loader2, type LucideIcon } from 'lucide-react'
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Local editable copy of a server value. Tracks dirtiness and follows the
 * server value while the user has no unsaved edits.
 */
export function useDraft<T>(server: T | undefined) {
  const [base, setBase] = useState<T | undefined>(server)
  const [draft, setDraft] = useState<T | undefined>(server)
  const baseRef = useRef(base)
  const draftRef = useRef(draft)
  baseRef.current = base
  draftRef.current = draft
  const serverKey = JSON.stringify(server)
  useEffect(() => {
    if (server === undefined) return
    if (baseRef.current === undefined || same(baseRef.current, draftRef.current)) {
      setBase(server)
      setDraft(server)
    } else {
      setBase(server)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverKey])
  const dirty = draft !== undefined && base !== undefined && !same(base, draft)
  return {
    draft,
    setDraft: (fn: (d: T) => T) => setDraft((d) => (d === undefined ? d : fn(d))),
    dirty,
    reset: () => setDraft(base),
    /** Mark the current draft as saved (call after a successful save). */
    commit: (v?: T) => {
      const next = v ?? draftRef.current
      setBase(next)
      if (v !== undefined) setDraft(v)
    },
  }
}

/** Run a save and give toast feedback. Returns true on success. */
export async function runSave(fn: () => Promise<unknown>, success: string): Promise<boolean> {
  try {
    await fn()
    toast.success(success)
    return true
  } catch (e) {
    toast.error(e instanceof Error ? e.message : String(e))
    return false
  }
}

/**
 * Set by the Settings page: lets it mark a section that has unsaved changes
 * without knowing which cards the section is made of.
 */
export const DirtyContext = createContext<((card: string, dirty: boolean) => void) | null>(null)

/**
 * A form card. The save bar exists only while there is something to save (or
 * to say), and then sticks to the bottom of the viewport inside the card.
 */
export function SectionCard({
  icon: Icon,
  title,
  description,
  children,
  dirty = false,
  saving,
  onSave,
  onReset,
  saveDisabled,
  saveBlocked,
  error,
  loading,
  footerExtra,
  className,
}: {
  icon?: LucideIcon
  title?: string
  description?: ReactNode
  children: ReactNode
  dirty?: boolean
  saving?: boolean
  onSave?: () => void
  onReset?: () => void
  saveDisabled?: boolean
  /** Why Save is off, when "Fix the marked field" does not fit. */
  saveBlocked?: string
  error?: string | null
  loading?: boolean
  footerExtra?: ReactNode
  className?: string
}) {
  const { t } = useI18n()
  const report = useContext(DirtyContext)
  const id = useId()
  const card = useRef<HTMLDivElement>(null)

  useEffect(() => {
    report?.(id, dirty)
    return () => report?.(id, false)
  }, [report, id, dirty])

  const blocked = dirty && !saving && saveDisabled

  // Save and Discard remove the bar they are in; keep keyboard focus in the card.
  const active = !!onSave && (dirty || !!saving)
  const wasActive = useRef(active)
  useEffect(() => {
    if (wasActive.current && !active && document.activeElement === document.body) card.current?.focus({ preventScroll: true })
    wasActive.current = active
  }, [active])

  // Inside a page section the card title is one level below the section title.
  const Heading = report ? 'h3' : 'h2'
  return (
    <Card ref={card} tabIndex={-1} className={cn('gap-0 py-0 outline-none [&_:is(input,button)]:scroll-my-24', className)}>
      {title && (
        <div className="px-5 pt-5 sm:px-6 sm:pt-6">
          <Heading className="flex items-center gap-2 font-display text-base leading-tight font-medium tracking-[-0.01em]">
            {Icon && <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
            {title}
          </Heading>
          {description && <p className="mt-1.5 max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground">{description}</p>}
        </div>
      )}
      <div className="px-5 py-5 sm:px-6">
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-2/3" />
          </div>
        ) : (
          children
        )}
      </div>
      {(active || error || footerExtra) && (
        <div
          className={cn(
            'flex flex-wrap items-center gap-x-4 gap-y-3 rounded-b-2xl border-t bg-card px-5 py-3 sm:px-6',
            active && 'sticky bottom-0 z-10 animate-panel-in bg-accent',
          )}
        >
          <div className={cn('flex-1 text-sm', active && !error && !blocked ? 'min-w-fit' : 'min-w-0')} aria-live="polite">
            {error ? (
              <span className="text-destructive">{error}</span>
            ) : active ? (
              <span className={cn('inline-flex items-center gap-2 font-medium', !blocked && 'whitespace-nowrap')}>
                <span aria-hidden className={cn('size-2 shrink-0 rounded-full', blocked ? 'bg-warning-fill' : 'bg-primary')} />
                {blocked ? (saveBlocked ?? t('settings.fixToSave')) : t('settings.unsaved')}
              </span>
            ) : (
              footerExtra
            )}
          </div>
          {active && (
            <div className="ml-auto flex items-center gap-2">
              {onReset && (
                <Button type="button" variant="ghost" size="sm" className="h-9" onClick={onReset} disabled={saving}>
                  {t('settings.discard')}
                </Button>
              )}
              <Button type="button" size="sm" className="h-9 px-5" onClick={onSave} disabled={!dirty || saving || saveDisabled}>
                {saving && <Loader2 className="animate-spin" />}
                {saving ? t('common.saving') : t('common.save')}
              </Button>
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

/** Focus the first of these controls that exists and can take focus. */
export function focusFirst(...ids: string[]) {
  for (const id of ids) {
    const el = document.getElementById(id)
    if (el && !el.matches(':disabled')) return el.focus()
  }
}

/** aria-describedby for the control in a SettingRow: its help text, and its error while there is one. */
export const describedBy = (id: string, error?: unknown) => (error ? `${id}-hint ${id}-error` : `${id}-hint`)

/** Setting rows separated by hairlines. */
export function SettingRows({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('divide-y divide-border [&>*]:py-5 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0', className)}>{children}</div>
}

/**
 * Label and help on the left, the control on the right. A `field` row holds an
 * input and moves the control below the text on phones (`narrow` when the input
 * takes a short number); without it the control is a switch and stays beside
 * the label.
 *
 * The help text and the error have ids; pass `describedBy(id, error)` to the control.
 */
export function SettingRow({
  id,
  label,
  hint,
  error,
  field,
  children,
  className,
}: {
  id?: string
  label: ReactNode
  hint?: ReactNode
  error?: ReactNode
  field?: boolean | 'narrow'
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'gap-x-5 gap-y-3 sm:gap-x-10',
        !field && 'flex items-start justify-between',
        field && 'grid',
        field === true && 'sm:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]',
        field === 'narrow' && 'sm:grid-cols-[minmax(0,1fr)_auto]',
        className,
      )}
    >
      <div className="min-w-0">
        <label htmlFor={id} className="block w-fit text-sm leading-5 font-medium">
          {label}
        </label>
        {hint && (
          <div id={id && `${id}-hint`} className="mt-1 max-w-prose text-pretty text-[13px] leading-relaxed text-muted-foreground">
            {hint}
          </div>
        )}
      </div>
      <div className={cn('min-w-0', !field && 'shrink-0')}>
        {children}
        {error && (
          <p id={id && `${id}-error`} role="alert" className="mt-2 text-[13px] text-destructive">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}

/** Exclusive options as rows: the name, and one line on what it does. */
export function RadioRows<T extends string>({
  name,
  value,
  options,
  onChange,
  labelledBy,
}: {
  name: string
  value: T
  options: { id: T; label: ReactNode; hint: ReactNode }[]
  onChange: (v: T) => void
  labelledBy: string
}) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="divide-y divide-border border-t border-border [&>:last-child]:pb-0">
      {options.map((o) => (
        <label key={o.id} className="group flex cursor-pointer items-start gap-3 py-3">
          <input
            type="radio"
            name={name}
            value={o.id}
            checked={value === o.id}
            onChange={() => onChange(o.id)}
            aria-labelledby={`${name}-${o.id}-label`}
            aria-describedby={`${name}-${o.id}-hint`}
            className="mt-0.5 size-4 shrink-0 cursor-pointer appearance-none rounded-full border border-stone-400 bg-card transition-colors group-hover:border-primary checked:border-[5px] checked:border-primary"
          />
          <span className="grid min-w-0 flex-1 gap-x-6 gap-y-0.5 sm:grid-cols-[8rem_minmax(0,1fr)]">
            <span id={`${name}-${o.id}-label`} className="text-sm leading-5 font-medium">
              {o.label}
            </span>
            <span id={`${name}-${o.id}-hint`} className="text-[13px] leading-5 text-muted-foreground">
              {o.hint}
            </span>
          </span>
        </label>
      ))}
    </div>
  )
}
