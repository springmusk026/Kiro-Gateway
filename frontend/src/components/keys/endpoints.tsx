import { Eye, List, Loader2, Search } from 'lucide-react'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { CopyButton } from '@/components/app/copy-button'
import { EmptyState } from '@/components/app/empty-state'
import { SectionTitle } from '@/components/app/figure'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useI18n } from '@/lib/i18n'
import type { MessageKey } from '@/locales/en'
import { usePublicModels, useThinking } from '@/lib/queries.settings'

export const origin = () => (typeof window === 'undefined' ? '' : window.location.origin)

const ENDPOINTS: { method: string; path: string; label: MessageKey; tag: string }[] = [
  { method: 'POST', path: '/v1/messages', label: 'keys.epMessages', tag: 'Anthropic' },
  { method: 'POST', path: '/v1/chat/completions', label: 'keys.epChat', tag: 'OpenAI' },
  { method: 'POST', path: '/v1/responses', label: 'keys.epResponses', tag: 'OpenAI' },
  { method: 'GET', path: '/v1/models', label: 'keys.epModels', tag: 'OpenAI, Anthropic' },
  { method: 'GET', path: '/v1/stats', label: 'keys.epStats', tag: 'Kiro Gateway' },
]

const ROW = 'grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-x-4 py-2.5 md:grid-cols-[6rem_minmax(0,22rem)_minmax(0,1fr)_auto]'

/** Every URL of the gateway, for clients the setup above does not cover. */
export function Endpoints() {
  const { t } = useI18n()
  const [modelsOpen, setModelsOpen] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  return (
    <>
      <EndpointList
        actions={
          <Button ref={opener} variant="outline" size="sm" onClick={() => setModelsOpen(true)}>
            <List />
            {t('keys.viewModels')}
          </Button>
        }
      />
      <ModelsDialog open={modelsOpen} onOpenChange={setModelsOpen} onClosed={() => opener.current?.focus()} />
    </>
  )
}

/** The list itself; asks the gateway for nothing, so public pages can use it. */
export function EndpointList({ actions }: { actions?: ReactNode }) {
  const { t } = useI18n()
  const base = origin()
  return (
    <section className="space-y-5">
      <SectionTitle title={t('keys.endpoints')} description={t('keys.endpointsDesc')} actions={actions} />
      <div>
        <ul className="divide-y border-y">
          <li className={ROW}>
            <span className="text-sm font-medium">{t('keys.baseUrl')}</span>
            <code className="min-w-0 truncate font-mono text-[13px]">{base}</code>
            <span className="hidden text-sm text-muted-foreground md:block">{t('keys.baseUrlHint')}</span>
            <CopyButton value={base} />
          </li>
          {ENDPOINTS.map((e) => (
            <li key={e.path} className={ROW}>
              <span className="font-mono text-xs text-muted-foreground">{e.method}</span>
              <span className="min-w-0">
                <code className="block truncate font-mono text-[13px]">{e.path}</code>
                <span className="block text-xs text-muted-foreground md:hidden">
                  {t(e.label)} · {e.tag}
                </span>
              </span>
              <span className="hidden text-sm md:block">
                {t(e.label)} <span className="text-muted-foreground">· {e.tag}</span>
              </span>
              <CopyButton value={base + e.path} />
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">{t('keys.authHeaders')}</p>
      </div>
    </section>
  )
}

function ModelsDialog({ open, onOpenChange, onClosed }: { open: boolean; onOpenChange: (v: boolean) => void; onClosed: () => void }) {
  const { t } = useI18n()
  const q = usePublicModels(open)
  const thinking = useThinking()
  const suffix = thinking.data?.suffix || '-thinking'
  const [search, setSearch] = useState('')
  const list = useMemo(() => {
    const s = search.trim().toLowerCase()
    return (q.data ?? []).filter((m) => !s || m.id.toLowerCase().includes(s) || (m.owned_by ?? '').toLowerCase().includes(s))
  }, [q.data, search])
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-lg"
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          onClosed()
        }}
      >
        <DialogHeader>
          <DialogTitle>{t('keys.modelsTitle')}</DialogTitle>
          <DialogDescription>{t('keys.modelsDesc')}</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder={t('common.search')} aria-label={t('common.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {q.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> {t('common.loading')}
          </div>
        ) : q.isError ? (
          <p className="py-6 text-center text-sm text-destructive">{(q.error as Error).message}</p>
        ) : list.length === 0 ? (
          <EmptyState icon={Eye} title={t('keys.modelsEmpty')} />
        ) : (
          <ScrollArea className="h-[360px] rounded-lg border">
            <ul className="divide-y">
              {list.map((m) => (
                <li key={m.id} className="flex items-center gap-2 py-1.5 pl-3 pr-1">
                  <code className="min-w-0 flex-1 truncate font-mono text-[13px]">{m.id}</code>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {[m.id.endsWith(suffix) && t('keys.thinking'), m.supports_image && t('keys.vision')].filter(Boolean).join(', ')}
                  </span>
                  <CopyButton value={m.id} />
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}
        <p className="text-xs text-muted-foreground tabular">{t('keys.modelsCount', { n: list.length })}</p>
      </DialogContent>
    </Dialog>
  )
}
