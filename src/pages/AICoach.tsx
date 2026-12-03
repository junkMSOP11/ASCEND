import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { AlertTriangle, ClipboardCopy, Download, FileText, Inbox, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import clsx from 'clsx'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field } from '@/components/ui/Field'
import { Badge, ErrorBanner, ListSkeleton, Select, TextArea } from '@/components/ui/Inputs'
import { useToast } from '@/components/ui/Toast'
import {
  REC_CATEGORIES, REC_STATUSES, createRecommendations, deleteRecommendation, listRecommendations, updateRecommendation,
} from '@/lib/data/recommendations'
import { errMsg } from '@/lib/db'
import { addDays, fullDate } from '@/lib/date'
import { downloadText, stamp } from '@/lib/download'
import { useQuery } from '@/lib/hooks/useQuery'
import { useToday, useUid } from '@/lib/hooks/useToday'
import { AI_PROMPT, MAX_PASTE_CHARS, parseRecommendations, safetyFlags, validateDraft, type ParsedDraft } from '@/lib/recs/parse'
import { buildReport, loadUserData } from '@/lib/report/build'
import { recHash } from '@/lib/report/hash'
import type { AiRecommendation, RecCategory, RecStatus } from '@/types/domain'

const catLabel = (c: RecCategory) => REC_CATEGORIES.find(x => x.value === c)?.label ?? c
const statusTone = (s: RecStatus) => (s === 'active' ? 'good' : s === 'rejected' ? 'danger' : s === 'completed' ? 'muted' : 'warn') as 'good' | 'danger' | 'muted' | 'warn'

async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true } catch {
    try {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'
      document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok
    } catch { return false }
  }
}

interface PreviewItem extends ParsedDraft { id: number; selected: boolean; duplicate: boolean; hash: string | null }

export default function AICoach() {
  const uid = useUid(); const today = useToday(); const toast = useToast()
  const q = useQuery(() => listRecommendations(), [])
  const recs = useMemo(() => q.data ?? [], [q.data])

  // Langkah 1 — laporan
  const [period, setPeriod] = useState<'30' | '90' | 'all'>('90')
  const [downloading, setDownloading] = useState(false)
  const [showPrompt, setShowPrompt] = useState(false)

  async function downloadReport() {
    setDownloading(true)
    try {
      const data = await loadUserData(uid)
      const report = buildReport(data, { since: period === 'all' ? null : addDays(today, -(Number(period) - 1)) })
      downloadText(`ascend-laporan-${stamp()}.json`, JSON.stringify(report, null, 2), 'application/json')
      toast.success('Laporan diunduh. Lampirkan ke AI eksternal bersama prompt.')
    } catch (e) { toast.error(errMsg(e)) } finally { setDownloading(false) }
  }

  // Langkah 3 — impor
  const [text, setText] = useState('')
  const [source, setSource] = useState('')
  const [status, setStatus] = useState<RecStatus>('pending')
  const [startDate, setStartDate] = useState('')
  const [parseError, setParseError] = useState<string | null>(null)
  const [preview, setPreview] = useState<PreviewItem[] | null>(null)
  const [saving, setSaving] = useState(false)
  const [manual, setManual] = useState(false)
  const [mf, setMf] = useState({ title: '', category: 'training' as RecCategory, body: '', rationale: '' })
  const [mErr, setMErr] = useState<string[]>([])

  async function toPreview(items: ParsedDraft[], append = false) {
    const existing = new Set(await Promise.all(recs.map(r => r.import_hash ?? recHash(r.category, r.title, r.body))))
    const seen = new Set<string>()
    const out: PreviewItem[] = []
    for (const [i, it] of items.entries()) {
      const hash = it.draft ? await recHash(it.draft.category, it.draft.title, it.draft.body) : null
      const dup = hash != null && (existing.has(hash) || seen.has(hash))
      if (hash) seen.add(hash)
      out.push({ ...it, id: Date.now() + i, hash, duplicate: dup, selected: !!it.draft && !dup && it.flags.length === 0 })
    }
    setPreview(p => (append && p ? [...p, ...out] : out))
  }

  async function onCheck() {
    setParseError(null)
    const r = parseRecommendations(text)
    if (!r.ok) { setParseError(r.error); setPreview(null); return }
    await toPreview(r.items)
  }

  async function onManualAdd(e: FormEvent) {
    e.preventDefault()
    const p = validateDraft({ title: mf.title, category: mf.category, body: mf.body, rationale: mf.rationale })
    setMErr(p.errors); if (p.errors.length) return
    await toPreview([p], true); setMf({ title: '', category: mf.category, body: '', rationale: '' }); setManual(false)
  }

  const chosen = preview?.filter(p => p.selected && p.draft) ?? []
  async function onSave() {
    if (!chosen.length) return
    setSaving(true)
    try {
      await createRecommendations(uid, chosen.map(p => ({
        ...p.draft!, source: source.trim().slice(0, 80) || 'AI eksternal', status,
        start_date: startDate || (status === 'active' ? today : null), user_note: null, import_hash: p.hash,
      })))
      toast.success(`${chosen.length} rekomendasi disimpan.`)
      setPreview(null); setText(''); q.reload()
    } catch (e) { toast.error(errMsg(e)) } finally { setSaving(false) }
  }

  // Daftar
  const [filter, setFilter] = useState<RecStatus | 'all'>('all')
  const [del, setDel] = useState<AiRecommendation | null>(null)
  const [deleting, setDeleting] = useState(false)
  const shown = recs.filter(r => filter === 'all' || r.status === filter)

  return (
    <>
      <PageHeader eyebrow="AI Coach" title="Rekomendasi" subtitle="Tanpa API berbayar: unduh laporan, minta saran ke AI pilihanmu, lalu simpan rekomendasi yang kamu setujui di sini." />
      {q.error && <ErrorBanner message={q.error} onRetry={q.reload} />}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader icon={Download} title="1 · Unduh laporan" />
          <p className="mb-3 text-sm text-muted">Laporan berisi riwayat latihan, makan, pemulihan, kebiasaan, dan rekomendasi. Tidak memuat email atau ID akun.</p>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[160px]"><Select label="Periode" value={period} onChange={e => setPeriod(e.target.value as typeof period)}>
              <option value="30">30 hari terakhir</option><option value="90">90 hari terakhir</option><option value="all">Semua data</option></Select></div>
            <Button onClick={downloadReport} loading={downloading}><Download size={16} aria-hidden />Unduh laporan JSON</Button>
          </div>
        </Card>
        <Card>
          <CardHeader icon={FileText} title="2 · Kirim ke AI eksternal" />
          <p className="mb-3 text-sm text-muted">Buka AI pilihanmu, lampirkan file laporan, lalu tempel prompt di bawah. Periksa jawabannya sebelum disimpan.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={async () => { if (await copyText(AI_PROMPT)) toast.success('Prompt disalin.'); else toast.error('Gagal menyalin. Buka “Lihat prompt” lalu salin manual.') }}>
              <ClipboardCopy size={16} aria-hidden />Salin prompt</Button>
            <Button variant="ghost" onClick={() => setShowPrompt(s => !s)} aria-expanded={showPrompt}>{showPrompt ? 'Sembunyikan prompt' : 'Lihat prompt'}</Button>
          </div>
          {showPrompt && <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl border border-line bg-raised p-3 text-xs">{AI_PROMPT}</pre>}
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader icon={Inbox} title="3 · Impor rekomendasi" action={<Button variant="secondary" onClick={() => setManual(m => !m)} aria-expanded={manual}><Plus size={16} aria-hidden />Tulis manual</Button>} />
        {manual && (
          <form onSubmit={onManualAdd} noValidate className="mb-5 grid gap-3 rounded-xl border border-line bg-raised/50 p-4 md:grid-cols-2">
            <Field label="Judul" value={mf.title} maxLength={160} onChange={e => setMf(f => ({ ...f, title: e.target.value }))} />
            <Select label="Kategori" value={mf.category} onChange={e => setMf(f => ({ ...f, category: e.target.value as RecCategory }))}>{REC_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}</Select>
            <div className="md:col-span-2"><TextArea label="Isi rekomendasi" value={mf.body} onChange={e => setMf(f => ({ ...f, body: e.target.value }))} /></div>
            <div className="md:col-span-2"><TextArea label="Alasan (opsional)" value={mf.rationale} onChange={e => setMf(f => ({ ...f, rationale: e.target.value }))} /></div>
            {mErr.length > 0 && <ul className="md:col-span-2 text-xs text-danger">{mErr.map(e => <li key={e}>{e}</li>)}</ul>}
            <div className="md:col-span-2 flex justify-end"><Button type="submit">Tambahkan ke pratinjau</Button></div>
          </form>)}

        <TextArea label="Tempel jawaban AI (teks berlabel atau JSON)" value={text} onChange={e => setText(e.target.value)} className="min-h-[160px] font-mono text-xs"
          placeholder={'Judul: …\nKategori: Recovery\nIsi: …\nAlasan: …\n---'} error={parseError ?? undefined}
          hint={`${text.length.toLocaleString('id-ID')} / ${MAX_PASTE_CHARS.toLocaleString('id-ID')} karakter · maksimal 20 rekomendasi`} />
        <div className="mt-3 flex justify-end"><Button onClick={onCheck} disabled={!text.trim()}>Periksa & pratinjau</Button></div>

        {preview && (
          <div className="mt-5 space-y-3">
            <h3 className="label">Pratinjau ({preview.length})</h3>
            <ul className="space-y-2">
              {preview.map(p => (
                <li key={p.id} className={clsx('rounded-xl border p-4', p.draft ? 'border-line bg-raised/50' : 'border-danger/40 bg-danger/5')}>
                  <label className="flex items-start gap-3">
                    <input type="checkbox" className="mt-1 h-5 w-5 accent-emerald-500" checked={p.selected} disabled={!p.draft || p.duplicate}
                      onChange={e => setPreview(pv => pv!.map(x => x.id === p.id ? { ...x, selected: e.target.checked } : x))} aria-label={`Pilih ${p.draft?.title ?? 'rekomendasi tidak valid'}`} />
                    <div className="min-w-0 flex-1">
                      {p.draft ? <>
                        <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{p.draft.title}</p><Badge tone="good">{catLabel(p.draft.category)}</Badge>{p.duplicate && <Badge tone="warn">Duplikat</Badge>}</div>
                        <p className="mt-1 whitespace-pre-line text-sm text-muted">{p.draft.body}</p>
                        {p.draft.rationale && <p className="mt-1 text-sm"><span className="text-muted">Alasan: </span>{p.draft.rationale}</p>}
                      </> : <p className="font-semibold text-danger">Tidak bisa diimpor</p>}
                      {p.errors.length > 0 && <ul className="mt-2 list-disc pl-5 text-sm text-danger">{p.errors.map(e => <li key={e}>{e}</li>)}</ul>}
                      {p.flags.length > 0 && (
                        <p className="mt-2 flex items-start gap-2 rounded-lg border border-warn/30 bg-warn/10 p-2 text-sm"><AlertTriangle size={16} className="mt-0.5 shrink-0 text-warn" aria-hidden />
                          <span>Perlu dicek: isi ini {p.flags.join(', ')}. ASCEND tidak merekomendasikan hal tersebut. Tidak dipilih otomatis — centang hanya jika kamu yakin.</span></p>)}
                    </div>
                  </label>
                </li>))}
            </ul>
            <div className="grid gap-3 rounded-xl border border-line p-4 md:grid-cols-3">
              <Field label="Sumber rekomendasi" value={source} maxLength={80} onChange={e => setSource(e.target.value)} placeholder="Mis. ChatGPT, Gemini, pelatih" />
              <Select label="Status" value={status} onChange={e => setStatus(e.target.value as RecStatus)}>{REC_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</Select>
              <Field label="Tanggal mulai" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} hint={status === 'active' && !startDate ? 'Kosong = hari ini' : 'Opsional'} />
            </div>
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setPreview(null)}>Batal</Button>
              <Button onClick={onSave} loading={saving} disabled={chosen.length === 0}>Simpan {chosen.length} rekomendasi</Button></div>
          </div>)}
      </Card>

      <Card className="mt-4">
        <CardHeader icon={Sparkles} title="Rekomendasimu" />
        <div role="group" aria-label="Filter status" className="mb-4 flex flex-wrap gap-2">
          {(['all', ...REC_STATUSES.map(s => s.value)] as (RecStatus | 'all')[]).map(s => (
            <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)}
              className={clsx('min-h-[36px] rounded-full border px-3 text-xs font-semibold', filter === s ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400' : 'border-line text-muted hover:text-fg')}>
              {s === 'all' ? `Semua (${recs.length})` : `${REC_STATUSES.find(x => x.value === s)!.label} (${recs.filter(r => r.status === s).length})`}</button>))}
        </div>
        {q.loading && !q.data ? <ListSkeleton /> : shown.length === 0 ? (
          <EmptyState icon={Sparkles} title={recs.length ? 'Tidak ada rekomendasi di filter ini' : 'Belum ada rekomendasi'} hint="Ikuti langkah 1–3 di atas untuk menambahkan rekomendasi pertamamu." />
        ) : <ul className="space-y-3">{shown.map(r => <RecCard key={r.id} rec={r} today={today} onChanged={q.reload} onDelete={() => setDel(r)} />)}</ul>}
      </Card>

      <ConfirmDialog open={!!del} danger title="Hapus rekomendasi?" confirmLabel="Hapus" loading={deleting}
        description={del ? `“${del.title}” akan dihapus permanen.` : undefined} onCancel={() => setDel(null)}
        onConfirm={async () => {
          if (!del) return; setDeleting(true)
          try { await deleteRecommendation(del.id); toast.success('Rekomendasi dihapus.'); setDel(null); q.reload() } catch (e) { toast.error(errMsg(e)) } finally { setDeleting(false) }
        }} />
    </>
  )
}

function RecCard({ rec, today, onChanged, onDelete }: { rec: AiRecommendation; today: string; onChanged: () => void; onDelete: () => void }) {
  const toast = useToast()
  const [status, setStatus] = useState(rec.status); const [start, setStart] = useState(rec.start_date ?? ''); const [note, setNote] = useState(rec.user_note ?? '')
  const [busy, setBusy] = useState(false); const [open, setOpen] = useState(false)
  useEffect(() => { setStatus(rec.status); setStart(rec.start_date ?? ''); setNote(rec.user_note ?? '') }, [rec])
  const dirty = status !== rec.status || start !== (rec.start_date ?? '') || note !== (rec.user_note ?? '')
  const flags = safetyFlags(rec.title, rec.body, rec.rationale)

  async function save() {
    if (note.length > 1000) { toast.error('Catatan maksimal 1000 karakter.'); return }
    setBusy(true)
    try {
      await updateRecommendation(rec.id, { status, start_date: start || (status === 'active' ? today : null), user_note: note.trim() || null })
      toast.success('Rekomendasi diperbarui.'); onChanged()
    } catch (e) { toast.error(errMsg(e)) } finally { setBusy(false) }
  }

  return (
    <li className="rounded-xl border border-line bg-raised/50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{rec.title}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5"><Badge tone="good">{catLabel(rec.category)}</Badge><Badge tone={statusTone(rec.status)}>{REC_STATUSES.find(s => s.value === rec.status)?.label}</Badge>
            <Badge>{rec.source}</Badge><Badge>{fullDate(rec.created_at.slice(0, 10))}</Badge>{rec.start_date && <Badge>Mulai {fullDate(rec.start_date)}</Badge>}</div>
        </div>
        <div className="flex gap-1"><Button variant="ghost" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label={`${open ? 'Tutup' : 'Ubah'} ${rec.title}`}><Pencil size={16} aria-hidden /></Button>
          <Button variant="ghost" onClick={onDelete} aria-label={`Hapus ${rec.title}`}><Trash2 size={16} aria-hidden /></Button></div>
      </div>
      <p className="mt-2 whitespace-pre-line text-sm">{rec.body}</p>
      {rec.rationale && <p className="mt-2 text-sm text-muted"><span className="font-semibold text-fg">Alasan: </span>{rec.rationale}</p>}
      {flags.length > 0 && <p className="mt-2 text-xs text-warn">Peringatan: isi ini {flags.join(', ')}. Pertimbangkan ulang atau konsultasikan dengan tenaga profesional.</p>}
      {(open || rec.user_note) && !open && <p className="mt-2 rounded-lg bg-surface p-2 text-sm"><span className="text-muted">Catatanmu: </span>{rec.user_note}</p>}
      {open && (
        <div className="mt-3 grid gap-3 border-t border-line pt-3 md:grid-cols-2">
          <Select label="Status" value={status} onChange={e => { const s = e.target.value as RecStatus; setStatus(s); if (s === 'active' && !start) setStart(today) }}>{REC_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</Select>
          <Field label="Tanggal mulai" type="date" value={start} onChange={e => setStart(e.target.value)} />
          <div className="md:col-span-2"><TextArea label="Catatanmu" value={note} maxLength={1000} onChange={e => setNote(e.target.value)} /></div>
          <div className="md:col-span-2 flex justify-end"><Button onClick={save} loading={busy} disabled={!dirty}>Simpan perubahan</Button></div>
        </div>)}
    </li>
  )
}
