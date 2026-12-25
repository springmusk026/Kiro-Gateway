/**
 * Copies the text of an element that is on screen. Over plain HTTP the clipboard
 * API does not exist, and inside a dialog the usual hidden textarea loses its
 * selection to the focus trap, so the fallback selects the element itself.
 * On false the text stays selected, ready for the copy shortcut.
 */
export async function copyFrom(el: HTMLElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(el.textContent ?? '')
    return true
  } catch {
    const selection = window.getSelection()
    selection?.selectAllChildren(el)
    try {
      const ok = document.execCommand('copy')
      if (ok) selection?.removeAllRanges()
      return ok
    } catch {
      return false
    }
  }
}
