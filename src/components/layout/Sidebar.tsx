import { NavLink } from 'react-router-dom'
import clsx from 'clsx'
import { NAV_ITEMS } from '@/lib/nav'
import { Logo } from './Logo'

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-line bg-ink/80 px-4 py-6 backdrop-blur md:flex">
      <div className="px-2"><Logo /></div>
      <nav aria-label="Navigasi utama" className="mt-10 flex flex-1 flex-col gap-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'}
            className={({ isActive }) => clsx(
              'group flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-200',
              isActive ? 'bg-emerald-500/10 text-emerald-400 shadow-[inset_2px_0_0_#10B981]' : 'text-muted hover:bg-raised hover:text-fg',
            )}>
            <Icon size={18} aria-hidden />{label}
          </NavLink>
        ))}
      </nav>
      <p className="px-3 text-xs text-muted">Konsistensi mengalahkan intensitas.</p>
    </aside>
  )
}
