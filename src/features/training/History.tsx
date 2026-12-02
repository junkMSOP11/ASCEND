import { useState } from 'react'
import { ChevronDown, History as HistoryIcon, Trash2 } from 'lucide-react'
import clsx from 'clsx'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Badge } from '@/components/ui/Inputs'
import { useToast } from '@/components/ui/Toast'
import { deleteSession } from '@/lib/data/sessions'
import { errMsg } from '@/lib/db'
import { formatSeconds, fullDate } from '@/lib/date'
import { fmt1 } from '@/lib/format'
import { sessionVolume, type SessionWithSets } from '@/lib/stats'
import type { Exercise, WorkoutPlan } from '@/types/domain'

export function History({ sessions, exercises, plans, onChange }: { sessions: SessionWithSets[]; exercises: Exercise[]; plans: WorkoutPlan[]; onChange: () => void }) {
  const toast = useToast()
  const [open, setOpen] = useState<string | null>(null)
  const [limit, setLimit] = useState(15)
  const [del, setDel] = useState<SessionWithSets | null>(null)
  const [busy, setBusy] = useState(false)
  const exMap = new Map(exercises.map(e => [e.id, e]))
  const planMap = new Map(plans.map(p => [p.id, p.name]))

  if (sessions.length === 0) return <Card><EmptyState icon={HistoryIcon} title="Belum ada riwayat latihan" hint="Catat sesi pertamamu di tab Catat sesi." /></Card>

  return (
    <div className="space-y-3">
      {sessions.slice(0, limit).map(s => {
        const vol = sessionVolume(s.sets); const isOpen = open === s.id
        const groups = new Map<string, typeof s.sets>()
        s.sets.forEach(x => groups.set(x.exercise_id, [...(groups.get(x.exercise_id) ?? []), x]))
        return (
          <Card key={s.id} className="p-0">
            <button className="flex w-full items-center gap-3 p-5 text-left" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : s.id)}>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{fullDate(s.performed_on)}</p>
                <p className="mt-1 text-sm text-muted">
                  {s.plan_id ? planMap.get(s.plan_id) ?? 'Plan dihapus' : 'Tanpa plan'} · {groups.size} exercise · {s.sets.length} set
                  {s.duration_minutes ? ` · ${s.duration_minutes} menit` : ''}
                </p>
              </div>
              <div className="hidden gap-1.5 sm:flex">{vol.reps > 0 && <Badge>{vol.reps} reps</Badge>}{vol.tonnage > 0 && <Badge>{Math.round(vol.tonnage)} kg tonase</Badge>}</div>
              <ChevronDown size={18} className={clsx('shrink-0 text-muted transition-transform', isOpen && 'rotate-180')} aria-hidden />
            </button>
            {isOpen && (
              <div className="border-t border-line p-5">
                {[...groups.entries()].map(([exId, sets]) => (
                  <div key={exId} className="mb-4 last:mb-0">
                    <p className="font-semibold">{exMap.get(exId)?.name ?? 'Exercise'}</p>
                    <ul className="mt-1 space-y-1 text-sm text-muted">
                      {sets.map(x => (
                        <li key={x.id}>Set {x.set_number}: {x.reps != null ? `${x.reps} reps` : formatSeconds(x.duration_seconds ?? 0)}
                          {x.load_kg ? ` · ${fmt1(Number(x.load_kg))} kg` : ''}{x.difficulty ? ` · RPE ${x.difficulty}` : ''}</li>))}
                    </ul>
                  </div>))}
                {s.notes && <p className="mt-3 rounded-lg bg-raised p-3 text-sm">{s.notes}</p>}
                <div className="mt-4 flex justify-end"><Button variant="danger" onClick={() => setDel(s)}><Trash2 size={16} aria-hidden />Hapus sesi</Button></div>
              </div>)}
          </Card>)
      })}
      {sessions.length > limit && <div className="flex justify-center"><Button variant="secondary" onClick={() => setLimit(l => l + 15)}>Tampilkan lebih banyak</Button></div>}
      <ConfirmDialog open={!!del} danger title="Hapus sesi latihan?" confirmLabel="Hapus" loading={busy}
        description={del ? `Sesi ${fullDate(del.performed_on)} beserta ${del.sets.length} set akan dihapus permanen.` : undefined}
        onCancel={() => setDel(null)}
        onConfirm={async () => {
          if (!del) return; setBusy(true)
          try { await deleteSession(del.id); toast.success('Sesi dihapus.'); setDel(null); onChange() } catch (e) { toast.error(errMsg(e)) } finally { setBusy(false) }
        }} />
    </div>
  )
}
