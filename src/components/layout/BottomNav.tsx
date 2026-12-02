import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { MoreHorizontal, X } from 'lucide-react'
import clsx from 'clsx'
import { NAV_ITEMS } from '@/lib/nav'

export function BottomNav() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => setOpen(false), [pathname])

  const primary = NAV_ITEMS.filter(i => i.primary)
  const secondary = NAV_ITEMS.filter(i => !i.primary)
  const moreActive = secondary.some(i => pathname.startsWith(i.to))

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden" onClick={() => setOpen(false)}>
          <div role="dialog" aria-label="Menu lainnya" onClick={e => e.stopPropagation()}
            className="absolute inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom,0px))] animate-fade-up rounded-2xl border border-line bg-surface p-3">
            <div className="mb-1 flex items-center justify-between px-2 pt-1">
              <span className="label">Menu lainnya</span>
              <button onClick={() => setOpen(false)} aria-label="Tutup menu" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:text-fg"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {secondary.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to}
                  className={({ isActive }) => clsx('flex min-h-[48px] items-center gap-3 rounded-xl border px-3 text-sm font-medium',
                    isActive ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400' : 'border-line bg-raised text-fg')}>
                  <Icon size={18} aria-hidden />{label}
                </NavLink>
              ))}
            </div>
          </div>
        </div>
      )}
      <nav aria-label="Navigasi utama"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-ink/90 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur md:hidden">
        <ul className="mx-auto flex max-w-lg items-stretch justify-around px-1">
          {primary.map(({ to, label, icon: Icon }) => (
            <li key={to} className="flex-1">
              <NavLink to={to} end={to === '/'}
                className={({ isActive }) => clsx('flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                  isActive ? 'text-emerald-400' : 'text-muted')}>
                <Icon size={20} aria-hidden />{label}
              </NavLink>
            </li>
          ))}
          <li className="flex-1">
            <button onClick={() => setOpen(o => !o)} aria-expanded={open}
              className={clsx('flex min-h-[60px] w-full flex-col items-center justify-center gap-1 text-[11px] font-medium',
                moreActive || open ? 'text-emerald-400' : 'text-muted')}>
              <MoreHorizontal size={20} aria-hidden />Lainnya
            </button>
          </li>
        </ul>
      </nav>
    </>
  )
}
