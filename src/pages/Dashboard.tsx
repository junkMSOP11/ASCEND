import { CalendarDays, Dumbbell, Moon, Apple, Flame, Sparkles, History, Activity, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { greeting, longDate } from '@/lib/date'
import { useAuth } from '@/lib/auth/AuthContext'

/**
 * Stage 2 — sapaan memakai profiles.display_name dari database.
 * Widget data tetap menampilkan empty state jujur sampai Stage 3–4.
 * Tidak ada angka palsu.
 */
export default function Dashboard() {
  const { profile, user } = useAuth()
  const name = profile?.display_name || user?.email?.split('@')[0] || 'Atlet'
  const days = ['S', 'S', 'R', 'K', 'J', 'S', 'M'] // Sen..Min
  return (
    <>
      <PageHeader
        eyebrow={longDate()}
        title={`${greeting()}, ${name}`}
        subtitle="Ringkasan hari ini. Catat satu hal kecil — konsistensi dibangun dari situ."
        action={<Link to="/training"><Button><Plus size={16} aria-hidden />Mulai latihan</Button></Link>}
      />

      <div className="grid gap-4 md:grid-cols-6">
        <Card className="md:col-span-6">
          <CardHeader icon={Activity} title="Aktivitas hari ini" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { l: 'Latihan', i: Dumbbell }, { l: 'Tidur', i: Moon },
              { l: 'Makan tercatat', i: Apple }, { l: 'Kebiasaan', i: Flame },
            ].map(({ l, i: Icon }) => (
              <div key={l} className="rounded-xl border border-line bg-raised/60 p-4">
                <Icon size={16} className="text-emerald-400" aria-hidden />
                <p className="mt-3 font-display text-3xl font-semibold text-muted">—</p>
                <p className="label mt-1">{l}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="md:col-span-3">
          <CardHeader icon={CalendarDays} title="Jadwal latihan" />
          <EmptyState icon={Dumbbell} title="Belum ada jadwal" hint="Buat workout plan di Training untuk melihat jadwalmu di sini." />
        </Card>

        <Card className="md:col-span-3">
          <CardHeader icon={Moon} title="Status pemulihan" />
          <EmptyState icon={Moon} title="Belum ada catatan pemulihan" hint="Catat tidur dan energi untuk melihat status pemulihanmu." />
        </Card>

        <Card className="md:col-span-2">
          <CardHeader icon={Apple} title="Catatan nutrisi" />
          <EmptyState icon={Apple} title="Belum ada catatan makan" hint="Catat makan pertamamu hari ini." />
        </Card>

        <Card className="md:col-span-2">
          <CardHeader icon={Moon} title="Jam tidur" />
          <EmptyState icon={Moon} title="Belum ada data tidur" hint="Catat semalam kamu tidur berapa jam." />
        </Card>

        <Card className="md:col-span-2">
          <CardHeader icon={Flame} title="Konsistensi mingguan" />
          <div className="flex justify-between gap-1 pt-2" role="img" aria-label="Belum ada hari yang tercatat minggu ini">
            {days.map((d, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-2">
                <span className="h-10 w-full max-w-[34px] rounded-lg border border-line bg-raised" />
                <span className="text-xs text-muted">{d}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-sm text-muted">Belum ada aktivitas minggu ini.</p>
        </Card>

        <Card className="md:col-span-3">
          <CardHeader icon={Sparkles} title="Rekomendasi AI Coach" />
          <EmptyState icon={Sparkles} title="Belum ada rekomendasi aktif" hint="Ekspor laporan, minta saran ke AI eksternal, lalu impor di AI Coach."
            action={<Link to="/ai-coach"><Button variant="secondary">Buka AI Coach</Button></Link>} />
        </Card>

        <Card className="md:col-span-3">
          <CardHeader icon={History} title="Riwayat terbaru" />
          <EmptyState icon={History} title="Belum ada riwayat" hint="Aktivitas yang kamu catat akan muncul di sini." />
        </Card>
      </div>
    </>
  )
}
