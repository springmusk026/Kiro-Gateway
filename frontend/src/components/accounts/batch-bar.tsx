import { useQueryClient } from '@tanstack/react-query'
import { Download, Loader2, Power, PowerOff, RefreshCw, RotateCcw, Trash2, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { toast } from 'sonner'
import { useConfirm } from '@/components/app/confirm'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useI18n } from '@/lib/i18n'
import { qk } from '@/lib/queries'
import { accountApi, invalidateAccounts } from '@/lib/queries.accounts'
import type { Account } from '@/lib/types'
import { useAccountActions } from './actions'
import { errMsg } from './lib'
import { clearRefreshFailure, recordRefreshFailure } from './refresh-failures'

type Op = 'enable' | 'disable' | 'refresh' | 'models' | 'delete'

/** Names listed in a confirmation before the rest is only counted. */
const NAMED = 5

export function BatchBar({
  accounts,
  shownIds,
  onClear,
  onExport,
}: {
  accounts: Account[]
  /** The accounts the search and the filter let through; the selection can reach beyond them. */
  shownIds: string[]
  onClear: () => void
  onExport: () => void
}) {
  const { t, lang } = useI18n()
  const act = useAccountActions()
  const qc = useQueryClient()
  const confirm = useConfirm()
  const [running, setRunning] = useState<Op | null>(null)
  const ids = accounts.map((a) => a.id)
  const n = ids.length
  const shown = new Set(shownIds)
  const hidden = accounts.filter((a) => !shown.has(a.id))

  /** Which accounts an action takes out of service. Those out of sight are named first. */
  const affected = () => {
    const names = [...hidden, ...accounts.filter((a) => shown.has(a.id))].map(act.name)
    const parts = names.slice(0, NAMED)
    if (names.length > NAMED) parts.push(t('accounts.batch.more', { n: names.length - NAMED }))
    const list = t('accounts.batch.affected', { names: new Intl.ListFormat(lang).format(parts) })
    return hidden.length ? `${list} ${t('accounts.batch.hiddenHint', { n: hidden.length })}` : list
  }

  const sequential = async (fn: (id: string) => Promise<unknown>, label: (done: number) => string) => {
    const tid = toast.loading(label(0))
    let ok = 0
    let fail = 0
    for (const id of ids) {
      try {
        await fn(id)
        ok++
      } catch {
        fail++
      }
      toast.loading(label(ok + fail), { id: tid })
    }
    return { ok, fail, tid }
  }

  const run = async (op: Op) => {
    const titles: Record<Op, string> = {
      enable: t('accounts.batch.confirmEnable', { n }),
      disable: t('accounts.batch.confirmDisable', { n }),
      refresh: t('accounts.batch.confirmRefresh', { n }),
      models: t('accounts.batch.confirmModels', { n }),
      delete: t('accounts.batch.confirmDelete', { n }),
    }
    const descs: Partial<Record<Op, string>> = {
      enable: t('accounts.batch.enableHint'),
      refresh: t('accounts.batch.refreshHint'),
      disable: affected(),
      delete: `${affected()} ${t('accounts.batch.deleteHint')}`,
    }
    const ok = await confirm({
      title: titles[op],
      description: descs[op],
      destructive: op === 'delete' || op === 'disable',
      confirmLabel: op === 'delete' ? t('common.delete') : undefined,
    })
    if (!ok) return
    setRunning(op)
    let done = false
    try {
      if (op === 'enable' || op === 'disable') {
        await accountApi.batch(ids, op)
        toast.success(t(op === 'enable' ? 'accounts.batch.enabled' : 'accounts.batch.disabled', { n }))
      } else if (op === 'refresh') {
        const tid = toast.loading(t('accounts.batch.refreshing', { n }))
        try {
          const r = await accountApi.batch<{ refreshed: number; failed: number }>(ids, 'refresh')
          await invalidateAccounts(qc)
          // The gateway only counts the failures. Accounts it did refresh report a newer
          // time than the one recorded here, so only those that failed keep the mark.
          for (const a of accounts) {
            if (r.failed) recordRefreshFailure(a.id, { error: t('accounts.batch.refreshFailedReason'), lastRefresh: a.lastRefresh })
            else clearRefreshFailure(a.id)
          }
          const msg = t('accounts.batch.refreshResult', { ok: r.refreshed, fail: r.failed })
          if (r.failed > 0) toast.warning(msg, { id: tid, description: t('accounts.batch.refreshFailedHint') })
          else toast.success(msg, { id: tid })
        } catch (e) {
          toast.error(errMsg(e), { id: tid })
        }
      } else if (op === 'models') {
        const r = await sequential(accountApi.refreshModels, (d) => t('accounts.batch.progress', { done: d, n }))
        const msg = t('accounts.batch.modelsResult', { ok: r.ok, fail: r.fail })
        if (r.fail) toast.warning(msg, { id: r.tid })
        else toast.success(msg, { id: r.tid })
        qc.invalidateQueries({ queryKey: qk.models })
      } else if (op === 'delete') {
        const r = await sequential(accountApi.remove, (d) => t('accounts.batch.progress', { done: d, n }))
        const msg = t('accounts.batch.deleteResult', { ok: r.ok, fail: r.fail })
        if (r.fail) toast.warning(msg, { id: r.tid })
        else toast.success(msg, { id: r.tid })
      }
      done = true
    } catch (e) {
      toast.error(errMsg(e))
    }
    // The list comes first: the focus moves to it when the toolbar goes.
    await invalidateAccounts(qc)
    setRunning(null)
    if (done) onClear()
  }

  if (!n) return null
  const btn = (op: Op, icon: ReactNode, label: string, extra?: string) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button size="sm" variant="ghost" className={extra} onClick={() => run(op)} disabled={!!running} aria-label={label}>
          {running === op ? <Loader2 className="animate-spin" /> : icon}
          <span className="hidden md:inline">{label}</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent className="md:hidden">{label}</TooltipContent>
    </Tooltip>
  )

  // Outside <main>: its entrance animation leaves a transform, which would pin the bar to the page instead of the screen.
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-3 lg:pl-[256px]">
      <div
        role="toolbar"
        aria-label={t('accounts.batch.toolbar')}
        className="pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto sm:gap-1 rounded-full border bg-popover p-1.5 shadow-overlay animate-rise"
      >
        <span className="flex shrink-0 items-center gap-1.5 pl-3.5 pr-2 text-sm font-medium">
          <span className="tabular">{n}</span>
          <span className="hidden font-normal text-muted-foreground sm:inline">
            {t('accounts.batch.selected')}
            {hidden.length > 0 && ` · ${t('accounts.batch.hidden', { n: hidden.length })}`}
          </span>
        </span>
        <Separator orientation="vertical" className="h-6 sm:mx-1" />
        {btn('enable', <Power />, t('common.enable'))}
        {btn('disable', <PowerOff />, t('common.disable'))}
        {btn('refresh', <RefreshCw />, t('accounts.batch.refresh'))}
        {btn('models', <RotateCcw />, t('accounts.batch.models'))}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button size="sm" variant="ghost" onClick={onExport} disabled={!!running} aria-label={t('accounts.export.button')}>
              <Download />
              <span className="hidden md:inline">{t('accounts.export.button')}</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent className="md:hidden">{t('accounts.export.button')}</TooltipContent>
        </Tooltip>
        {btn('delete', <Trash2 />, t('common.delete'), 'text-destructive hover:bg-destructive-soft hover:text-destructive')}
        <Separator orientation="vertical" className="h-6 sm:mx-1" />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button size="icon" variant="ghost" className="size-8" onClick={onClear} aria-label={t('accounts.batch.clear')}>
              <X />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('accounts.batch.clear')}</TooltipContent>
        </Tooltip>
      </div>
    </div>,
    document.body,
  )
}
