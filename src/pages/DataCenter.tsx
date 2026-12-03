import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { AlertTriangle, CheckCircle2, Database, Download, FileJson, FileSpreadsheet, ShieldCheck, Upload } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Badge, ErrorBanner, ListSkeleton } from '@/components/ui/Inputs'
import { useToast } from '@/components/ui/Toast'
import { errMsg } from '@/lib/db'
import { downloadText, stamp } from '@/lib/download'
import { useQuery } from '@/lib/hooks/useQuery'
import { useUid } from '@/lib/hooks/useToday'
import { buildReport, loadUserData, type UserData } from '@/lib/report/build'
import { reportSubset, reportToCSV, type CsvKind } from '@/lib/report/csv'
import {
  ImportError, MAX_IMPORT_BYTES, parseReportText, planImport, runImport, type ImportCounts, type ImportPlan, type ParsedReport,
} from '@/lib/report/importer'
import { SECTIONS, SECTION_LABEL, type Report, type SectionKey } from '@/lib/report/schema'

const DATASETS: { id: string; label: string; json: (keyof Report)[]; csv: CsvKind; count: (r: Report) => number; unit: string }[] = [
  { id: 'workout', label: 'Riwayat latihan', json: ['training_history', 'custom_exercises', 'workout_plans'], csv: 'workout', count: r => r.training_history.length, unit: 'sesi' },
  { id: 'nutrition', label: 'Riwayat nutrisi', json: ['nutrition_history'], csv: 'nutrition', count: r => r.nutrition_history.length, unit: 'catatan' },
  { id: 'recovery', label: 'Riwayat pemulihan', json: ['recovery_history'], csv: 'recovery', count: r => r.recovery_history.length, unit: 'hari' },
  { id: 'habits', label: 'Riwayat kebiasaan', json: ['habit_history', 'habit_definitions'], csv: 'habits', count: r => r.habit_history.length, unit: 'entri' },
  { id: 'recommendations', label: 'Rekomendasi', json: ['recommendations'], csv: 'recommendations', count: r => r.recommendations.length, unit: 'rekomendasi' },
]

type ImportState =
  | { kind: 'idle' }
  | { kind: 'reading' }
  | { kind: 'preview'; fileName: string; parsed: ParsedReport; plan: ImportPlan; selected: Set<SectionKey> }
  | { kind: 'importing'; label: string; done: number; total: number }
  | { kind: 'done'; counts: ImportCounts }
  | { kind: 'failed'; message: string; counts: ImportCounts }

export default function DataCenter() {
  const uid = useUid(); const toast = useToast()
  const q = useQuery(() => loadUserData(uid), [uid])
  const report = useMemo(() => (q.data ? buildReport(q.data) : null), [q.data])
  const [state, setState] = useState<ImportState>({ kind: 'idle' })
  const [confirm, setConfirm] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const exportJSON = (name: string, obj: unknown) => { downloadText(`ascend-${name}-${stamp()}.json`, JSON.stringify(obj, null, 2), 'application/json'); toast.success('File JSON diunduh.') }
  const exportCSV = (kind: CsvKind) => { if (report) { downloadText(`ascend-${kind}-${stamp()}.csv`, reportToCSV(report, kind), 'text/csv'); toast.success('File CSV diunduh.') } }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    setFileError(null)
    if (!/\.json$/i.test(f.name) && f.type !== 'application/json') { setFileError('Pilih file berekstensi .json hasil ekspor ASCEND.'); return }
    if (f.size > MAX_IMPORT_BYTES) { setFileError('File terlalu besar (maksimal 5 MB).'); return }
    setState({ kind: 'reading' })
    try {
      const parsed = parseReportText(await f.text())
      if (!parsed.ok) { setFileError(parsed.error); setState({ kind: 'idle' }); return }
      const existing: UserData = q.data ?? await loadUserData(uid)
      const plan = await planImport(parsed.parsed, existing)
      const selected = new Set<SectionKey>(SECTIONS.filter(k => plan.sections[k].fresh.length > 0))
      setState({ kind: 'preview', fileName: f.name, parsed: parsed.parsed, plan, selected })
    } catch (err) { setFileError(errMsg(err, 'File gagal dibaca.')); setState({ kind: 'idle' }) }
  }

  async function doImport() {
    if (state.kind !== 'preview') return
    setConfirm(false)
    const { plan, selected } = state
    setState({ kind: 'importing', label: 'Menyiapkan…', done: 0, total: 1 })
    try {
      const existing = await loadUserData(uid)  // data terbaru, hindari duplikasi dari sesi lain
      const fresh = await planImport(state.parsed, existing)
      void plan
      const counts = await runImport(uid, fresh, selected, existing, (label, done, total) => setState({ kind: 'importing', label, done, total }))
      setState({ kind: 'done', counts }); toast.success('Impor selesai.'); q.reload()
    } catch (err) {
      const counts = err instanceof ImportError ? err.counts : {}
      setState({ kind: 'failed', message: errMsg(err), counts }); toast.error('Impor berhenti karena error.'); q.reload()
    }
  }

  const sel = state.kind === 'preview' ? state : null
  const totalNew = sel ? [...sel.selected].reduce((a, k) => a + sel.plan.sections[k].fresh.length, 0) : 0

  return (
    <>
      <PageHeader eyebrow="Data Center" title="Data kamu" subtitle="Ekspor, cadangkan, dan pulihkan seluruh datamu. Datamu milikmu — selalu bisa diunduh." />
      {q.error && <ErrorBanner message={q.error} onRetry={q.reload} />}

      <Card className="mb-4 border-emerald-500/30 shadow-glow">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><h2 className="font-display text-3xl font-semibold">Laporan pribadi lengkap</h2>
            <p className="mt-1 max-w-xl text-sm text-muted">Semua riwayat dan pengaturan dalam satu file JSON yang mudah dibaca AI eksternal maupun diimpor kembali ke ASCEND.</p></div>
          <Button onClick={() => report && exportJSON('laporan-lengkap', report)} disabled={!report} className="min-h-[52px] px-6 tracking-wide"><Download size={18} aria-hidden />DOWNLOAD COMPLETE REPORT</Button>
        </div>
        {report && <p className="mt-3 text-xs text-muted">Termasuk: {report.summary.counts.training_sessions} sesi latihan · {report.summary.counts.nutrition_entries} catatan makan · {report.summary.counts.recovery_days} hari pemulihan · {report.summary.counts.habit_entries} entri kebiasaan · {report.summary.counts.recommendations} rekomendasi</p>}
      </Card>

      <Card className="mb-4">
        <CardHeader icon={Database} title="Ekspor per kategori" />
        {q.loading && !report ? <ListSkeleton rows={3} /> : (
          <ul className="divide-y divide-line">
            {DATASETS.map(d => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1"><p className="font-semibold">{d.label}</p><p className="text-sm text-muted">{report ? `${d.count(report)} ${d.unit}` : '—'}</p></div>
                <Button variant="secondary" disabled={!report} onClick={() => report && exportJSON(d.id, reportSubset(report, d.json))}><FileJson size={16} aria-hidden />JSON</Button>
                <Button variant="secondary" disabled={!report} onClick={() => exportCSV(d.csv)}><FileSpreadsheet size={16} aria-hidden />CSV</Button>
              </li>))}
          </ul>)}
      </Card>

      <Card>
        <CardHeader icon={Upload} title="Impor JSON" />
        <p className="mb-4 text-sm text-muted">Pilih file JSON hasil ekspor ASCEND. Kamu akan melihat pratinjau, duplikat dilewati otomatis, dan tidak ada yang tersimpan sebelum kamu mengonfirmasi.</p>
        <input ref={fileRef} type="file" accept=".json,application/json" className="sr-only" onChange={onFile} aria-label="Pilih file JSON" />
        <Button variant="secondary" onClick={() => fileRef.current?.click()} loading={state.kind === 'reading'} disabled={state.kind === 'importing'}><Upload size={16} aria-hidden />Pilih file JSON</Button>
        {fileError && <p role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger"><AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />{fileError}</p>}

        {sel && (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center gap-2"><Badge tone="good">{sel.fileName}</Badge>{sel.parsed.generatedAt && <Badge>Dibuat {new Date(sel.parsed.generatedAt).toLocaleDateString('id-ID')}</Badge>}</div>
            <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm">
              <thead className="text-left text-xs text-muted"><tr><th className="py-2 pr-3">Impor</th><th className="py-2 pr-3">Bagian</th><th className="py-2 pr-3 text-right">Total</th><th className="py-2 pr-3 text-right">Baru</th><th className="py-2 pr-3 text-right">Duplikat</th><th className="py-2 text-right">Error</th></tr></thead>
              <tbody>{SECTIONS.filter(k => sel.parsed.sectionsPresent.includes(k)).map(k => {
                const s = sel.plan.sections[k]
                return (
                  <tr key={k} className="border-t border-line">
                    <td className="py-3 pr-3"><input type="checkbox" className="h-5 w-5 accent-emerald-500" aria-label={`Impor ${SECTION_LABEL[k]}`} disabled={s.fresh.length === 0} checked={sel.selected.has(k)}
                      onChange={e => { const n = new Set(sel.selected); if (e.target.checked) n.add(k); else n.delete(k); setState({ ...sel, selected: n }) }} /></td>
                    <td className="py-3 pr-3 font-medium">{SECTION_LABEL[k]}</td><td className="py-3 pr-3 text-right tabular-nums">{s.total}</td>
                    <td className="py-3 pr-3 text-right tabular-nums text-emerald-400">{s.fresh.length}</td><td className="py-3 pr-3 text-right tabular-nums">{s.duplicates}</td>
                    <td className={`py-3 text-right tabular-nums ${s.errors ? 'text-danger' : ''}`}>{s.errors}</td></tr>)
              })}</tbody></table></div>
            {(sel.plan.newExercises.length > 0 || sel.plan.newHabits.length > 0) && (
              <p className="rounded-lg border border-line bg-raised/60 p-3 text-sm">Akan dibuat otomatis karena dipakai di data tetapi belum ada:
                {sel.plan.newExercises.length > 0 && <> exercise <strong>{sel.plan.newExercises.slice(0, 8).join(', ')}</strong>{sel.plan.newExercises.length > 8 && ' …'}</>}
                {sel.plan.newHabits.length > 0 && <> · kebiasaan <strong>{sel.plan.newHabits.slice(0, 8).join(', ')}</strong></>}.</p>)}
            {sel.parsed.errors.length > 0 && (
              <details className="rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm"><summary className="cursor-pointer font-semibold text-danger">{sel.parsed.errors.length} baris tidak valid (tidak akan diimpor)</summary>
                <ul className="mt-2 max-h-48 space-y-1 overflow-auto text-xs">{sel.parsed.errors.slice(0, 50).map((e, i) => <li key={i}><span className="text-muted">{SECTION_LABEL[e.section]}{e.index >= 0 ? ` #${e.index + 1}` : ''}:</span> {e.message}</li>)}</ul></details>)}
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setState({ kind: 'idle' })}>Batal</Button>
              <Button onClick={() => setConfirm(true)} disabled={totalNew === 0}>Impor {totalNew} data baru</Button></div>
          </div>)}

        {state.kind === 'importing' && (
          <div className="mt-6" role="status" aria-live="polite"><p className="text-sm">Mengimpor: {state.label}</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-raised"><div className="h-full bg-emerald-500 transition-all" style={{ width: `${Math.round((state.done / state.total) * 100)}%` }} /></div>
            <p className="mt-2 text-xs text-muted">Jangan tutup halaman ini sampai selesai.</p></div>)}
        {state.kind === 'done' && <ResultBox ok counts={state.counts} onClose={() => setState({ kind: 'idle' })} />}
        {state.kind === 'failed' && <ResultBox message={state.message} counts={state.counts} onClose={() => setState({ kind: 'idle' })} />}
      </Card>

      <p className="mt-6 flex items-start gap-2 text-sm text-muted"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-400" aria-hidden />
        <span>Datamu privat dan dilindungi Row Level Security. Untuk menghapus akun beserta seluruh data, buka <Link to="/settings" className="text-emerald-400 underline underline-offset-2">Settings</Link>. Ekspor dulu bila ingin menyimpan salinan.</span></p>

      <ConfirmDialog open={confirm} title="Impor data?" confirmLabel="Impor sekarang" onConfirm={doImport} onCancel={() => setConfirm(false)}
        description={`${totalNew} data baru akan ditambahkan ke akunmu. Data yang sudah ada tidak diubah atau ditimpa.`} />
    </>
  )
}

function ResultBox({ ok, message, counts, onClose }: { ok?: boolean; message?: string; counts: ImportCounts; onClose: () => void }) {
  const rows = Object.entries(counts).filter(([k, v]) => v && !k.startsWith('auto')) as [SectionKey, number][]
  return (
    <div className={`mt-6 rounded-xl border p-4 ${ok ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-danger/40 bg-danger/5'}`} role={ok ? 'status' : 'alert'}>
      <p className="flex items-center gap-2 font-semibold">{ok ? <CheckCircle2 size={18} className="text-emerald-400" aria-hidden /> : <AlertTriangle size={18} className="text-danger" aria-hidden />}{ok ? 'Impor selesai' : 'Impor berhenti sebagian'}</p>
      {message && <p className="mt-1 text-sm text-danger">{message}</p>}
      {rows.length > 0 && <ul className="mt-2 text-sm text-muted">{rows.map(([k, v]) => <li key={k}>{SECTION_LABEL[k]}: {v} diimpor</li>)}</ul>}
      {!ok && <p className="mt-2 text-xs text-muted">Bagian yang sudah tersimpan tetap ada. Impor ulang file yang sama aman: duplikat otomatis dilewati.</p>}
      <div className="mt-3 flex justify-end"><Button variant="secondary" onClick={onClose}>Tutup</Button></div>
    </div>
  )
}
