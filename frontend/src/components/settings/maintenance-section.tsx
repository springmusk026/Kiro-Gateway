import { Loader2 } from 'lucide-react'
import { Fragment } from 'react'
import { toast } from 'sonner'
import { Spec, SpecGrid } from '@/components/app/figure'
import { Button } from '@/components/ui/button'
import { compact, duration } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { useStatus } from '@/lib/queries'
import { useResetStats, useSettings, useVersion } from '@/lib/queries.settings'
import type { MessageKey } from '@/locales/en'
import { SectionCard } from './section-card'
import { useConfirm } from '@/components/app/confirm'

export function AboutCard() {
  const { t } = useI18n()
  const version = useVersion()
  const status = useStatus()
  const settings = useSettings()
  return (
    <SectionCard title={t('settings.about')} description={t('settings.aboutDesc')}>
      <SpecGrid className="sm:grid-cols-4">
        <Spec label={t('settings.version')}>{version.data?.version ? 'v' + version.data.version.replace(/^v/, '') : '–'}</Spec>
        <Spec label={t('settings.listen')}>{settings.data ? `${settings.data.host || '0.0.0.0'}:${settings.data.port}` : '–'}</Spec>
        <Spec label={t('settings.uptime')}>{status.data ? duration(status.data.uptime) : '–'}</Spec>
        <Spec label={t('settings.accountsLabel')}>
          {status.data ? t('settings.nOf', { n: status.data.available, total: status.data.accounts }) : '–'}
        </Spec>
      </SpecGrid>
    </SectionCard>
  )
}

const ENV: { name: string; desc: MessageKey; def: string }[] = [
  { name: 'CONFIG_PATH', desc: 'settings.env.CONFIG_PATH', def: 'data/config.json' },
  { name: 'ADMIN_PASSWORD', desc: 'settings.env.ADMIN_PASSWORD', def: '' },
  { name: 'LOG_LEVEL', desc: 'settings.env.LOG_LEVEL', def: 'info' },
  { name: 'KIRO_UPSTREAM_PROTOCOL', desc: 'settings.env.KIRO_UPSTREAM_PROTOCOL', def: 'auto' },
  { name: 'KIRO_SESSION_AFFINITY', desc: 'settings.env.KIRO_SESSION_AFFINITY', def: 'off' },
  { name: 'KIRO_MAX_UPSTREAM_ATTEMPTS', desc: 'settings.env.KIRO_MAX_UPSTREAM_ATTEMPTS', def: '4' },
  { name: 'KIRO_MAX_CONCURRENT_PER_ACCOUNT', desc: 'settings.env.KIRO_MAX_CONCURRENT_PER_ACCOUNT', def: '0' },
  { name: 'KIRO_STREAM_IDLE_TIMEOUT', desc: 'settings.env.KIRO_STREAM_IDLE_TIMEOUT', def: '180' },
  { name: 'KIRO_MAX_BODY_MB', desc: 'settings.env.KIRO_MAX_BODY_MB', def: '64' },
  { name: 'KIRO_MAX_STORED_RESPONSES', desc: 'settings.env.KIRO_MAX_STORED_RESPONSES', def: '20000' },
  { name: 'KIRO_MAX_STORED_RESPONSES_MB', desc: 'settings.env.KIRO_MAX_STORED_RESPONSES_MB', def: '2048' },
  { name: 'KIRO_KEEP_STRUCTURED_TOOL_HISTORY', desc: 'settings.env.KIRO_KEEP_STRUCTURED_TOOL_HISTORY', def: 'off' },
  { name: 'KIRO_GO_RTK', desc: 'settings.env.KIRO_GO_RTK', def: 'on' },
]

/** Reference only: these are read once, when the server starts. */
export function EnvironmentCard() {
  const { t } = useI18n()
  return (
    <SectionCard title={t('settings.envTitle')} description={t('settings.envHint')}>
      <ul className="-mb-3 divide-y divide-border border-t border-border">
        {ENV.map((e) => (
          <li key={e.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-1 py-3 lg:grid-cols-[19rem_minmax(0,1fr)_auto]">
            <code className="font-mono text-[12.5px]">
              {/* Long names may wrap, but only after an underscore. */}
              {e.name.split(/(?<=_)/).map((part, i) => (
                <Fragment key={i}>
                  {i > 0 && <wbr />}
                  {part}
                </Fragment>
              ))}
            </code>
            <span className="text-[13px] leading-relaxed text-muted-foreground max-lg:order-last max-lg:col-span-2">{t(e.desc)}</span>
            <span className="text-right text-xs text-muted-foreground">
              {e.def ? (
                <>
                  {t('settings.envDefault')} <code className="font-mono text-foreground">{e.def}</code>
                </>
              ) : (
                t('settings.envNoDefault')
              )}
            </span>
          </li>
        ))}
      </ul>
    </SectionCard>
  )
}

/** Last on the page: the one thing here that cannot be undone. */
export function ResetStatsCard() {
  const { t } = useI18n()
  const confirm = useConfirm()
  const status = useStatus()
  const reset = useResetStats()
  const s = status.data
  return (
    <SectionCard title={t('settings.resetStats')} description={t('settings.statsDesc')}>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <SpecGrid className="grid-cols-3 sm:gap-x-10">
          <Spec label={t('settings.statRequests')}>{s ? compact(s.totalRequests) : '–'}</Spec>
          <Spec label={t('settings.statTokens')}>{s ? compact(s.totalTokens) : '–'}</Spec>
          <Spec label={t('settings.statCredits')}>{s ? s.totalCredits.toLocaleString(undefined, { maximumFractionDigits: 2 }) : '–'}</Spec>
        </SpecGrid>
        <Button
          variant="outline"
          className="border-destructive/40 text-destructive hover:border-destructive hover:bg-destructive-soft hover:text-destructive dark:hover:border-destructive"
          disabled={reset.isPending}
          onClick={async () => {
            const ok = await confirm({
              title: t('settings.resetStatsTitle'),
              description: t('settings.resetStatsBody'),
              confirmLabel: t('settings.resetStats'),
              destructive: true,
            })
            if (!ok) return
            try {
              await reset.mutateAsync()
              toast.success(t('settings.statsReset'))
            } catch (e) {
              toast.error(e instanceof Error ? e.message : String(e))
            }
          }}
        >
          {reset.isPending && <Loader2 className="animate-spin" />}
          {t('settings.resetStats')}
        </Button>
      </div>
    </SectionCard>
  )
}
