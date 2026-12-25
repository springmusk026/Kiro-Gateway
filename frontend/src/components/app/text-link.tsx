import { Link, type LinkProps } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** "Open analytics →": the low-key way onward from a panel. */
export function TextLink({ className, children, ...props }: Pick<LinkProps, 'to' | 'hash' | 'search'> & { className?: string; children: ReactNode }) {
  return (
    <Link {...props} className={cn('group inline-flex w-fit items-center gap-1.5 rounded-full text-sm font-medium text-primary', className)}>
      {children}
      <ArrowRight aria-hidden className="size-4 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
    </Link>
  )
}
