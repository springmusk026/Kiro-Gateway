import { CheckCircle2, XCircle } from 'lucide-react'
import { CopyButton } from '@/components/app/copy-button'
import { Spec, SpecGrid } from '@/components/app/figure'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n'
import type { ErrorInfo } from '../lib'
import { FlowFooter } from './shared'

export interface ImportRow {
  label: string
  ok: boolean
  error?: ErrorInfo
}

export function ImportResults({ rows, skipped = 0, onClose, onAgain }: { rows: ImportRow[]; skipped?: number; onClose: () => void; onAgain: () => void }) {
  const { t } = useI18n()
  const ok = rows.filter((r) => r.ok).length
  const fail = rows.length - ok
  return (
    <div className="space-y-5">
      <SpecGrid className="grid-cols-3">
        <Spec label={t('accounts.import.added')}>{ok}</Spec>
        <Spec label={t('accounts.import.failed')} tone={fail ? 'danger' : 'default'}>
          {fail}
        </Spec>
        <Spec label={t('accounts.import.skipped')}>{skipped}</Spec>
      </SpecGrid>
      <ul className="max-h-72 divide-y divide-border overflow-y-auto border-y border-border">
        {rows.map((r, i) => (
          <li key={i} className="flex items-start gap-3 py-2.5 text-sm">
            {r.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />}
            <div className="min-w-0 flex-1">
              <p className="truncate">{r.label}</p>
              {r.error && <p className="break-words text-xs text-destructive">{r.error.message}</p>}
              {r.error?.hint && <p className="text-xs text-muted-foreground">{r.error.hint}</p>}
              {r.error?.rotatedRefreshToken && (
                <div className="mt-1.5 flex items-center gap-1 rounded-lg bg-tile py-0.5 pl-2.5 pr-0.5">
                  <span className="shrink-0 text-xs text-muted-foreground">{t('accounts.add.rotatedShort')}</span>
                  <code className="min-w-0 flex-1 truncate font-mono text-xs">{r.error.rotatedRefreshToken}</code>
                  <CopyButton value={r.error.rotatedRefreshToken} className="size-8" />
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
      <FlowFooter>
        <Button variant="ghost" onClick={onAgain}>
          {t('accounts.import.again')}
        </Button>
        <Button onClick={onClose}>{t('common.done')}</Button>
      </FlowFooter>
    </div>
  )
}
