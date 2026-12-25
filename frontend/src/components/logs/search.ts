import { FAMILIES, type Family } from './audit-lib'
import { HISTORY_ENDPOINTS } from './history-bits'
import { ERROR_TYPES } from './log-meta'

export type LogsTab = 'conversations' | 'audit'

/** Search params of /logs. A value that is missing is the default: the Requests tab, no search, no filter. */
export interface LogsSearch {
  tab?: LogsTab
  /** Opens that conversation's timeline in the Conversations tab. */
  conversation?: string
  /** Search and filters of the requests. */
  q?: string
  status?: string
  model?: string
  account?: string
  apiKey?: string
  endpoint?: string
  errorType?: string
  /** Search of the conversations. */
  conversationQ?: string
  /** Search and kind of event of the audit log. */
  auditQ?: string
  kind?: Family
}

/** The router reads a value typed into the address bar as JSON, so `?q=529` arrives as a number. */
const text = (v: unknown) => (['string', 'number', 'boolean'].includes(typeof v) ? String(v).trim() || undefined : undefined)
const id = (v: unknown) => (text(v) === 'all' ? undefined : text(v))
const oneOf = <T extends string>(v: unknown, options: readonly T[]) => options.find((o) => o === v)

export function validateLogsSearch(s: Record<string, unknown>): LogsSearch {
  return {
    tab: oneOf(s.tab, ['conversations', 'audit']),
    conversation: text(s.conversation),
    q: text(s.q),
    status: oneOf(s.status, ['success', 'error', 'cancelled']),
    model: id(s.model),
    account: id(s.account),
    apiKey: id(s.apiKey),
    endpoint: oneOf(s.endpoint, HISTORY_ENDPOINTS),
    errorType: oneOf(s.errorType, ERROR_TYPES.map((e) => e.id)),
    conversationQ: text(s.conversationQ),
    auditQ: text(s.auditQ),
    kind: oneOf(s.kind, Object.keys(FAMILIES) as Family[]),
  }
}
