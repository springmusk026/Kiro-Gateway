import { CheckCircle2, FlaskConical, Loader2, Trash2, XCircle } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useI18n } from '@/lib/i18n'
import { useModels } from '@/lib/queries'
import { accountApi, useCachedAccountModels } from '@/lib/queries.accounts'
import type { Account } from '@/lib/types'
import { AccountStatus } from './account-bits'
import { useAccountActions } from './actions'
import { authLabel, errMsg } from './lib'
import { useReturnFocus } from '@/hooks/use-return-focus'

interface Run {
  id: number
  model: string
  at: Date
  ms?: number
  ok?: boolean
  reply?: string
  error?: string
}

const DEFAULT_MODEL = 'claude-sonnet-4'

export function TestDialog({ account, onClose }: { account: Account | undefined; onClose: () => void }) {
  const { t } = useI18n()
  const returnFocus = useReturnFocus(!!account)
  return (
    <Dialog open={!!account} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92svh] grid-cols-1 gap-6 overflow-y-auto sm:max-w-xl sm:p-7" onCloseAutoFocus={returnFocus}>
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="text-[22px]">{t('accounts.test.title')}</DialogTitle>
          <DialogDescription>{t('accounts.test.description')}</DialogDescription>
        </DialogHeader>
        {account && <TestBody key={account.id} account={account} />}
      </DialogContent>
    </Dialog>
  )
}

function TestBody({ account: a }: { account: Account }) {
  const { t, lang } = useI18n()
  const act = useAccountActions()
  const cached = useCachedAccountModels(a.id, true)
  const catalog = useModels()
  const [model, setModel] = useState('')
  const [runs, setRuns] = useState<Run[]>([])
  const [running, setRunning] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const seq = useRef(0)
  useEffect(() => () => abort.current?.abort(), [])

  const { options, source } = useMemo(() => {
    if (cached.data?.length) return { options: cached.data, source: 'account' as const }
    const cat = (catalog.data?.models ?? []).filter((m) => m.enabled).map((m) => m.id)
    if (cat.length) return { options: cat, source: 'catalog' as const }
    return { options: [] as string[], source: 'none' as const }
  }, [cached.data, catalog.data])
  const loadingModels = cached.isLoading || (source !== 'account' && catalog.isLoading)

  useEffect(() => {
    if (model || loadingModels) return
    const pref = options.find((m) => m === DEFAULT_MODEL) ?? options.find((m) => m.includes('sonnet')) ?? options[0]
    setModel(pref ?? DEFAULT_MODEL)
  }, [options, loadingModels, model])

  const run = async () => {
    const m = model.trim()
    if (!m || running) return
    const id = ++seq.current
    const ctrl = new AbortController()
    abort.current = ctrl
    setRunning(true)
    setRuns((r) => [{ id, model: m, at: new Date() }, ...r].slice(0, 50))
    const t0 = performance.now()
    try {
      const res = await accountApi.test(a.id, m, ctrl.signal)
      const ms = performance.now() - t0
      setRuns((r) => r.map((x) => (x.id === id ? { ...x, ms, ok: true, reply: res.reply } : x)))
    } catch (e) {
      if (ctrl.signal.aborted) return
      const ms = performance.now() - t0
      setRuns((r) => r.map((x) => (x.id === id ? { ...x, ms, ok: false, error: errMsg(e) } : x)))
    } finally {
      if (!ctrl.signal.aborted) setRunning(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-y border-border py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{act.name(a)}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {authLabel(a, t)} · {a.proxyURL ? t('accounts.test.viaProxy', { proxy: a.proxyURL }) : t('accounts.test.globalProxy')}
          </p>
        </div>
        <AccountStatus account={a} />
      </div>

      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          run()
        }}
      >
        <div className="grid min-w-0 flex-1 gap-1.5">
          <Label htmlFor="test-model">{t('accounts.test.model')}</Label>
          {options.length ? (
            <Select value={model} onValueChange={setModel} disabled={loadingModels}>
              <SelectTrigger id="test-model" className="w-full font-mono text-[13px]">
                <SelectValue placeholder={t('common.loading')} />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {options.map((m) => (
                  <SelectItem key={m} value={m} className="font-mono text-xs">
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input
              id="test-model"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="font-mono text-[13px]"
              placeholder={DEFAULT_MODEL}
              disabled={loadingModels}
            />
          )}
        </div>
        <Button type="submit" disabled={running || loadingModels || !model.trim()}>
          {running ? <Loader2 className="animate-spin" /> : <FlaskConical />} {t('accounts.test.run')}
        </Button>
      </form>
      <p className="-mt-3 text-xs text-muted-foreground">
        {loadingModels
          ? t('accounts.test.modelsLoading')
          : source === 'account'
            ? t('accounts.test.modelsFromAccount', { n: options.length })
            : source === 'catalog'
              ? t('accounts.test.modelsFromCatalog')
              : t('accounts.test.modelsManual')}
      </p>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-sans text-[13px] font-normal tracking-normal text-muted-foreground">{t('accounts.test.results')}</h3>
          {runs.length > 0 && (
            <Button size="sm" variant="ghost" className="-my-1" onClick={() => setRuns([])} disabled={running}>
              <Trash2 /> {t('accounts.test.clear')}
            </Button>
          )}
        </div>
        <div className="max-h-72 divide-y divide-border overflow-y-auto border-y border-border">
          {runs.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">{t('accounts.test.empty')}</p>
          )}
          {runs.map((r) => (
            <div key={r.id} className="py-3 text-sm">
              <div className="flex items-center gap-2 text-xs">
                {r.ok === undefined ? (
                  <Loader2 className="size-4 animate-spin text-muted-foreground" />
                ) : r.ok ? (
                  <CheckCircle2 className="size-4 text-success" />
                ) : (
                  <XCircle className="size-4 text-destructive" />
                )}
                <span className="font-mono">{r.model}</span>
                <span className="ml-auto text-muted-foreground tabular">
                  {r.ms !== undefined && `${(r.ms / 1000).toFixed(2)}s · `}
                  {r.at.toLocaleTimeString(lang)}
                </span>
              </div>
              {r.ok === undefined && <p className="mt-1.5 text-xs text-muted-foreground">{t('accounts.test.waiting')}</p>}
              {r.ok && (
                <p className="mt-1.5 whitespace-pre-wrap break-words">
                  <span className="text-muted-foreground">{t('accounts.test.reply')} </span>
                  {r.reply || <em className="text-muted-foreground">{t('accounts.test.emptyReply')}</em>}
                </p>
              )}
              {r.ok === false && <p className="mt-1.5 whitespace-pre-wrap break-words font-mono text-xs text-destructive">{r.error}</p>}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
