import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { RequireAuth } from '@/components/auth/RequireAuth'
import { ListSkeleton } from '@/components/ui/Inputs'
import { ToastProvider } from '@/components/ui/Toast'
import { AuthProvider } from '@/lib/auth/AuthContext'
import Dashboard from '@/pages/Dashboard'
import Login from '@/pages/Login'
import NotFound from '@/pages/NotFound'

// Halaman berat (grafik, impor/ekspor) dimuat saat dibutuhkan agar bundel awal tetap kecil.
const Training = lazy(() => import('@/pages/Training'))
const Nutrition = lazy(() => import('@/pages/Nutrition'))
const Recovery = lazy(() => import('@/pages/Recovery'))
const Habits = lazy(() => import('@/pages/Habits'))
const Analytics = lazy(() => import('@/pages/Analytics'))
const AICoach = lazy(() => import('@/pages/AICoach'))
const DataCenter = lazy(() => import('@/pages/DataCenter'))
const Settings = lazy(() => import('@/pages/Settings'))

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<div className="p-6"><ListSkeleton /></div>}>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route element={<RequireAuth />}>
                <Route element={<AppShell />}>
                  <Route index element={<Dashboard />} />
                  <Route path="training" element={<Training />} />
                  <Route path="nutrition" element={<Nutrition />} />
                  <Route path="recovery" element={<Recovery />} />
                  <Route path="habits" element={<Habits />} />
                  <Route path="analytics" element={<Analytics />} />
                  <Route path="ai-coach" element={<AICoach />} />
                  <Route path="data-center" element={<DataCenter />} />
                  <Route path="settings" element={<Settings />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  )
}
