import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useCopy } from '@/hooks/use-copy'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export function CopyButton({
  value,
  className,
  label,
  name,
}: {
  value: string
  className?: string
  label?: string
  /** What is copied, for screen readers when several buttons sit in a list. */
  name?: string
}) {
  const { t } = useI18n()
  const copy = useCopy()
  const [done, setDone] = useState(false)
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size={label ? 'sm' : 'icon'}
          aria-label={label ? undefined : name ? `${t('common.copy')}: ${name}` : t('common.copy')}
          className={cn(!label && 'size-8', className)}
          onClick={async (e) => {
            e.stopPropagation()
            if (!(await copy(value))) return
            setDone(true)
            setTimeout(() => setDone(false), 1400)
          }}
        >
          {done ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
          {label}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{t('common.copy')}</TooltipContent>
    </Tooltip>
  )
}
