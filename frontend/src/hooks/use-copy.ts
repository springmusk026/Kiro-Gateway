import { useCallback } from 'react'
import { toast } from 'sonner'
import { copyToClipboard } from '@/lib/format'
import { useI18n } from '@/lib/i18n'

/** Copies text and says what happened. Resolves to whether it was copied. */
export function useCopy() {
  const { t } = useI18n()
  return useCallback(
    async (text: string, done?: string) => {
      const ok = await copyToClipboard(text)
      if (ok) toast.success(done ?? t('common.copied'))
      else toast.error(t('common.copyFailed'))
      return ok
    },
    [t],
  )
}
