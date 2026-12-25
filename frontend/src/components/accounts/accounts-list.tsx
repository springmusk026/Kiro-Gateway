import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { compact, maskEmail, timeAgo } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import type { Account } from '@/lib/types'
import { cn } from '@/lib/utils'
import { AccountMenu } from './account-menu'
import { AccountStatus, CreditsLeft, FixButton, useAccountFacts, useAccountState } from './account-bits'
import { useAccountActions } from './actions'
import { ERROR_SHARE, isBanned, usePrivacyMode, type PoolAccount } from './lib'

type OnSelect = (id: string, on: boolean) => void

interface ListProps {
  accounts: PoolAccount[]
  selected: ReadonlySet<string>
  onSelect: OnSelect
  onSelectAll: (on: boolean) => void
  highlight: ReadonlySet<string>
  /** Table footer (pagination), inside the same card. */
  footer?: ReactNode
}

/** Name over plan, sign-in type, region and email. The name opens the details. */
function Identity({ account: a, describedBy }: { account: Account; describedBy?: string }) {
  const [privacy] = usePrivacyMode()
  const act = useAccountActions()
  const facts = useAccountFacts(a)
  const email = a.nickname && a.email ? (privacy && a.email.includes('@') ? maskEmail(a.email) : a.email) : ''
  const line = email ? `${facts} · ${email}` : facts
  return (
    <div className="min-w-0">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          act.openDetail(a.id)
        }}
        aria-describedby={describedBy}
        className="block max-w-full truncate rounded-sm text-left text-sm font-medium"
      >
        {act.name(a)}
      </button>
      <p className="mt-0.5 truncate text-xs text-muted-foreground" title={line}>
        {line}
      </p>
    </div>
  )
}

function EnabledSwitch({ account: a }: { account: Account }) {
  const { t } = useI18n()
  const act = useAccountActions()
  if (isBanned(a)) return null
  return (
    <Switch
      checked={a.enabled}
      disabled={act.busy.has(a.id)}
      onClick={(e) => e.stopPropagation()}
      onCheckedChange={(v) => act.setEnabled(a, v)}
      aria-label={t('accounts.toggle', { name: act.name(a) })}
      // A 20px switch with a 36px target.
      className="relative before:absolute before:-inset-2 before:content-['']"
    />
  )
}

function useLastUsed(a: Account) {
  const { t, lang } = useI18n()
  return a.lastUsed ? timeAgo(a.lastUsed, lang) : t('accounts.neverUsed')
}

/** Requests and errors. `errorsOnly` keeps just an error count that is high enough to act on. */
function Traffic({ account: a, errorsOnly }: { account: Account; errorsOnly?: boolean }) {
  const { t } = useI18n()
  const high = a.requestCount > 0 && a.errorCount / a.requestCount >= ERROR_SHARE
  const errors = <span className={cn('tabular', high && 'font-medium text-destructive')}>{t('accounts.row.errors', { n: compact(a.errorCount) })}</span>
  if (errorsOnly) return high && <> · {errors}</>
  return (
    <span className="tabular">
      {t('accounts.row.requests', { n: compact(a.requestCount) })}
      {a.errorCount > 0 && <> · {errors}</>}
    </span>
  )
}

/** Scrolls the first highlighted row into view. */
function useHighlight(accounts: Account[], highlight: ReadonlySet<string>) {
  const ref = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (highlight.size) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [highlight])
  const first = accounts.find((a) => highlight.has(a.id))?.id
  return (id: string) => (id === first ? (el: HTMLElement | null) => void (ref.current = el) : undefined)
}

function rowTone(problem: boolean, tone: string, highlighted: boolean) {
  if (highlighted) return 'bg-accent hover:bg-accent'
  if (!problem) return ''
  return tone === 'warning' ? 'bg-warning-soft/60 hover:bg-warning-soft' : 'bg-destructive-soft/60 hover:bg-destructive-soft'
}

function SelectBox({ account: a, checked, quiet, onSelect }: { account: Account; checked: boolean; quiet: boolean; onSelect: OnSelect }) {
  const { t } = useI18n()
  const act = useAccountActions()
  return (
    <Checkbox
      checked={checked}
      onCheckedChange={(v) => onSelect(a.id, v === true)}
      aria-label={t('accounts.selectOne', { name: act.name(a) })}
      className={cn(
        "relative bg-card transition-opacity before:absolute before:-inset-2 before:content-['']",
        quiet && !checked && 'opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100',
      )}
    />
  )
}

function TableRowFor({
  account: a,
  selected,
  quiet,
  highlighted,
  rowRef,
  onSelect,
}: {
  account: PoolAccount
  selected: boolean
  quiet: boolean
  highlighted: boolean
  rowRef?: (el: HTMLElement | null) => void
  onSelect: OnSelect
}) {
  const act = useAccountActions()
  const s = useAccountState(a)
  const lastUsed = useLastUsed(a)
  const off = !a.enabled && !isBanned(a)
  const reasonId = useId()
  return (
    <TableRow
      ref={rowRef}
      data-state={selected ? 'selected' : undefined}
      onClick={() => act.openDetail(a.id)}
      className={cn('group/row h-16 cursor-pointer data-[state=selected]:bg-accent', rowTone(s.problem, s.tone, highlighted), act.busy.has(a.id) && 'animate-pulse')}
    >
      <TableCell className="pl-5" onClick={(e) => e.stopPropagation()}>
        <SelectBox account={a} checked={selected} quiet={quiet} onSelect={onSelect} />
      </TableCell>
      <TableCell className={cn('pr-4', off && 'text-muted-foreground')}>
        <Identity account={a} describedBy={s.reason ? reasonId : undefined} />
      </TableCell>
      <TableCell className="pr-6">
        <div className="flex items-center gap-3">
          <AccountStatus account={a} />
          {s.problem && <FixButton account={a} compact />}
        </div>
        {s.reason && (
          <p id={reasonId} title={s.reason} className="mt-0.5 truncate pl-4 text-xs text-muted-foreground">
            {s.reason}
          </p>
        )}
      </TableCell>
      <TableCell className={cn('pr-4', off && 'text-muted-foreground')}>
        <CreditsLeft account={a} />
      </TableCell>
      <TableCell className={cn(off && 'text-muted-foreground')}>
        <span className="block text-sm">{lastUsed}</span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
          <Traffic account={a} />
        </span>
      </TableCell>
      <TableCell className="pr-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-end gap-2.5">
          <EnabledSwitch account={a} />
          <AccountMenu account={a} />
        </div>
      </TableCell>
    </TableRow>
  )
}

/** The list on wide screens. */
export function AccountsTable({ accounts, selected, onSelect, onSelectAll, highlight, footer }: ListProps) {
  const { t } = useI18n()
  const refFor = useHighlight(accounts, highlight)
  const count = accounts.filter((a) => selected.has(a.id)).length
  const allState = count === 0 ? false : count === accounts.length ? true : 'indeterminate'
  const head = 'text-xs font-normal text-muted-foreground'
  return (
    <Card className="hidden gap-0 overflow-hidden p-0 xl:block">
      <Table className="table-fixed">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-12 pl-5">
              <Checkbox checked={allState} onCheckedChange={(v) => onSelectAll(v === true)} aria-label={t('accounts.selectAll')} />
            </TableHead>
            <TableHead className={head}>{t('accounts.col.account')}</TableHead>
            <TableHead className={cn(head, 'w-[27.5%]')}>{t('accounts.col.status')}</TableHead>
            <TableHead className={cn(head, 'w-[14.5%]')}>{t('accounts.col.credits')}</TableHead>
            <TableHead className={cn(head, 'w-[17%]')}>{t('accounts.col.lastUsed')}</TableHead>
            <TableHead className={cn(head, 'w-24 pr-5 text-right')}>{t('accounts.col.enabled')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {accounts.map((a) => (
            <TableRowFor
              key={a.id}
              account={a}
              selected={selected.has(a.id)}
              quiet={!selected.size}
              highlighted={highlight.has(a.id)}
              rowRef={refFor(a.id)}
              onSelect={onSelect}
            />
          ))}
        </TableBody>
      </Table>
      {footer}
    </Card>
  )
}

function CompactRow({
  account: a,
  selected,
  highlighted,
  rowRef,
  onSelect,
}: {
  account: PoolAccount
  selected: boolean
  highlighted: boolean
  rowRef?: (el: HTMLElement | null) => void
  onSelect: OnSelect
}) {
  const { t } = useI18n()
  const act = useAccountActions()
  const s = useAccountState(a)
  const lastUsed = useLastUsed(a)
  const reasonId = useId()
  // On a phone the lower lines also run under the controls.
  const full = 'max-md:-mr-[88px]'
  return (
    <li
      ref={rowRef}
      onClick={() => act.openDetail(a.id)}
      className={cn(
        'flex cursor-pointer items-start gap-3 px-4 py-4 transition-colors hover:bg-tile md:items-center md:py-3',
        rowTone(s.problem, s.tone, highlighted),
        selected && 'bg-accent',
        act.busy.has(a.id) && 'animate-pulse',
      )}
    >
      <span className="pt-0.5 md:pt-0" onClick={(e) => e.stopPropagation()}>
        <SelectBox account={a} checked={selected} quiet={false} onSelect={onSelect} />
      </span>
      <div className="grid min-w-0 flex-1 gap-y-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)_7.25rem] md:items-center md:gap-x-5">
        <Identity account={a} describedBy={s.reason ? reasonId : undefined} />

        <div className={cn('min-w-0 max-md:flex max-md:flex-wrap max-md:items-baseline max-md:gap-x-3', full)}>
          <div className="flex min-h-6 min-w-0 items-center gap-2.5">
            <AccountStatus account={a} />
            {s.problem && <FixButton account={a} compact className="max-md:hidden" />}
          </div>
          <p className="truncate text-xs text-muted-foreground">
            <span className="md:hidden">
              {a.lastUsed ? t('accounts.row.used', { when: lastUsed }) : lastUsed}
              <Traffic account={a} errorsOnly />
            </span>
            <span className="max-md:hidden">
              {lastUsed} · <Traffic account={a} />
            </span>
          </p>
        </div>

        <div className={cn('min-w-0', full)}>
          <div className="md:hidden">
            <CreditsLeft account={a} inline />
          </div>
          <div className="max-md:hidden">
            <CreditsLeft account={a} />
          </div>
        </div>

        {s.reason && !s.problem && (
          <p id={reasonId} className="sr-only">
            {s.reason}
          </p>
        )}
        {s.problem && (
          <div className={cn('flex items-center justify-between gap-3 md:sr-only', full)}>
            <p id={reasonId} className="line-clamp-2 min-w-0 text-xs text-muted-foreground">
              {s.reason}
            </p>
            <FixButton account={a} className="shrink-0 md:hidden" />
          </div>
        )}
      </div>
      <div className="flex w-[76px] shrink-0 items-center justify-end gap-1.5 max-md:-mt-1" onClick={(e) => e.stopPropagation()}>
        <EnabledSwitch account={a} />
        <AccountMenu account={a} />
      </div>
    </li>
  )
}

/** The same rows on phones and tablets. */
export function AccountsRows({ accounts, selected, onSelect, highlight, footer }: Omit<ListProps, 'onSelectAll'>) {
  const refFor = useHighlight(accounts, highlight)
  return (
    <Card className="gap-0 overflow-hidden p-0 xl:hidden">
      <ul className="divide-y divide-border">
        {accounts.map((a) => (
          <CompactRow
            key={a.id}
            account={a}
            selected={selected.has(a.id)}
            highlighted={highlight.has(a.id)}
            rowRef={refFor(a.id)}
            onSelect={onSelect}
          />
        ))}
      </ul>
      {footer}
    </Card>
  )
}
