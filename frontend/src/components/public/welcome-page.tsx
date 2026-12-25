import { Link } from '@tanstack/react-router'
import { Boxes, ChartColumn, Plug, type LucideIcon } from 'lucide-react'
import { CopyButton } from '@/components/app/copy-button'
import { Spec, SpecGrid, StatusText } from '@/components/app/figure'
import { fieldButton } from '@/components/app/halftone-field'
import { TextLink } from '@/components/app/text-link'
import { EndpointList, origin } from '@/components/keys/endpoints'
import { Button } from '@/components/ui/button'
import { count, duration } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import type { MessageKey } from '@/locales/en'
import { splitThinking, useHealth, useServedModels } from './public-data'
import { PublicPage } from './public-page'

const TASKS: { to: '/setup' | '/catalog' | '/usage'; icon: LucideIcon; title: MessageKey; text: MessageKey; link: MessageKey }[] = [
  { to: '/setup', icon: Plug, title: 'public.taskSetup', text: 'public.taskSetupText', link: 'public.openSetup' },
  { to: '/catalog', icon: Boxes, title: 'public.taskModels', text: 'public.taskModelsText', link: 'public.openModels' },
  { to: '/usage', icon: ChartColumn, title: 'public.taskUsage', text: 'public.taskUsageText', link: 'public.openUsage' },
]

export function WelcomePage() {
  const { t } = useI18n()
  const health = useHealth()
  const models = useServedModels()
  const base = origin()
  return (
    <PublicPage
      title={t('public.title')}
      text={t('public.text')}
      actions={
        <Button asChild className={fieldButton.solid}>
          <Link to="/setup">
            <Plug />
            {t('public.setupAction')}
          </Link>
        </Button>
      }
      strip={
        <div className="grid gap-x-10 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-center">
          <div className="min-w-0">
            <p className="text-[13px] text-muted-foreground">{t('keys.baseUrl')}</p>
            <div className="mt-1 flex items-center gap-1">
              <code className="min-w-0 truncate font-mono text-base sm:text-lg">{base}</code>
              <CopyButton value={base} />
            </div>
          </div>
          <SpecGrid className="sm:grid-cols-4">
            <Spec label={t('public.status')}>
              {health.isError ? (
                <StatusText tone="danger">{t('public.offline')}</StatusText>
              ) : health.data ? (
                <StatusText tone="success">{t('public.online')}</StatusText>
              ) : (
                '–'
              )}
            </Spec>
            <Spec label={t('public.models')}>{models.data ? count(splitThinking(models.data).models.length) : '–'}</Spec>
            <Spec label={t('public.uptime')}>{health.data && !health.isError ? duration(health.data.uptime) : '–'}</Spec>
            <Spec label={t('public.version')}>{health.data ? 'v' + health.data.version : '–'}</Spec>
          </SpecGrid>
        </div>
      }
    >
      <ul className="grid gap-x-10 border-t md:grid-cols-3">
        {TASKS.map((x) => (
          <li key={x.to} className="flex flex-col border-b py-6 md:border-b-0">
            <x.icon aria-hidden className="size-5 text-primary" strokeWidth={1.9} />
            <h2 className="mt-4 font-display text-lg font-medium tracking-[-0.02em]">{t(x.title)}</h2>
            <p className="mt-1.5 mb-4 text-sm leading-relaxed text-muted-foreground">{t(x.text)}</p>
            <TextLink to={x.to} className="mt-auto">
              {t(x.link)}
            </TextLink>
          </li>
        ))}
      </ul>
      <EndpointList />
    </PublicPage>
  )
}
