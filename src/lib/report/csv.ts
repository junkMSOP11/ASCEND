import type { Report } from '@/lib/report/schema'

/** Cegah formula injection di Excel/Sheets: sel teks diawali = + - @ diberi tanda kutip tunggal. */
export function csvCell(v: unknown): string {
  if (v == null) return ''
  let s = typeof v === 'string' ? v : Array.isArray(v) ? v.join(';') : String(v)
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s))) s = "'" + s
  else if (typeof v === 'string' && /^[=@\t\r]/.test(s)) s = "'" + s
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

export function toCSV(columns: string[], rows: unknown[][]): string {
  return [columns, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

export type CsvKind = 'workout' | 'nutrition' | 'recovery' | 'habits' | 'recommendations'

export function reportToCSV(r: Report, kind: CsvKind): string {
  switch (kind) {
    case 'workout':
      return toCSV(['date', 'plan', 'session_duration_minutes', 'exercise', 'set_number', 'reps', 'duration_seconds', 'load_kg', 'difficulty', 'set_notes', 'session_notes'],
        r.training_history.flatMap(s => (s.sets.length ? s.sets : [null]).map(x => [s.date, s.plan, s.duration_minutes, x?.exercise, x?.set_number, x?.reps, x?.duration_seconds, x?.load_kg, x?.difficulty, x?.notes, s.notes])))
    case 'nutrition':
      return toCSV(['date', 'meal', 'food', 'portion', 'protein_g', 'estimated_kcal', 'notes'],
        r.nutrition_history.map(n => [n.date, n.meal, n.food, n.portion, n.protein_g, n.estimated_kcal, n.notes]))
    case 'recovery':
      return toCSV(['date', 'sleep_start', 'sleep_end', 'sleep_minutes', 'sleep_quality', 'energy', 'fatigue', 'is_rest_day', 'body_weight_kg', 'body_notes'],
        r.recovery_history.map(x => [x.date, x.sleep_start, x.sleep_end, x.sleep_minutes, x.sleep_quality, x.energy, x.fatigue, x.is_rest_day, x.body_weight_kg, x.body_notes]))
    case 'habits':
      return toCSV(['date', 'habit', 'category', 'completed_count', 'target_per_day'],
        r.habit_history.map(h => [h.date, h.habit, h.category, h.completed_count, h.target_per_day]))
    case 'recommendations':
      return toCSV(['created_at', 'title', 'category', 'status', 'start_date', 'source', 'body', 'rationale', 'user_note'],
        r.recommendations.map(x => [x.created_at, x.title, x.category, x.status, x.start_date, x.source, x.body, x.rationale, x.user_note]))
  }
}

/** Subset laporan berisi satu dataset saja, tetap dalam skema yang bisa diimpor ulang. */
export function reportSubset(r: Report, keys: (keyof Report)[]): Partial<Report> {
  const base: Partial<Report> = { app: r.app, schema_version: r.schema_version, generated_at: r.generated_at, about: r.about, profile: r.profile }
  for (const k of keys) (base as Record<string, unknown>)[k] = r[k]
  return base
}
