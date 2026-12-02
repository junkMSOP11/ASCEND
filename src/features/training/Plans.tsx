import { useState, type FormEvent } from 'react'
import { CalendarDays, ListPlus, Pencil, Play, Plus, Trash2, X } from 'lucide-react'
import clsx from 'clsx'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field } from '@/components/ui/Field'
import { Badge, Select, TextArea } from '@/components/ui/Inputs'
import { useToast } from '@/components/ui/Toast'
import { addPlanExercise, createPlan, deletePlan, removePlanExercise, updatePlan } from '@/lib/data/plans'
import { errMsg } from '@/lib/db'
import { WEEKDAY_LABELS } from '@/lib/date'
import { parseIntStrict } from '@/lib/format'
import { useUid } from '@/lib/hooks/useToday'
import type { Exercise, PlanExercise, WorkoutPlan } from '@/types/domain'

interface Props {
  plans: WorkoutPlan[]; items: PlanExercise[]; exercises: Exercise[]
  onChange: () => void; onStart: (planId: string) => void
}

function WeekdayPicker({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return (
    <div role="group" aria-label="Hari latihan" className="flex gap-1.5">
      {WEEKDAY_LABELS.map((l, i) => {
        const d = i + 1; const on = value.includes(d)
        return <button type="button" key={d} aria-pressed={on} onClick={() => onChange(on ? value.filter(x => x !== d) : [...value, d].sort())}
          className={clsx('min-h-[40px] flex-1 rounded-lg border text-xs font-semibold', on ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400' : 'border-line bg-raised text-muted')}>{l}</button>
      })}
    </div>
  )
}

function PlanForm({ initial, onSubmit, onCancel, submitLabel }: {
  initial?: WorkoutPlan; submitLabel: string; onCancel: () => void
  onSubmit: (v: { name: string; notes: string; weekdays: number[] }) => Promise<void>
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [days, setDays] = useState<number[]>(initial?.weekdays ?? [])
  const [err, setErr] = useState<string>()
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || name.trim().length > 80) { setErr('Nama plan 1–80 karakter.'); return }
    setErr(undefined); setBusy(true)
    try { await onSubmit({ name, notes, weekdays: days }) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-line bg-raised/50 p-4" noValidate>
      <Field label="Nama plan" value={name} onChange={e => setName(e.target.value)} error={err} maxLength={80} placeholder="Mis. Upper body A" />
      <div className="space-y-1.5"><span className="label block">Hari latihan (opsional)</span><WeekdayPicker value={days} onChange={setDays} /></div>
      <TextArea label="Catatan (opsional)" value={notes} onChange={e => setNotes(e.target.value)} maxLength={500} />
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onCancel}>Batal</Button><Button type="submit" loading={busy}>{submitLabel}</Button></div>
    </form>
  )
}

function AddExercise({ plan, items, exercises, onChange }: { plan: WorkoutPlan; items: PlanExercise[]; exercises: Exercise[]; onChange: () => void }) {
  const uid = useUid(); const toast = useToast()
  const used = new Set(items.map(i => i.exercise_id))
  const avail = exercises.filter(e => !e.is_archived && !used.has(e.id))
  const [exId, setExId] = useState(''); const [sets, setSets] = useState('3'); const [target, setTarget] = useState('')
  const [busy, setBusy] = useState(false)
  const ex = exercises.find(e => e.id === exId)

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!ex) { toast.error('Pilih exercise dulu.'); return }
    const s = parseIntStrict(sets); const t = parseIntStrict(target)
    if (s === undefined || (s != null && (s < 1 || s > 20))) { toast.error('Jumlah set 1–20.'); return }
    if (t === undefined || (t != null && (t < 1 || t > (ex.measure === 'reps' ? 500 : 7200)))) { toast.error(ex.measure === 'reps' ? 'Target repetisi 1–500.' : 'Target durasi 1–7200 detik.'); return }
    setBusy(true)
    try {
      await addPlanExercise(uid, plan.id, items.length, {
        exercise_id: ex.id, target_sets: s,
        target_reps: ex.measure === 'reps' ? t : null, target_duration_seconds: ex.measure === 'duration' ? t : null,
      })
      toast.success('Exercise ditambahkan ke plan.'); setExId(''); setTarget(''); onChange()
    } catch (err) { toast.error(errMsg(err)) } finally { setBusy(false) }
  }
  if (!avail.length) return null
  return (
    <form onSubmit={add} className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-[1fr_90px_130px_auto]" noValidate>
      <div className="col-span-2 md:col-span-1"><Select label="Tambah exercise" value={exId} onChange={e => setExId(e.target.value)}>
        <option value="">Pilih…</option>{avail.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</Select></div>
      <Field label="Set" inputMode="numeric" value={sets} onChange={e => setSets(e.target.value)} />
      <Field label={ex?.measure === 'duration' ? 'Target detik' : 'Target reps'} inputMode="numeric" value={target} onChange={e => setTarget(e.target.value)} />
      <Button type="submit" variant="secondary" loading={busy} className="self-end"><ListPlus size={16} aria-hidden />Tambah</Button>
    </form>
  )
}

export function Plans({ plans, items, exercises, onChange, onStart }: Props) {
  const uid = useUid(); const toast = useToast()
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [del, setDel] = useState<WorkoutPlan | null>(null)
  const [deleting, setDeleting] = useState(false)
  const exMap = new Map(exercises.map(e => [e.id, e]))

  async function doDelete() {
    if (!del) return
    setDeleting(true)
    try { await deletePlan(del.id); toast.success('Plan dihapus. Riwayat sesi tetap tersimpan.'); setDel(null); onChange() }
    catch (e) { toast.error(errMsg(e)) } finally { setDeleting(false) }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader icon={CalendarDays} title="Workout plan" action={
          <Button variant="secondary" onClick={() => setCreating(c => !c)} aria-expanded={creating}><Plus size={16} aria-hidden />Plan baru</Button>} />
        {creating && <PlanForm submitLabel="Buat plan" onCancel={() => setCreating(false)} onSubmit={async v => {
          try { await createPlan(uid, v); toast.success('Plan dibuat. Tambahkan exercise di bawah.'); setCreating(false); onChange() }
          catch (e) { toast.error(errMsg(e)) }
        }} />}
        {plans.length === 0 && !creating && <EmptyState icon={CalendarDays} title="Belum ada plan" hint="Buat plan untuk menyusun urutan exercise dan jadwal mingguanmu." />}
      </Card>

      {plans.map(p => {
        const its = items.filter(i => i.plan_id === p.id).sort((a, b) => a.position - b.position)
        return (
          <Card key={p.id}>
            {editing === p.id ? (
              <PlanForm initial={p} submitLabel="Simpan" onCancel={() => setEditing(null)} onSubmit={async v => {
                try { await updatePlan(p.id, v); toast.success('Plan diperbarui.'); setEditing(null); onChange() } catch (e) { toast.error(errMsg(e)) }
              }} />
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-2xl font-semibold">{p.name}</h3>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {p.weekdays.length ? p.weekdays.map(d => <Badge key={d} tone="good">{WEEKDAY_LABELS[d - 1]}</Badge>) : <Badge>Tanpa jadwal</Badge>}
                    </div>
                    {p.notes && <p className="mt-2 text-sm text-muted">{p.notes}</p>}
                  </div>
                  <div className="flex gap-1">
                    <Button onClick={() => onStart(p.id)} disabled={its.length === 0}><Play size={16} aria-hidden />Mulai sesi</Button>
                    <Button variant="ghost" onClick={() => setEditing(p.id)} aria-label={`Ubah ${p.name}`}><Pencil size={16} aria-hidden /></Button>
                    <Button variant="ghost" onClick={() => setDel(p)} aria-label={`Hapus ${p.name}`}><Trash2 size={16} aria-hidden /></Button>
                  </div>
                </div>
                {its.length === 0 ? <p className="mt-4 text-sm text-muted">Belum ada exercise di plan ini.</p> : (
                  <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
                    {its.map((it, idx) => {
                      const ex = exMap.get(it.exercise_id)
                      const target = it.target_reps ? `${it.target_reps} reps` : it.target_duration_seconds ? `${it.target_duration_seconds} detik` : 'bebas'
                      return (
                        <li key={it.id} className="flex items-center gap-3 px-4 py-3">
                          <span className="w-5 text-sm text-muted">{idx + 1}</span>
                          <span className="flex-1 font-medium">{ex?.name ?? 'Exercise'}</span>
                          <span className="text-sm text-muted">{it.target_sets ?? '—'} × {target}</span>
                          <button aria-label={`Hapus ${ex?.name ?? 'exercise'} dari plan`} className="text-muted hover:text-danger"
                            onClick={async () => { try { await removePlanExercise(it.id); onChange() } catch (e) { toast.error(errMsg(e)) } }}><X size={16} /></button>
                        </li>)
                    })}
                  </ul>)}
                <AddExercise plan={p} items={its} exercises={exercises} onChange={onChange} />
              </>)}
          </Card>)
      })}
      <ConfirmDialog open={!!del} danger title="Hapus plan?" confirmLabel="Hapus" loading={deleting}
        description={`Plan “${del?.name}” dihapus. Sesi latihan yang pernah dicatat tidak ikut terhapus.`} onConfirm={doDelete} onCancel={() => setDel(null)} />
    </div>
  )
}
