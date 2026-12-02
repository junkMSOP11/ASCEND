import { useMemo, useState, type FormEvent } from 'react'
import { Archive, ArchiveRestore, CheckCircle2, ChevronLeft, ChevronRight, Flame, Minus, Plus, Trash2 } from 'lucide-react'
import clsx from 'clsx'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field } from '@/components/ui/Field'
import { Badge, ErrorBanner, ListSkeleton, Select } from '@/components/ui/Inputs'
import { useToast } from '@/components/ui/Toast'
import { HABIT_CATEGORIES, createHabit, deleteHabit, listHabitLogs, listHabits, setHabitCount, updateHabit } from '@/lib/data/habits'
import { errMsg } from '@/lib/db'
import { addDays, dateRange, fullDate, WEEKDAY_LABELS, isoWeekday } from '@/lib/date'
import { parseIntStrict } from '@/lib/format'
import { useQuery } from '@/lib/hooks/useQuery'
import { useToday, useUid } from '@/lib/hooks/useToday'
import { habitStreak } from '@/lib/stats'
import type { HabitCategory, HabitDefinition } from '@/types/domain'

export default function Habits() {
  const uid = useUid(); const today = useToday(); const toast = useToast()
  const [date, setDate] = useState(today)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [name, setName] = useState(''); const [cat, setCat] = useState<HabitCategory>('other'); const [target, setTarget] = useState('1')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [creating, setCreating] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const [del, setDel] = useState<HabitDefinition | null>(null)
  const [deleting, setDeleting] = useState(false)

  const from = addDays(today, -59)
  const q = useQuery(async () => ({ habits: await listHabits(), logs: await listHabitLogs(from, today) }), [from, today])
  const habits = useMemo(() => q.data?.habits ?? [], [q.data])
  const logs = useMemo(() => q.data?.logs ?? [], [q.data])
  const active = habits.filter(h => !h.is_archived)
  const archived = habits.filter(h => h.is_archived)
  const countOf = (hid: string, d: string) => logs.find(l => l.habit_id === hid && l.log_date === d)?.completed_count ?? 0
  const week = dateRange(addDays(today, -6), today)
  const doneToday = active.filter(h => countOf(h.id, date) >= h.target_per_day).length

  async function change(h: HabitDefinition, delta: number) {
    const next = Math.max(0, Math.min(20, countOf(h.id, date) + delta))
    setBusyId(h.id)
    try { await setHabitCount(uid, h.id, date, next); q.reload() } catch (e) { toast.error(errMsg(e)) } finally { setBusyId(null) }
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    const n = name.trim(); const t = parseIntStrict(target)
    if (!n || n.length > 60) errs.name = 'Nama 1–60 karakter.'
    else if (habits.some(h => h.name.toLowerCase() === n.toLowerCase())) errs.name = 'Kebiasaan ini sudah ada.'
    if (t == null || t < 1 || t > 20) errs.target = 'Target 1–20 per hari.'
    setErrors(errs); if (Object.keys(errs).length) return
    setCreating(true)
    try { await createHabit(uid, { name: n, category: cat, target_per_day: t as number }); toast.success('Kebiasaan ditambahkan.'); setName(''); setTarget('1'); q.reload() }
    catch (err) { toast.error(errMsg(err)) } finally { setCreating(false) }
  }

  async function archive(h: HabitDefinition, v: boolean) {
    try { await updateHabit(h.id, { is_archived: v }); toast.success(v ? 'Kebiasaan diarsipkan.' : 'Kebiasaan dipulihkan.'); q.reload() } catch (e) { toast.error(errMsg(e)) }
  }

  return (
    <>
      <PageHeader eyebrow="Habits" title="Kebiasaan sehat" subtitle="Kebiasaan kecil yang diulang setiap hari membangun konsistensi."
        action={active.length > 0 && <Badge tone="good">{doneToday}/{active.length} tercapai</Badge>} />
      {q.error && <ErrorBanner message={q.error} onRetry={q.reload} />}

      <Card className="mb-4">
        <div className="mb-4 flex items-center justify-between gap-2">
          <Button variant="ghost" aria-label="Hari sebelumnya" onClick={() => setDate(addDays(date, -1))}><ChevronLeft size={18} /></Button>
          <div className="text-center"><p className="font-display text-2xl font-semibold">{fullDate(date)}</p>{date === today && <p className="label text-emerald-400">Hari ini</p>}</div>
          <Button variant="ghost" aria-label="Hari berikutnya" disabled={date >= today} onClick={() => setDate(addDays(date, 1))}><ChevronRight size={18} /></Button>
        </div>
        {q.loading && !q.data ? <ListSkeleton /> : active.length === 0 ? (
          <EmptyState icon={CheckCircle2} title="Belum ada kebiasaan aktif" hint="Tambahkan kebiasaan di bawah atau pulihkan dari arsip." />
        ) : (
          <ul className="space-y-3">
            {active.map(h => {
              const c = countOf(h.id, date); const done = c >= h.target_per_day
              const streak = habitStreak(h, logs, today)
              return (
                <li key={h.id} className={clsx('rounded-xl border p-4', done ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-line bg-raised/50')}>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 font-semibold">{done && <CheckCircle2 size={16} className="text-emerald-400" aria-label="Tercapai" />}{h.name}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge>{HABIT_CATEGORIES.find(x => x.value === h.category)?.label}</Badge>
                        {streak > 0 && <Badge tone="warn"><Flame size={12} className="mr-1" aria-hidden />{streak} hari beruntun</Badge>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" aria-label={`Kurangi ${h.name}`} disabled={c === 0 || busyId === h.id} onClick={() => change(h, -1)}><Minus size={16} /></Button>
                      <span className="w-16 text-center font-display text-2xl font-semibold tabular-nums" aria-live="polite">{c}/{h.target_per_day}</span>
                      <Button aria-label={`Tambah ${h.name}`} disabled={c >= 20 || busyId === h.id} onClick={() => change(h, 1)}><Plus size={16} /></Button>
                    </div>
                  </div>
                  <div className="mt-3 flex gap-1" aria-label={`7 hari terakhir untuk ${h.name}`}>
                    {week.map(d => {
                      const ok = countOf(h.id, d) >= h.target_per_day; const part = !ok && countOf(h.id, d) > 0
                      return <div key={d} className="flex flex-1 flex-col items-center gap-1" title={`${fullDate(d)}: ${countOf(h.id, d)}/${h.target_per_day}`}>
                        <span className={clsx('h-2 w-full rounded-full', ok ? 'bg-emerald-500' : part ? 'bg-emerald-500/40' : 'bg-line')} />
                        <span className="text-[10px] text-muted">{WEEKDAY_LABELS[isoWeekday(d) - 1]}</span></div>
                    })}
                  </div>
                  <div className="mt-2 flex justify-end gap-1">
                    <Button variant="ghost" onClick={() => archive(h, true)} aria-label={`Arsipkan ${h.name}`}><Archive size={16} aria-hidden /></Button>
                    {!h.is_default && <Button variant="ghost" onClick={() => setDel(h)} aria-label={`Hapus ${h.name}`}><Trash2 size={16} aria-hidden /></Button>}
                  </div>
                </li>)
            })}
          </ul>)}
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader icon={Plus} title="Kebiasaan baru" />
          <form onSubmit={onCreate} className="space-y-3" noValidate>
            <Field label="Nama" value={name} onChange={e => setName(e.target.value)} error={errors.name} maxLength={60} placeholder="Mis. Jalan kaki 10 menit" />
            <div className="grid grid-cols-2 gap-3">
              <Select label="Kategori" value={cat} onChange={e => setCat(e.target.value as HabitCategory)}>{HABIT_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}</Select>
              <Field label="Target per hari" inputMode="numeric" value={target} onChange={e => setTarget(e.target.value)} error={errors.target} />
            </div>
            <div className="flex justify-end"><Button type="submit" loading={creating}>Tambah kebiasaan</Button></div>
          </form>
        </Card>
        <Card>
          <CardHeader icon={Archive} title={`Arsip (${archived.length})`} action={archived.length > 0 && <Button variant="ghost" onClick={() => setShowArchived(s => !s)}>{showArchived ? 'Sembunyikan' : 'Tampilkan'}</Button>} />
          {archived.length === 0 ? <p className="text-sm text-muted">Kebiasaan yang diarsipkan disimpan di sini, riwayatnya tetap aman.</p> : showArchived && (
            <ul className="divide-y divide-line">{archived.map(h => (
              <li key={h.id} className="flex items-center justify-between py-2"><span>{h.name}</span>
                <Button variant="ghost" onClick={() => archive(h, false)} aria-label={`Pulihkan ${h.name}`}><ArchiveRestore size={16} aria-hidden /></Button></li>))}</ul>)}
        </Card>
      </div>

      <ConfirmDialog open={!!del} danger title="Hapus kebiasaan?" confirmLabel="Hapus" loading={deleting}
        description={del ? `“${del.name}” dan seluruh riwayatnya akan dihapus permanen. Untuk menyimpan riwayat, arsipkan saja.` : undefined} onCancel={() => setDel(null)}
        onConfirm={async () => {
          if (!del) return; setDeleting(true)
          try { await deleteHabit(del.id); toast.success('Kebiasaan dihapus.'); setDel(null); q.reload() } catch (e) { toast.error(errMsg(e)) } finally { setDeleting(false) }
        }} />
    </>
  )
}
