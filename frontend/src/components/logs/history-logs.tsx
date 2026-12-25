import { getRouteApi } from '@tanstack/react-router'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { PageHeader } from '@/components/app/page-header'
import { usePrivacyMode } from '@/components/accounts/lib'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useI18n } from '@/lib/i18n'
import type { StorageInfo } from '@/lib/types'
import { AuditTab, useAuditView } from './audit-tab'
import { ConversationView } from './conversation-view'
import { ConversationsTab, useConversationsView } from './conversations-tab'
import { readLocal, writeLocal } from './history-bits'
import { RequestsTab, useRequestsView } from './requests-tab'
import { LogPageActions } from './toolbar'

const TAB_KEY = 'kiro_logs_tab'
const route = getRouteApi('/_app/logs')

/** Logs page backed by the PostgreSQL request history and audit log. */
export function HistoryLogs({ storage }: { storage: StorageInfo }) {
  const { t } = useI18n()
  const [privacy] = usePrivacyMode()
  const [tabState, setTabState] = useState(() => readLocal(TAB_KEY) ?? 'requests')
  const { conversation } = route.useSearch()
  const navigate = route.useNavigate()
  const tab = conversation ? 'conversations' : tabState
  const requests = useRequestsView()
  const conversations = useConversationsView()
  const audit = useAuditView()
  const heading = useRef<HTMLHeadingElement>(null)
  const { root, lastRow } = useConversationFocus(conversation, heading)
  const closeConversation = () => navigate({ search: {} })
  const openConversation = (id: string) => {
    lastRow.current = id
    navigate({ search: { conversation: id } })
  }

  const setTab = (v: string) => {
    setTabState(v)
    writeLocal(TAB_KEY, v)
    if (conversation) closeConversation()
  }

  return (
    <div ref={root} className="space-y-6">
      <PageHeader title={t('nav.logs')} description={t('logs.h.pageDesc')} actions={<LogPageActions clearBody={t('logs.h.clearBody')} />} />

      <Tabs value={tab} onValueChange={setTab} className="gap-5">
        <TabsList className="max-w-full max-sm:w-full">
          <TabsTrigger value="requests">{t('logs.h.tabRequests')}</TabsTrigger>
          <TabsTrigger value="conversations">{t('logs.c.tab')}</TabsTrigger>
          <TabsTrigger value="audit">{t('logs.h.tabAudit')}</TabsTrigger>
        </TabsList>
        <TabsContent value="requests">
          <RequestsTab view={requests} privacy={privacy} storage={storage} onViewed={(id) => (lastRow.current = id)} />
        </TabsContent>
        <TabsContent value="conversations">
          {conversation ? (
            <ConversationView id={conversation} headingRef={heading} privacy={privacy} storage={storage} onBack={closeConversation} />
          ) : (
            <ConversationsTab view={conversations} privacy={privacy} onOpen={openConversation} />
          )}
        </TabsContent>
        <TabsContent value="audit">
          <AuditTab view={audit} privacy={privacy} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

/**
 * Opening or leaving a conversation replaces the control that had the focus.
 * Going in it moves to the heading, coming back to the row it was opened from.
 */
function useConversationFocus(conversation: string | undefined, heading: RefObject<HTMLHeadingElement | null>) {
  const root = useRef<HTMLDivElement>(null)
  const lastRow = useRef('')
  const before = useRef(conversation)
  useEffect(() => {
    const was = before.current
    before.current = conversation
    if (was === conversation) return
    // A tab panel fills in one render after it is chosen.
    const frame = requestAnimationFrame(() => {
      if (conversation) {
        heading.current?.focus()
        return
      }
      // Another tab was chosen: it has the focus already.
      if (document.activeElement !== document.body) return
      // Each row is there twice, for the table and for the phone list; one is hidden.
      const rows = root.current?.querySelectorAll<HTMLElement>(`[data-row="${CSS.escape(lastRow.current)}"]`) ?? []
      const row = [...rows].find((el) => el.offsetParent)
      ;(row ?? root.current?.querySelector<HTMLElement>('[role=tab][aria-selected=true]'))?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [conversation, heading])
  return { root, lastRow }
}
