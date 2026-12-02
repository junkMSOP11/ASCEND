import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/lib/auth/AuthContext'
import { supabaseConfigError } from '@/lib/supabase'
import { Skeleton } from '@/components/ui/Skeleton'
import { SetupNotice } from './SetupNotice'

/** Melindungi seluruh route aplikasi. Tamu diarahkan ke /login. */
export function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (supabaseConfigError) {
    return (
      <main className="grid min-h-screen place-items-center px-4">
        <div className="w-full max-w-md"><SetupNotice message={supabaseConfigError} /></div>
      </main>
    )
  }
  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center px-4" aria-busy="true" aria-label="Memuat sesi">
        <div className="w-full max-w-sm space-y-3"><Skeleton className="h-10" /><Skeleton className="h-40" /></div>
      </main>
    )
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}
