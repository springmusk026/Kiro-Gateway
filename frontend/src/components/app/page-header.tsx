import type { ReactNode } from 'react'

/*
 * The title of a page. Headings use the display face at medium weight with
 * tight tracking, and sit in the ink colour, so a page reads as a document
 * with one clear subject rather than a dashboard of equal-weight labels.
 */
export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-[28px] leading-[1.15] font-medium tracking-[-0.03em] text-foreground sm:text-[32px]">
          {title}
        </h1>
        {description && <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
