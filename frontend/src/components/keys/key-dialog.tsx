import { ChevronRight, Loader2 } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { dateTime, timeAgo } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { useCreateApiKey, useUpdateApiKey, type ApiKeyInput } from '@/lib/queries.settings'
import type { ApiKeyView } from '@/lib/types'
import { cn } from '@/lib/utils'
import {
  KeyRestrictionsFields,
  blankRestrictions,
  restrictionsBody,
  restrictionsError,
  restrictionsFromKey,
  restrictionsSummary,
  type RestrictionsForm,
} from './key-restrictions'
import { KeyRoutingFields, blankRouting, routingBody, routingError, routingFromKey, routingSummary, type RoutingForm } from './key-routing'

type Form = { name: string; key: string; enabled: boolean; tokenLimit: string; creditLimit: string; dailyCreditLimit: string }
const blank: Form = { name: '', key: '', enabled: true, tokenLimit: '', creditLimit: '', dailyCreditLimit: '' }

const limitText = (n?: number) => (n ? String(n) : '')
const fromKey = (k: ApiKeyView | null): Form =>
  k
    ? {
        name: k.name ?? '',
        key: '',
        enabled: k.enabled,
        tokenLimit: limitText(k.tokenLimit),
        creditLimit: limitText(k.creditLimit),
        dailyCreditLimit: limitText(k.dailyCreditLimit),
      }
    : blank

const badInt = (v: string) => v !== '' && !/^\d+$/.test(v.trim())
const badNumber = (v: string) => v !== '' && !/^\d*\.?\d+$/.test(v.trim())

function LimitField({ id, label, value, onChange, error, className }: { id: string; label: string; value: string; onChange: (v: string) => void; error: string | null; className?: string }) {
  const { t } = useI18n()
  return (
    <div className={cn('space-y-2', className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        inputMode="decimal"
        className="tabular"
        placeholder={t('keys.unlimited')}
        value={value}
        aria-invalid={!!error}
        aria-describedby={error ? id + '-error' : 'k-limits-hint'}
        onChange={(e) => onChange(e.target.value)}
      />
      {error && (
        <p id={id + '-error'} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

/** A closed part of the form. Its summary says what is set, or what is wrong, without opening it. */
function Section({ title, summary, error, children }: { title: string; summary: string; error?: string | null; children: ReactNode }) {
  return (
    <Collapsible className="border-t">
      <CollapsibleTrigger className="group flex w-full cursor-pointer items-center gap-4 py-3.5 text-left focus-visible:outline-offset-[-2px]">
        <span className="shrink-0 text-sm font-medium">{title}</span>
        <span className={cn('min-w-0 flex-1 truncate text-right text-sm', error ? 'text-destructive' : 'text-muted-foreground')}>{error || summary}</span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-data-[state=open]:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-1 pb-5">{children}</CollapsibleContent>
    </Collapsible>
  )
}

/** Create (editing = null) or edit an API key. */
export function KeyDialog({
  open,
  onOpenChange,
  editing,
  onCreated,
  onCloseAutoFocus,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  editing: ApiKeyView | null
  onCreated: (plaintext: string, view: ApiKeyView) => void
  onCloseAutoFocus: (e: Event) => void
}) {
  const { t, lang } = useI18n()
  const create = useCreateApiKey()
  const update = useUpdateApiKey()
  const [f, setF] = useState<Form>(blank)
  const [restrict, setRestrict] = useState<RestrictionsForm>(blankRestrictions)
  const [routing, setRouting] = useState<RoutingForm>(blankRouting)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!open) return
    setError(null)
    setF(fromKey(editing))
    setRestrict(restrictionsFromKey(editing))
    setRouting(routingFromKey(editing))
  }, [open, editing])

  const restrictErr = restrictionsError(restrict, t)
  const routingErr = routingError(routing, t)
  const tokErr = badInt(f.tokenLimit) ? t('keys.limitIntError') : null
  const credErr = badNumber(f.creditLimit) ? t('keys.limitNumError') : null
  const dailyErr = badNumber(f.dailyCreditLimit) ? t('keys.limitNumError') : null
  const keyErr = f.key !== '' && /\s/.test(f.key) ? t('keys.keyWhitespace') : f.key !== '' && f.key.length < 8 ? t('keys.keyShort') : null
  const pending = create.isPending || update.isPending
  const invalid = !!(tokErr || credErr || dailyErr || keyErr || restrictErr || routingErr)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (invalid || pending) return
    setError(null)
    const body: ApiKeyInput = {
      name: f.name.trim(),
      enabled: f.enabled,
      tokenLimit: f.tokenLimit ? parseInt(f.tokenLimit, 10) : 0,
      creditLimit: f.creditLimit ? parseFloat(f.creditLimit) : 0,
      dailyCreditLimit: f.dailyCreditLimit ? parseFloat(f.dailyCreditLimit) : 0,
      ...restrictionsBody(restrict),
      ...routingBody(routing),
    }
    try {
      if (editing) {
        await update.mutateAsync({ id: editing.id, patch: body })
        toast.success(t('keys.updated'))
        onOpenChange(false)
      } else {
        const r = await create.mutateAsync({ ...body, ...(f.key.trim() ? { key: f.key.trim() } : {}) })
        onOpenChange(false)
        onCreated(r.key, r.apiKey)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus} className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader className="px-6 pt-6 pb-5 text-left">
          <DialogTitle className="text-xl">{editing ? t('keys.editTitle') : t('keys.createTitle')}</DialogTitle>
          <DialogDescription>{editing ? t('keys.editDesc') : t('keys.createDesc')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex min-h-0 flex-col">
          {/* The fields scroll; the title and the buttons stay in view. */}
          <div className="min-h-0 overflow-y-auto overscroll-contain px-6 pt-1">
            <div className="space-y-5 pb-6">
              <div className="space-y-2">
                <Label htmlFor="k-name">{t('keys.name')}</Label>
                <Input id="k-name" autoFocus placeholder={t('keys.namePlaceholder')} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
                {editing && (
                  <p className="text-xs text-muted-foreground">
                    <span className="font-mono">{editing.keyHint}</span>
                    {' · '}
                    {t('keys.createdAgo', { when: dateTime(editing.createdAt, lang) })}
                    {' · '}
                    {editing.lastUsedAt ? t('keys.usedAgo', { when: timeAgo(editing.lastUsedAt, lang) }) : t('keys.neverUsed')}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 items-start gap-x-3 gap-y-4 sm:grid-cols-3">
                <LimitField
                  id="k-daily"
                  className="max-sm:col-span-2"
                  label={t('cost.dailyKeyLimit')}
                  value={f.dailyCreditLimit}
                  error={dailyErr}
                  onChange={(dailyCreditLimit) => setF({ ...f, dailyCreditLimit })}
                />
                <LimitField id="k-cred" label={t('keys.creditLimit')} value={f.creditLimit} error={credErr} onChange={(creditLimit) => setF({ ...f, creditLimit })} />
                <LimitField id="k-tok" label={t('keys.tokenLimit')} value={f.tokenLimit} error={tokErr} onChange={(tokenLimit) => setF({ ...f, tokenLimit })} />
                <p id="k-limits-hint" className="col-span-full -mt-1 text-xs leading-relaxed text-muted-foreground">
                  {t('keys.limitHint')}
                </p>
              </div>
            </div>

            <Section title={t('keysec.title')} summary={restrictionsSummary(restrict, t, lang)} error={restrictErr}>
              <KeyRestrictionsFields value={restrict} onChange={setRestrict} />
            </Section>
            <Section title={t('keyroute.title')} summary={routingSummary(routing, t)} error={routingErr}>
              <KeyRoutingFields value={routing} onChange={setRouting} />
            </Section>
            {!editing && (
              <Section title={t('keys.customKey')} summary={f.key ? t('keys.customKeySet') : t('keys.customKeyAuto')} error={keyErr}>
                <div className="space-y-2">
                  <Label htmlFor="k-key">{t('keys.key')}</Label>
                  <Input
                    id="k-key"
                    className="font-mono md:text-[13px]"
                    placeholder={t('keys.customKeyPlaceholder')}
                    autoComplete="off"
                    spellCheck={false}
                    value={f.key}
                    aria-invalid={!!keyErr}
                    onChange={(e) => setF({ ...f, key: e.target.value })}
                  />
                  <p className={cn('text-xs', keyErr ? 'text-destructive' : 'text-muted-foreground')}>{keyErr ?? t('keys.customKeyHint')}</p>
                </div>
              </Section>
            )}
            <div className="flex items-center justify-between gap-4 border-t py-3.5">
              <Label htmlFor="k-enabled" className="flex-1">
                {t('common.enabled')}
              </Label>
              <Switch id="k-enabled" checked={f.enabled} onCheckedChange={(v) => setF({ ...f, enabled: v })} />
            </div>
          </div>

          <div className="shrink-0 border-t px-6 py-4">
            {error && (
              <p role="alert" className="mb-3 text-sm text-destructive">
                {error}
              </p>
            )}
            <DialogFooter className="flex-row justify-end">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={invalid || pending}>
                {pending && <Loader2 className="animate-spin" />}
                {editing ? t('common.save') : t('keys.create')}
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
