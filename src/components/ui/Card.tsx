import clsx from 'clsx'
import type { HTMLAttributes, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={clsx('card p-5', className)} />
}

export function CardHeader({ icon: Icon, title, action }: { icon?: LucideIcon; title: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        {Icon && <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-500/10 text-emerald-400"><Icon size={16} aria-hidden /></span>}
        <h2 className="label">{title}</h2>
      </div>
      {action}
    </div>
  )
}
