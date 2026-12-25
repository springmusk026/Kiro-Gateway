import { Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { CostAlertsBanner } from '@/components/app/cost-alerts'
import { PageHeader } from '@/components/app/page-header'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n'
import { useApiKeys } from '@/lib/queries.settings'
import type { ApiKeyView } from '@/lib/types'
import { ConnectClient } from './connect-client'
import { Endpoints } from './endpoints'
import { KeyDialog } from './key-dialog'
import { KeysList } from './keys-list'
import { RevealDialog } from './reveal-dialog'

export function KeysPage() {
  const { t } = useI18n()
  const { data: keys } = useApiKeys()
  const [dialog, setDialog] = useState<{ open: boolean; editing: ApiKeyView | null }>({ open: false, editing: null })
  const [revealed, setRevealed] = useState<string | null>(null)
  // Plaintext of a key created in this visit, used to pre-fill the snippets. Never persisted.
  const [sessionKey, setSessionKey] = useState('')

  // Dialogs here open from state, so each one hands the focus back to what opened it.
  const page = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const focusCreate = () => page.current?.querySelector<HTMLElement>('[data-create-key]')?.focus()
  const restoreFocus = (e: Event) => {
    e.preventDefault()
    if (opener.current?.isConnected) opener.current.focus()
    else focusCreate()
  }

  const create = () => {
    opener.current = null
    setDialog({ open: true, editing: null })
  }
  const reveal = (plaintext: string) => {
    setRevealed(plaintext)
    setSessionKey(plaintext)
  }

  return (
    <div ref={page} className="space-y-12">
      <div className="space-y-6">
        <PageHeader
          title={t('nav.keys')}
          description={[t('keys.desc'), keys?.length ? t('keys.nEnabled', { n: keys.filter((k) => k.enabled).length, total: keys.length }) : ''].join(' ')}
          actions={
            // The empty list has its own button; one main action is enough.
            keys?.length !== 0 && (
              <Button data-create-key onClick={create}>
                <Plus />
                {t('keys.add')}
              </Button>
            )
          }
        />
        <CostAlertsBanner />
        <KeysList
          onCreate={create}
          onEdit={(k, from) => {
            opener.current = from
            setDialog({ open: true, editing: k })
          }}
          onRegenerated={(plaintext, from) => {
            opener.current = from
            reveal(plaintext)
          }}
          onDeleted={() => requestAnimationFrame(focusCreate)}
        />
      </div>

      <ConnectClient sessionKey={sessionKey} />
      <Endpoints />

      <KeyDialog
        open={dialog.open}
        editing={dialog.editing}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        onCreated={reveal}
        // The new key's dialog takes over; it returns the focus when it closes.
        onCloseAutoFocus={(e) => (revealed ? e.preventDefault() : restoreFocus(e))}
      />
      <RevealDialog value={revealed} onClose={() => setRevealed(null)} onCloseAutoFocus={restoreFocus} />
    </div>
  )
}
