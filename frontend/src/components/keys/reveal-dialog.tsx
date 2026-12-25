import { Check, Copy, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useI18n } from '@/lib/i18n'
import { copyFrom } from './copy-from'

/** Shows a newly created key exactly once. */
export function RevealDialog({ value, onClose, onCloseAutoFocus }: { value: string | null; onClose: () => void; onCloseAutoFocus: (e: Event) => void }) {
  const { t } = useI18n()
  const [copy, setCopy] = useState<'idle' | 'done' | 'failed'>('idle')
  const code = useRef<HTMLElement>(null)
  // Keeps the key in place while the dialog fades out, so it does not collapse.
  const shown = useRef('')
  if (value) shown.current = value
  useEffect(() => {
    if (value) setCopy('idle')
  }, [value])
  const copied = copy === 'done'

  return (
    <Dialog open={!!value} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="gap-5 sm:max-w-xl sm:p-8" onInteractOutside={(e) => e.preventDefault()} onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader className="pr-6 text-left">
          <DialogTitle className="text-2xl text-balance">{t('keys.revealTitle')}</DialogTitle>
          <DialogDescription>{t('keys.revealDesc')}</DialogDescription>
        </DialogHeader>
        <code ref={code} className="block rounded-xl bg-tile-strong px-5 py-5 font-mono text-lg leading-relaxed font-medium break-all select-all sm:text-xl">
          {shown.current}
        </code>
        <p className="flex items-start gap-2.5 text-sm leading-relaxed">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
          {t('keys.revealWarning')}
        </p>
        {copy === 'failed' && (
          <p role="alert" className="text-sm leading-relaxed font-medium text-destructive">
            {t('keys.copyFailed')}
          </p>
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            className="sm:flex-1"
            onClick={async () => code.current && setCopy((await copyFrom(code.current)) ? 'done' : 'failed')}
            variant={copied ? 'outline' : 'default'}
          >
            {copied ? <Check /> : <Copy />}
            <span aria-live="polite">{copied ? t('keys.copied') : t('keys.copyKey')}</span>
          </Button>
          <Button className="sm:flex-1" variant={copied ? 'default' : 'outline'} onClick={onClose}>
            {copied ? t('common.done') : t('keys.revealDone')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
