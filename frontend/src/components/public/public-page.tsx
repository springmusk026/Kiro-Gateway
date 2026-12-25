import { Link } from '@tanstack/react-router'
import { LogIn, Moon, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import { fieldButton, HalftoneField } from '@/components/app/halftone-field'
import { Logo } from '@/components/app/logo'
import { Button } from '@/components/ui/button'
import { LANGS, useI18n } from '@/lib/i18n'
import { useTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'
import type { MessageKey } from '@/locales/en'

const WIDTH = 'mx-auto w-full max-w-6xl px-4 sm:px-8'
const FOCUS = 'focus-visible:outline-offset-0 focus-visible:outline-white'

const PAGES: { to: '/welcome' | '/catalog' | '/setup' | '/usage'; label: MessageKey }[] = [
  { to: '/welcome', label: 'public.home' },
  { to: '/catalog', label: 'public.models' },
  { to: '/setup', label: 'public.setup' },
  { to: '/usage', label: 'public.usage' },
]

/**
 * The frame of the pages that need no sign-in: the blue opening with what
 * matters floating on its edge, then the rest. They may only show what the
 * gateway already answers without the admin password (/health, /v1/models) or
 * what a visitor's own key gives them (/v1/usage); an admin query here would
 * send the visitor to the sign-in page.
 */
export function PublicPage({
  shape,
  title,
  text,
  actions,
  strip,
  children,
}: {
  shape?: number[]
  title: ReactNode
  text?: ReactNode
  actions?: ReactNode
  strip: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="min-h-svh bg-background pb-16">
      <HalftoneField data={shape} edge={150} rise={210}>
        <div className={WIDTH}>
          <TopBar />
          {/* The skyline stays below the buttons, which would be hard to read on it. */}
          <div className="flex flex-col gap-6 pt-10 pb-12 sm:flex-row sm:items-start sm:justify-between sm:pt-14 sm:pb-8">
            <div className="min-w-0">
              <h1 className="max-w-2xl font-display text-[34px] leading-[1.08] font-medium tracking-[-0.035em] text-balance break-words sm:text-[44px]">{title}</h1>
              {text && <div className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/90">{text}</div>}
            </div>
            {actions && <div className="flex shrink-0 flex-wrap gap-2.5">{actions}</div>}
          </div>
        </div>
      </HalftoneField>
      <main className={cn(WIDTH, 'relative z-10 -mt-24 space-y-12')}>
        <div className="animate-rise rounded-2xl border border-border bg-card px-5 py-5 shadow-card sm:px-7 sm:py-6">{strip}</div>
        {children}
      </main>
    </div>
  )
}

function TopBar() {
  const { t, lang, setLang } = useI18n()
  const { resolved, setTheme } = useTheme()
  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-3 py-5">
      <Link to="/welcome" className={cn('flex min-w-0 items-center gap-2.5 rounded-lg', FOCUS)}>
        <Logo className="size-8 shrink-0 rounded-lg" />
        <span className="truncate font-display text-base font-medium tracking-[-0.01em]">Kiro Gateway</span>
      </Link>
      {/* On phones and small tablets the pages get a row of their own. */}
      <nav aria-label={t('public.nav')} className="scroll-strip flex w-full gap-1 max-lg:order-last lg:w-auto">
        {PAGES.map((p) => (
          <Link
            key={p.to}
            to={p.to}
            className={cn('flex h-9 shrink-0 items-center rounded-full px-3 text-sm font-medium text-white transition-colors duration-150 hover:bg-white/15 sm:px-3.5', FOCUS)}
            activeProps={{ className: 'bg-white/20', 'aria-current': 'page' }}
          >
            {t(p.label)}
          </Link>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-2">
        <div className="flex items-center gap-1 rounded-full border border-white/25 bg-white/10 p-1 text-xs max-sm:p-0.5">
          {LANGS.map((l) => (
            <button
              key={l.id}
              onClick={() => setLang(l.id)}
              aria-pressed={lang === l.id}
              className={cn(
                'h-8 min-w-8 cursor-pointer rounded-full px-2.5 font-semibold transition-colors duration-150 max-sm:min-w-7 max-sm:px-1.5',
                FOCUS,
                lang === l.id ? 'bg-white text-stone-950' : 'text-white hover:bg-white/15',
              )}
            >
              {l.short}
            </button>
          ))}
          <button
            onClick={() => setTheme(resolved === 'dark' ? 'light' : 'dark')}
            className={cn('grid size-8 cursor-pointer place-items-center rounded-full text-white transition-colors duration-150 hover:bg-white/15', FOCUS)}
            aria-label={t('common.theme')}
          >
            {/* The icon names the mode a click switches to. */}
            {resolved === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>
        </div>
        {/* Goes to the console; without a session that is the sign-in page. */}
        <Button asChild variant="outline" className={cn(fieldButton.glass, 'max-sm:size-10 max-sm:px-0')}>
          <Link to="/" aria-label={t('public.console')}>
            <LogIn />
            <span className="max-sm:hidden">{t('public.console')}</span>
          </Link>
        </Button>
      </div>
    </header>
  )
}
