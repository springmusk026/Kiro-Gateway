import { Settings2, Terminal } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Tile } from '@/components/app/figure'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

// Beside the model picker: an icon on phones, with its name from sm up.
const ACTION = 'h-9 text-muted-foreground max-sm:w-9 max-sm:px-0!'

/** The settings beside the conversation, from lg up. The lower edge fades while there is more below it. */
export function SettingsTile({ children }: { children: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState(false)
  const measure = () => {
    const el = scroller.current
    if (el) setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 4)
  }
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    observer.observe(el.firstElementChild!)
    return () => observer.disconnect()
  }, [])
  return (
    <Tile className="hidden w-80 shrink-0 self-start overflow-hidden p-0 lg:flex lg:max-h-full">
      <div
        ref={scroller}
        onScroll={measure}
        className={cn('min-w-0 flex-1 overflow-y-auto p-5 [scrollbar-width:thin]', more && 'mask-b-from-[calc(100%-3rem)]')}
      >
        {children}
      </div>
    </Tile>
  )
}

/** The same settings below lg, opened from the composer. */
export function SettingsSheet({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className={cn(ACTION, 'lg:hidden')} aria-label={t('playground.settings')}>
          <Settings2 />
          <span className="max-sm:hidden">{t('playground.settings')}</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-[88%] gap-0 sm:max-w-sm" aria-describedby={undefined}>
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle>{t('playground.settings')}</SheetTitle>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
      </SheetContent>
    </Sheet>
  )
}

export function CurlButton({ onClick }: { onClick: () => void }) {
  const { t } = useI18n()
  return (
    <Button type="button" variant="ghost" size="sm" className={ACTION} onClick={onClick} aria-label={t('playground.copyCurl')}>
      <Terminal />
      <span className="max-sm:hidden">{t('playground.copyCurl')}</span>
    </Button>
  )
}
