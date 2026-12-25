import { Ban, CircleHelp, CreditCard, Gauge, KeyRound, UserX, type LucideIcon, CircleSlash } from 'lucide-react'
import { StatusText } from '@/components/app/figure'
import { useI18n } from '@/lib/i18n'
import type { MessageKey } from '@/locales/en'
import { cn } from '@/lib/utils'

export const ERROR_TYPES: { id: string; label: MessageKey; hint: MessageKey; icon: LucideIcon }[] = [
  { id: 'quota', label: 'logs.err.quota', hint: 'logs.err.quotaHint', icon: Gauge },
  { id: 'overage', label: 'logs.err.overage', hint: 'logs.err.overageHint', icon: CreditCard },
  { id: 'suspended', label: 'logs.err.suspended', hint: 'logs.err.suspendedHint', icon: Ban },
  { id: 'auth', label: 'logs.err.auth', hint: 'logs.err.authHint', icon: KeyRound },
  { id: 'profile', label: 'logs.err.profile', hint: 'logs.err.profileHint', icon: UserX },
  { id: 'client_closed', label: 'logs.err.client_closed', hint: 'logs.cancelledHint', icon: CircleSlash },
  { id: 'unknown', label: 'logs.err.unknown', hint: 'logs.err.unknownHint', icon: CircleHelp },
]

export const ENDPOINT_LABEL: Record<string, MessageKey> = {
  claude: 'logs.ep.claude',
  openai: 'logs.ep.openai',
  responses: 'logs.ep.responses',
  count_tokens: 'logs.ep.count_tokens',
}

/** The words and tone for how a request ended. A known error type is more use than "Error". */
export function useStatusLabel(log: { status: string; errorType?: string }): { label: string; tone: 'success' | 'danger' | 'muted' } {
  const { t } = useI18n()
  if (log.status === 'success') return { label: t('logs.success'), tone: 'success' }
  if (log.status === 'cancelled') return { label: t('logs.cancelled'), tone: 'muted' }
  const meta = ERROR_TYPES.find((e) => e.id === log.errorType)
  return { label: meta && meta.id !== 'unknown' ? t(meta.label) : t('logs.error'), tone: 'danger' }
}

export function EndpointChip({ endpoint }: { endpoint: string }) {
  const { t } = useI18n()
  const key = ENDPOINT_LABEL[endpoint]
  return <span className="text-[13px] whitespace-nowrap text-muted-foreground">{key ? t(key) : endpoint || '–'}</span>
}

export function StatusBadge({ log }: { log: { status: string } }) {
  const { label, tone } = useStatusLabel({ status: log.status })
  return (
    <StatusText tone={tone} className={cn('text-[13px]', tone === 'danger' && 'text-destructive', tone === 'muted' && 'text-muted-foreground')}>
      {label}
    </StatusText>
  )
}

export function ErrorTypeBadge({ type }: { type: string }) {
  const { t } = useI18n()
  if (!type) return null
  const meta = ERROR_TYPES.find((e) => e.id === type) ?? ERROR_TYPES[ERROR_TYPES.length - 1]
  return (
    <span className="inline-flex items-center gap-2 text-sm font-medium">
      <meta.icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      {t(meta.label)}
    </span>
  )
}
