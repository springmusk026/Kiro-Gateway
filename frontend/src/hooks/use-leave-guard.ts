import { useBlocker } from '@tanstack/react-router'
import { useCallback } from 'react'
import { useConfirm } from '@/components/app/confirm'
import { useSignOutGuard } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'

/** Asks before a page with unsaved edits is left: by a link, the back button, a reload or signing out. */
export function useLeaveGuard(unsaved: boolean, body: string) {
  const { t } = useI18n()
  const confirm = useConfirm()
  const ask = useCallback(
    () => confirm({ title: t('settings.leaveTitle'), description: body, confirmLabel: t('settings.leaveConfirm'), destructive: true }),
    [confirm, t, body],
  )
  useSignOutGuard(unsaved ? ask : null)
  useBlocker({
    disabled: !unsaved,
    enableBeforeUnload: unsaved,
    shouldBlockFn: async ({ current, next }) =>
      current.pathname !== next.pathname &&
      // The session has ended: nothing can be saved, and staying would leave a dead page.
      next.routeId !== '/login' &&
      !(await ask()),
  })
}
