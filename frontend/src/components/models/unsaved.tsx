import { useCallback, useRef, useState, type ReactNode } from 'react'
import { DirtyContext } from '@/components/settings/section-card'
import { useLeaveGuard } from '@/hooks/use-leave-guard'
import { useI18n } from '@/lib/i18n'

type OnDirty = (panel: string, dirty: boolean) => void

/** Which panels have unsaved edits, and a question before the page is left with them. */
export function useUnsavedPanels() {
  const { t } = useI18n()
  const [unsaved, setUnsaved] = useState<Record<string, boolean>>({})
  const onDirty = useCallback<OnDirty>((panel, dirty) => setUnsaved((u) => (!!u[panel] === dirty ? u : { ...u, [panel]: dirty })), [])
  const any = Object.values(unsaved).some(Boolean)

  useLeaveGuard(any, t('models.leaveBody'))
  return { unsaved, onDirty }
}

/** Reports whether any form card inside it has unsaved edits. */
export function FormPanel({ id, onDirty, children }: { id: string; onDirty: OnDirty; children: ReactNode }) {
  const cards = useRef(new Set<string>())
  const report = useCallback(
    (card: string, dirty: boolean) => {
      if (dirty) cards.current.add(card)
      else cards.current.delete(card)
      onDirty(id, cards.current.size > 0)
    },
    [id, onDirty],
  )
  return <DirtyContext.Provider value={report}>{children}</DirtyContext.Provider>
}
