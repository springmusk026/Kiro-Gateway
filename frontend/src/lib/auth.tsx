import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react'
import { createSession, deleteSession, markSignedOut } from './api'

type LoginResult = 'ok' | 'wrong' | 'locked' | 'unreachable'
type Guard = () => Promise<boolean>
const Ctx = createContext<{
  login: (pw: string, remember: boolean) => Promise<LoginResult>
  logout: () => void
  setGuard: (g: Guard | null) => void
}>({
  login: async () => 'unreachable',
  logout: () => {},
  setGuard: () => {},
})

/** Exchanges the password for a session cookie. */
export async function signIn(pw: string, remember: boolean): Promise<LoginResult> {
  try {
    const status = await createSession(pw, remember)
    if (status === 200) return 'ok'
    if (status === 429) return 'locked'
    if (status === 401) return 'wrong'
    return 'unreachable'
  } catch {
    return 'unreachable'
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const router = useRouter()
  const qc = useQueryClient()
  // Session already gone (401): clear local state only.
  const signedOut = useCallback(
    (resume: boolean) => {
      markSignedOut()
      qc.clear()
      const { href, pathname } = router.latestLocation
      navigate({ to: '/login', search: resume && pathname !== '/' && pathname !== '/login' ? { redirect: href } : {} })
    },
    [navigate, qc, router],
  )
  const guard = useRef<Guard | null>(null)
  const setGuard = useCallback((g: Guard | null) => {
    guard.current = g
  }, [])
  // Explicit sign-out: ask first when a page has unsaved edits, then end the session on the server too.
  const logout = useCallback(async () => {
    if (guard.current && !(await guard.current())) return
    await deleteSession().catch(() => {})
    signedOut(false)
  }, [signedOut])
  const login = useCallback((pw: string, remember: boolean) => signIn(pw, remember), [])
  useEffect(() => {
    // The session ended by itself: come back to the same page after signing in.
    const onEnded = () => signedOut(true)
    window.addEventListener('kiro:unauthorized', onEnded)
    return () => window.removeEventListener('kiro:unauthorized', onEnded)
  }, [signedOut])
  return <Ctx.Provider value={{ login, logout, setGuard }}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)

/** While `guard` is set, signing out waits for it and stops when it resolves to false. */
export function useSignOutGuard(guard: Guard | null) {
  const { setGuard } = useAuth()
  useEffect(() => {
    setGuard(guard)
    return () => setGuard(null)
  }, [guard, setGuard])
}
