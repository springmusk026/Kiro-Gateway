import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import {
  Boxes,
  ChartColumn,
  FlaskConical,
  Gauge,
  KeyRound,
  Languages,
  LogOut,
  Menu,
  Monitor,
  Moon,
  ScrollText,
  Search,
  Settings,
  Sun,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { MigrationPrompt } from '@/components/app/migration'
import { Button } from '@/components/ui/button'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useAuth } from '@/lib/auth'
import { LANGS, useI18n, type Lang } from '@/lib/i18n'
import type { MessageKey } from '@/locales/en'
import { useStatus } from '@/lib/queries'
import { useTheme, type Theme } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { Logo } from './logo'

type NavItem = { to: string; icon: LucideIcon; label: MessageKey; desc: MessageKey }
const NAV: { section: MessageKey; items: NavItem[] }[] = [
  {
    section: 'nav.workspace',
    items: [
      { to: '/', icon: Gauge, label: 'nav.overview', desc: 'page.overview' },
      { to: '/analytics', icon: ChartColumn, label: 'nav.analytics', desc: 'page.analytics' },
      { to: '/accounts', icon: Users, label: 'nav.accounts', desc: 'page.accounts' },
      { to: '/models', icon: Boxes, label: 'nav.models', desc: 'page.models' },
      { to: '/playground', icon: FlaskConical, label: 'nav.playground', desc: 'page.playground' },
    ],
  },
  {
    section: 'nav.developers',
    items: [
      { to: '/keys', icon: KeyRound, label: 'nav.keys', desc: 'page.keys' },
      { to: '/logs', icon: ScrollText, label: 'nav.logs', desc: 'page.logs' },
    ],
  },
  { section: 'nav.system', items: [{ to: '/settings', icon: Settings, label: 'nav.settings', desc: 'page.settings' }] },
]

function useActivePath() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const p = pathname.replace(/^\/admin/, '') || '/'
  return p === '' ? '/' : p
}

/*
 * IconControl is a round, hairline-bordered icon button: the shape the header
 * and toolbars use for actions that have no label. It tints with the accent
 * on hover so the target is obvious without a filled background, and it
 * presses like every other control.
 */
function IconControl({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button
      variant="outline"
      className={cn('rounded-full text-foreground shadow-none hover:border-stone-400 hover:bg-transparent hover:text-foreground', className)}
      {...props}
    />
  )
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n()
  const active = useActivePath()
  return (
    <nav className="flex flex-col gap-5">
      {NAV.map((group) => (
        <div key={group.section}>
          <p className="px-3 pb-1.5 text-xs text-muted-foreground">
            {t(group.section)}
          </p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const isActive = item.to === '/' ? active === '/' : active.startsWith(item.to)
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    onClick={onNavigate}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      /* A row answers the pointer with the accent colour and a tint,
                         the way a link does, and the current page is the ink pill. */
                      'group flex h-10 items-center gap-3 rounded-full px-3 text-sm font-medium text-sidebar-foreground transition-colors duration-150',
                      'hover:bg-sidebar-accent hover:text-sidebar-primary',
                      isActive && 'bg-sidebar-ink text-sidebar-ink-foreground hover:bg-sidebar-ink hover:text-sidebar-ink-foreground',
                    )}
                  >
                    <item.icon
                      className={cn('size-[18px] transition-transform duration-150 ease-out', !isActive && 'motion-safe:group-hover:scale-105')}
                      strokeWidth={isActive ? 2.2 : 1.9}
                    />
                    {t(item.label)}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function StatusPill() {
  const { t } = useI18n()
  const { data, isError } = useStatus()
  const state = isError ? 'offline' : !data ? 'loading' : data.available > 0 ? 'healthy' : 'degraded'
  const label =
    state === 'offline' ? t('status.offline') : state === 'degraded' ? t('status.degraded') : t('status.healthy')
  const dot =
    state === 'healthy'
      ? 'bg-success-fill text-success-fill'
      : state === 'degraded'
        ? 'bg-warning-fill'
        : state === 'offline'
          ? 'bg-destructive'
          : 'bg-muted-foreground/40'
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          to="/accounts"
          className="hidden h-9 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-[13px] font-medium transition-colors duration-150 hover:border-stone-400 sm:flex"
        >
          <span className={cn('size-2 rounded-full', state === 'healthy' && 'animate-pulse-ring', dot)} />
          <span>{state === 'loading' ? t('common.loading') : label}</span>
        </Link>
      </TooltipTrigger>
      {data && <TooltipContent>{t('status.accounts', { available: data.available, total: data.accounts })}</TooltipContent>}
    </Tooltip>
  )
}

function ThemeMenu() {
  const { t } = useI18n()
  const { theme, setTheme, resolved } = useTheme()
  const Icon = resolved === 'dark' ? Moon : Sun
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconControl size="icon" aria-label={t('common.theme')}>
          <Icon className="size-[18px]" />
        </IconControl>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuLabel>{t('common.theme')}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme} onValueChange={(v) => setTheme(v as Theme)}>
          <DropdownMenuRadioItem value="light">
            <Sun className="size-4" /> {t('common.themeLight')}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">
            <Moon className="size-4" /> {t('common.themeDark')}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">
            <Monitor className="size-4" /> {t('common.themeSystem')}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function LangMenu() {
  const { t, lang, setLang } = useI18n()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconControl size="icon" aria-label={t('common.language')}>
          <Languages className="size-[18px]" />
        </IconControl>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuLabel>{t('common.language')}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={lang} onValueChange={(v) => setLang(v as Lang)}>
          {LANGS.map((l) => (
            <DropdownMenuRadioItem key={l.id} value={l.id}>
              {l.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Settings sections by name and by what people call the things in them. */
const SETTINGS: { hash: string; label: MessageKey; desc: MessageKey; words: string[] }[] = [
  { hash: 'security', label: 'settings.secSecurity', desc: 'settings.secSecurityDesc', words: ['password', 'verification', 'require key'] },
  { hash: 'routing', label: 'settings.secRouting', desc: 'settings.secRoutingDesc', words: ['endpoint', 'protocol', 'overage'] },
  { hash: 'budgets', label: 'cost.secBudgets', desc: 'cost.secBudgetsDesc', words: ['budget', 'cap', 'webhook', 'credit price', 'cost'] },
  { hash: 'prompt-filter', label: 'settings.secFilter', desc: 'settings.promptFilterDesc', words: ['filter', 'rules'] },
  { hash: 'network', label: 'settings.secNetwork', desc: 'settings.secNetworkDesc', words: ['proxy', 'socks'] },
  { hash: 'logging', label: 'settings.secLogging', desc: 'settings.secLoggingDesc', words: ['retention', 'postgres', 'database', 'migration'] },
  { hash: 'maintenance', label: 'settings.secMaintenance', desc: 'settings.secMaintenanceDesc', words: ['version', 'reset', 'environment'] },
]
const WORDS: Record<string, string[]> = {
  '/analytics': ['cost', 'latency', 'errors', 'cache', 'savings'],
  '/accounts': ['pool', 'credits', 'login', 'quota'],
  '/models': ['catalog', 'alias', 'mapping', 'fallback', 'thinking', 'price'],
  '/playground': ['chat', 'test'],
  '/keys': ['api key', 'client', 'endpoint', 'claude code', 'codex', 'connect'],
  '/logs': ['requests', 'history', 'conversations', 'audit', 'errors'],
}

/** Plain matching: the start of the label first, then anywhere in it, then the keywords. */
function rank(value: string, search: string, keywords?: string[]): number {
  const q = search.trim().toLowerCase()
  const label = value.toLowerCase()
  if (label.startsWith(q)) return 1
  if (label.includes(q)) return 0.8
  return keywords?.some((k) => k.toLowerCase().includes(q)) ? 0.5 : 0
}

function CommandMenu({ open, setOpen }: { open: boolean; setOpen: (v: boolean) => void }) {
  const { t, setLang } = useI18n()
  const { resolved, setTheme } = useTheme()
  const { logout } = useAuth()
  const navigate = useNavigate()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(!open)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setOpen])
  const run = (fn: () => void) => {
    setOpen(false)
    fn()
  }
  return (
    <CommandDialog filter={rank} open={open} onOpenChange={setOpen} title={t('cmd.placeholder')}>
      <CommandInput placeholder={t('cmd.placeholder')} />
      <CommandList>
        <CommandEmpty>{t('cmd.empty')}</CommandEmpty>
        <CommandGroup heading={t('cmd.pages')}>
          {NAV.flatMap((g) => g.items).map((item) => (
            <CommandItem key={item.to} value={t(item.label)} keywords={[...(WORDS[item.to] ?? []), t(item.desc)]} onSelect={() => run(() => navigate({ to: item.to }))}>
              <item.icon />
              <span className="shrink-0">{t(item.label)}</span>
              <span className="ml-auto hidden truncate pl-4 text-xs text-muted-foreground sm:block">{t(item.desc)}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading={t('nav.settings')}>
          {SETTINGS.map((s) => (
            <CommandItem
              key={s.hash}
              value={t(s.label)}
              keywords={[...s.words, t(s.desc)]}
              onSelect={() => run(() => navigate({ to: '/settings', hash: s.hash }))}
            >
              <Settings />
              <span className="shrink-0">{t(s.label)}</span>
              <span className="ml-auto hidden truncate pl-4 text-xs text-muted-foreground sm:block">{t(s.desc)}</span>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading={t('cmd.actions')}>
          <CommandItem value={t('cmd.toggleTheme')} keywords={['theme', 'light', 'dark']} onSelect={() => run(() => setTheme(resolved === 'dark' ? 'light' : 'dark'))}>
            {resolved === 'dark' ? <Sun /> : <Moon />}
            {t('cmd.toggleTheme')}
          </CommandItem>
          {LANGS.map((l) => (
            <CommandItem key={l.id} value={l.label} keywords={['language', l.id]} onSelect={() => run(() => setLang(l.id))}>
              <Languages />
              {l.label}
            </CommandItem>
          ))}
          <CommandItem value={t('common.logout')} keywords={['logout', 'log out', 'exit']} onSelect={() => run(logout)}>
            <LogOut />
            {t('common.logout')}
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  )
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n()
  const { data } = useStatus()
  return (
    <div className="flex h-full flex-col gap-6 px-3 py-4">
      <Link to="/" onClick={onNavigate} className="group flex items-center gap-3 px-2">
        <Logo className="size-9 rounded-xl transition-transform duration-150 ease-out group-hover:scale-105" />
        <div className="leading-tight">
          <p className="font-display text-[15px] font-medium tracking-[-0.02em]">{t('app.name')}</p>
          <p className="text-xs text-muted-foreground">{t('app.tagline')}</p>
        </div>
      </Link>
      <div className="flex-1 overflow-y-auto">
        <NavLinks onNavigate={onNavigate} />
      </div>
      <div className="flex items-center justify-between border-t border-sidebar-border px-3 pt-4 text-xs text-muted-foreground">
        <a
          href="https://github.com/springmusk026/Kiro-Gateway"
          target="_blank"
          rel="noreferrer"
          className="underline-offset-4 hover:text-foreground hover:underline"
        >
          GitHub
        </a>
        <span className="tabular">{data?.version ? 'v' + data.version : '—'}</span>
      </div>
    </div>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const { logout } = useAuth()
  const [cmdOpen, setCmdOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const active = useActivePath()
  const current = NAV.flatMap((g) => g.items).find((i) => (i.to === '/' ? active === '/' : active.startsWith(i.to)))

  return (
    <div className="min-h-svh bg-background lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-svh border-r border-sidebar-border bg-sidebar lg:block">
        <SidebarBody />
      </aside>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 bg-sidebar p-0">
          <SheetTitle className="sr-only">{t('app.name')}</SheetTitle>
          <SidebarBody onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur-md supports-[backdrop-filter]:bg-background/85 lg:px-8">
          <IconControl size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Menu">
            <Menu className="size-5" />
          </IconControl>
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="truncate font-display text-[15px] font-medium tracking-[-0.01em]">{current ? t(current.label) : ''}</span>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <button
              onClick={() => setCmdOpen(true)}
              className="hidden h-9 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-sm text-muted-foreground transition-colors duration-150 hover:border-stone-400 hover:text-foreground md:flex"
            >
              <Search className="size-4" />
              <span className="pr-4">{t('cmd.hint')}</span>
              <kbd className="rounded-full bg-secondary px-1.5 font-mono text-[10px] text-secondary-foreground">⌘K</kbd>
            </button>
            <StatusPill />
            <LangMenu />
            <ThemeMenu />
            <Tooltip>
              <TooltipTrigger asChild>
                <IconControl size="icon" onClick={logout} aria-label={t('common.logout')}>
                  <LogOut className="size-[18px]" />
                </IconControl>
              </TooltipTrigger>
              <TooltipContent>{t('common.logout')}</TooltipContent>
            </Tooltip>
          </div>
        </header>
        <main key={active} className="mx-auto w-full max-w-[1360px] flex-1 animate-panel-in px-4 py-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
      <CommandMenu open={cmdOpen} setOpen={setCmdOpen} />
      <MigrationPrompt />
    </div>
  )
}
