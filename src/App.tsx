import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { RequireAuth } from '@/components/auth/RequireAuth'
import { ToastProvider } from '@/components/ui/Toast'
import { AuthProvider } from '@/lib/auth/AuthContext'
import Dashboard from '@/pages/Dashboard'
import Habits from '@/pages/Habits'
import Nutrition from '@/pages/Nutrition'
import Recovery from '@/pages/Recovery'
import Training from '@/pages/Training'
import Login from '@/pages/Login'
import Settings from '@/pages/Settings'
import Upcoming from '@/pages/Upcoming'

const later = [
  { path: 'analytics', title: 'Analytics', stage: 4, summary: 'Grafik dari data nyata dengan filter rentang waktu.' },
  { path: 'ai-coach', title: 'AI Coach', stage: 5, summary: 'Alur manual: unduh laporan, minta saran AI eksternal, impor rekomendasi.' },
  { path: 'data-center', title: 'Data Center', stage: 5, summary: 'Ekspor dan impor JSON/CSV dengan validasi dan deteksi duplikasi.' },
]

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<RequireAuth />}>
              <Route element={<AppShell />}>
                <Route index element={<Dashboard />} />
                <Route path="training" element={<Training />} />
                <Route path="nutrition" element={<Nutrition />} />
                <Route path="recovery" element={<Recovery />} />
                <Route path="habits" element={<Habits />} />
                <Route path="settings" element={<Settings />} />
                {later.map(({ path, ...p }) => <Route key={path} path={path} element={<Upcoming {...p} />} />)}
                <Route path="*" element={<Upcoming title="Halaman tidak ditemukan" stage={1} summary="Gunakan navigasi untuk kembali." />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  )
}
