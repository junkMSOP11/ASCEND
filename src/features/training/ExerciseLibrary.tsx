import { useMemo, useState, type FormEvent } from 'react'
import { Archive, ArchiveRestore, Dumbbell, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field } from '@/components/ui/Field'
import { Badge, Select, TextArea } from '@/components/ui/Inputs'
import { useToast } from '@/components/ui/Toast'
import { createExercise, deleteExercise, setExerciseArchived } from '@/lib/data/exercises'
import { errMsg } from '@/lib/db'
import { useUid } from '@/lib/hooks/useToday'
import type { Exercise, ExerciseCategory, ExerciseMeasure } from '@/types/domain'

export const CATEGORY_LABEL: Record<ExerciseCategory, string> = {
  push: 'Push', pull: 'Pull', legs: 'Legs', core: 'Core', mobility: 'Mobilitas', conditioning: 'Conditioning',
}

export function ExerciseLibrary({ exercises, onChange }: { exercises: Exercise[]; onChange: () => void }) {
  const uid = useUid()
  const toast = useToast()
  const [filter, setFilter] = useState<ExerciseCategory | 'all'>('all')
  const [showArchived, setShowArchived] = useState(false)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ name: '', category: 'push' as ExerciseCategory, measure: 'reps' as ExerciseMeasure, uses_load: false, description: '' })
  const [nameErr, setNameErr] = useState<string>()
  const [toDelete, setToDelete] = useState<Exercise | null>(null)
  const [deleting, setDeleting] = useState(false)

  const list = useMemo(() => exercises.filter(e =>
    (filter === 'all' || e.category === filter) && (showArchived || !e.is_archived)), [exercises, filter, showArchived])

  async function onAdd(e: FormEvent) {
    e.preventDefault()
    const name = form.name.trim()
    if (!name || name.length > 80) { setNameErr('Nama exercise 1–80 karakter.'); return }
    if (exercises.some(x => x.name.toLowerCase() === name.toLowerCase())) { setNameErr('Exercise dengan nama ini sudah ada.'); return }
    setNameErr(undefined); setSaving(true)
    try {
      await createExercise(uid, { ...form, name, description: form.description.trim() || null })
      toast.success('Exercise ditambahkan.')
      setForm({ name: '', category: 'push', measure: 'reps', uses_load: false, description: '' })
      setOpen(false); onChange()
    } catch (err) { toast.error(errMsg(err)) } finally { setSaving(false) }
  }

  async function toggleArchive(ex: Exercise) {
    try {
      await setExerciseArchived(ex.id, !ex.is_archived)
      toast.success(ex.is_archived ? 'Exercise dipulihkan.' : 'Exercise diarsipkan.')
      onChange()
    } catch (err) { toast.error(errMsg(err)) }
  }

  async function confirmDelete() {
    if (!toDelete) return
    setDeleting(true)
    try {
      await deleteExercise(toDelete.id)
      toast.success('Exercise dihapus.'); setToDelete(null); onChange()
    } catch (err) {
      const code = (err as { code?: string }).code
      toast.error(code === '23503' ? 'Exercise ini sudah dipakai di riwayat atau plan. Arsipkan saja agar riwayat tetap utuh.' : errMsg(err))
      setToDelete(null)
    } finally { setDeleting(false) }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader icon={Dumbbell} title="Exercise library" action={
          <Button variant="secondary" onClick={() => setOpen(o => !o)} aria-expanded={open}><Plus size={16} aria-hidden />Exercise baru</Button>} />
        {open && (
          <form onSubmit={onAdd} className="mb-5 grid gap-3 rounded-xl border border-line bg-raised/50 p-4 md:grid-cols-2" noValidate>
            <Field label="Nama" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} error={nameErr} maxLength={80} />
            <Select label="Kategori" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value as ExerciseCategory }))}>
              {Object.entries(CATEGORY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
            <Select label="Diukur dengan" value={form.measure} onChange={e => setForm(f => ({ ...f, measure: e.target.value as ExerciseMeasure }))}>
              <option value="reps">Repetisi</option><option value="duration">Durasi (detik)</option>
            </Select>
            <label className="flex min-h-[44px] items-center gap-3 self-end text-sm">
              <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={form.uses_load} onChange={e => setForm(f => ({ ...f, uses_load: e.target.checked }))} />
              Memakai beban (kg)
            </label>
            <div className="md:col-span-2"><TextArea label="Deskripsi (opsional)" value={form.description} maxLength={500} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
            <div className="md:col-span-2 flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Batal</Button><Button type="submit" loading={saving}>Simpan exercise</Button></div>
          </form>
        )}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {(['all', ...Object.keys(CATEGORY_LABEL)] as (ExerciseCategory | 'all')[]).map(c => (
            <button key={c} onClick={() => setFilter(c)} aria-pressed={filter === c}
              className={`min-h-[36px] rounded-full border px-3 text-xs font-semibold ${filter === c ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400' : 'border-line text-muted hover:text-fg'}`}>
              {c === 'all' ? 'Semua' : CATEGORY_LABEL[c]}
            </button>))}
          <label className="ml-auto flex items-center gap-2 text-xs text-muted">
            <input type="checkbox" className="accent-emerald-500" checked={showArchived} onChange={e => setShowArchived(e.target.checked)} />Tampilkan arsip
          </label>
        </div>
        {list.length === 0 ? <EmptyState icon={Dumbbell} title="Tidak ada exercise" hint="Ubah filter atau tambahkan exercise sendiri." /> : (
          <ul className="divide-y divide-line">
            {list.map(ex => (
              <li key={ex.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{ex.name}</p>
                  {ex.description && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{ex.description}</p>}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge>{CATEGORY_LABEL[ex.category]}</Badge>
                    <Badge>{ex.measure === 'reps' ? 'Repetisi' : 'Durasi'}</Badge>
                    {ex.uses_load && <Badge>Beban</Badge>}
                    <Badge tone={ex.user_id ? 'good' : 'muted'}>{ex.user_id ? 'Buatan sendiri' : 'Bawaan'}</Badge>
                    {ex.is_archived && <Badge tone="warn">Diarsipkan</Badge>}
                  </div>
                </div>
                {ex.user_id && (
                  <div className="flex gap-1">
                    <Button variant="ghost" onClick={() => toggleArchive(ex)} aria-label={ex.is_archived ? `Pulihkan ${ex.name}` : `Arsipkan ${ex.name}`}>
                      {ex.is_archived ? <ArchiveRestore size={16} aria-hidden /> : <Archive size={16} aria-hidden />}</Button>
                    <Button variant="ghost" onClick={() => setToDelete(ex)} aria-label={`Hapus ${ex.name}`}><Trash2 size={16} aria-hidden /></Button>
                  </div>)}
              </li>))}
          </ul>)}
      </Card>
      <ConfirmDialog open={!!toDelete} danger title="Hapus exercise?" loading={deleting} confirmLabel="Hapus"
        description={`“${toDelete?.name}” akan dihapus permanen. Jika sudah dipakai di riwayat, penghapusan ditolak dan sebaiknya diarsipkan.`}
        onConfirm={confirmDelete} onCancel={() => setToDelete(null)} />
    </div>
  )
}
