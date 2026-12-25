/**
 * The return address of the sign-in page, if it is a path of this console.
 * It comes from the URL, so anyone can write it: another site ("https://…",
 * "//host", "/\\host") must never be followed. Check it where it is used; the
 * router hands on search values that its validation has dropped.
 */
export function consolePath(v: unknown): string | undefined {
  if (typeof v !== 'string' || !/^\/(?![/\\])/.test(v)) return undefined
  try {
    // Browsers drop tabs and newlines and read "\" as "/", so ask one.
    const base = 'http://console.invalid'
    return new URL(v, base).origin === base ? v : undefined
  } catch {
    return undefined
  }
}
