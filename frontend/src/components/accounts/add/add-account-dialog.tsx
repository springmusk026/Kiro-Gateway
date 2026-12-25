import {
  Building2,
  ChevronRight,
  Cookie,
  FileJson,
  FolderOpen,
  KeyRound,
  KeySquare,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { useState, type ComponentType } from 'react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useI18n } from '@/lib/i18n'
import type { NewAccountRef } from '@/lib/types'
import type { MessageKey } from '@/locales/en'
import { useReturnFocus } from '@/hooks/use-return-focus'
import { BuilderIdFlow } from './builder-id'
import { CredentialsFlow } from './credentials'
import { IamFlow } from './iam'
import { LocalCacheFlow } from './local-cache'
import { MicrosoftFlow } from './microsoft'
import { ApiKeyFlow, SocialTokenFlow } from './simple'
import { SsoTokenFlow } from './sso-token'
import type { FlowProps } from './shared'

type Method = 'builderid' | 'iam' | 'microsoft' | 'sso' | 'local' | 'credentials' | 'social' | 'apikey'

interface MethodDef {
  id: Method
  icon: LucideIcon
  title: MessageKey
  /** What it is, and when to pick it. */
  desc: MessageKey
  tag?: MessageKey
  Flow: ComponentType<FlowProps>
}

const GROUPS: { title: MessageKey; methods: MethodDef[] }[] = [
  {
    title: 'accounts.method.groupSignIn',
    methods: [
      { id: 'builderid', icon: UserRound, title: 'accounts.method.builderid', desc: 'accounts.method.builderidDesc', tag: 'accounts.method.recommended', Flow: BuilderIdFlow },
      { id: 'iam', icon: Building2, title: 'accounts.method.iam', desc: 'accounts.method.iamDesc', Flow: IamFlow },
      { id: 'microsoft', icon: ShieldCheck, title: 'accounts.method.microsoft', desc: 'accounts.method.microsoftDesc', Flow: MicrosoftFlow },
    ],
  },
  {
    title: 'accounts.method.groupImport',
    methods: [
      { id: 'apikey', icon: KeyRound, title: 'accounts.method.apikey', desc: 'accounts.method.apikeyDesc', Flow: ApiKeyFlow },
      { id: 'local', icon: FolderOpen, title: 'accounts.method.local', desc: 'accounts.method.localDesc', Flow: LocalCacheFlow },
      { id: 'social', icon: Cookie, title: 'accounts.method.social', desc: 'accounts.method.socialDesc', Flow: SocialTokenFlow },
      { id: 'credentials', icon: FileJson, title: 'accounts.method.credentials', desc: 'accounts.method.credentialsDesc', tag: 'accounts.method.bulk', Flow: CredentialsFlow },
      { id: 'sso', icon: KeySquare, title: 'accounts.method.sso', desc: 'accounts.method.ssoDesc', tag: 'accounts.method.bulk', Flow: SsoTokenFlow },
    ],
  },
]
const METHODS = GROUPS.flatMap((g) => g.methods)

function MethodPicker({ onPick }: { onPick: (m: Method) => void }) {
  const { t } = useI18n()
  return (
    <div className="space-y-7">
      {GROUPS.map((g) => (
        <section key={g.title}>
          <h3 className="pb-2.5 font-sans text-[13px] font-normal tracking-normal text-muted-foreground">{t(g.title)}</h3>
          <ul className="divide-y divide-border border-y border-border">
            {g.methods.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => onPick(m.id)}
                  className="group -mx-3 flex w-[calc(100%+1.5rem)] cursor-pointer items-center gap-4 rounded-xl px-3 py-3 text-left transition-colors hover:bg-tile focus-visible:-outline-offset-2"
                >
                  <m.icon aria-hidden className="size-5 shrink-0" strokeWidth={1.6} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 text-sm font-medium">
                      {t(m.title)}
                      {m.tag && <span className="text-xs font-normal text-primary">{t(m.tag)}</span>}
                    </span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{t(m.desc)}</span>
                  </span>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

export function AddAccountDialog({
  open,
  onOpenChange,
  onAdded,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  onAdded: (refs: NewAccountRef[]) => void
}) {
  const { t } = useI18n()
  const [method, setMethod] = useState<Method | null>(null)
  const returnFocus = useReturnFocus(open)
  const current = METHODS.find((m) => m.id === method)

  const close = () => {
    onOpenChange(false)
    // Let the close animation finish before resetting to the picker.
    setTimeout(() => setMethod(null), 200)
  }

  const props: FlowProps = {
    onBack: () => setMethod(null),
    onAdded,
    onClose: close,
    onSuccess: (refs, title, warning) => {
      onAdded(refs)
      const who = refs.map((r) => r.email || r.id).filter(Boolean)
      toast.success(title, { description: who.length === 1 ? who[0] : who.length ? t('accounts.add.nAccounts', { n: who.length }) : undefined })
      if (warning) toast.warning(warning, { duration: 8000 })
      close()
    },
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) close()
        else onOpenChange(true)
      }}
    >
      <DialogContent
        className="max-h-[92svh] grid-cols-1 gap-6 overflow-y-auto sm:max-w-xl sm:p-7"
        onInteractOutside={(e) => method && e.preventDefault()}
        onCloseAutoFocus={returnFocus}
      >
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="text-[22px]">{current ? t(current.title) : t('accounts.add.title')}</DialogTitle>
          <DialogDescription>{current ? t(current.desc) : t('accounts.add.description')}</DialogDescription>
        </DialogHeader>
        {current ? <current.Flow key={current.id} {...props} /> : <MethodPicker onPick={setMethod} />}
      </DialogContent>
    </Dialog>
  )
}
