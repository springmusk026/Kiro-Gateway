import { ArrowUp } from 'lucide-react'
import { TextLink } from '@/components/app/text-link'
import { useI18n } from '@/lib/i18n'

/** Above the composer before the first message. */
export function StartHeading({ noModels }: { noModels: boolean }) {
  const { t } = useI18n()
  return (
    <div className="mx-auto w-full max-w-[42rem]">
      <h1 className="font-display text-[28px] leading-[1.12] font-medium tracking-[-0.03em] text-balance sm:text-[34px]">{t('playground.emptyTitle')}</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{t(noModels ? 'playground.noModels' : 'playground.emptyText')}</p>
      {noModels && (
        <TextLink to="/models" className="mt-3">
          {t('playground.openModels')}
        </TextLink>
      )}
    </div>
  )
}

const SUGGESTIONS = ['playground.suggestion1', 'playground.suggestion2', 'playground.suggestion3'] as const

/** Ready-made questions under the composer; a click sends one. */
export function Suggestions({ onPick }: { onPick: (text: string) => void }) {
  const { t } = useI18n()
  return (
    <ul className="mx-auto w-full max-w-[42rem] divide-y divide-border px-4">
      {SUGGESTIONS.map((k) => (
        <li key={k}>
          <button
            type="button"
            onClick={() => onPick(t(k))}
            className="group flex w-full cursor-pointer items-center justify-between gap-4 rounded-sm py-3 text-left text-sm text-muted-foreground transition-colors duration-150 hover:text-foreground"
          >
            {t(k)}
            <ArrowUp aria-hidden className="size-4 shrink-0" />
          </button>
        </li>
      ))}
    </ul>
  )
}
