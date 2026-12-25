import { useCallback, useLayoutEffect, useRef } from 'react'

/** What is opening a dialog. A menu item is gone by the time it closes, so its menu button stands in. */
export function opener(): HTMLElement | null {
  const el = document.activeElement
  if (!(el instanceof HTMLElement)) return null
  const button = el.closest('[role="menu"]')?.getAttribute('aria-labelledby')
  return button ? document.getElementById(button) : el
}

/**
 * onCloseAutoFocus for dialogs and sheets that are opened by state and have no
 * trigger of their own: the keyboard returns to where it was.
 */
export function useReturnFocus(open: boolean) {
  const from = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    if (open) from.current = opener()
  }, [open])
  return useCallback((e: Event) => {
    e.preventDefault()
    if (from.current?.isConnected) from.current.focus()
  }, [])
}
