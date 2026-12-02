import { useMemo, useState, type FormEvent } from 'react'
import { Apple, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field } from '@/components/ui/Field'
import { Badge, ErrorBanner, ListSkeleton, Select, TextArea } from '@/components/ui/Inputs'
import { useToast } from '@/components/ui/Toast'
import { MEALS, createNutrition, deleteNutrition, listNutrition, mealLabel, updateNutrition, type NutritionInput } from '@/lib/data/nutrition'
import { errMsg } from '@/lib/db'
import { addDays, dateRange, fullDate, shortDate } from '@/lib/date'
import { fmt1, nz, parseIntStrict, parseNum } from '@/lib/format'
import { useQuery } from '@/lib/hooks/useQuery'
import { useToday, useUid } from '@/lib/hooks/useToday'
import { nutritionByDay } from '@/lib/stats'
import type { MealType, NutritionLog } from '@/types/domain'

interface FormState { meal: MealType; food: string; portion: string; protein: string; kcal: string; notes: string }
const blank = (meal: MealType = 'breakfast'): FormState => ({ meal, food: '', portion: '', protein: '', kcal: '', notes: '' })

export default function Nutrition() {
  const uid = useUid(); const today = useToday(); const toast = useToast()
  const [date, setDate] = useState(today)
  const [form, setForm] = useState<FormState>(blank())
  const [editing, setEditing] = useState<NutritionLog | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [del, setDel] = useState<NutritionLog | null>(null)
  const [deleting, setDeleting] = useState(false)

  const from = addDays(today, -89)
  const q = useQuery(() => listNutrition(from, today), [from, today])
  const logs = useMemo(() => q.data ?? [], [q.data])
  const dayLogs = logs.filter(l => l.logged_on === date)
  const byDay = useMemo(() => nutritionByDay(logs), [logs])
  const foodSuggestions = useMemo(() => [...new Set(logs.map(l => l.food_name))].slice(0, 50), [logs])
  const last14 = dateRange(addDays(today, -13), today).reverse()

  function validate(): { input?: NutritionInput; errs: Record<string, string> } {
    const errs: Record<string, string> = {}
    const food = form.food.trim()
    if (!food || food.length > 120) errs.food = 'Nama makanan 1–120 karakter.'
    const p = parseNum(form.protein)
    if (p === undefined || (p != null && (p < 0 || p > 500))) errs.protein = 'Protein 0–500 g.'
    const k = parseIntStrict(form.kcal)
    if (k === undefined || (k != null && (k < 0 || k > 10000))) errs.kcal = 'Estimasi 0–10000 kkal.'
    if (form.portion.length > 80) errs.portion = 'Maksimal 80 karakter.'
    if (Object.keys(errs).length) return { errs }
    return { errs, input: { logged_on: date, meal: form.meal, food_name: food, portion: nz(form.portion), protein_g: p ?? null, estimated_kcal: k ?? null, notes: nz(form.notes) } }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const { input, errs } = validate(); setErrors(errs)
    if (!input) return
    setSaving(true)
    try {
      if (editing) await updateNutrition(editing.id, input); else await createNutrition(uid, input)
      toast.success(editing ? 'Catatan diperbarui.' : 'Makanan dicatat.')
      setForm(blank(form.meal)); setEditing(null); q.reload()
    } catch (err) { toast.error(errMsg(err)) } finally { setSaving(false) }
  }

  function startEdit(l: NutritionLog) {
    setEditing(l); setDate(l.logged_on)
    setForm({ meal: l.meal, food: l.food_name, portion: l.portion ?? '', protein: l.protein_g != null ? String(l.protein_g) : '', kcal: l.estimated_kcal != null ? String(l.estimated_kcal) : '', notes: l.notes ?? '' })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const set = (k: keyof FormState) => (e: { target: { value: string } }) => setForm(f => ({ ...f, [k]: e.target.value }))
  const dayProtein = dayLogs.reduce((a, l) => a + (l.protein_g ?? 0), 0)
  const hasProtein = dayLogs.some(l => l.protein_g != null)

  return (
    <>
      <PageHeader eyebrow="Nutrition" title="Catatan makan" subtitle="Catat apa yang kamu makan. Tidak ada target kalori — yang penting teratur, cukup, dan bervariasi." />
      {q.error && <ErrorBanner message={q.error} onRetry={q.reload} />}

      <div className="grid gap-4 lg:grid-cols-5 [&>*]:min-w-0">
        <Card className="lg:col-span-2">
          <CardHeader icon={Plus} title={editing ? 'Ubah catatan' : 'Tambah makanan'} />
          <form onSubmit={onSubmit} className="space-y-3" noValidate>
            <Field label="Tanggal" type="date" value={date} max={today} onChange={e => setDate(e.target.value)} />
            <Select label="Waktu makan" value={form.meal} onChange={set('meal')}>{MEALS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}</Select>
            <Field label="Nama makanan" list="food-suggestions" value={form.food} onChange={set('food')} error={errors.food} maxLength={120} placeholder="Mis. Nasi, telur, tempe" />
            <datalist id="food-suggestions">{foodSuggestions.map(f => <option key={f} value={f} />)}</datalist>
            <Field label="Porsi" value={form.portion} onChange={set('portion')} error={errors.portion} placeholder="Mis. 1 piring, 2 butir" />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Protein (g)" inputMode="decimal" value={form.protein} onChange={set('protein')} error={errors.protein} hint="Jika diketahui" />
              <Field label="Estimasi kkal" inputMode="numeric" value={form.kcal} onChange={set('kcal')} error={errors.kcal} hint="Opsional" />
            </div>
            <TextArea label="Catatan" value={form.notes} onChange={set('notes')} maxLength={500} />
            <div className="flex justify-end gap-2">
              {editing && <Button type="button" variant="ghost" onClick={() => { setEditing(null); setForm(blank()); setErrors({}) }}>Batal</Button>}
              <Button type="submit" loading={saving}>{editing ? 'Simpan perubahan' : 'Catat makanan'}</Button>
            </div>
          </form>
        </Card>

        <Card className="lg:col-span-3">
          <div className="mb-4 flex items-center justify-between gap-2">
            <Button variant="ghost" aria-label="Hari sebelumnya" onClick={() => setDate(addDays(date, -1))}><ChevronLeft size={18} /></Button>
            <div className="text-center"><p className="font-display text-2xl font-semibold">{fullDate(date)}</p>{date === today && <p className="label text-emerald-400">Hari ini</p>}</div>
            <Button variant="ghost" aria-label="Hari berikutnya" disabled={date >= today} onClick={() => setDate(addDays(date, 1))}><ChevronRight size={18} /></Button>
          </div>
          {q.loading && !q.data ? <ListSkeleton rows={3} /> : dayLogs.length === 0 ? (
            <EmptyState icon={Apple} title="Belum ada catatan di hari ini" hint="Catat makanan pertamamu lewat formulir." />
          ) : (
            <>
              {MEALS.map(m => {
                const rows = dayLogs.filter(l => l.meal === m.value)
                return (
                  <section key={m.value} className="mb-4 last:mb-0">
                    <h3 className="label mb-2">{m.label}</h3>
                    {rows.length === 0 ? <p className="rounded-lg border border-dashed border-line px-3 py-2 text-sm text-muted">Belum dicatat</p> : (
                      <ul className="divide-y divide-line rounded-xl border border-line">
                        {rows.map(l => (
                          <li key={l.id} className="flex items-center gap-3 px-4 py-3">
                            <div className="min-w-0 flex-1">
                              <p className="font-medium">{l.food_name}{l.portion && <span className="font-normal text-muted"> · {l.portion}</span>}</p>
                              <div className="mt-1 flex flex-wrap gap-1.5">
                                {l.protein_g != null && <Badge>{fmt1(Number(l.protein_g))} g protein</Badge>}
                                {l.estimated_kcal != null && <Badge>~{l.estimated_kcal} kkal</Badge>}
                              </div>
                              {l.notes && <p className="mt-1 text-sm text-muted">{l.notes}</p>}
                            </div>
                            <Button variant="ghost" aria-label={`Ubah ${l.food_name}`} onClick={() => startEdit(l)}><Pencil size={16} aria-hidden /></Button>
                            <Button variant="ghost" aria-label={`Hapus ${l.food_name}`} onClick={() => setDel(l)}><Trash2 size={16} aria-hidden /></Button>
                          </li>))}
                      </ul>)}
                  </section>)
              })}
              {hasProtein && <p className="mt-4 text-sm text-muted">Protein tercatat hari ini: <span className="font-semibold text-fg">{fmt1(dayProtein)} g</span> (hanya dari makanan yang kamu isi proteinnya).</p>}
            </>)}
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader icon={Apple} title="Pola makan 14 hari terakhir" />
          <div className="overflow-x-auto">
            <ul className="flex min-w-[560px] gap-1.5">
              {last14.map(d => {
                const n = byDay.get(d)
                const meals = n?.meals ?? 0
                return (
                  <li key={d} className="flex-1">
                    <button onClick={() => setDate(d)} className="w-full text-center" aria-label={`${fullDate(d)}: ${meals} dari 4 waktu makan tercatat`}>
                      <div className="flex h-20 flex-col-reverse gap-0.5 rounded-lg border border-line bg-raised p-1">
                        {Array.from({ length: meals }, (_, i) => <span key={i} className="flex-1 rounded-sm bg-emerald-500/80" />)}
                      </div>
                      <span className={`mt-1 block text-[11px] ${d === date ? 'font-semibold text-emerald-400' : 'text-muted'}`}>{shortDate(d)}</span>
                    </button>
                  </li>)
              })}
            </ul>
          </div>
          <p className="mt-3 text-sm text-muted">Setiap blok = satu waktu makan tercatat (sarapan, siang, malam, camilan). Variasi hari ini: {byDay.get(date)?.variety ?? 0} jenis makanan.</p>
        </Card>
      </div>

      <ConfirmDialog open={!!del} danger title="Hapus catatan makan?" confirmLabel="Hapus" loading={deleting}
        description={del ? `“${del.food_name}” (${mealLabel(del.meal)}) akan dihapus.` : undefined} onCancel={() => setDel(null)}
        onConfirm={async () => {
          if (!del) return; setDeleting(true)
          try { await deleteNutrition(del.id); toast.success('Catatan dihapus.'); setDel(null); q.reload() } catch (e) { toast.error(errMsg(e)) } finally { setDeleting(false) }
        }} />
    </>
  )
}
