import { Plus } from 'lucide-react'
import { Tile } from '@/components/app/figure'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n'

/** What a first-time visitor sees: what an account is, what happens next, one action. */
export function FirstAccount({ onAdd }: { onAdd: () => void }) {
  const { t } = useI18n()
  const steps = [
    [t('accounts.empty.step1'), t('accounts.empty.step1Text')],
    [t('accounts.empty.step2'), t('accounts.empty.step2Text')],
    [t('accounts.empty.step3'), t('accounts.empty.step3Text')],
  ]
  return (
    <Tile className="grid gap-x-16 gap-y-10 px-6 py-10 sm:px-10 sm:py-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center">
      <div>
        <h2 className="max-w-md text-[26px] leading-[1.15] tracking-[-0.03em] text-balance sm:text-[32px]">{t('accounts.empty.title')}</h2>
        <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted-foreground">{t('accounts.empty.text')}</p>
        <Button className="mt-7" onClick={onAdd}>
          <Plus /> {t('accounts.add.button')}
        </Button>
      </div>
      <ol className="divide-y divide-border border-y border-border">
        {steps.map(([title, text], i) => (
          <li key={title} className="flex gap-5 py-4">
            <span aria-hidden className="w-4 shrink-0 font-display text-sm font-medium text-muted-foreground tabular">
              {i + 1}
            </span>
            <div>
              <p className="text-sm font-medium">{title}</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </Tile>
  )
}
