import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { AlertTriangle, BedDouble, Info, Moon, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field } from '@/components/ui/Field'
import { Badge, ErrorBanner, ListSkeleton, Scale, TextArea } from '@/components/ui/Inputs'
import { useToast } from '@/components/ui/Toast'
import { deleteRecovery, listRecovery, saveRecovery } from '@/lib/data/recovery'
import { listSessions } from '@/lib/data/sessions'
import { errMsg } from '@/lib/db'
import { addDays, formatMinutes, fullDate, parseISO } from '@/lib/date'
import { nz, parseNum } from '@/lib/format'
import { useQuery } from '@/lib/hooks/useQuery'
import { useToday, useUid } from '@/lib/hooks/useToday'
import { recoveryReminders, recoveryStatus, sleepMinutesFromTimes } from '@/lib/stats'
import type { RecoveryLog } from '@/types/domain'

const hhmm = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

interface FormState {
  bed: string; wake: string; manualHours: string
  quality: number | null; energy: number | null; fatigue: number | null
  rest: boolean; notes: string; weight: string
}
const blank: FormState = { bed: '', wake: '', manualHours: '', quality: null, energy: null, fatigue: null, rest: false, notes: '', weight: '' }

function fromLog(l?: RecoveryLog): FormState {
  if (!l) return blank
  return {
    bed: hhmm(l.sleep_start), wake: hhmm(l.sleep_end),
    manualHours: !l.sleep_start && l.sleep_minutes != null ? String(l.sleep_minutes / 60) : '',
    quality: l.sleep_quality, energy: l.energy, fatigue: l.fatigue, rest: l.is_rest_day, notes: l.body_notes ?? '',
    weight: l.body_weight_kg != null ? String(l.body_weight_kg) : '',
  }
}

export default function Recovery() {
  const uid = useUid(); const today = useToday(); const toast = useToast()
  const [date, setDate] = useState(today)
  const [form, setForm] = useState<FormState>(blank)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [del, setDel] = useState<RecoveryLog | null>(null)
  const [deleting, setDeleting] = useState(false)

  const from = addDays(today, -89)
  const q = useQuery(async () => ({ logs: await listRecovery(from, today), sessions: await listSessions(addDays(today, -13), today) }), [from, today])
  const logs = useMemo(() => q.data?.logs ?? [], [q.data])
  const current = logs.find(l => l.log_date === date)
  useEffect(() => { setForm(fromLog(current)); setErrors({}) }, [current, date])

  const reminders = useMemo(() => recoveryReminders(logs, q.data?.sessions ?? [], today), [logs, q.data, today])
  const status = recoveryStatus(logs.find(l => l.log_date === today))
  const calcMinutes = sleepMinutesFromTimes(form.bed, form.wake)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!date) errs.date = 'Tanggal wajib diisi.'
    let minutes: number | null = null; let start: string | null = null; let end: string | null = null
    if (form.bed || form.wake) {
      if (!form.bed || !form.wake) errs.bed = 'Isi jam tidur dan jam bangun sekaligus.'
      else {
        minutes = sleepMinutesFromTimes(form.bed, form.wake)
        if (minutes != null) {
          const [h, m] = form.wake.split(':').map(Number)
          const wake = parseISO(date); wake.setHours(h, m, 0, 0)
          end = wake.toISOString(); start = new Date(wake.getTime() - minutes * 60_000).toISOString()
        }
      }
    } else if (form.manualHours.trim()) {
      const h = parseNum(form.manualHours)
      if (h === undefined || h == null || h < 0 || h > 24) errs.manualHours = 'Durasi 0–24 jam.'
      else minutes = Math.round(h * 60)
    }
    const w = parseNum(form.weight)
    if (w === undefined || (w != null && (w < 20 || w > 400))) errs.weight = 'Berat 20–400 kg.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setSaving(true)
    try {
      await saveRecovery(uid, {
        log_date: date, sleep_start: start, sleep_end: end, sleep_minutes: minutes, sleep_quality: form.quality,
        energy: form.energy, fatigue: form.fatigue, is_rest_day: form.rest, body_notes: nz(form.notes), body_weight_kg: w ?? null,
      })
      toast.success(current ? 'Catatan pemulihan diperbarui.' : 'Catatan pemulihan tersimpan.'); q.reload()
    } catch (err) { toast.error(errMsg(err)) } finally { setSaving(false) }
  }

  return (
    <>
      <PageHeader eyebrow="Recovery" title="Pemulihan" subtitle="Tidur, energi, dan istirahat sama pentingnya dengan latihan." />
      {q.error && <ErrorBanner message={q.error} onRetry={q.reload} />}

      {reminders.length > 0 && (
        <ul className="mb-4 space-y-2" aria-label="Pengingat">
          {reminders.map(r => (
            <li key={r.id} className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${r.tone === 'warn' ? 'border-warn/30 bg-warn/10' : 'border-line bg-surface/80'}`}>
              {r.tone === 'warn' ? <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warn" aria-hidden /> : <Info size={18} className="mt-0.5 shrink-0 text-muted" aria-hidden />}
              <span>{r.text}</span>
            </li>))}
        </ul>)}

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader icon={BedDouble} title="Catatan pemulihan" action={status && <Badge tone={status.tone === 'good' ? 'good' : status.tone === 'ok' ? 'muted' : 'warn'}>{status.label}</Badge>} />
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <Field label="Tanggal (tanggal bangun)" type="date" value={date} max={today} onChange={e => setDate(e.target.value)} error={errors.date}
              hint={current ? 'Sudah ada catatan di tanggal ini — menyimpan akan memperbaruinya.' : undefined} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Jam tidur" type="time" value={form.bed} onChange={e => setForm(f => ({ ...f, bed: e.target.value }))} error={errors.bed} />
              <Field label="Jam bangun" type="time" value={form.wake} onChange={e => setForm(f => ({ ...f, wake: e.target.value }))} />
            </div>
            {calcMinutes != null ? <p className="text-sm">Durasi tidur: <span className="font-semibold text-emerald-400">{formatMinutes(calcMinutes)}</span></p>
              : <Field label="Atau isi durasi manual (jam)" inputMode="decimal" value={form.manualHours} onChange={e => setForm(f => ({ ...f, manualHours: e.target.value }))} error={errors.manualHours} placeholder="Mis. 7,5" />}
            <Scale label="Kualitas tidur" value={form.quality} onChange={v => setForm(f => ({ ...f, quality: v }))} lowLabel="Buruk" highLabel="Sangat baik" />
            <Scale label="Tingkat energi" value={form.energy} onChange={v => setForm(f => ({ ...f, energy: v }))} lowLabel="Rendah" highLabel="Tinggi" />
            <Scale label="Kelelahan" value={form.fatigue} onChange={v => setForm(f => ({ ...f, fatigue: v }))} lowLabel="Segar" highLabel="Sangat lelah" />
            <label className="flex min-h-[44px] items-center gap-3 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={form.rest} onChange={e => setForm(f => ({ ...f, rest: e.target.checked }))} />Hari istirahat (tanpa latihan terstruktur)
            </label>
            <TextArea label="Catatan kondisi tubuh" value={form.notes} maxLength={1000} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Mis. pegal di paha, bahu terasa kaku" />
            <Field label="Berat badan (kg) — opsional" inputMode="decimal" value={form.weight} onChange={e => setForm(f => ({ ...f, weight: e.target.value }))} error={errors.weight}
              hint="Bukan indikator keberhasilan. Boleh dikosongkan." />
            <div className="flex justify-end gap-2">
              {current && <Button type="button" variant="danger" onClick={() => setDel(current)}><Trash2 size={16} aria-hidden />Hapus</Button>}
              <Button type="submit" loading={saving}>{current ? 'Perbarui catatan' : 'Simpan catatan'}</Button>
            </div>
          </form>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader icon={Moon} title="Riwayat" />
          {q.loading && !q.data ? <ListSkeleton /> : logs.length === 0 ? <EmptyState icon={Moon} title="Belum ada catatan" hint="Isi formulir untuk catatan pemulihan pertamamu." /> : (
            <ul className="max-h-[640px] divide-y divide-line overflow-auto">
              {logs.slice(0, 30).map(l => (
                <li key={l.id}>
                  <button onClick={() => setDate(l.log_date)} className="w-full py-3 text-left" aria-label={`Buka catatan ${fullDate(l.log_date)}`}>
                    <div className="flex items-center justify-between gap-2"><span className="font-medium">{fullDate(l.log_date)}</span>{l.is_rest_day && <Badge tone="good">Istirahat</Badge>}</div>
                    <p className="mt-1 text-sm text-muted">Tidur {formatMinutes(l.sleep_minutes)}
                      {l.sleep_quality != null && ` · kualitas ${l.sleep_quality}/5`}{l.energy != null && ` · energi ${l.energy}/5`}{l.fatigue != null && ` · lelah ${l.fatigue}/5`}</p>
                    {l.body_notes && <p className="mt-1 line-clamp-1 text-sm text-muted">{l.body_notes}</p>}
                  </button>
                </li>))}
            </ul>)}
        </Card>
      </div>

      <ConfirmDialog open={!!del} danger title="Hapus catatan pemulihan?" confirmLabel="Hapus" loading={deleting}
        description={del ? `Catatan ${fullDate(del.log_date)} akan dihapus permanen.` : undefined} onCancel={() => setDel(null)}
        onConfirm={async () => {
          if (!del) return; setDeleting(true)
          try { await deleteRecovery(del.id); toast.success('Catatan dihapus.'); setDel(null); q.reload() } catch (e) { toast.error(errMsg(e)) } finally { setDeleting(false) }
        }} />
    </>
  )
}
