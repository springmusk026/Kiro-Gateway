import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Boxes, Brain, RefreshCw, Shuffle } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/app/page-header'
import { AliasesTab } from '@/components/models/aliases-tab'
import { CatalogTab } from '@/components/models/catalog-tab'
import { ThinkingTab } from '@/components/models/thinking-tab'
import { FormPanel, useUnsavedPanels } from '@/components/models/unsaved'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useI18n } from '@/lib/i18n'
import { useModels, useRefreshModels } from '@/lib/queries'
import { cn } from '@/lib/utils'

type ModelsTab = 'catalog' | 'aliases' | 'thinking'
const TABS: ModelsTab[] = ['catalog', 'aliases', 'thinking']

export const Route = createFileRoute('/_app/models')({
  validateSearch: (s: Record<string, unknown>): { tab?: ModelsTab } =>
    typeof s.tab === 'string' && (TABS as string[]).includes(s.tab) && s.tab !== 'catalog' ? { tab: s.tab as ModelsTab } : {},
  component: ModelsPage,
})

function ModelsPage() {
  const { t } = useI18n()
  const { tab = 'catalog' } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const setTab = (v: string) => navigate({ search: v === 'catalog' ? {} : { tab: v as ModelsTab }, replace: true })
  const { data } = useModels()
  const aliasCount = data?.mappings?.length ?? 0
  const { unsaved, onDirty } = useUnsavedPanels()

  return (
    <div className="space-y-6">
      <PageHeader title={t('nav.models')} description={t('page.models')} actions={tab === 'catalog' && <RefreshButton />} />
      <Tabs value={tab} onValueChange={setTab} className="gap-5">
        <TabsList className="max-sm:w-full">
          <TabsTrigger value="catalog">
            <Boxes className="max-sm:hidden" />
            {t('models.tabCatalog')}
          </TabsTrigger>
          <TabsTrigger value="aliases">
            <Shuffle className="max-sm:hidden" />
            {t('models.tabAliases')}
            {aliasCount > 0 && <span className="text-xs font-normal text-muted-foreground tabular dark:in-data-[state=active]:text-stone-300">{aliasCount}</span>}
            {unsaved.aliases && <UnsavedDot />}
          </TabsTrigger>
          <TabsTrigger value="thinking">
            <Brain className="max-sm:hidden" />
            {t('models.tabThinking')}
            {unsaved.thinking && <UnsavedDot />}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="catalog">
          <CatalogTab />
        </TabsContent>
        {/* The forms stay mounted, so their edits survive a look at another tab. */}
        <TabsContent value="aliases" forceMount hidden={tab !== 'aliases'}>
          <FormPanel id="aliases" onDirty={onDirty}>
            <AliasesTab />
          </FormPanel>
        </TabsContent>
        <TabsContent value="thinking" forceMount hidden={tab !== 'thinking'}>
          <FormPanel id="thinking" onDirty={onDirty}>
            <ThinkingTab />
          </FormPanel>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function UnsavedDot() {
  const { t } = useI18n()
  return (
    <span className="size-2 shrink-0 rounded-full bg-primary" title={t('settings.unsaved')}>
      <span className="sr-only">{t('settings.unsaved')}</span>
    </span>
  )
}

function RefreshButton() {
  const { t } = useI18n()
  const refresh = useRefreshModels()
  return (
    <Button
      variant="outline"
      disabled={refresh.isPending}
      onClick={() =>
        refresh.mutate(undefined, {
          onSuccess: () => toast.success(t('models.refreshed')),
          onError: (e) => toast.error(e.message),
        })
      }
    >
      <RefreshCw className={cn(refresh.isPending && 'animate-spin')} />
      {t('models.refresh')}
    </Button>
  )
}
