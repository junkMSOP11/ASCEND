import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { RequireAuth } from '@/components/auth/RequireAuth'
import { ToastProvider } from '@/components/ui/Toast'
import { AuthProvider } from '@/lib/auth/AuthContext'
import Dashboard from '@/pages/Dashboard'
import Login from '@/pages/Login'
import Settings from '@/pages/Settings'
import Upcoming from '@/pages/Upcoming'

const later = [
  { path: 'training', title: 'Training', stage: 3, summary: 'Workout plan, exercise library, set, repetisi, beban, dan personal record.' },
  { path: 'nutrition', title: 'Nutrition', stage: 3, summary: 'Food diary sederhana tanpa target kalori yang dipaksakan.' },
  { path: 'recovery', title: 'Recovery', stage: 3, summary: 'Tidur, energi, kelelahan, dan hari istirahat.' },
  { path: 'habits', title: 'Habits', stage: 3, summary: 'Kebiasaan sehat bawaan dan buatan sendiri.' },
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
