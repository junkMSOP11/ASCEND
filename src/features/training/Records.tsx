import { useMemo, useState } from 'react'
import { Trophy } from 'lucide-react'
import { ChartCard } from '@/components/charts/ChartCard'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Select } from '@/components/ui/Inputs'
import { formatSeconds, shortDate } from '@/lib/date'
import { fmt1 } from '@/lib/format'
import { computeRecords, progression, type SessionWithSets } from '@/lib/stats'
import type { Exercise } from '@/types/domain'

export function Records({ sessions, exercises }: { sessions: SessionWithSets[]; exercises: Exercise[] }) {
  const records = useMemo(() => computeRecords(sessions), [sessions])
  const rows = exercises.filter(e => records.has(e.id))
  const [sel, setSel] = useState('')
  const exId = sel || rows[0]?.id || ''
  const ex = exercises.find(e => e.id === exId)

  if (rows.length === 0) return <Card><EmptyState icon={Trophy} title="Belum ada rekor" hint="Rekor pribadi muncul otomatis setelah kamu mencatat sesi latihan." /></Card>

  const metric = ex?.measure === 'duration' ? 'duration' : 'reps'
  const pts = ex ? progression(sessions, ex.id, metric).map(p => ({ label: shortDate(p.date), value: p.value })) : []
  const loadPts = ex?.uses_load ? progression(sessions, ex.id, 'load').map(p => ({ label: shortDate(p.date), value: p.value })) : []

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader icon={Trophy} title="Personal records" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead className="text-left text-xs text-muted"><tr><th className="py-2 pr-3">Exercise</th><th className="py-2 pr-3">Repetisi terbanyak</th><th className="py-2 pr-3">Durasi terlama</th><th className="py-2">Beban terberat</th></tr></thead>
            <tbody>{rows.map(e => {
              const r = records.get(e.id)!
              return (
                <tr key={e.id} className="border-t border-line align-top">
                  <td className="py-3 pr-3 font-semibold">{e.name}</td>
                  <td className="py-3 pr-3">{r.bestReps ? <>{r.bestReps.value} reps<span className="block text-xs text-muted">{shortDate(r.bestReps.date)}</span></> : '—'}</td>
                  <td className="py-3 pr-3">{r.bestDuration ? <>{formatSeconds(r.bestDuration.value)}<span className="block text-xs text-muted">{shortDate(r.bestDuration.date)}</span></> : '—'}</td>
                  <td className="py-3">{r.bestLoad ? <>{fmt1(r.bestLoad.value)} kg<span className="block text-xs text-muted">{shortDate(r.bestLoad.date)}</span></> : '—'}</td>
                </tr>)
            })}</tbody>
          </table>
        </div>
      </Card>
      <Select label="Progres exercise" value={exId} onChange={e => setSel(e.target.value)}>{rows.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</Select>
      <ChartCard kind="line" title={`Progres ${ex?.name ?? ''}`} subtitle={metric === 'duration' ? 'Durasi terbaik per sesi' : 'Repetisi terbaik per sesi'}
        unit={metric === 'duration' ? 'detik' : 'reps'} data={pts} emptyHint="Catat exercise ini di beberapa sesi untuk melihat tren."
        footer={pts.length === 1 ? 'Baru satu titik data. Tren terlihat setelah beberapa sesi.' : undefined} />
      {loadPts.length > 0 && <ChartCard kind="line" title={`Beban ${ex?.name ?? ''}`} subtitle="Beban terberat per sesi" unit="kg" decimals={1} data={loadPts} emptyHint="" />}
      <p className="text-xs text-muted">Catatan: fokus pada tren jangka panjang dan teknik yang baik, bukan memaksa rekor setiap sesi.</p>
    </div>
  )
}
