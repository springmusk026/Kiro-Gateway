import { Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useI18n } from '@/lib/i18n'

/** A password field. With `onShow` it carries the button that reveals the text. */
export function PasswordInput({
  show,
  onShow,
  ...props
}: Omit<React.ComponentProps<typeof Input>, 'type' | 'className'> & { show: boolean; onShow?: (show: boolean) => void }) {
  const { t } = useI18n()
  return (
    <div className="relative">
      <Input {...props} type={show ? 'text' : 'password'} className="pr-11" />
      {onShow && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground"
          onClick={() => onShow(!show)}
          aria-label={show ? t('settings.hidePassword') : t('settings.showPassword')}
        >
          {show ? <EyeOff /> : <Eye />}
        </Button>
      )}
    </div>
  )
}
