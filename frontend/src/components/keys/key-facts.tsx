import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { dateTime } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import { useAccounts } from '@/lib/queries.accounts'
import type { ApiKeyView } from '@/lib/types'
import { cn } from '@/lib/utils'
import { accountsLabel, mappedLabel } from './key-routing'

const SOON = 7 * 86400

export const isExpired = (k: ApiKeyView) => k.expired || (!!k.expiresAt && k.expiresAt <= Date.now() / 1000)

/**
 * The second line of a key: its hint, then whatever narrows it down, in counts.
 * One tooltip has the detail of all of them, and a click opens the form where
 * they are set (which is also how a touch screen gets to the detail).
 */
export function KeyFacts({ k, onOpen }: { k: ApiKeyView; onOpen: (from: HTMLElement) => void }) {
  const { t, lang } = useI18n()
  const accounts = useAccounts()
  const models = k.allowedModels ?? []
  const pinned = (k.accountIds ?? []).map((id) => {
    const a = accounts.data?.find((x) => x.id === id)
    return a?.nickname || a?.email || id
  })
  const mapped = Object.entries(k.modelMap ?? {}).map(([from, to]) => `${from} → ${to}`)
  const expired = isExpired(k)

  const facts: { text: string; className?: string }[] = [{ text: k.keyHint, className: 'font-mono' }]
  const detail = [t('keys.createdAgo', { when: dateTime(k.createdAt, lang) })]
  if (k.lastUsedAt) detail.push(t('keys.usedAgo', { when: dateTime(k.lastUsedAt, lang) }))
  if (k.expiresAt) {
    const when = dateTime(k.expiresAt, lang)
    detail.push(t(expired ? 'keysec.expiredHint' : 'keysec.badgeExpires', { date: when }))
    // An expired key already says so beside its name.
    if (!expired)
      facts.push({
        text: t('keysec.badgeExpires', { date: new Date(k.expiresAt * 1000).toLocaleDateString(lang) }),
        className: cn(k.expiresAt - Date.now() / 1000 < SOON && 'font-medium text-warning'),
      })
  }
  if (k.rpmLimit) facts.push({ text: t('keysec.badgeRpm', { n: k.rpmLimit }) })
  if (models.length) {
    facts.push({ text: models.length === 1 ? t('keys.oneModel') : t('keysec.badgeModels', { n: models.length }) })
    detail.push(t('keysec.badgeModelsHint', { list: models.join(', ') }))
  }
  if (pinned.length) {
    facts.push({ text: accountsLabel(pinned.length, t) })
    detail.push(t('keyroute.pinnedHint', { list: pinned.join(', ') }))
  }
  if (mapped.length) {
    facts.push({ text: mappedLabel(mapped.length, t) })
    detail.push(t('keyroute.mappedHint', { list: mapped.join(', ') }))
  }
  if (k.migrated) detail.push(t('keys.migratedHint'))

  return (
    <Tooltip>
      <TooltipTrigger
        type="button"
        onClick={(e) => onOpen(e.currentTarget)}
        className="mt-0.5 block max-w-full cursor-pointer overflow-hidden rounded-sm text-left text-xs leading-5 text-muted-foreground transition-colors duration-150 hover:text-foreground"
      >
        {/* Each separator leads its item, and the first one of a line hangs outside the clipped edge. */}
        <span className="-ml-3.5 flex flex-wrap">
          {facts.map((f) => (
            <span key={f.text} className="flex">
              <span aria-hidden className="w-3.5 text-center">
                ·
              </span>
              <span className={f.className}>{f.text}</span>{' '}
            </span>
          ))}
        </span>
      </TooltipTrigger>
      <TooltipContent side="bottom" align="start" className="max-w-sm space-y-1 text-left text-wrap break-words">
        {detail.map((d) => (
          <p key={d}>{d}</p>
        ))}
      </TooltipContent>
    </Tooltip>
  )
}
