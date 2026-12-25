import { useEffect, useRef, type ReactNode } from 'react'
import { useTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'

/** A calm default skyline for places without data (sign-in, empty gateways). */
const QUIET = [0.5, 0.42, 0.36, 0.44, 0.62, 0.74, 0.58, 0.4, 0.3, 0.26, 0.3, 0.42, 0.55, 0.46, 0.38, 0.5, 0.7, 0.86, 0.72, 0.55]

/** 4×4 ordered-dither thresholds: which dots appear first as the tone deepens. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const CELL = 6

function heightAt(data: number[], x: number) {
  const f = x * (data.length - 1)
  const i = Math.min(data.length - 2, Math.floor(f))
  const t = f - i
  const s = t * t * (3 - 2 * t)
  return data[i] * (1 - s) + data[i + 1] * s
}

/** The skyline stays low under the text on the left and gets its full height on the right. */
function envelope(x: number) {
  const t = Math.max(0, Math.min(1, (x - 0.25) / 0.4))
  return 0.3 + 0.7 * t * t * (3 - 2 * t)
}

function draw(canvas: HTMLCanvasElement, data: number[]) {
  const w = canvas.clientWidth
  const h = canvas.clientHeight
  const g = canvas.getContext('2d')
  if (!g || !w || !h) return
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  g.scale(dpr, dpr)
  const css = getComputedStyle(canvas)
  const cols = Math.ceil(w / CELL)
  const rows = Math.ceil(h / CELL)
  // Two layers: a mist behind, then the page colour, so the field dissolves
  // into the page instead of ending on a line.
  const layer = (color: string, base: number, gain: number, fade: number) => {
    g.fillStyle = color
    for (let c = 0; c < cols; c++) {
      const x = Math.min(1, (c + 0.5) / cols)
      // Square root: a single busy hour should not flatten the rest of the day.
      const top = h - (base + gain * Math.sqrt(heightAt(data, x)) * envelope(x)) * h
      for (let r = 0; r < rows; r++) {
        const depth = (r * CELL + CELL / 2 - top) / fade
        if (depth <= 0) continue
        const level = Math.min(1, depth)
        if (level < 1 && level * 16 <= BAYER[(r % 4) * 4 + (c % 4)]) continue
        const size = level >= 1 ? CELL + 0.5 : 2 + level * (CELL - 2.5)
        const pad = (CELL - Math.min(CELL, size)) / 2
        g.fillRect(c * CELL + pad, r * CELL + pad, size, size)
      }
    }
  }
  layer(css.getPropertyValue('--field-mist').trim(), 0.16, 0.84, h * 0.34)
  layer(css.getPropertyValue('--background').trim() || '#fff', 0.1, 0.34, h * 0.24)
}

/**
 * The blue field: the console's one saturated surface. Its lower edge is a
 * dithered skyline; pass `data` (any non-negative series, oldest first) to
 * draw it from real values, such as the requests of the last day.
 *
 * Text on the field is white; use `HalftoneField` once per page at most.
 */
export function HalftoneField({
  data,
  edge = 96,
  rise = edge + 24,
  className,
  children,
}: {
  data?: number[]
  /** Space below the content in px, where the edge dissolves into the page. */
  edge?: number
  /** Height the skyline may reach in px; it runs behind the content. */
  rise?: number
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { resolved } = useTheme()
  const max = data?.length ? Math.max(...data) : 0
  const key = data && data.length > 1 && max > 0 ? data.map((v) => (Math.max(0, v) / max).toFixed(3)).join() : ''
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const series = key ? key.split(',').map(Number) : QUIET
    // The theme class lands on <html> in the same commit; read tokens after it.
    const paint = () => draw(canvas, series)
    const frame = requestAnimationFrame(paint)
    const ro = new ResizeObserver(paint)
    ro.observe(canvas)
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
    }
  }, [key, resolved])
  return (
    <section
      className={cn('relative isolate overflow-hidden bg-[linear-gradient(to_bottom,var(--field-from),var(--field-to))] text-white', className)}
      style={{ paddingBottom: edge }}
    >
      <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 w-full" style={{ height: rise }} />
      {children}
    </section>
  )
}

/** Buttons for the blue field: a white pill for the main action, a translucent one beside it. */
export const fieldButton = {
  solid: 'bg-white text-stone-950 hover:bg-white/90 focus-visible:ring-white focus-visible:ring-offset-0',
  glass:
    'border border-white/25 bg-white/10 text-white hover:border-white/40 hover:bg-white/20 hover:text-white dark:hover:border-white/40 focus-visible:ring-white focus-visible:ring-offset-0',
}
