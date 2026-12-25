import { Link, createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { ArrowRight, Check, Eye, EyeOff, Loader2, Lock, Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { HalftoneField } from '@/components/app/halftone-field'
import { Logo } from '@/components/app/logo'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ensureSession } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { LANGS, useI18n } from '@/lib/i18n'
import { useTheme } from '@/lib/theme'
import { consolePath } from '@/lib/console-path'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/login')({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => (typeof s.redirect === 'string' ? { redirect: s.redirect } : {}),
  beforeLoad: async ({ search }) => {
    // Back after signing in should not offer the form again.
    if (typeof window !== 'undefined' && (await ensureSession())) throw redirect({ to: '/', href: consolePath(search.redirect), replace: true })
  },
  component: LoginPage,
})

function LoginPage() {
  const { t, lang, setLang } = useI18n()
  const { resolved, setTheme } = useTheme()
  const { login } = useAuth()
  const navigate = useNavigate()
  const { redirect: back } = Route.useSearch()
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [remember, setRemember] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [shake, setShake] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pw || busy) return
    setBusy(true)
    setError('')
    const r = await login(pw, remember)
    setBusy(false)
    if (r === 'ok') {
      navigate({ to: '/', href: consolePath(back), replace: true })
      return
    }
    setError(r === 'locked' ? t('login.locked') : r === 'wrong' ? t('login.wrong') : t('login.unreachable'))
    setShake(true)
    setTimeout(() => setShake(false), 450)
  }

  const features = [t('login.f1'), t('login.f2'), t('login.f3')]

  return (
    <div className="grid min-h-svh lg:grid-cols-[1.05fr_1fr]">
      <HalftoneField edge={0} rise={430} className="hidden p-12 lg:flex lg:flex-col">
        <Link to="/welcome" className="flex w-fit items-center gap-3 rounded-xl focus-visible:outline-white">
          <Logo className="size-9 rounded-xl" />
          <span className="font-display text-lg font-medium tracking-[-0.02em]">Kiro Gateway</span>
        </Link>
        <div className="mt-[14vh] max-w-lg">
          <p className="font-display text-[52px] leading-[1.04] font-medium tracking-[-0.04em] text-balance">{t('login.heroTitle')}</p>
          <p className="mt-5 max-w-md text-base leading-relaxed text-white/85">{t('login.heroText')}</p>
          <ul className="mt-7 space-y-2.5">
            {features.map((f) => (
              <li key={f} className="flex items-center gap-2.5 text-[15px]">
                <Check aria-hidden className="size-4 shrink-0" />
                {f}
              </li>
            ))}
          </ul>
        </div>
      </HalftoneField>

      <section className="flex flex-col">
        <div className="flex items-center justify-between p-5">
          <Link to="/welcome" className="flex items-center gap-2 rounded-lg lg:invisible">
            <Logo className="size-7" />
            <span className="font-semibold">Kiro Gateway</span>
          </Link>
          <div className="flex items-center gap-1 rounded-full bg-tile-strong p-1 text-xs">
            {LANGS.map((l) => (
              <button
                key={l.id}
                onClick={() => setLang(l.id)}
                aria-pressed={lang === l.id}
                className={cn('cursor-pointer rounded-full px-3 py-1.5 font-semibold transition-colors duration-150 active:scale-[0.97]', lang === l.id ? 'bg-card text-foreground shadow-thumb dark:bg-stone-700' : 'text-muted-foreground hover:text-foreground')}
              >
                {l.short}
              </button>
            ))}
            <button
              onClick={() => setTheme(resolved === 'dark' ? 'light' : 'dark')}
              className="grid size-8 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors duration-150 hover:text-foreground active:scale-[0.97]"
              aria-label={t('common.theme')}
            >
              {/* The icon names the mode a click switches to. */}
              {resolved === 'dark' ? <Sun className="size-4" strokeWidth={1.9} /> : <Moon className="size-4" strokeWidth={1.9} />}
            </button>
          </div>
        </div>
        <div className="grid flex-1 place-items-center px-6 pb-16">
          <form onSubmit={submit} className={cn('w-full max-w-sm animate-rise', shake && 'animate-[shake_0.45s]')}>
            <h1 className="font-display text-[32px] leading-[1.12] font-medium tracking-[-0.03em]">{t('login.title')}</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t('login.subtitle')}</p>
            <div className="mt-8 space-y-2">
              <Label htmlFor="pw">{t('login.password')}</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="pw"
                  type={show ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoFocus
                  value={pw}
                  onChange={(e) => setPw(e.target.value)}
                  placeholder={t('login.placeholder')}
                  className="h-11 pl-9 pr-10"
                  aria-invalid={!!error}
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-secondary hover:text-foreground active:scale-[0.94]"
                  aria-label={show ? 'Hide password' : 'Show password'}
                >
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              <p className={cn('h-5 text-sm text-destructive transition-opacity', error ? 'opacity-100' : 'opacity-0')}>{error}</p>
            </div>
            <label className="mt-1 flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
              <Checkbox checked={remember} onCheckedChange={(v) => setRemember(v === true)} />
              {t('login.remember')}
            </label>
            <Button type="submit" className="group mt-6 h-11 w-full text-[15px]" disabled={!pw || busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              {t('login.submit')}
              {!busy && <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />}
            </Button>
            <p className="mt-6 text-xs leading-relaxed text-muted-foreground">{t('login.hint')}</p>
          </form>
        </div>
      </section>
    </div>
  )
}
