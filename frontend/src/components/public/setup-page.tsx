import { useMemo } from 'react'
import { TextLink } from '@/components/app/text-link'
import { ClientSetup } from '@/components/keys/connect-client'
import { EndpointList } from '@/components/keys/endpoints'
import { useI18n } from '@/lib/i18n'
import { splitThinking, useServedModels } from './public-data'
import { PublicPage } from './public-page'

export function SetupPage() {
  const { t } = useI18n()
  const q = useServedModels()
  const ids = useMemo(() => splitThinking(q.data ?? []).models.map((m) => m.id), [q.data])
  return (
    <PublicPage
      title={t('public.setupTitle')}
      text={t('public.setupText')}
      strip={<ClientSetup ids={ids} keyHint={t('public.keyHint')} />}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-y py-4">
        <p className="text-sm text-muted-foreground">{t('public.noKey')}</p>
        <TextLink to="/usage">{t('public.openUsage')}</TextLink>
      </div>
      <EndpointList />
    </PublicPage>
  )
}
