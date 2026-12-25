import { ArrowUp, Square } from 'lucide-react'
import type { ReactNode, RefObject } from 'react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { FORMATS, PATHS, type Prefs } from './prefs'

/** The message field with the model and `actions` beside it. `large` is its size before the first message. */
export function Composer({
  inputRef,
  value,
  onChange,
  onSend,
  onStop,
  busy,
  large,
  prefs,
  models,
  onModel,
  actions,
}: {
  inputRef: RefObject<HTMLTextAreaElement | null>
  value: string
  onChange: (v: string) => void
  onSend: () => void
  onStop: () => void
  busy: boolean
  large: boolean
  prefs: Prefs
  models: string[]
  onModel: (v: string) => void
  actions: ReactNode
}) {
  const { t } = useI18n()
  // A model handed over from Request logs may no longer be in the catalog.
  const unlisted = !!prefs.model && models.length > 0 && !models.includes(prefs.model)
  const options = prefs.model && !models.includes(prefs.model) ? [prefs.model, ...models] : models
  const extras = [
    ...(prefs.thinking ? [prefs.effort === 'auto' ? t('playground.thinking') : `${t('playground.thinking')}: ${prefs.effort}`] : []),
    ...(prefs.system ? [t('playground.system')] : []),
  ]
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSend()
      }}
      className="mx-auto w-full max-w-[42rem] shrink-0"
    >
      <div className="rounded-2xl border border-input bg-card transition-[border-color,box-shadow] duration-150 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30">
        <Textarea
          ref={inputRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            // Enter also confirms an IME candidate; that must not send.
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              onSend()
            }
          }}
          rows={1}
          aria-label={t('playground.message')}
          placeholder={prefs.model ? t('playground.placeholder', { model: prefs.model }) : t('playground.message')}
          className={cn(
            'max-h-[min(12rem,30svh)] resize-none rounded-none border-0 bg-transparent px-4 pt-4 pb-1 [@media(max-height:30rem)]:min-h-0 [@media(max-height:30rem)]:pt-2.5 text-base leading-relaxed focus-visible:ring-0 md:text-[15px] dark:bg-transparent',
            large ? 'min-h-24' : 'min-h-12',
          )}
        />
        <div className="flex items-center gap-1.5 p-2">
          <Select value={prefs.model} onValueChange={onModel} disabled={!options.length}>
            <SelectTrigger
              size="pill"
              aria-label={t('playground.model')}
              className="min-w-0 !border-transparent bg-tile font-mono !font-normal hover:bg-tile-strong *:data-[slot=select-value]:block *:data-[slot=select-value]:truncate dark:bg-tile-strong"
            >
              <SelectValue placeholder="–" />
            </SelectTrigger>
            <SelectContent position="popper" align="start" className="max-h-80">
              {options.map((m) => (
                <SelectItem key={m} value={m} className="font-mono text-[13px]">
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {actions}
          {busy ? (
            <Button key="stop" type="button" variant="outline" size="sm" className="ml-auto h-9" onClick={onStop}>
              <Square className="size-3 fill-current" />
              {t('playground.stop')}
            </Button>
          ) : (
            <Button key="send" type="submit" size="icon" className="ml-auto" disabled={!value.trim() || !prefs.model} aria-label={t('playground.send')}>
              <ArrowUp />
            </Button>
          )}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap justify-between gap-x-6 gap-y-1 px-4 text-xs text-muted-foreground [@media(max-height:30rem)]:hidden">
        {unlisted && <p className="w-full text-warning wrap-anywhere">{t('playground.modelOff', { model: prefs.model })}</p>}
        <p className="hidden pointer-fine:block">{t('playground.sendHint')}</p>
        {/* Below lg the settings are in a sheet, so what they add to the request is written out here. */}
        <p className="lg:hidden">
          {t('playground.formatName', { name: FORMATS[prefs.protocol] })} · <span className="font-mono">{PATHS[prefs.protocol]}</span>
          {extras.map((x) => ` · ${x}`)}
        </p>
      </div>
    </form>
  )
}
