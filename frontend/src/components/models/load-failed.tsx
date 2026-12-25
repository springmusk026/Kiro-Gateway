import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n'

/** In place of a form whose saved values could not be loaded. */
export function LoadFailed({ error, retry }: { error: Error | null; retry: () => void }) {
  const { t } = useI18n()
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
      <span className="text-destructive">{error?.message ?? t('common.error')}</span>
      <Button type="button" variant="outline" size="sm" onClick={retry}>
        {t('common.retry')}
      </Button>
    </div>
  )
}
