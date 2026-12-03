import { describe, expect, it } from 'vitest'
import { csvCell, toCSV } from '@/lib/report/csv'
import { buildReport, type UserData } from '@/lib/report/build'
import { parseReportText, planImport, MAX_IMPORT_BYTES } from '@/lib/report/importer'
import { AI_PROMPT, parseRecommendations, safetyFlags } from '@/lib/recs/parse'

const empty = (): UserData => ({
  profile: { display_name: 'Rafi', timezone: 'Asia/Jakarta', weekly_training_goal: 3 },
  exercises: [{ id: 'e1', user_id: null, name: 'Push-up', category: 'push', measure: 'reps', uses_load: false, description: null, is_archived: false }],
  plans: [], planItems: [], sessions: [], nutrition: [], recovery: [], habits: [], habitLogs: [], recs: [],
})

describe('parseRecommendations', () => {
  it('membaca teks berlabel beberapa blok', () => {
    const r = parseRecommendations(`Judul: Tambah hari istirahat\nKategori: Recovery\nIsi: Jadwalkan satu hari istirahat.\nLanjutan baris.\nAlasan: 5 hari latihan beruntun.\n---\nJudul: Sarapan teratur\nKategori: nutrisi\nIsi: Sarapan 5 hari/minggu.`)
    expect(r.ok && r.items.length).toBe(2)
    if (r.ok) {
      expect(r.items[0].draft).toMatchObject({ title: 'Tambah hari istirahat', category: 'recovery', rationale: '5 hari latihan beruntun.' })
      expect(r.items[0].draft!.body).toContain('Lanjutan baris.')
      expect(r.items[1].draft!.category).toBe('nutrition')
    }
  })
  it('membaca JSON (array, objek pembungkus, dan code fence)', () => {
    const one = { title: 'A', category: 'Training', body: 'B' }
    for (const s of [JSON.stringify([one]), JSON.stringify({ recommendations: [one] }), '```json\n' + JSON.stringify([one]) + '\n```']) {
      const r = parseRecommendations(s); expect(r.ok && r.items[0].draft?.category).toBe('training')
    }
  })
  it('validasi: field wajib, kategori tidak dikenal, JSON rusak, kosong, terlalu banyak', () => {
    const r = parseRecommendations(JSON.stringify([{ title: '', category: 'xyz', body: '' }]))
    expect(r.ok && r.items[0].errors.length).toBe(3)
    expect(parseRecommendations('[{"title":').ok).toBe(false)
    expect(parseRecommendations('   ').ok).toBe(false)
    expect(parseRecommendations('teks bebas tanpa label').ok).toBe(false)
    const many = JSON.stringify(Array.from({ length: 21 }, () => ({ title: 'a', category: 'habit', body: 'b' })))
    expect(parseRecommendations(many).ok).toBe(false)
  })
  it('pemindai keamanan menandai suplemen, diagnosis, diet ekstrem', () => {
    expect(safetyFlags('Konsumsi kreatin 5 mg setiap hari')).toHaveLength(1)
    expect(safetyFlags('Kamu menderita penyakit jantung')).toContain('terdengar seperti diagnosis medis')
    expect(safetyFlags('Lakukan defisit kalori dan crash diet')).toContain('menganjurkan defisit kalori atau diet ekstrem')
    expect(safetyFlags('Tidur 7–9 jam dan tambah hari istirahat')).toEqual([])
  })
  it('prompt AI memuat aturan keselamatan', () => {
    expect(AI_PROMPT).toMatch(/Jangan mengarang data/); expect(AI_PROMPT).toMatch(/suplemen/); expect(AI_PROMPT).toMatch(/diagnosis/)
  })
})

describe('CSV', () => {
  it('escape koma, kutip, newline; cegah formula injection', () => {
    expect(csvCell('a,b')).toBe('"a,b"'); expect(csvCell('say "hi"')).toBe('"say ""hi"""'); expect(csvCell('x\ny')).toBe('"x\ny"')
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)"); expect(csvCell('@cmd')).toBe("'@cmd"); expect(csvCell('-5')).toBe('-5')
    expect(csvCell(null)).toBe(''); expect(csvCell(0)).toBe('0'); expect(csvCell(false)).toBe('false')
    expect(toCSV(['a', 'b'], [[1, 'x']])).toBe('a,b\r\n1,x\r\n')
  })
})

describe('report build → parse → plan (round trip)', () => {
  const d = empty()
  d.sessions = [{ id: 's1', user_id: 'u', plan_id: null, performed_on: '2026-12-01', duration_minutes: 30, notes: null, created_at: '', sets: [
    { id: 'x', user_id: 'u', session_id: 's1', exercise_id: 'e1', set_number: 1, reps: 10, duration_seconds: null, load_kg: null, difficulty: 7, notes: null }] }]
  d.nutrition = [{ id: 'n', user_id: 'u', logged_on: '2026-12-01', meal: 'lunch', food_name: 'Nasi', portion: '1 piring', protein_g: 5, estimated_kcal: null, notes: null, created_at: '' }]
  const report = buildReport(d, { now: new Date('2026-12-02T00:00:00Z') })
  const text = JSON.stringify(report)

  it('laporan memuat struktur wajib sesuai spesifikasi', () => {
    for (const k of ['profile', 'training_history', 'nutrition_history', 'recovery_history', 'habit_history', 'recommendations', 'generated_at']) expect(report).toHaveProperty(k)
    expect(JSON.stringify(report)).not.toMatch(/user_id|email|access_token/)
  })
  it('hasil ekspor dapat diimpor ulang; data identik terdeteksi duplikat', async () => {
    const r = parseReportText(text)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.parsed.errors).toEqual([])
    const plan = await planImport(r.parsed, d)
    expect(plan.sections.training_history).toMatchObject({ duplicates: 1, errors: 0 }); expect(plan.sections.training_history.fresh).toHaveLength(0)
    expect(plan.sections.nutrition_history.duplicates).toBe(1)
    const plan2 = await planImport(r.parsed, empty())
    expect(plan2.sections.training_history.fresh).toHaveLength(1); expect(plan2.newExercises).toEqual([])
  })
  it('exercise yang belum ada ditandai untuk dibuat otomatis; duplikat dalam file terdeteksi', async () => {
    const t = { date: '2026-12-02', sets: [{ exercise: 'Dips', set_number: 1, reps: 8 }] }
    const r = parseReportText(JSON.stringify({ training_history: [t, t] }))
    if (!r.ok) throw new Error('parse')
    const plan = await planImport(r.parsed, empty())
    expect(plan.newExercises).toEqual(['Dips']); expect(plan.sections.training_history).toMatchObject({ duplicates: 1 })
    expect(plan.sections.training_history.fresh).toHaveLength(1)
  })
})

describe('parseReportText: validasi & error', () => {
  it('menolak JSON rusak, bukan objek, app salah, versi baru, tanpa bagian, terlalu besar', () => {
    expect(parseReportText('{oops')).toMatchObject({ ok: false })
    expect(parseReportText('[]')).toMatchObject({ ok: false })
    expect(parseReportText('{"app":"Lain","training_history":[]}')).toMatchObject({ ok: false })
    expect(parseReportText('{"schema_version":99,"training_history":[]}')).toMatchObject({ ok: false })
    expect(parseReportText('{"foo":1}')).toMatchObject({ ok: false })
    expect(parseReportText('x'.repeat(MAX_IMPORT_BYTES + 1))).toMatchObject({ ok: false })
  })
  it('baris tidak valid dilaporkan per-baris dan tidak ikut diimpor', () => {
    const r = parseReportText(JSON.stringify({
      nutrition_history: [
        { date: '2026-12-01', meal: 'lunch', food: 'Nasi' },
        { date: '2026-13-45', meal: 'lunch', food: 'X' },
        { date: '2026-12-01', meal: 'brunch', food: 'Y' },
        { date: '2026-12-01', meal: 'dinner', food: 'Z', protein_g: -3 },
      ],
      recovery_history: 'bukan array',
    }))
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.parsed.data.nutrition_history).toHaveLength(1)
      expect(r.parsed.errors.filter(e => e.section === 'nutrition_history')).toHaveLength(3)
      expect(r.parsed.errors.find(e => e.section === 'recovery_history')?.index).toBe(-1)
    }
  })
  it('set tanpa reps/duration ditolak; field tak dikenal diabaikan', () => {
    const r = parseReportText(JSON.stringify({ training_history: [{ date: '2026-12-01', extra: 1, sets: [{ exercise: 'A', set_number: 1 }] }] }))
    expect(r.ok && r.parsed.errors).toHaveLength(1)
  })
})
