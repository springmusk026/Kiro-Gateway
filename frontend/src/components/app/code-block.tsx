import { CopyButton } from './copy-button'
import { cn } from '@/lib/utils'

export function CodeBlock({ code, title, className }: { code: string; /** File name or language shown in the block's header. */ title?: string; className?: string }) {
  return (
    <div className={cn('min-w-0 max-w-full overflow-hidden rounded-xl bg-stone-950 text-stone-100 dark:border dark:border-border', className)}>
      {/* The copy action has its own row, so it never covers a long line. */}
      <div className="flex h-10 items-center justify-between border-b border-white/10 pl-4 pr-1.5">
        <span className="truncate font-mono text-[11px] text-stone-400">{title ?? 'shell'}</span>
        <CopyButton value={code} className="text-stone-300 hover:bg-white/10 hover:text-white dark:hover:bg-white/10" />
      </div>
      <pre tabIndex={0} className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed">{code}</pre>
    </div>
  )
}

export function InlineCode({ value }: { value: string }) {
  return (
    <div className="flex items-center gap-1 rounded-lg bg-tile py-1 pl-3 pr-1">
      <code className="min-w-0 flex-1 truncate font-mono text-[13px]">{value}</code>
      <CopyButton value={value} />
    </div>
  )
}
