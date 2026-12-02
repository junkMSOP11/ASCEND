import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { BottomNav } from './BottomNav'
import { Logo } from './Logo'

export function AppShell() {
  return (
    <div className="min-h-screen">
      <Sidebar />
      <header className="sticky top-0 z-30 flex items-center border-b border-line bg-ink/85 px-4 py-3 backdrop-blur md:hidden">
        <Logo />
      </header>
      <main className="px-4 pb-28 pt-6 md:ml-64 md:px-10 md:pb-12 md:pt-10">
        <div className="mx-auto max-w-6xl"><Outlet /></div>
      </main>
      <BottomNav />
    </div>
  )
}
