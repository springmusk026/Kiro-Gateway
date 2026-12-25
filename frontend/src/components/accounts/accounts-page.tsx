import { useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowDownUp,
  Download,
  Eye,
  EyeOff,
  Loader2,
  MoreHorizontal,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SearchX,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { toast } from 'sonner'
import { EmptyState } from '@/components/app/empty-state'
import { PageHeader } from '@/components/app/page-header'
import { TablePagination } from '@/components/app/table-pagination'
import { useConfirm } from '@/components/app/confirm'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { usePagination } from '@/hooks/use-pagination'
import { timeAgo } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { qk } from '@/lib/queries'
import { accountApi, invalidateAccounts, useAccounts, useRefreshAllModels } from '@/lib/queries.accounts'
import { useSettings } from '@/lib/queries.settings'
import type { Account, NewAccountRef } from '@/lib/types'
import { cn } from '@/lib/utils'
import { AccountDetailSheet } from './account-detail'
import { AccountsRows, AccountsTable } from './accounts-list'
import { AccountActionsProvider, type DetailTab, type OpenDetail } from './actions'
import { AddAccountDialog } from './add/add-account-dialog'
import { BatchBar } from './batch-bar'
import { ExportDialog } from './export-dialog'
import { FirstAccount } from './first-account'
import { PoolSummary } from './pool-summary'
import { clearRefreshFailure, recordRefreshFailure, useRefreshFailures } from './refresh-failures'
import { TestDialog } from './test-dialog'
import {
  errMsg,
  matchesSearch,
  matchesStatus,
  sortAccounts,
  usePrivacyMode,
  type PoolAccount,
  type SortKey,
  type StatusFilter,
} from './lib'

const SORT_KEY = 'kiro_accounts_sort'
const readSort = (): SortKey => {
  try {
    return (localStorage.getItem(SORT_KEY) as SortKey) || 'default'
  } catch {
    return 'default'
  }
}

function PageSkeleton() {
  return (
    <div className="space-y-6" aria-hidden>
      <div className="space-y-6 rounded-2xl bg-tile p-5 sm:p-6">
        <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-end">
          <Skeleton className="h-[62px] w-52" />
          <Skeleton className="h-8 w-full" />
        </div>
        <Skeleton className="h-10 w-full max-w-xl rounded-full" />
      </div>
      <Skeleton className="h-10 w-full max-w-sm rounded-lg" />
      <Card className="gap-0 divide-y overflow-hidden p-0">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex h-16 items-center gap-8 px-5">
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-3 w-28" />
            </div>
            <Skeleton className="hidden h-4 w-24 sm:block" />
            <Skeleton className="hidden h-6 w-44 md:block" />
            <Skeleton className="h-5 w-9 rounded-full" />
          </div>
        ))}
      </Card>
    </div>
  )
}

/**
 * The bulk toolbar goes with the selection and takes the focus along. Hands it
 * to the list: "select all" or the first row, else the search field, else the
 * first button.
 */
function useFocusAfterSelection(page: RefObject<HTMLElement | null>, selecting: boolean) {
  const was = useRef(false)
  useEffect(() => {
    if (selecting) {
      was.current = true
      return
    }
    if (!was.current) return
    was.current = false
    const move = () => {
      if (document.activeElement !== document.body) return
      for (const target of ['[role="checkbox"]', 'input', 'button']) {
        const el = [...(page.current?.querySelectorAll<HTMLElement>(target) ?? [])].find((e) => e.offsetParent)
        if (el) return el.focus({ preventScroll: true })
      }
    }
    move()
    // Once more for a confirmation that still held the focus while it closed.
    const again = setTimeout(move, 250)
    return () => clearTimeout(again)
  }, [page, selecting])
}

export function AccountsPage() {
  const { t, lang } = useI18n()
  const qc = useQueryClient()
  const confirm = useConfirm()
  const q = useAccounts()
  const refreshAll = useRefreshAllModels()
  const [privacy, setPrivacy] = usePrivacyMode()

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [sort, setSortState] = useState<SortKey>(readSort)
  const setSort = (s: SortKey) => {
    setSortState(s)
    try {
      localStorage.setItem(SORT_KEY, s)
    } catch {
      /* storage unavailable */
    }
  }
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [highlight, setHighlight] = useState<Set<string>>(new Set())
  const [detail, setDetail] = useState<{ id: string; tab: DetailTab; section?: 'overages' } | null>(null)
  const [testId, setTestId] = useState<string | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [exportState, setExportState] = useState<{ open: boolean; ids?: string[] }>({ open: false })

  const failures = useRefreshFailures()
  const keepOverLimit = useSettings().data?.allowOverUsage
  const accounts = useMemo(
    () =>
      (q.data ?? []).map((a): PoolAccount => {
        const f = failures.get(a.id)
        return { ...a, keepOverLimit, refreshError: f?.lastRefresh === a.lastRefresh ? f.error : undefined }
      }),
    [q.data, failures, keepOverLimit],
  )
  const byId = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])
  const visible = useMemo(
    () => sortAccounts(accounts.filter((a) => matchesStatus(a, status) && matchesSearch(a, search.trim())), sort),
    [accounts, status, search, sort],
  )
  const pg = usePagination(visible, { storageKey: 'accounts', resetKey: `${status}|${search}|${sort}` })
  // Drop selections for accounts that no longer exist.
  useEffect(() => {
    setSelected((s) => {
      const n = new Set([...s].filter((id) => byId.has(id)))
      return n.size === s.size ? s : n
    })
  }, [byId])

  const page = useRef<HTMLDivElement>(null)
  useFocusAfterSelection(page, selected.size > 0)

  useEffect(() => {
    if (!highlight.size) return
    const tm = setTimeout(() => setHighlight(new Set()), 6000)
    return () => clearTimeout(tm)
  }, [highlight])

  const openDetail = useCallback<OpenDetail>((id, tab = 'overview', section) => setDetail({ id, tab, section }), [])
  const openTest = useCallback((id: string) => setTestId(id), [])

  const onAdded = useCallback(
    (refs: NewAccountRef[]) => {
      if (!refs.length) return
      setStatus('all')
      setSearch('')
      setHighlight(new Set(refs.map((r) => r.id)))
      invalidateAccounts(qc)
      // Populate usage / subscription for the new accounts in the background.
      ;(async () => {
        for (const r of refs) {
          const error = await accountApi.refresh(r.id).then(() => '', errMsg)
          await invalidateAccounts(qc)
          const lastRefresh = qc.getQueryData<Account[]>(qk.accounts)?.find((a) => a.id === r.id)?.lastRefresh ?? 0
          if (error) recordRefreshFailure(r.id, { error, lastRefresh })
          else clearRefreshFailure(r.id)
        }
      })()
    },
    [qc],
  )

  const doRefreshAll = async () => {
    const ok = await confirm({
      title: t('accounts.refreshAll.title'),
      description: t('accounts.refreshAll.text'),
      confirmLabel: t('accounts.refreshAll.confirm'),
    })
    if (!ok) return
    try {
      const r = await refreshAll.mutateAsync()
      toast.success(t('accounts.refreshAll.done', { n: r.refreshed }))
    } catch (e) {
      toast.error(errMsg(e))
    }
  }

  const visibleIds = visible.map((a) => a.id)
  const selectAll = (on: boolean) =>
    setSelected((s) => {
      if (!on) return new Set()
      return new Set([...s, ...visibleIds])
    })
  const selectOne = (id: string, on: boolean) =>
    setSelected((s) => {
      const n = new Set(s)
      if (on) n.add(id)
      else n.delete(id)
      return n
    })

  const empty = !!q.data && !accounts.length
  const pager = (
    <TablePagination
      page={pg.page}
      pageCount={pg.pageCount}
      pageSize={pg.pageSize}
      total={pg.total}
      onPage={pg.setPage}
      onPageSize={pg.setPageSize}
    />
  )
  const filtersActive = status !== 'all' || !!search.trim()

  return (
    <AccountActionsProvider openDetail={openDetail} openTest={openTest}>
      <div ref={page} className={cn('space-y-6', selected.size > 0 && 'pb-20')}>
        <PageHeader
          title={t('nav.accounts')}
          description={t('page.accounts')}
          actions={!empty && (
            <>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setPrivacy(!privacy)}
                    aria-pressed={privacy}
                    aria-label={privacy ? t('accounts.privacy.off') : t('accounts.privacy.on')}
                  >
                    {privacy ? <EyeOff /> : <Eye />}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{privacy ? t('accounts.privacy.off') : t('accounts.privacy.on')}</TooltipContent>
              </Tooltip>
              <Button variant="outline" onClick={() => setExportState({ open: true })} disabled={!accounts.length} className="hidden sm:inline-flex">
                <Download /> {t('accounts.export.button')}
              </Button>
              <Button variant="outline" onClick={doRefreshAll} disabled={refreshAll.isPending || !accounts.length} className="hidden sm:inline-flex">
                {refreshAll.isPending ? <Loader2 className="animate-spin" /> : <RotateCcw />} {t('accounts.refreshAll.button')}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" className="sm:hidden" aria-label={t('common.actions')}>
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => setExportState({ open: true })} disabled={!accounts.length}>
                    <Download /> {t('accounts.export.button')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={doRefreshAll} disabled={refreshAll.isPending || !accounts.length}>
                    <RotateCcw /> {t('accounts.refreshAll.button')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button onClick={() => setAddOpen(true)}>
                <Plus /> {t('accounts.add.button')}
              </Button>
            </>
          )}
        />

        {q.isLoading ? (
          <PageSkeleton />
        ) : q.isError && !q.data ? (
          <Alert variant="destructive">
            <AlertTriangle />
            <AlertTitle>{t('accounts.error.title')}</AlertTitle>
            <AlertDescription>
              <p>{errMsg(q.error)}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => q.refetch()} disabled={q.isFetching}>
                {q.isFetching ? <Loader2 className="animate-spin" /> : <RefreshCw />} {t('common.retry')}
              </Button>
            </AlertDescription>
          </Alert>
        ) : empty ? (
          <FirstAccount onAdd={() => setAddOpen(true)} />
        ) : (
          <>
            <PoolSummary accounts={accounts} updatedAt={q.dataUpdatedAt} status={status} onStatus={setStatus} />

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-0 flex-1 basis-full sm:max-w-sm sm:basis-64">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('accounts.searchPlaceholder')}
                  className="h-9 rounded-full border-border pl-10 text-[13px]"
                  aria-label={t('accounts.searchPlaceholder')}
                />
              </div>
              <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
                <SelectTrigger size="pill" aria-label={t('accounts.sort.label')}>
                  <ArrowDownUp className="size-3.5" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(['default', 'health', 'name', 'usage', 'requests', 'lastUsed', 'expiry', 'weight'] as const).map((s) => (
                    <SelectItem key={s} value={s}>
                      {t(`accounts.sort.${s}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
                <span className={cn('hidden sm:inline', q.isError && 'font-medium text-destructive')} role="status">
                  {q.isError
                    ? t('accounts.live.error')
                    : t('accounts.live.updated', { when: timeAgo(Math.floor(q.dataUpdatedAt / 1000), lang) })}
                </span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon-sm" onClick={() => q.refetch()} aria-label={t('common.refresh')}>
                      <RefreshCw className={cn('size-3.5', q.isFetching && 'animate-spin')} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{t('common.refresh')}</TooltipContent>
                </Tooltip>
              </div>
            </div>

            {visible.length === 0 ? (
              <Card>
                <EmptyState
                  icon={SearchX}
                  title={t('accounts.empty.noMatch')}
                  description={t('accounts.empty.noMatchText')}
                  action={
                    filtersActive && (
                      <Button
                        variant="outline"
                        onClick={() => {
                          setSearch('')
                          setStatus('all')
                        }}
                      >
                        {t('accounts.empty.clearFilters')}
                      </Button>
                    )
                  }
                />
              </Card>
            ) : (
              <>
                <AccountsTable accounts={pg.pageItems} selected={selected} onSelect={selectOne} onSelectAll={selectAll} highlight={highlight} footer={pager} />
                <AccountsRows accounts={pg.pageItems} selected={selected} onSelect={selectOne} highlight={highlight} footer={pager} />
                <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  {t('accounts.showing', { n: visible.length, total: accounts.length })}
                  <button
                    type="button"
                    className="-my-2 rounded-full py-2 font-medium text-primary underline-offset-4 hover:underline"
                    onClick={() => selectAll(true)}
                  >
                    {t('accounts.selectAllShown')}
                  </button>
                </p>
              </>
            )}
          </>
        )}
      </div>

      <BatchBar
        accounts={accounts.filter((a) => selected.has(a.id))}
        shownIds={visibleIds}
        onClear={() => setSelected(new Set())}
        onExport={() => setExportState({ open: true, ids: [...selected] })}
      />

      <AccountDetailSheet
        account={detail ? byId.get(detail.id) : undefined}
        tab={detail?.tab ?? 'overview'}
        section={detail?.section}
        onTabChange={(tab) => setDetail((d) => (d ? { id: d.id, tab } : d))}
        onClose={() => setDetail(null)}
      />
      <TestDialog account={testId ? byId.get(testId) : undefined} onClose={() => setTestId(null)} />
      <AddAccountDialog open={addOpen} onOpenChange={setAddOpen} onAdded={onAdded} />
      <ExportDialog
        open={exportState.open}
        onOpenChange={(o) => setExportState((s) => ({ ...s, open: o }))}
        accounts={accounts}
        filteredIds={visibleIds}
        initialIds={exportState.ids}
      />
    </AccountActionsProvider>
  )
}
