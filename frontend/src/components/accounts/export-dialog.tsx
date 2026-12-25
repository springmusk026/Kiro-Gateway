import { ClipboardCopy, Download, Loader2, Search, ShieldAlert } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { copyToClipboard } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { accountApi } from '@/lib/queries.accounts'
import type { Account } from '@/lib/types'
import { AccountStatus } from './account-bits'
import { useAccountActions } from './actions'
import { authLabel, credentialsFromExport, downloadJson, errMsg, matchesSearch, planLabel } from './lib'
import { useReturnFocus } from '@/hooks/use-return-focus'

export function ExportDialog({
  open,
  onOpenChange,
  accounts,
  filteredIds,
  initialIds,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  accounts: Account[]
  filteredIds: string[]
  initialIds?: string[]
}) {
  const { t } = useI18n()
  const act = useAccountActions()
  const returnFocus = useReturnFocus(open)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState<'copy' | 'download' | null>(null)

  useEffect(() => {
    if (open) {
      setSelected(new Set(initialIds?.length ? initialIds : accounts.map((a) => a.id)))
      setQ('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const shown = useMemo(() => accounts.filter((a) => matchesSearch(a, q)), [accounts, q])
  const ids = accounts.filter((a) => selected.has(a.id)).map((a) => a.id)

  const run = async (kind: 'copy' | 'download') => {
    if (!ids.length) {
      toast.warning(t('accounts.export.noSelection'))
      return
    }
    setBusy(kind)
    try {
      const data = await accountApi.export(ids)
      if (kind === 'download') {
        downloadJson(data, `kiro-accounts-${new Date().toISOString().slice(0, 10)}.json`)
        toast.success(t('accounts.export.downloaded', { n: data.accounts.length }))
      } else {
        if (!(await copyToClipboard(JSON.stringify(data.accounts.map(credentialsFromExport), null, 2)))) throw new Error(t('common.copyFailed'))
        toast.success(t('accounts.export.copied', { n: data.accounts.length }))
      }
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] grid-cols-1 gap-5 overflow-y-auto sm:max-w-xl sm:p-7" onCloseAutoFocus={returnFocus}>
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="text-[22px]">{t('accounts.export.title')}</DialogTitle>
          <DialogDescription>{t('accounts.export.description')}</DialogDescription>
        </DialogHeader>
        <Alert className="border-transparent bg-warning-soft">
          <ShieldAlert className="!text-warning" />
          <AlertTitle>{t('accounts.export.secretsTitle')}</AlertTitle>
          <AlertDescription className="text-foreground">{t('accounts.export.secretsText')}</AlertDescription>
        </Alert>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1">
            <div className="relative mr-1 min-w-40 flex-1 basis-full sm:basis-0">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('common.search')} aria-label={t('common.search')} className="h-9 rounded-full pl-10 text-[13px]" />
            </div>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set(accounts.map((a) => a.id)))}>
              {t('common.all')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
              {t('common.none')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set(filteredIds))} disabled={!filteredIds.length}>
              {t('accounts.export.matchFilter')}
            </Button>
          </div>
          <div className="max-h-72 divide-y divide-border overflow-y-auto border-y border-border">
            {shown.map((a) => (
              <label key={a.id} className="flex min-h-11 cursor-pointer items-center gap-3 px-1 py-2 text-sm transition-colors hover:bg-tile">
                <Checkbox
                  checked={selected.has(a.id)}
                  onCheckedChange={(v) =>
                    setSelected((s) => {
                      const n = new Set(s)
                      if (v === true) n.add(a.id)
                      else n.delete(a.id)
                      return n
                    })
                  }
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{act.name(a)}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[(a.subscriptionType || a.subscriptionTitle) && planLabel(a, t), authLabel(a, t)].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <AccountStatus account={a} className="shrink-0 [&_*]:text-[13px]" />
              </label>
            ))}
            {!shown.length && <p className="p-4 text-center text-sm text-muted-foreground">{t('accounts.empty.noMatch')}</p>}
          </div>
          <p className="text-xs text-muted-foreground">{t('accounts.export.selected', { n: ids.length, total: accounts.length })}</p>
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <p className="self-center text-xs text-muted-foreground">{t('accounts.export.copyHint')}</p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => run('copy')} disabled={!!busy || !ids.length}>
              {busy === 'copy' ? <Loader2 className="animate-spin" /> : <ClipboardCopy />} {t('accounts.export.copy')}
            </Button>
            <Button onClick={() => run('download')} disabled={!!busy || !ids.length}>
              {busy === 'download' ? <Loader2 className="animate-spin" /> : <Download />} {t('accounts.export.download')}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
