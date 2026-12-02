import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { ToastProvider } from '@/components/ui/Toast'
import Dashboard from '@/pages/Dashboard'
import Upcoming from '@/pages/Upcoming'

const later = [
  { path: 'training', title: 'Training', stage: 3, summary: 'Workout plan, exercise library, set, repetisi, beban, dan personal record.' },
  { path: 'nutrition', title: 'Nutrition', stage: 3, summary: 'Food diary sederhana tanpa target kalori yang dipaksakan.' },
  { path: 'recovery', title: 'Recovery', stage: 3, summary: 'Tidur, energi, kelelahan, dan hari istirahat.' },
  { path: 'habits', title: 'Habits', stage: 3, summary: 'Kebiasaan sehat bawaan dan buatan sendiri.' },
  { path: 'analytics', title: 'Analytics', stage: 4, summary: 'Grafik dari data nyata dengan filter rentang waktu.' },
  { path: 'ai-coach', title: 'AI Coach', stage: 5, summary: 'Alur manual: unduh laporan, minta saran AI eksternal, impor rekomendasi.' },
  { path: 'data-center', title: 'Data Center', stage: 5, summary: 'Ekspor dan impor JSON/CSV dengan validasi dan deteksi duplikasi.' },
  { path: 'settings', title: 'Settings', stage: 2, summary: 'Profil, privasi, ekspor data, dan hapus akun.' },
]

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<Dashboard />} />
            {later.map(({ path, ...p }) => <Route key={path} path={path} element={<Upcoming {...p} />} />)}
            <Route path="*" element={<Upcoming title="Halaman tidak ditemukan" stage={1} summary="Gunakan navigasi untuk kembali." />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  )
}
