import { Plug } from 'lucide-react'
import { Card } from '@/components/ui/Card'

/** Ditampilkan bila env Supabase belum diisi atau salah. Tidak pernah menampilkan key. */
export function SetupNotice({ message }: { message: string }) {
  return (
    <Card role="alert" className="p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-warn/15 text-warn">
          <Plug size={18} aria-hidden />
        </span>
        <div>
          <h2 className="font-display text-2xl font-semibold">Supabase belum terhubung</h2>
          <p className="mt-2 text-sm text-muted">{message}</p>
          <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-sm text-muted">
            <li>Salin <code className="text-fg">.env.example</code> menjadi <code className="text-fg">.env.local</code>.</li>
            <li>Isi <code className="text-fg">VITE_SUPABASE_URL</code> dan <code className="text-fg">VITE_SUPABASE_ANON_KEY</code>.</li>
            <li>Jalankan ulang <code className="text-fg">npm run dev</code>.</li>
          </ol>
          <p className="mt-4 text-sm text-muted">Panduan lengkap ada di <strong className="text-fg">remidi.md</strong>.</p>
        </div>
      </div>
    </Card>
  )
}
