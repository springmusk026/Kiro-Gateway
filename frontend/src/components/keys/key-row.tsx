import { MoreHorizontal, Pencil, RefreshCw, RotateCcw, Trash2 } from 'lucide-react'
import { useRef } from 'react'
import { toast } from 'sonner'
import { useConfirm } from '@/components/app/confirm'
import { StatusText } from '@/components/app/figure'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Switch } from '@/components/ui/switch'
import { compact, dateTime, timeAgo } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { useDeleteApiKey, useResetApiKeyUsage, useUpdateApiKey } from '@/lib/queries.settings'
import type { ApiKeyView } from '@/lib/types'
import { cn } from '@/lib/utils'
import { isExpired, KeyFacts } from './key-facts'
import { fmtCredits, UsageMeter } from './usage-meter'

/** One grid for the headings and the rows; below 56rem of width a row stacks instead. */
export const ROW_GRID =
  '@4xl:grid-cols-[minmax(0,1fr)_7.5rem_7.5rem_7rem_6.5rem_5.5rem] @5xl:grid-cols-[minmax(0,1fr)_8.5rem_8.5rem_8.5rem_7.5rem_5.5rem] @4xl:gap-x-5 @5xl:gap-x-8'

const reached = (used: number | undefined, limit: number | undefined) => !!limit && limit > 0 && (used ?? 0) >= limit

/** What keeps a key from working, if anything. An enabled, healthy key says nothing. */
function KeyState({ k }: { k: ApiKeyView }) {
  const { t } = useI18n()
  const cls = 'gap-1.5 text-xs'
  if (isExpired(k)) return <StatusText tone="danger" className={cls}>{t('keysec.badgeExpired')}</StatusText>
  if (!k.enabled) return <StatusText tone="muted" className={cls}>{t('common.disabled')}</StatusText>
  if (reached(k.tokensUsed, k.tokenLimit) || reached(k.creditsUsed, k.creditLimit))
    return <StatusText tone="danger" className={cls}>{t('keys.limitReached')}</StatusText>
  if (reached(k.dailyCreditsUsed, k.dailyCreditLimit)) return <StatusText tone="warning" className={cls}>{t('keys.dailyReached')}</StatusText>
  return null
}

export interface KeyRowActions {
  /** `from` gets the focus back once the dialog closes. */
  onEdit: (k: ApiKeyView, from: HTMLElement | null) => void
  onRegenerated: (plaintext: string, from: HTMLElement | null) => void
  onDeleted: () => void
}

export function KeyRow({ k, onEdit, onRegenerated, onDeleted }: { k: ApiKeyView } & KeyRowActions) {
  const { t, lang } = useI18n()
  const confirm = useConfirm()
  const menu = useRef<HTMLButtonElement>(null)
  const update = useUpdateApiKey()
  const remove = useDeleteApiKey()
  const reset = useResetApiKeyUsage()
  const name = k.name || t('keys.unnamed')

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn()
      toast.success(ok)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e))
    }
  }

  const resetUsage = async () => {
    if (await confirm({ title: t('keys.resetTitle', { name }), description: t('keys.resetBody'), confirmLabel: t('keys.resetUsage') }))
      act(() => reset.mutateAsync(k.id), t('keys.usageReset'))
  }
  const regenerate = async () => {
    if (await confirm({ title: t('keys.regenerateTitle', { name }), description: t('keys.regenerateBody'), confirmLabel: t('keys.regenerate'), destructive: true }))
      act(async () => {
        const r = await update.mutateAsync({ id: k.id, patch: { regenerate: true } })
        if (r.key) onRegenerated(r.key, menu.current)
      }, t('keys.regenerated'))
  }
  const destroy = async () => {
    if (await confirm({ title: t('keys.deleteTitle', { name }), description: t('keys.deleteBody'), confirmLabel: t('common.delete'), destructive: true }))
      act(async () => {
        await remove.mutateAsync(k.id)
        onDeleted()
      }, t('keys.deleted'))
  }

  return (
    <li className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-4 px-5 py-4', ROW_GRID)}>
      <div className="min-w-0">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5 @4xl:flex-nowrap">
          <button
            type="button"
            title={name}
            onClick={(e) => onEdit(k, e.currentTarget)}
            className={cn(
              'line-clamp-2 min-w-0 @4xl:line-clamp-1 cursor-pointer break-words rounded-sm text-left text-sm font-medium underline-offset-4 hover:underline',
              !k.name && 'italic',
              (!k.enabled || !k.name) && 'text-muted-foreground',
            )}
          >
            {name}
          </button>
          <KeyState k={k} />
          {k.migrated && (
            <span className="shrink-0 text-xs text-muted-foreground">{t('keys.migrated')}</span>
          )}
        </div>
        <KeyFacts k={k} onOpen={(from) => onEdit(k, from)} />
      </div>

      <div className="order-last col-span-2 grid grid-cols-2 gap-x-6 gap-y-4 @xl:grid-cols-4 @4xl:contents">
        <UsageMeter label={t('keys.colToday')} used={k.dailyCreditsUsed ?? 0} limit={k.dailyCreditLimit} format={fmtCredits} />
        <UsageMeter label={t('keys.colCredits')} used={k.creditsUsed} limit={k.creditLimit} format={fmtCredits} />
        <UsageMeter label={t('keys.tokens')} used={k.tokensUsed} limit={k.tokenLimit} format={compact} />
        <div className="min-w-0">
          <div className="mb-1 text-xs text-muted-foreground @4xl:sr-only">{t('keys.colLastUsed')}</div>
          <div className="truncate text-sm">
            {k.lastUsedAt ? (
              <time dateTime={new Date(k.lastUsedAt * 1000).toISOString()} title={dateTime(k.lastUsedAt, lang)}>
                {timeAgo(k.lastUsedAt, lang)}
              </time>
            ) : (
              t('keys.neverUsed')
            )}
          </div>
          <div className="mt-0.5 truncate text-xs text-muted-foreground tabular">{t('keys.nRequests', { n: compact(k.requestsCount) })}</div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 self-start @4xl:self-center">
        <Switch
          checked={k.enabled}
          // The track is small; the hit area is not.
          className="relative after:absolute after:-inset-x-1 after:-inset-y-2"
          aria-label={t('keys.toggle', { name })}
          onCheckedChange={(v) =>
            act(() => update.mutateAsync({ id: k.id, patch: { enabled: v } }), v ? t('keys.enabledToast') : t('keys.disabledToast'))
          }
        />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button ref={menu} variant="ghost" size="icon-sm" aria-label={t('keys.actionsFor', { name })}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-48">
            <DropdownMenuItem onSelect={() => onEdit(k, menu.current)}>
              <Pencil />
              {t('common.edit')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={resetUsage}>
              <RotateCcw />
              {t('keys.resetUsage')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={regenerate}>
              <RefreshCw />
              {t('keys.regenerate')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={destroy}>
              <Trash2 />
              {t('common.delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  )
}
