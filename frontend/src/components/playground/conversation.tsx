import { ArrowDown, SquarePen } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n'
import { TurnView } from './turn-view'
import type { Turn } from './use-chat'

const nearEnd = (el: HTMLElement) => el.scrollHeight - el.scrollTop - el.clientHeight < 48

/** The messages, titled by the first question. Follows the reply as it arrives until the reader scrolls up. */
export function Conversation({ turns, busy, onRetry, onClear }: { turns: Turn[]; busy: boolean; onRetry: () => void; onClear: () => void }) {
  const { t } = useI18n()
  const question = turns.find((x) => x.role === 'user')?.content
  const scroller = useRef<HTMLDivElement>(null)
  const [following, setFollowing] = useState(true)
  const toEnd = () => {
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }

  // A new question always comes into view.
  useEffect(() => setFollowing(true), [turns.length])
  useLayoutEffect(() => {
    if (following) toEnd()
  }, [turns, following])

  // Sizes change without a scroll event: the window, the composer, an opened reasoning block.
  const isFollowing = useRef(following)
  isFollowing.current = following
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const observer = new ResizeObserver((entries) => {
      if (isFollowing.current && entries.some((e) => e.target === el)) toEnd()
      else if (nearEnd(el)) setFollowing(true)
    })
    observer.observe(el)
    observer.observe(el.firstElementChild!)
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <div className="mx-auto flex w-full max-w-[42rem] shrink-0 items-center gap-4 border-b border-border pb-3">
        <h1 className="min-w-0 flex-1 truncate text-[15px]">{question ?? t('playground.conversation')}</h1>
        <Button variant="outline" size="sm" className="shrink-0" onClick={onClear} disabled={busy}>
          <SquarePen />
          {t('playground.clear')}
        </Button>
      </div>
      <div className="relative mb-3 min-h-0 flex-1">
        <div
          ref={scroller}
          role="region"
          aria-label={t('playground.conversation')}
          tabIndex={0}
          onScroll={(e) => setFollowing(nearEnd(e.currentTarget))}
          className="h-full overflow-y-auto overscroll-contain focus-visible:outline-offset-[-2px]"
        >
          <div className="relative mx-auto max-w-[42rem] space-y-8 py-6">
            {turns.map((turn, i) => (
              <TurnView key={i} turn={turn} canRetry={!!question && i === turns.length - 1} onRetry={onRetry} />
            ))}
          </div>
        </div>
        {!following && (
          <Button
            variant="outline"
            size="icon"
            className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-card hover:bg-tile-strong"
            onClick={() => {
              setFollowing(true)
              // This button goes away, so the focus moves to what it scrolled.
              scroller.current?.focus({ preventScroll: true })
            }}
            aria-label={t('playground.latest')}
          >
            <ArrowDown />
          </Button>
        )}
      </div>
    </>
  )
}
