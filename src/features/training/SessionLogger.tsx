import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Copy, Plus, Save, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Field } from '@/components/ui/Field'
import { Select, TextArea } from '@/components/ui/Inputs'
import { useToast } from '@/components/ui/Toast'
import { createSession } from '@/lib/data/sessions'
import { errMsg } from '@/lib/db'
import { formatSeconds } from '@/lib/date'
import { nz, parseIntStrict, parseNum } from '@/lib/format'
import { useToday, useUid } from '@/lib/hooks/useToday'
import type { PersonalRecord } from '@/lib/stats'
import type { Exercise, PlanExercise, WorkoutPlan } from '@/types/domain'

interface SetRow { value: string; load: string; difficulty: string }
interface Block { exerciseId: string; sets: SetRow[] }

interface Props {
  exercises: Exercise[]; plans: WorkoutPlan[]; items: PlanExercise[]
  records: Map<string, PersonalRecord>
  presetPlanId: string | null
  onSaved: () => void
}

const emptySet = (): SetRow => ({ value: '', load: '', difficulty: '' })

export function SessionLogger({ exercises, plans, items, records, presetPlanId, onSaved }: Props) {
  const uid = useUid(); const today = useToday(); const toast = useToast()
  const [date, setDate] = useState(today)
  const [planId, setPlanId] = useState('')
  const [duration, setDuration] = useState('')
  const [notes, setNotes] = useState('')
  const [blocks, setBlocks] = useState<Block[]>([])
  const [adding, setAdding] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const exMap = useMemo(() => new Map(exercises.map(e => [e.id, e])), [exercises])

  function loadPlan(id: string) {
    setPlanId(id)
    if (!id) return
    const its = items.filter(i => i.plan_id === id).sort((a, b) => a.position - b.position)
    setBlocks(its.map(it => {
      const ex = exMap.get(it.exercise_id)
      const v = ex?.measure === 'duration' ? it.target_duration_seconds : it.target_reps
      return { exerciseId: it.exercise_id, sets: Array.from({ length: it.target_sets ?? 1 }, () => ({ ...emptySet(), value: v ? String(v) : '' })) }
    }))
    setErrors({})
  }
  useEffect(() => { if (presetPlanId) loadPlan(presetPlanId) /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [presetPlanId])

  const usedIds = new Set(blocks.map(b => b.exerciseId))
  const available = exercises.filter(e => !e.is_archived && !usedIds.has(e.id))

  const setRow = (bi: number, si: number, patch: Partial<SetRow>) =>
    setBlocks(bs => bs.map((b, i) => i !== bi ? b : { ...b, sets: b.sets.map((s, j) => j === si ? { ...s, ...patch } : s) }))

  function validate() {
    const errs: Record<string, string> = {}
    let total = 0
    blocks.forEach((b, bi) => {
      const ex = exMap.get(b.exerciseId)
      b.sets.forEach((s, si) => {
        const key = `${bi}-${si}`
        const v = parseIntStrict(s.value)
        const max = ex?.measure === 'duration' ? 7200 : 1000
        if (v == null) { errs[key] = 'Isi nilainya atau hapus set ini'; return }
        if (v === undefined || v < 0 || v > max) { errs[key] = ex?.measure === 'duration' ? 'Durasi 0–7200 detik' : 'Repetisi 0–1000'; return }
        const l = parseNum(s.load)
        if (l === undefined || (l != null && (l < 0 || l > 1000))) { errs[key] = 'Beban 0–1000 kg'; return }
        const d = parseIntStrict(s.difficulty)
        if (d === undefined || (d != null && (d < 1 || d > 10))) { errs[key] = 'Kesulitan 1–10'; return }
        total++
      })
    })
    const dur = parseIntStrict(duration)
    if (dur === undefined || (dur != null && (dur < 1 || dur > 600))) errs.duration = 'Durasi 1–600 menit'
    if (!date) errs.date = 'Tanggal wajib diisi'
    if (blocks.length === 0) errs.blocks = 'Tambahkan minimal satu exercise.'
    else if (total === 0 && Object.keys(errs).length === 0) errs.blocks = 'Isi minimal satu set.'
    return errs
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const errs = validate(); setErrors(errs)
    if (Object.keys(errs).length) { toast.error(errs.blocks ?? 'Periksa isian yang bertanda merah.'); return }
    setSaving(true)
    try {
      const sets = blocks.flatMap(b => {
        const ex = exMap.get(b.exerciseId)
        return b.sets.map((s, i) => ({
          exercise_id: b.exerciseId, set_number: i + 1,
          reps: ex?.measure === 'reps' ? (parseIntStrict(s.value) as number) : null,
          duration_seconds: ex?.measure === 'duration' ? (parseIntStrict(s.value) as number) : null,
          load_kg: ex?.uses_load ? (parseNum(s.load) ?? null) : null,
          difficulty: parseIntStrict(s.difficulty) ?? null,
        }))
      })
      await createSession(uid, { performed_on: date, plan_id: planId || null, duration_minutes: parseIntStrict(duration) ?? null, notes: nz(notes), sets })
      toast.success('Sesi latihan tersimpan.')
      setBlocks([]); setPlanId(''); setDuration(''); setNotes(''); setErrors({}); onSaved()
    } catch (err) { toast.error(errMsg(err)) } finally { setSaving(false) }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <Card>
        <CardHeader icon={Save} title="Catat sesi latihan" />
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Tanggal" type="date" value={date} max={today} onChange={e => setDate(e.target.value)} error={errors.date} />
          <Select label="Dari plan (opsional)" value={planId} onChange={e => loadPlan(e.target.value)}>
            <option value="">Tanpa plan</option>{plans.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
          <Field label="Durasi total (menit)" inputMode="numeric" value={duration} onChange={e => setDuration(e.target.value)} error={errors.duration} placeholder="Opsional" />
        </div>
      </Card>

      {blocks.map((b, bi) => {
        const ex = exMap.get(b.exerciseId); if (!ex) return null
        const pr = records.get(ex.id)
        const hint = ex.measure === 'duration' ? (pr?.bestDuration ? `Rekor: ${formatSeconds(pr.bestDuration.value)}` : null) : (pr?.bestReps ? `Rekor: ${pr.bestReps.value} reps` : null)
        return (
          <Card key={b.exerciseId}>
            <div className="mb-3 flex items-start justify-between gap-3">
              <div><h3 className="font-display text-2xl font-semibold">{ex.name}</h3>{hint && <p className="text-xs text-muted">{hint}</p>}</div>
              <button type="button" aria-label={`Hapus ${ex.name} dari sesi`} className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:text-danger"
                onClick={() => setBlocks(bs => bs.filter((_, i) => i !== bi))}><X size={18} /></button>
            </div>
            <div className="space-y-2">
              {b.sets.map((s, si) => {
                const err = errors[`${bi}-${si}`]
                return (
                  <div key={si}>
                    <div className="grid grid-cols-[28px_1fr_1fr_72px_auto] items-end gap-2">
                      <span className="pb-3 text-sm text-muted">{si + 1}</span>
                      <Field label={ex.measure === 'duration' ? 'Detik' : 'Reps'} inputMode="numeric" value={s.value} onChange={e => setRow(bi, si, { value: e.target.value })} error={err ? ' ' : undefined} />
                      {ex.uses_load ? <Field label="Beban kg" inputMode="decimal" value={s.load} onChange={e => setRow(bi, si, { load: e.target.value })} /> : <div />}
                      <Field label="RPE" inputMode="numeric" value={s.difficulty} placeholder="1–10" onChange={e => setRow(bi, si, { difficulty: e.target.value })} />
                      <button type="button" aria-label={`Hapus set ${si + 1}`} disabled={b.sets.length === 1} className="mb-1 grid h-10 w-10 place-items-center rounded-lg text-muted hover:text-danger disabled:opacity-30"
                        onClick={() => setBlocks(bs => bs.map((x, i) => i !== bi ? x : { ...x, sets: x.sets.filter((_, j) => j !== si) }))}><Trash2 size={16} /></button>
                    </div>
                    {err && <p className="ml-9 mt-1 text-xs text-danger">{err}</p>}
                  </div>)
              })}
            </div>
            <div className="mt-3 flex gap-2">
              <Button type="button" variant="ghost" onClick={() => setBlocks(bs => bs.map((x, i) => i !== bi ? x : { ...x, sets: [...x.sets, emptySet()] }))}><Plus size={16} aria-hidden />Set</Button>
              <Button type="button" variant="ghost" disabled={b.sets.length === 0}
                onClick={() => setBlocks(bs => bs.map((x, i) => i !== bi ? x : { ...x, sets: [...x.sets, { ...x.sets[x.sets.length - 1] }] }))}><Copy size={16} aria-hidden />Salin set terakhir</Button>
            </div>
            <p className="mt-2 text-xs text-muted">RPE = tingkat kesulitan yang dirasakan (1 sangat ringan, 10 maksimal).</p>
          </Card>)
      })}

      <Card>
        <div className="grid gap-3 md:grid-cols-[1fr_auto]">
          <Select label="Tambah exercise" value={adding} onChange={e => {
            const id = e.target.value; if (!id) return
            setBlocks(bs => [...bs, { exerciseId: id, sets: [emptySet()] }]); setAdding('')
          }} error={errors.blocks}>
            <option value="">Pilih exercise…</option>{available.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
          </Select>
        </div>
        <div className="mt-4"><TextArea label="Catatan sesi (opsional)" value={notes} maxLength={1000} onChange={e => setNotes(e.target.value)} /></div>
        <div className="mt-4 flex justify-end"><Button type="submit" loading={saving}><Save size={16} aria-hidden />Simpan sesi</Button></div>
      </Card>
    </form>
  )
}
