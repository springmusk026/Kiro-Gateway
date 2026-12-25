import { ArrowRight, Eye, EyeOff, KeyRound } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useI18n } from '@/lib/i18n'

export function KeyForm({ onSubmit, error }: { onSubmit: (key: string) => void; error: string }) {
  const { t } = useI18n()
  const [value, setValue] = useState('')
  const [show, setShow] = useState(false)
  return (
    <form
      className="py-1 sm:py-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (value.trim()) onSubmit(value.trim())
      }}
    >
      <Label htmlFor="usage-key">{t('usage.keyLabel')}</Label>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="usage-key"
            type={show ? 'text' : 'password'}
            autoComplete="off"
            spellCheck={false}
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={t('usage.keyPlaceholder')}
            className="h-12 pr-12 pl-10 font-mono"
            aria-invalid={!!error}
            aria-describedby={error ? 'usage-key-error' : 'usage-key-note'}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-secondary hover:text-foreground"
            aria-label={show ? t('usage.hideKey') : t('usage.showKey')}
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        <Button type="submit" size="lg" className="group text-[15px]" disabled={!value.trim()}>
          {t('usage.show')}
          <ArrowRight className="transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
        </Button>
      </div>
      {error && (
        <p id="usage-key-error" role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <p id="usage-key-note" className="mt-3 text-xs leading-relaxed text-muted-foreground">
        {t('usage.keyNote')}
      </p>
    </form>
  )
}
