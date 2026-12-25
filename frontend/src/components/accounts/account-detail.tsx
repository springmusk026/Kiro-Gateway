import {
  AlertCircle,
  Boxes,
  ClipboardCopy,
  CloudDownload,
  FlaskConical,
  Loader2,
  Power,
  PowerOff,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Wand2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { toast } from 'sonner'
import { useConfirm } from '@/components/app/confirm'
import { CopyButton } from '@/components/app/copy-button'
import { Figure, Meter, RuleList, RuleRow, Spec, SpecGrid } from '@/components/app/figure'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { compact, count, dateTime, maskEmail, timeAgo } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import {
  accountApi,
  useAccountModels,
  useRefreshAccountModels,
  useSetOverage,
  useSyncOverage,
  useUpdateAccount,
} from '@/lib/queries.accounts'
import type { Account, AccountPatch } from '@/lib/types'
import { cn } from '@/lib/utils'
import { AccountStatus, FixButton, useAccountState } from './account-bits'
import { useAccountActions, type DetailTab } from './actions'
import {
  authLabel,
  calendarDay,
  creditCount,
  errMsg,
  ERROR_SHARE,
  isApiKeyAccount,
  isBanned,
  isTrialActive,
  MACHINE_ID_RE,
  planLabel,
  PROXY_RE,
  usePrivacyMode,
  type PoolAccount,
} from './lib'
import { useLeaveGuard } from '@/hooks/use-leave-guard'
import { useReturnFocus } from '@/hooks/use-return-focus'

function Section({
  title,
  description,
  children,
  action,
  ref,
}: {
  title: string
  description?: string
  children: ReactNode
  action?: ReactNode
  ref?: Ref<HTMLElement>
}) {
  return (
    <section ref={ref} className="scroll-mt-6 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-base leading-tight">{title}</h3>
          {description && <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function Row({ label, children, mono, copy }: { label: string; children: ReactNode; mono?: boolean; copy?: string }) {
  return (
    <RuleRow label={label} className="items-center gap-4 py-2.5">
      <span className={cn('flex min-w-0 items-center justify-end gap-1', mono && 'font-mono text-xs font-normal')}>
        <span className="truncate" title={mono && typeof children === 'string' ? children : undefined}>
          {children}
        </span>
        {copy && <CopyButton value={copy} className="-mr-1.5 size-8" />}
      </span>
    </RuleRow>
  )
}

export function AccountDetailSheet({
  account,
  tab,
  section,
  onTabChange,
  onClose,
}: {
  account: PoolAccount | undefined
  tab: DetailTab
  /** The part of the tab to bring into view. */
  section?: 'overages'
  onTabChange: (t: DetailTab) => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const act = useAccountActions()
  const confirm = useConfirm()
  const returnFocus = useReturnFocus(!!account)
  const [unsaved, setUnsaved] = useState(false)
  const close = async () => {
    const ok =
      !unsaved ||
      (await confirm({
        title: t('accounts.detail.closeTitle'),
        description: t('accounts.detail.closeBody'),
        confirmLabel: t('accounts.detail.discard'),
        destructive: true,
      }))
    if (ok) onClose()
  }
  return (
    <Sheet open={!!account} onOpenChange={(o) => !o && close()}>
      <SheetContent className="w-full gap-0 p-0 sm:max-w-[36rem]" onCloseAutoFocus={returnFocus}>
        {account && (
          <>
            <SheetHeader className="gap-0 px-5 pt-6 pb-5 sm:px-7">
              <SheetTitle className="truncate pr-10 text-[22px] leading-tight tracking-[-0.025em]">{act.name(account)}</SheetTitle>
              <SheetDescription className="sr-only">{t('accounts.detail.description')}</SheetDescription>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <AccountStatus account={account} />
                <span className="text-[13px] text-muted-foreground">
                  {[(account.subscriptionType || account.subscriptionTitle) && planLabel(account, t), authLabel(account, t)].filter(Boolean).join(' · ')}
                </span>
              </div>
              <HeaderActions account={account} onClose={onClose} />
            </SheetHeader>
            <Tabs value={tab} onValueChange={(v) => onTabChange(v as DetailTab)} className="min-h-0 flex-1 gap-0">
              <div className="border-b px-5 pb-4 sm:px-7">
                <TabsList>
                  <TabsTrigger value="overview">{t('accounts.detail.tabOverview')}</TabsTrigger>
                  <TabsTrigger value="settings">{t('accounts.detail.tabSettings')}</TabsTrigger>
                  <TabsTrigger value="models">{t('accounts.detail.tabModels')}</TabsTrigger>
                </TabsList>
              </div>
              <ScrollArea className="min-h-0 flex-1">
                <div className="px-5 py-6 sm:px-7">
                  <TabsContent value="overview" className="mt-0 space-y-9">
                    <OverviewTab account={account} />
                  </TabsContent>
                  {/* Stays mounted, so edits survive a look at another tab. */}
                  <TabsContent value="settings" forceMount hidden={tab !== 'settings'} className="mt-0 space-y-9">
                    <SettingsForm key={account.id} account={account} onUnsaved={setUnsaved} />
                    <OverageSection account={account} reveal={section === 'overages'} />
                  </TabsContent>
                  <TabsContent value="models" className="mt-0 space-y-9">
                    <ModelsTab account={account} />
                  </TabsContent>
                </div>
              </ScrollArea>
            </Tabs>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

function HeaderActions({ account: a, onClose }: { account: Account; onClose: () => void }) {
  const { t } = useI18n()
  const act = useAccountActions()
  const busy = act.busy.has(a.id)
  const iconAction = (label: string, icon: ReactNode, onClick: () => void, className?: string) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button size="icon-sm" variant="ghost" className={className} onClick={onClick} disabled={busy} aria-label={label}>
          {icon}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
  return (
    <div className="mt-5 flex flex-wrap items-center gap-2 max-sm:[&>button>svg:not(.animate-spin)]:hidden">
      <Button size="sm" variant="outline" onClick={() => act.refresh(a)} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />} {t('accounts.action.refresh')}
      </Button>
      <Button size="sm" variant="outline" onClick={() => act.openTest(a.id)}>
        <FlaskConical /> {t('accounts.action.test')}
      </Button>
      {/* A banned account offers "Re-enable" next to the reason instead. */}
      {!isBanned(a) && (
        <Button size="sm" variant="outline" onClick={() => act.setEnabled(a, !a.enabled)} disabled={busy}>
          {a.enabled ? <PowerOff /> : <Power />} {a.enabled ? t('common.disable') : t('common.enable')}
        </Button>
      )}
      <div className="ml-auto flex items-center gap-1">
        {iconAction(t('accounts.action.copyCredentials'), <ClipboardCopy />, () => act.copyCredentials(a))}
        {iconAction(
          t('common.delete'),
          <Trash2 />,
          async () => {
            if (await act.remove(a)) onClose()
          },
          'text-destructive hover:bg-destructive-soft hover:text-destructive',
        )}
      </div>
    </div>
  )
}

/** What is wrong with the account and the action that solves it. */
function Problem({ account: a }: { account: PoolAccount }) {
  const { t, lang } = useI18n()
  const s = useAccountState(a)
  if (!s.problem) return null
  return (
    <div role="alert" className={cn('flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-sm', s.tone === 'warning' ? 'bg-warning-soft' : 'bg-destructive-soft')}>
      <div className="min-w-0 flex-1 basis-56">
        <p className={cn('font-medium', s.tone === 'warning' ? 'text-warning' : 'text-destructive')}>{s.label}</p>
        <p className="mt-0.5 break-words">{s.reason}</p>
        {isBanned(a) && (
          <p className="mt-1 text-xs text-muted-foreground">
            {[t('accounts.badge.bannedTip'), a.banTime > 0 && dateTime(a.banTime, lang)].filter(Boolean).join(' · ')}
          </p>
        )}
      </div>
      <FixButton account={a} />
    </div>
  )
}

function OverviewTab({ account: a }: { account: PoolAccount }) {
  const { t, lang } = useI18n()
  const [privacy] = usePrivacyMode()
  const email = a.email ? (privacy && a.email.includes('@') ? maskEmail(a.email) : a.email) : '–'
  const usageHint = [
    t('accounts.usage.used', { used: creditCount(a.usageCurrent), pct: (a.usagePercent * 100).toFixed(1) }),
    a.nextResetDate && t('accounts.usage.resets', { date: calendarDay(a.nextResetDate, lang) }),
  ]
  const trialEnds = a.trialExpiresAt * 1000 > Date.now() ? 'accounts.trial.expires' : 'accounts.trial.expired'
  const trialHint = [
    t('accounts.usage.used', { used: creditCount(a.trialUsageCurrent), pct: (a.trialUsagePercent * 100).toFixed(1) }),
    a.trialExpiresAt > 0 &&
      `${t(trialEnds, { when: timeAgo(a.trialExpiresAt, lang) })} (${dateTime(a.trialExpiresAt, lang)})`,
    !isTrialActive(a) && t('accounts.trial.inactive'),
  ]
  return (
    <>
      <Problem account={a} />

      <section className="space-y-3">
        <div className="space-y-3">
          {a.usageLimit > 0 ? (
            <>
              <Figure
                size="lg"
                label={t('accounts.col.credits')}
                value={creditCount(Math.max(0, a.usageLimit - a.usageCurrent))}
                unit={t('accounts.usage.of', { limit: creditCount(a.usageLimit) })}
              />
              <Meter remaining value={a.usagePercent * 100} label={t('accounts.col.credits')} className="h-2" />
              <p className="text-[13px] text-muted-foreground tabular">{usageHint.filter(Boolean).join(' · ')}</p>
            </>
          ) : (
            <Figure label={t('accounts.col.credits')} value="–" hint={t('accounts.usage.none')} />
          )}
        </div>
        {a.trialUsageLimit > 0 && (
          <div className="space-y-2.5 pt-3">
            <div className="flex items-baseline justify-between gap-4 text-[13px] tabular">
              <span className="text-muted-foreground">{t('accounts.detail.trialQuota')}</span>
              <span className="font-medium">
                {creditCount(Math.max(0, a.trialUsageLimit - a.trialUsageCurrent))}{' '}
                <span className="font-normal text-muted-foreground">{t('accounts.usage.leftOf', { limit: creditCount(a.trialUsageLimit) })}</span>
              </span>
            </div>
            <Meter remaining value={a.trialUsagePercent * 100} label={t('accounts.detail.trialQuota')} />
            <p className="text-xs text-muted-foreground tabular">{trialHint.filter(Boolean).join(' · ')}</p>
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          {a.lastRefresh ? t('accounts.detail.lastRefresh', { when: timeAgo(a.lastRefresh, lang) }) : t('accounts.detail.neverRefreshed')}
        </p>
      </section>

      <Section title={t('accounts.detail.stats')} description={!a.enabled ? t('accounts.detail.statsDisabled') : undefined}>
        <SpecGrid className="sm:grid-cols-3">
          <Spec label={t('accounts.detail.requests')}>{count(a.requestCount)}</Spec>
          <Spec label={t('accounts.detail.errors')} tone={a.requestCount > 0 && a.errorCount / a.requestCount >= ERROR_SHARE ? 'danger' : 'default'}>
            {count(a.errorCount)}
          </Spec>
          <Spec label={t('accounts.col.lastUsed')}>{a.lastUsed ? timeAgo(a.lastUsed, lang) : t('common.never')}</Spec>
          <Spec label={t('accounts.detail.tokens')}>{compact(a.totalTokens)}</Spec>
          <Spec label={t('accounts.detail.credits')}>{a.totalCredits.toFixed(2)}</Spec>
        </SpecGrid>
      </Section>

      <Section title={t('accounts.detail.identity')}>
        <RuleList>
          <Row label={t('accounts.detail.email')}>{email}</Row>
          {a.nickname && <Row label={t('accounts.detail.nickname')}>{a.nickname}</Row>}
          <Row label={t('accounts.detail.plan')}>{a.subscriptionTitle || planLabel(a, t)}</Row>
          {a.daysRemaining > 0 && <Row label={t('accounts.detail.daysRemaining')}>{a.daysRemaining}</Row>}
          <Row label={t('accounts.detail.authMethod')}>{authLabel(a, t)}</Row>
          <Row label={t('accounts.detail.region')} mono>
            {a.region || 'us-east-1'}
          </Row>
          <Row label={t('accounts.detail.userId')} mono copy={a.userId || undefined}>
            {a.userId || '–'}
          </Row>
          <Row label={t('accounts.detail.accountId')} mono copy={a.id}>
            {a.id}
          </Row>
        </RuleList>
      </Section>

      <Section title={t('accounts.detail.technical')}>
        <RuleList>
          <Row label={t('accounts.detail.tokenExpiry')}>
            {isApiKeyAccount(a)
              ? t('accounts.token.noExpiry')
              : a.expiresAt
                ? `${timeAgo(a.expiresAt, lang)} · ${dateTime(a.expiresAt, lang)}`
                : '–'}
          </Row>
          <Row label={t('accounts.detail.hasToken')}>{a.hasToken ? t('common.yes') : t('common.no')}</Row>
          <Row label={t('accounts.detail.weight')}>{a.weight}</Row>
          <Row label={t('accounts.detail.proxy')} mono={!!a.proxyURL}>
            {a.proxyURL || t('accounts.detail.proxyGlobal')}
          </Row>
          <Row label={t('accounts.detail.machineId')} mono copy={a.machineId || undefined}>
            {a.machineId || '–'}
          </Row>
        </RuleList>
      </Section>
    </>
  )
}

function SettingsForm({ account: a, onUnsaved }: { account: Account; onUnsaved: (unsaved: boolean) => void }) {
  const { t } = useI18n()
  const update = useUpdateAccount()
  const [nickname, setNickname] = useState(a.nickname)
  const [weight, setWeight] = useState(a.weight)
  const [proxyURL, setProxyURL] = useState(a.proxyURL)
  const [machineId, setMachineId] = useState(a.machineId)
  const [genBusy, setGenBusy] = useState(false)

  const patch = useMemo(() => {
    const p: AccountPatch = {}
    if (nickname.trim() !== a.nickname) p.nickname = nickname.trim()
    if (weight !== a.weight) p.weight = weight
    if (proxyURL.trim() !== a.proxyURL) p.proxyURL = proxyURL.trim()
    if (machineId.trim() !== a.machineId) p.machineId = machineId.trim()
    return p
  }, [nickname, weight, proxyURL, machineId, a])
  const dirty = Object.keys(patch).length > 0
  useLeaveGuard(dirty, t('accounts.detail.leaveBody'))
  useEffect(() => {
    onUnsaved(dirty)
    return () => onUnsaved(false)
  }, [dirty, onUnsaved])
  const proxyErr = proxyURL.trim() && !PROXY_RE.test(proxyURL.trim()) ? t('accounts.detail.proxyError') : ''
  const midErr =
    patch.machineId !== undefined && patch.machineId !== '' && !MACHINE_ID_RE.test(patch.machineId)
      ? t('accounts.detail.machineIdError')
      : ''

  const save = async () => {
    if (proxyErr || midErr || !dirty) return
    try {
      await update.mutateAsync({ id: a.id, patch })
      toast.success(t('accounts.detail.saved'))
    } catch (e) {
      toast.error(t('accounts.detail.saveFailed', { error: errMsg(e) }))
    }
  }
  const reset = () => {
    setNickname(a.nickname)
    setWeight(a.weight)
    setProxyURL(a.proxyURL)
    setMachineId(a.machineId)
  }
  const gen = async () => {
    setGenBusy(true)
    try {
      setMachineId(await accountApi.generateMachineId())
    } catch (e) {
      toast.error(errMsg(e))
    } finally {
      setGenBusy(false)
    }
  }

  return (
    <Section title={t('accounts.detail.settings')} description={t('accounts.detail.settingsHint')}>
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="acc-nick">{t('accounts.detail.nickname')}</Label>
          <Input id="acc-nick" value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder={t('accounts.detail.nicknamePlaceholder')} />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="acc-weight">{t('accounts.detail.weight')}</Label>
            <Input
              id="acc-weight"
              type="number"
              min={0}
              max={10}
              value={weight}
              onChange={(e) => setWeight(Math.max(0, Math.min(10, parseInt(e.target.value, 10) || 0)))}
              className="w-16 text-right tabular"
            />
          </div>
          <Slider min={0} max={10} step={1} value={[weight]} onValueChange={(v) => setWeight(v[0] ?? 0)} aria-label={t('accounts.detail.weight')} />
          <p className="text-xs text-muted-foreground">{t('accounts.detail.weightHint')}</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="acc-proxy">{t('accounts.detail.proxy')}</Label>
          <Input
            id="acc-proxy"
            value={proxyURL}
            onChange={(e) => setProxyURL(e.target.value)}
            placeholder="socks5://host:port"
            className="font-mono text-[13px]"
            aria-invalid={!!proxyErr}
          />
          <p className={cn('text-xs', proxyErr ? 'text-destructive' : 'text-muted-foreground')}>{proxyErr || t('accounts.detail.proxyHint')}</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="acc-mid">{t('accounts.detail.machineId')}</Label>
          <div className="flex gap-2">
            <Input
              id="acc-mid"
              value={machineId}
              onChange={(e) => setMachineId(e.target.value)}
              className="font-mono text-[13px]"
              aria-invalid={!!midErr}
            />
            <Button type="button" variant="outline" onClick={gen} disabled={genBusy}>
              {genBusy ? <Loader2 className="animate-spin" /> : <Wand2 />} {t('accounts.detail.generate')}
            </Button>
          </div>
          <p className={cn('text-xs', midErr ? 'text-destructive' : 'text-muted-foreground')}>{midErr || t('accounts.detail.machineIdHint')}</p>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={reset} disabled={!dirty || update.isPending}>
            {t('accounts.detail.discard')}
          </Button>
          <Button type="submit" disabled={!dirty || !!proxyErr || !!midErr || update.isPending}>
            {update.isPending ? <Loader2 className="animate-spin" /> : <Save />} {t('common.save')}
          </Button>
        </div>
      </form>
    </Section>
  )
}

function OverageSection({ account: a, reveal }: { account: Account; reveal: boolean }) {
  const { t, lang } = useI18n()
  const setOv = useSetOverage()
  const sync = useSyncOverage()
  const [error, setError] = useState('')
  const [pending, setPending] = useState<boolean | null>(null)
  useEffect(() => setError(''), [a.id])
  const ref = useRef<HTMLElement>(null)
  const switchRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!reveal) return
    switchRef.current?.focus({ preventScroll: true })
    ref.current?.scrollIntoView({ block: 'start' })
  }, [reveal])
  const notCapable = !!a.overageCapability && a.overageCapability !== 'OVERAGE_CAPABLE'
  const checked = pending ?? a.overageStatus === 'ENABLED'
  const statusLabel =
    a.overageStatus === 'ENABLED'
      ? t('accounts.overage.enabled')
      : a.overageStatus === 'DISABLED'
        ? t('accounts.overage.disabled')
        : t('accounts.overage.unknown')

  const toggle = async (v: boolean) => {
    setPending(v)
    setError('')
    try {
      const r = await setOv.mutateAsync({ id: a.id, enabled: v })
      toast.success(t('accounts.overage.switched', { status: r.overageStatus }))
    } catch (e) {
      setError(errMsg(e))
      toast.error(t('accounts.overage.switchFailed'))
    } finally {
      setPending(null)
    }
  }
  const doSync = async () => {
    setError('')
    try {
      await sync.mutateAsync(a.id)
      toast.success(t('accounts.overage.synced'))
    } catch (e) {
      setError(errMsg(e))
    }
  }

  return (
    <Section
      ref={ref}
      title={t('accounts.overage.title')}
      description={t('accounts.overage.hint')}
      action={
        <Button size="sm" variant="outline" onClick={doSync} disabled={sync.isPending}>
          {sync.isPending ? <Loader2 className="animate-spin" /> : <CloudDownload />} {t('accounts.overage.sync')}
        </Button>
      }
    >
      <div className="flex items-center justify-between gap-6 rounded-2xl bg-tile p-4">
        <div className="min-w-0">
          <Label htmlFor="acc-overage" className="leading-snug">
            {setOv.isPending ? t('accounts.overage.switching') : statusLabel}
          </Label>
          {notCapable && <p className="mt-0.5 text-xs text-muted-foreground">{t('accounts.overage.notCapable')}</p>}
        </div>
        <div className="flex items-center gap-2">
          {setOv.isPending && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
          <Switch ref={switchRef} id="acc-overage" checked={checked} disabled={notCapable || setOv.isPending} onCheckedChange={toggle} />
        </div>
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>{t('accounts.overage.upstreamError')}</AlertTitle>
          <AlertDescription className="break-words">{error}</AlertDescription>
        </Alert>
      )}
      <RuleList>
        <Row label={t('accounts.overage.capability')} mono>
          {a.overageCapability || '–'}
        </Row>
        <Row label={t('accounts.overage.cap')}>${a.overageCap.toFixed(2)}</Row>
        <Row label={t('accounts.overage.rate')}>${a.overageRate.toFixed(4)}</Row>
        <Row label={t('accounts.overage.current')}>${a.currentOverages ? a.currentOverages.toFixed(4) : '0'}</Row>
        <Row label={t('accounts.overage.checkedAt')}>{a.overageCheckedAt ? dateTime(a.overageCheckedAt, lang) : t('common.never')}</Row>
      </RuleList>
    </Section>
  )
}

function ModelsTab({ account: a }: { account: Account }) {
  const { t } = useI18n()
  const q = useAccountModels(a.id, true)
  const refresh = useRefreshAccountModels()
  const models = useMemo(
    () =>
      (q.data ?? []).slice().sort((x, y) => {
        if (x.modelId === 'auto') return -1
        if (y.modelId === 'auto') return 1
        return (x.rateMultiplier || 1) - (y.rateMultiplier || 1) || x.modelId.localeCompare(y.modelId)
      }),
    [q.data],
  )
  return (
    <Section
      title={t('accounts.models.title')}
      description={t('accounts.models.hint')}
      action={
        <div className="flex gap-1.5">
          <Button size="icon-sm" variant="ghost" onClick={() => q.refetch()} disabled={q.isFetching} aria-label={t('accounts.models.reload')}>
            <RefreshCw className={cn(q.isFetching && 'animate-spin')} />
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={refresh.isPending}
            onClick={async () => {
              try {
                const r = await refresh.mutateAsync(a.id)
                toast.success(t('accounts.toast.modelsRefreshed', { n: r.count }))
              } catch (e) {
                toast.error(errMsg(e))
              }
            }}
          >
            {refresh.isPending ? <Loader2 className="animate-spin" /> : <RotateCcw />} {t('accounts.models.refreshCache')}
          </Button>
        </div>
      }
    >
      {q.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : q.isError ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>{t('accounts.models.loadFailed')}</AlertTitle>
          <AlertDescription>
            {errMsg(q.error)}
            <Button size="sm" variant="outline" className="mt-2" onClick={() => q.refetch()}>
              {t('common.retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : models.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted-foreground">
          <Boxes className="size-5" />
          {t('accounts.models.empty')}
        </div>
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {models.map((m) => (
            <li key={m.modelId} className="flex items-start justify-between gap-6 py-3">
              <div className="min-w-0">
                <p className="truncate font-mono text-[13px]">{m.modelId}</p>
                {(m.modelName || m.description) && (
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{m.description || m.modelName}</p>
                )}
                {m.tokenLimits && (
                  <p className="mt-1 text-xs text-muted-foreground tabular">
                    {t('accounts.models.limits', {
                      input: compact(m.tokenLimits.maxInputTokens),
                      output: compact(m.tokenLimits.maxOutputTokens),
                    })}
                  </p>
                )}
              </div>
              <span className="shrink-0 text-[13px] text-muted-foreground tabular">{t('accounts.models.multiplier', { n: m.rateMultiplier || 1 })}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
