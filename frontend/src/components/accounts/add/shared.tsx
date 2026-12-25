import { AlertCircle, ExternalLink, FileUp } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { toast } from 'sonner'
import { CopyButton } from '@/components/app/copy-button'
import { Tile } from '@/components/app/figure'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useI18n } from '@/lib/i18n'
import type { NewAccountRef } from '@/lib/types'
import { REGIONS, type ErrorInfo } from '../lib'

export interface FlowProps {
  /** Return to the method picker. */
  onBack: () => void
  /** Accounts were created: refresh list, highlight, auto-refresh info. Does not close. */
  onAdded: (refs: NewAccountRef[]) => void
  /** Close the whole dialog. */
  onClose: () => void
  /** Convenience: onAdded + success toast + close. */
  onSuccess: (refs: NewAccountRef[], title: string, warning?: string) => void
}

export function ErrorCallout({ error, className }: { error: ErrorInfo | null; className?: string }) {
  const { t } = useI18n()
  if (!error) return null
  return (
    <Alert variant="destructive" className={className}>
      <AlertCircle />
      <AlertTitle>{error.status === 409 ? t('accounts.add.duplicate') : t('accounts.add.failed')}</AlertTitle>
      <AlertDescription className="space-y-2">
        <p className="break-words">{error.message}</p>
        {error.hint && <p className="text-foreground/80">{error.hint}</p>}
        {error.rotatedRefreshToken && (
          <div className="w-full space-y-1">
            <p className="text-xs text-foreground/80">{t('accounts.add.rotatedToken')}</p>
            <div className="flex items-center gap-1 rounded-lg border bg-card py-1 pl-3 pr-1 text-foreground">
              <code className="min-w-0 flex-1 truncate font-mono text-xs">{error.rotatedRefreshToken}</code>
              <CopyButton value={error.rotatedRefreshToken} />
            </div>
          </div>
        )}
      </AlertDescription>
    </Alert>
  )
}

/** A link to open in the browser, or to copy into another one. */
export function UrlBox({ url, label, primary }: { url: string; label: string; primary?: boolean }) {
  const { t } = useI18n()
  return (
    <div className="flex items-center gap-1 rounded-xl border bg-card py-1.5 pl-3.5 pr-1.5">
      <code className="min-w-0 flex-1 truncate font-mono text-xs" title={url} aria-label={label}>
        {url}
      </code>
      <CopyButton value={url} />
      <Button size="sm" variant={primary ? 'default' : 'outline'} asChild>
        <a href={url} target="_blank" rel="noopener noreferrer">
          <ExternalLink /> {t('accounts.add.open')}
        </a>
      </Button>
    </div>
  )
}

/** Numbered instructions, one thing to do per step. */
export function Steps({ children }: { children: ReactNode }) {
  return <ol className="space-y-6 [counter-reset:step]">{children}</ol>
}

export function Step({ title, hint, children }: { title: ReactNode; hint?: ReactNode; children?: ReactNode }) {
  return (
    <li className="flex gap-4 [counter-increment:step]">
      <span
        aria-hidden
        className="grid size-6 shrink-0 place-items-center rounded-full bg-tile-strong text-xs font-medium tabular before:content-[counter(step)]"
      />
      <div className="min-w-0 flex-1 space-y-2.5 pt-0.5">
        <div>
          <p className="text-sm font-medium">{title}</p>
          {hint && <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{hint}</p>}
        </div>
        {children}
      </div>
    </li>
  )
}

export function RegionField({ id, value, onChange, hint }: { id: string; value: string; onChange: (v: string) => void; hint?: string }) {
  const { t } = useI18n()
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{t('accounts.add.region')}</Label>
      <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} list={`${id}-list`} className="font-mono text-sm" placeholder="us-east-1" />
      <datalist id={`${id}-list`}>
        {REGIONS.map((r) => (
          <option key={r} value={r} />
        ))}
      </datalist>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** Textarea with an "Upload .json" button that fills it from a local file. */
export function FileTextarea({
  id,
  label,
  hint,
  value,
  onChange,
  placeholder,
  rows = 5,
  accept = '.json,application/json',
  required,
}: {
  id: string
  label: ReactNode
  hint?: ReactNode
  value: string
  onChange: (v: string) => void
  placeholder?: string
  rows?: number
  accept?: string
  required?: boolean
}) {
  const { t } = useI18n()
  const fileRef = useRef<HTMLInputElement>(null)
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>
          {label}
          {required && <span className="text-destructive">*</span>}
        </Label>
        <Button type="button" size="sm" variant="ghost" className="-my-1 -mr-2" onClick={() => fileRef.current?.click()}>
          <FileUp /> {t('accounts.add.upload')}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try {
              onChange(await f.text())
            } catch {
              toast.error(t('accounts.add.readFailed'))
            }
          }}
        />
      </div>
      <Textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        spellCheck={false}
        className="max-h-64 font-mono text-[13px]"
      />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function HelpSteps({ title, steps }: { title: string; steps: ReactNode[] }) {
  return (
    <Tile className="p-4 text-[13px] dark:bg-tile-strong">
      <p className="font-medium">{title}</p>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5 leading-relaxed text-muted-foreground marker:tabular">
        {steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
    </Tile>
  )
}

export function Code({ children }: { children: ReactNode }) {
  return <code className="rounded bg-tile-strong px-1 py-0.5 font-mono text-xs break-all text-foreground">{children}</code>
}

export function FlowFooter({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-between gap-2 pt-2 [&>:only-child]:ml-auto">{children}</div>
}
