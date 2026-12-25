import { Link, useNavigate, useRouter, useRouterState } from '@tanstack/react-router'
import { Database, Filter, Globe, Route, ShieldCheck, Wallet, Wrench, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FC } from 'react'
import { SectionTitle } from '@/components/app/figure'
import { PageHeader } from '@/components/app/page-header'
import { useLeaveGuard } from '@/hooks/use-leave-guard'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { MessageKey } from '@/locales/en'
import { AlertsCard, BudgetsCard } from './budgets-section'
import { LoggingCard, StorageCard } from './logging-section'
import { AboutCard, EnvironmentCard, ResetStatsCard } from './maintenance-section'
import { ProxyCard } from './network-section'
import { PromptFilterCard } from './prompt-filter-section'
import { AccountUsageCard, EndpointCard } from './routing-section'
import { DirtyContext } from './section-card'
import { ApiAccessCard, PasswordCard } from './security-section'

type Section = { id: string; icon: LucideIcon; title: MessageKey; desc: MessageKey; cards: FC[] }
const SECTIONS: Section[] = [
  { id: 'security', icon: ShieldCheck, title: 'settings.secSecurity', desc: 'settings.secSecurityDesc', cards: [ApiAccessCard, PasswordCard] },
  { id: 'routing', icon: Route, title: 'settings.secRouting', desc: 'settings.secRoutingDesc', cards: [EndpointCard, AccountUsageCard] },
  { id: 'budgets', icon: Wallet, title: 'cost.secBudgets', desc: 'cost.secBudgetsDesc', cards: [BudgetsCard, AlertsCard] },
  { id: 'prompt-filter', icon: Filter, title: 'settings.secFilter', desc: 'settings.promptFilterDesc', cards: [PromptFilterCard] },
  { id: 'network', icon: Globe, title: 'settings.secNetwork', desc: 'settings.secNetworkDesc', cards: [ProxyCard] },
  { id: 'logging', icon: Database, title: 'settings.secLogging', desc: 'settings.secLoggingDesc', cards: [LoggingCard, StorageCard] },
  { id: 'maintenance', icon: Wrench, title: 'settings.secMaintenance', desc: 'settings.secMaintenanceDesc', cards: [AboutCard, EnvironmentCard, ResetStatsCard] },
]

/** The section named by the hash; older links use #sec-<id>. */
function useSection() {
  const hash = useRouterState({ select: (s) => s.location.hash }).replace(/^sec-/, '')
  const navigate = useNavigate()
  useEffect(() => {
    // Model settings used to live here.
    if (hash === 'models') navigate({ to: '/models', search: { tab: 'aliases' }, replace: true })
  }, [hash, navigate])
  return SECTIONS.find((s) => s.id === hash)?.id ?? SECTIONS[0].id
}

function SectionNav({ active, unsaved }: { active: string; unsaved: Record<string, boolean> }) {
  const { t } = useI18n()
  const router = useRouter()
  const strip = useRef<HTMLElement>(null)
  useEffect(() => {
    // Bring the current pill into the strip without moving the page.
    const centre = () => {
      const el = strip.current
      const pill = el?.querySelector<HTMLElement>('[aria-current]')
      if (el && pill) el.scrollLeft = pill.offsetLeft - (el.clientWidth - pill.offsetWidth) / 2
    }
    centre()
    // The router restores the strip's old scroll position after each navigation; correct it then.
    return router.subscribe('onRendered', centre)
  }, [active, router])
  return (
    <nav
      ref={strip}
      aria-label={t('settings.sections')}
      className="scroll-strip relative flex max-w-full gap-0.5 rounded-full bg-tile-strong p-1 xl:sticky xl:top-24 xl:flex-col xl:self-start xl:overflow-visible xl:rounded-none xl:bg-transparent xl:p-0"
    >
      {SECTIONS.map((s) => {
        const current = active === s.id
        return (
          <Link
            key={s.id}
            to="/settings"
            hash={s.id}
            activeOptions={{ includeHash: true }}
            aria-current={current ? 'page' : undefined}
            className={cn(
              'flex h-9 shrink-0 items-center gap-2.5 rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground xl:h-10 xl:px-3 xl:text-sm',
              current
                ? 'bg-card text-foreground shadow-thumb xl:bg-tile-strong xl:shadow-none dark:bg-stone-700 dark:xl:bg-tile-strong'
                : 'xl:hover:bg-tile',
            )}
          >
            <s.icon aria-hidden className="hidden size-4 shrink-0 xl:block" />
            {t(s.title)}
            {unsaved[s.id] && (
              <span className="size-2 shrink-0 rounded-full bg-primary xl:ml-auto" title={t('settings.unsaved')}>
                <span className="sr-only">{t('settings.unsaved')}</span>
              </span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}

/** Every section stays mounted, so its drafts survive a look at another one. */
function SectionPanel({ section, active, onDirty }: { section: Section; active: boolean; onDirty: (id: string, dirty: boolean) => void }) {
  const { t } = useI18n()
  const cards = useRef(new Set<string>())
  const report = useCallback(
    (card: string, dirty: boolean) => {
      if (dirty) cards.current.add(card)
      else cards.current.delete(card)
      onDirty(section.id, cards.current.size > 0)
    },
    [section.id, onDirty],
  )
  return (
    // The id differs from the hash, so the browser does not scroll past the page title.
    <section hidden={!active} aria-labelledby={`settings-${section.id}`} className="animate-panel-in space-y-5">
      <div id={`settings-${section.id}`}>
        <SectionTitle title={t(section.title)} description={t(section.desc)} />
      </div>
      <DirtyContext.Provider value={report}>
        {section.cards.map((C, i) => (
          <C key={i} />
        ))}
      </DirtyContext.Provider>
    </section>
  )
}

export function SettingsPage() {
  const { t } = useI18n()
  const active = useSection()
  const [unsaved, setUnsaved] = useState<Record<string, boolean>>({})
  const onDirty = useCallback(
    (id: string, dirty: boolean) => setUnsaved((u) => (!!u[id] === dirty ? u : { ...u, [id]: dirty })),
    [],
  )
  const anyUnsaved = Object.values(unsaved).some(Boolean)

  const shown = useRef(active)
  useEffect(() => {
    if (shown.current === active) return
    shown.current = active
    window.scrollTo(0, 0)
  }, [active])

  useLeaveGuard(anyUnsaved, t('settings.leaveBody'))

  return (
    <div className="space-y-6 xl:space-y-8">
      <PageHeader title={t('nav.settings')} description={t('page.settings')} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[212px_minmax(0,1fr)] xl:gap-12">
        <SectionNav active={active} unsaved={unsaved} />
        <div className="min-w-0 max-w-4xl">
          {SECTIONS.map((s) => (
            <SectionPanel key={s.id} section={s} active={active === s.id} onDirty={onDirty} />
          ))}
        </div>
      </div>
    </div>
  )
}
