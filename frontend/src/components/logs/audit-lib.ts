import { Activity, KeyRound, LogIn, Settings2, Trash2, Users, type LucideIcon } from 'lucide-react'
import type { AuditEvent } from '@/lib/types'
import type { MessageKey } from '@/locales/en'
import type { RecordLabels } from './hooks'

export type Family = 'security' | 'account' | 'key' | 'settings' | 'maintenance' | 'other'

export const FAMILIES: Record<Family, { icon: LucideIcon; label: MessageKey }> = {
  security: { icon: LogIn, label: 'logs.audit.famSecurity' },
  account: { icon: Users, label: 'logs.audit.famAccount' },
  key: { icon: KeyRound, label: 'logs.audit.famKey' },
  settings: { icon: Settings2, label: 'logs.audit.famSettings' },
  maintenance: { icon: Trash2, label: 'logs.audit.famMaintenance' },
  other: { icon: Activity, label: 'logs.audit.famOther' },
}

/** Every verb has a sentence for a change that was made (`do`) and for one that was refused (`try`). */
type Verb = MessageKey extends infer K ? (K extends `logs.audit.do.${infer V}` ? V : never) : never

export const FAILED_LOGIN = 'login.failed'
export const httpStatus = (e: AuditEvent) => Number(e.detail?.status ?? 0)

/*
 * The gateway records the method and path of every change. Each rule turns one
 * of them into a sentence; the first match wins. A capture group is the id of
 * the account or key it was done to.
 */
const RULES: [RegExp, Family, Verb][] = [
  [/^(?:session\.create|login\.(?:success|failed))$/, 'security', 'signIn'],
  [/^session\.delete$/, 'security', 'signOut'],

  [/^(?:POST \/accounts|account\.add|POST \/auth\/(?:credentials|sso-token))$/, 'account', 'accountAdd'],
  [/^POST \/accounts\/batch$/, 'account', 'accountBatch'],
  [/^POST \/accounts\/models\/refresh$/, 'account', 'modelsRefresh'],
  [/^POST \/accounts\/([^/]+)\/models\/refresh$/, 'account', 'accountModels'],
  [/^POST \/accounts\/([^/]+)\/refresh$/, 'account', 'accountRefresh'],
  [/^POST \/accounts\/([^/]+)\/test$/, 'account', 'accountTest'],
  [/^POST \/accounts\/([^/]+)\/overage$/, 'account', 'accountOverage'],
  [/^PUT \/accounts\/([^/]+)$/, 'account', 'accountUpdate'],
  [/^DELETE \/accounts\/([^/]+)$/, 'account', 'accountDelete'],
  [/^POST \/auth\/[^/]+\/start$/, 'account', 'authStart'],
  [/^POST \/auth\/[^/]+\/cancel$/, 'account', 'authCancel'],
  [/^POST \/auth\//, 'account', 'authStep'],

  [/^(?:POST \/api-keys|apikey\.create)$/, 'key', 'keyCreate'],
  [/^POST \/api-keys\/([^/]+)\/reset-usage$/, 'key', 'keyReset'],
  [/^PUT \/api-keys\/([^/]+)$/, 'key', 'keyUpdate'],
  [/^DELETE \/api-keys\/([^/]+)$/, 'key', 'keyDelete'],

  [/^(?:POST \/settings|settings\.update)$/, 'settings', 'settings'],
  [/^POST \/thinking$/, 'settings', 'thinking'],
  [/^POST \/model-mappings$/, 'settings', 'aliases'],
  [/^POST \/model-fallbacks$/, 'settings', 'fallbacks'],
  [/^POST \/models\/toggle$/, 'settings', 'modelToggle'],
  [/^POST \/endpoint$/, 'settings', 'endpoint'],
  [/^POST \/proxy$/, 'settings', 'proxy'],
  [/^POST \/prompt-filter$/, 'settings', 'promptFilter'],
  [/^POST \/logging$/, 'settings', 'logging'],
  [/^POST \/budgets$/, 'settings', 'budgets'],
  [/^POST \/budgets\/test-webhook$/, 'settings', 'testWebhook'],

  [/^DELETE \/logs$/, 'maintenance', 'clearLogs'],
  [/^POST \/stats\/reset$/, 'maintenance', 'resetStats'],
  [/^POST \/export$/, 'maintenance', 'export'],
  [/^POST \/storage\/migration$/, 'maintenance', 'migration'],
]

export function describe(e: AuditEvent): { family: Family; key: MessageKey; id?: string } {
  const form = e.action === FAILED_LOGIN || httpStatus(e) >= 400 ? 'try' : 'do'
  for (const [re, family, verb] of RULES) {
    const m = e.action.match(re)
    if (m) return { family, key: `logs.audit.${form}.${verb}`, id: m[1] }
  }
  return { family: 'other', key: `logs.audit.${form}.other` }
}

/** The name of what an event was done to; '' when the sentence already says it. */
export function subject(e: AuditEvent, d: { family: Family; id?: string }, labels: RecordLabels): string {
  if (e.target) return e.target.includes('@') ? labels.email(e.target) : e.target
  if (!d.id) return ''
  return d.family === 'key' ? labels.apiKey(d.id) : labels.account({ accountId: d.id })
}
