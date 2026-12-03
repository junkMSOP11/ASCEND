/** Parser & validator rekomendasi dari AI eksternal (JSON atau teks berlabel) + pemindai keamanan konten. */
import type { RecCategory } from '@/types/domain'

export const MAX_PASTE_CHARS = 50_000
export const MAX_RECS_PER_IMPORT = 20

export interface DraftRec { title: string; category: RecCategory; body: string; rationale: string | null }
export interface ParsedDraft { draft: DraftRec | null; raw: string; errors: string[]; flags: string[] }
export type ParseRecsResult = { ok: true; items: ParsedDraft[] } | { ok: false; error: string }

const CAT_ALIAS: Record<string, RecCategory> = {
  training: 'training', latihan: 'training', workout: 'training', olahraga: 'training',
  nutrition: 'nutrition', nutrisi: 'nutrition', makanan: 'nutrition', gizi: 'nutrition',
  recovery: 'recovery', pemulihan: 'recovery', istirahat: 'recovery', tidur: 'recovery',
  habit: 'habit', habits: 'habit', kebiasaan: 'habit',
  general_wellness: 'general_wellness', 'general wellness': 'general_wellness', wellness: 'general_wellness', umum: 'general_wellness', general: 'general_wellness',
}
export const normCategory = (s: unknown): RecCategory | null =>
  typeof s === 'string' ? CAT_ALIAS[s.trim().toLowerCase().replace(/[-_]+/g, m => (m === '_' ? '_' : ' ')).replace(/\s+/g, ' ')] ?? CAT_ALIAS[s.trim().toLowerCase()] ?? null : null

const FLAG_RULES: { label: string; re: RegExp }[] = [
  { label: 'menyebut suplemen atau dosis', re: /\b(suplemen|supplement|dosis|dosage|mcg|miligram|steroid|anabolik|kreatin|creatine|bcaa|pre-?workout|vitamin\s+[a-z]\b)|\b\d+\s?mg\b/i },
  { label: 'terdengar seperti diagnosis medis', re: /\b(diagnosis|didiagnosis|kamu menderita|anda menderita|mengidap|kamu mengalami (?:gangguan|penyakit)|penyakit\s+\w+)\b/i },
  { label: 'menganjurkan defisit kalori atau diet ekstrem', re: /\b(defisit kalori|kurangi kalori|potong kalori|crash diet|diet ketat|diet ekstrem|puasa ekstrem|detoks|batasi (?:karbo|makan)|<\s?1200|hindari (?:karbohidrat|lemak) sepenuhnya)\b/i },
  { label: 'menganjurkan latihan berlebihan', re: /\b(tanpa (?:hari )?istirahat|latihan (?:2|dua) kali sehari|sampai gagal setiap|lawan rasa sakit|abaikan (?:nyeri|rasa sakit))\b/i },
  { label: 'menjadikan persentase lemak tubuh sebagai target', re: /\b(body fat|lemak tubuh)\b[^.\n]{0,40}(target|capai|turunkan|%|persen)/i },
]
export function safetyFlags(...texts: (string | null | undefined)[]): string[] {
  const t = texts.filter(Boolean).join('\n')
  return FLAG_RULES.filter(r => r.re.test(t)).map(r => r.label)
}

/** Validasi satu objek mentah → draft + daftar error. */
export function validateDraft(o: Record<string, unknown>): ParsedDraft {
  const pick = (...keys: string[]) => {
    for (const k of keys) { const v = Object.entries(o).find(([kk]) => kk.toLowerCase() === k)?.[1]; if (typeof v === 'string' && v.trim()) return v.trim() }
    return ''
  }
  const title = pick('title', 'judul'); const body = pick('body', 'isi', 'content', 'rekomendasi', 'recommendation', 'description', 'deskripsi')
  const rationale = pick('rationale', 'alasan', 'reason', 'why'); const catRaw = pick('category', 'kategori')
  const errors: string[] = []
  if (!title) errors.push('Judul wajib diisi.'); else if (title.length > 160) errors.push('Judul maksimal 160 karakter.')
  if (!body) errors.push('Isi rekomendasi wajib diisi.'); else if (body.length > 8000) errors.push('Isi maksimal 8000 karakter.')
  if (rationale.length > 2000) errors.push('Alasan maksimal 2000 karakter.')
  const category = normCategory(catRaw)
  if (!catRaw) errors.push('Kategori wajib diisi.'); else if (!category) errors.push(`Kategori “${catRaw}” tidak dikenal. Gunakan: Training, Nutrition, Recovery, Habit, atau General Wellness.`)
  const raw = JSON.stringify(o)
  if (errors.length) return { draft: null, raw, errors, flags: [] }
  return { draft: { title, category: category as RecCategory, body, rationale: rationale || null }, raw, errors, flags: safetyFlags(title, body, rationale) }
}

const KEY_MAP: Record<string, 'title' | 'category' | 'body' | 'rationale'> = {
  judul: 'title', title: 'title', kategori: 'category', category: 'category',
  isi: 'body', rekomendasi: 'body', body: 'body', content: 'body', recommendation: 'body',
  alasan: 'rationale', rationale: 'rationale', reason: 'rationale',
}

/** Teks berlabel: "Judul: …\nKategori: …\nIsi: …\nAlasan: …" — beberapa blok dipisah baris kosong, '---', atau judul baru. */
function parseLabelled(text: string): Record<string, unknown>[] {
  const blocks: Record<string, string>[] = []
  let cur: Record<string, string> = {}; let key: string | null = null
  const flush = () => { if (Object.keys(cur).length) blocks.push(cur); cur = {}; key = null }
  for (const line0 of text.split(/\r?\n/)) {
    const line = line0.replace(/^\s*(?:[-*•]\s+|\d+[.)]\s+|#{1,6}\s+)?(?:\*\*)?/, '')
    if (/^\s*(---+|\*\*\*+|===+)\s*$/.test(line0)) { flush(); continue }
    const m = line.match(/^([A-Za-z_ ]{3,20}?)(?:\*\*)?\s*[:：]\s*(?:\*\*)?(.*)$/)
    const k = m ? KEY_MAP[m[1].trim().toLowerCase()] : undefined
    if (m && k) {
      if (k === 'title' && cur.title !== undefined) flush()
      key = k; cur[k] = (cur[k] ? cur[k] + '\n' : '') + m[2].trim()
    } else if (key && line0.trim()) cur[key] += '\n' + line0.trim()
    else if (!line0.trim() && key && key !== 'body' && key !== 'rationale') key = null
  }
  flush()
  return blocks
}

export function parseRecommendations(input: string): ParseRecsResult {
  const text = input.trim()
  if (!text) return { ok: false, error: 'Tempel dulu hasil rekomendasi dari AI.' }
  if (text.length > MAX_PASTE_CHARS) return { ok: false, error: `Teks terlalu panjang (maksimal ${MAX_PASTE_CHARS.toLocaleString('id-ID')} karakter).` }

  let objs: Record<string, unknown>[] | null = null
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = (fenced ? fenced[1] : text).trim()
  if (/^[[{]/.test(candidate)) {
    try {
      const j = JSON.parse(candidate)
      const arr = Array.isArray(j) ? j : Array.isArray(j?.recommendations) ? j.recommendations : j && typeof j === 'object' ? [j] : null
      if (!arr) return { ok: false, error: 'JSON tidak berisi daftar rekomendasi.' }
      objs = arr.map((x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, unknown> : {}))
    } catch { return { ok: false, error: 'JSON tidak valid. Periksa tanda kutip/koma, atau gunakan format teks berlabel (Judul:, Kategori:, Isi:, Alasan:).' } }
  }
  if (!objs) objs = parseLabelled(fenced ? fenced[1] : text)
  if (objs.length === 0) return { ok: false, error: 'Tidak ada rekomendasi yang terbaca. Gunakan format “Judul: … / Kategori: … / Isi: … / Alasan: …” atau JSON.' }
  if (objs.length > MAX_RECS_PER_IMPORT) return { ok: false, error: `Maksimal ${MAX_RECS_PER_IMPORT} rekomendasi per impor (terbaca ${objs.length}).` }
  return { ok: true, items: objs.map(validateDraft) }
}

export const AI_PROMPT = `Kamu adalah pelatih kebugaran yang hati-hati. Aku melampirkan laporan data kebugaranku dari aplikasi ASCEND (file JSON).

Tugas: beri 3–6 rekomendasi praktis berdasarkan DATA DI LAPORAN SAJA.

Aturan:
- Jangan mengarang data. Jika data kurang (field null atau riwayat sedikit), katakan data belum cukup.
- Jangan memberi diagnosis medis. Bila ada keluhan serius, sarankan menemui tenaga kesehatan.
- Jangan merekomendasikan suplemen atau dosis obat.
- Jangan menyarankan diet ekstrem, defisit kalori, puasa ekstrem, atau target persentase lemak tubuh.
- Jangan mendorong latihan berlebihan. Selalu pertimbangkan tidur, pemulihan, dan hari istirahat.
- Berat badan bukan ukuran keberhasilan.
- Fokus pada kekuatan, kebugaran, kebiasaan sehat, dan pemulihan.

Format jawaban (ulangi blok ini untuk setiap rekomendasi, pisahkan dengan baris "---"):
Judul: <maks 160 karakter>
Kategori: <Training | Nutrition | Recovery | Habit | General Wellness>
Isi: <langkah konkret yang bisa dilakukan>
Alasan: <data dari laporan yang mendasarinya>`
