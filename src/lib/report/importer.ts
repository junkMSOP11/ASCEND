/** Parsing, validasi, deteksi duplikasi, dan eksekusi impor laporan JSON ASCEND. */
import { chunk, db, unwrap } from '@/lib/db'
import { recHash } from '@/lib/report/hash'
import {
  SCHEMA_VERSION, SECTIONS, SECTION_SCHEMAS, type CustomExerciseItem, type HabitDefItem, type HabitLogItem,
  type NutritionItem, type PlanItem, type RecItem, type RecoveryItem, type SectionKey, type TrainingItem,
} from '@/lib/report/schema'
import type { UserData } from '@/lib/report/build'

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024
export const MAX_ROWS_PER_SECTION = 20_000

export interface RowError { section: SectionKey; index: number; message: string }

export interface ParsedData {
  training_history: TrainingItem[]; nutrition_history: NutritionItem[]; recovery_history: RecoveryItem[]
  habit_history: HabitLogItem[]; recommendations: RecItem[]; custom_exercises: CustomExerciseItem[]
  workout_plans: PlanItem[]; habit_definitions: HabitDefItem[]
}
export interface ParsedReport { data: ParsedData; errors: RowError[]; sectionsPresent: SectionKey[]; generatedAt: string | null }
export type ParseResult = { ok: true; parsed: ParsedReport } | { ok: false; error: string }

const emptyData = (): ParsedData => ({
  training_history: [], nutrition_history: [], recovery_history: [], habit_history: [], recommendations: [],
  custom_exercises: [], workout_plans: [], habit_definitions: [],
})

export function parseReportText(text: string): ParseResult {
  if (text.length > MAX_IMPORT_BYTES) return { ok: false, error: 'File terlalu besar (maksimal 5 MB).' }
  let raw: unknown
  try { raw = JSON.parse(text.replace(/^﻿/, '')) } catch { return { ok: false, error: 'File bukan JSON yang valid. Pastikan kamu memilih file laporan hasil ekspor ASCEND.' } }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'Struktur tidak dikenali: isi file harus berupa objek JSON.' }
  const o = raw as Record<string, unknown>
  if (o.app !== undefined && o.app !== 'ASCEND') return { ok: false, error: 'Ini bukan laporan ASCEND (field "app" tidak sesuai).' }
  if (typeof o.schema_version === 'number' && o.schema_version > SCHEMA_VERSION) return { ok: false, error: `Versi laporan (${o.schema_version}) lebih baru dari yang didukung (${SCHEMA_VERSION}). Perbarui aplikasi.` }

  const present = SECTIONS.filter(k => o[k] !== undefined)
  if (present.length === 0) return { ok: false, error: `Tidak ada bagian data yang dikenali. Bagian yang didukung: ${SECTIONS.join(', ')}.` }

  const data = emptyData(); const errors: RowError[] = []
  for (const key of present) {
    const arr = o[key]
    if (!Array.isArray(arr)) { errors.push({ section: key, index: -1, message: 'Bagian ini harus berupa daftar (array).' }); continue }
    if (arr.length > MAX_ROWS_PER_SECTION) return { ok: false, error: `Bagian "${key}" berisi lebih dari ${MAX_ROWS_PER_SECTION} baris.` }
    arr.forEach((row, index) => {
      const r = SECTION_SCHEMAS[key].safeParse(row)
      if (r.success) (data[key] as unknown[]).push(r.data)
      else {
        const i = r.error.issues[0]
        errors.push({ section: key, index, message: `${i.path.join('.') || 'baris'}: ${i.message}` })
      }
    })
  }
  return { ok: true, parsed: { data, errors, sectionsPresent: present, generatedAt: typeof o.generated_at === 'string' ? o.generated_at : null } }
}

// ─── Kunci duplikasi ───────────────────────────────────────────────────────
const lc = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()
export const trainingKey = (date: string, sets: { exercise: string; set_number: number; reps: number | null; duration_seconds: number | null; load_kg: number | null }[]) =>
  `${date}|${sets.map(s => `${lc(s.exercise)}:${s.set_number}:${s.reps ?? ''}:${s.duration_seconds ?? ''}:${s.load_kg ?? ''}`).sort().join(',')}`
export const nutritionKey = (date: string, meal: string, food: string, portion: string | null) => `${date}|${meal}|${lc(food)}|${lc(portion)}`
export const habitLogKey = (habit: string, date: string) => `${lc(habit)}|${date}`

export interface SectionPlan<T> { total: number; fresh: T[]; duplicates: number; errors: number }
export interface ImportPlan {
  sections: { [K in SectionKey]: SectionPlan<ParsedData[K][number]> }
  newExercises: string[]   // dibuat otomatis karena dipakai tetapi belum ada
  newHabits: string[]
  recHashes: Map<RecItem, string>
}

export async function planImport(p: ParsedReport, ex: UserData): Promise<ImportPlan> {
  const errCount = (k: SectionKey) => p.errors.filter(e => e.section === k).length
  function dedupe<T>(k: SectionKey, items: T[], key: (t: T) => string, existing: Set<string>): SectionPlan<T> {
    const seen = new Set(existing); const fresh: T[] = []; let dup = 0
    for (const it of items) { const kk = key(it); if (seen.has(kk)) dup++; else { seen.add(kk); fresh.push(it) } }
    return { total: items.length + errCount(k), fresh, duplicates: dup, errors: errCount(k) }
  }
  const d = p.data
  const exName = new Map(ex.exercises.map(e => [e.id, e.name]))
  const planName = new Map(ex.plans.map(x => [x.id, x.name]))
  const habitName = new Map(ex.habits.map(h => [h.id, h.name]))

  const existingTraining = new Set(ex.sessions.map(s => trainingKey(s.performed_on, s.sets.map(x => ({
    exercise: exName.get(x.exercise_id) ?? '', set_number: x.set_number, reps: x.reps, duration_seconds: x.duration_seconds, load_kg: x.load_kg != null ? Number(x.load_kg) : null })))))
  const existingRecoveryDates = new Set(ex.recovery.map(r => r.log_date))
  const hashes = new Map<RecItem, string>()
  for (const r of d.recommendations) hashes.set(r, await recHash(r.category, r.title, r.body))
  const existingHashes = new Set<string>()
  for (const r of ex.recs) existingHashes.add(r.import_hash ?? await recHash(r.category, r.title, r.body))

  const sections: ImportPlan['sections'] = {
    training_history: dedupe('training_history', d.training_history, t => trainingKey(t.date, t.sets), existingTraining),
    nutrition_history: dedupe('nutrition_history', d.nutrition_history, n => nutritionKey(n.date, n.meal, n.food, n.portion),
      new Set(ex.nutrition.map(n => nutritionKey(n.logged_on, n.meal, n.food_name, n.portion)))),
    recovery_history: dedupe('recovery_history', d.recovery_history, r => r.date, existingRecoveryDates),
    habit_history: dedupe('habit_history', d.habit_history, h => habitLogKey(h.habit, h.date),
      new Set(ex.habitLogs.map(l => habitLogKey(habitName.get(l.habit_id) ?? '', l.log_date)))),
    recommendations: dedupe('recommendations', d.recommendations, r => hashes.get(r)!, existingHashes),
    custom_exercises: dedupe('custom_exercises', d.custom_exercises, e => lc(e.name), new Set(ex.exercises.map(e => lc(e.name)))),
    workout_plans: dedupe('workout_plans', d.workout_plans, x => lc(x.name), new Set(ex.plans.map(x => lc(x.name)))),
    habit_definitions: dedupe('habit_definitions', d.habit_definitions, h => lc(h.name), new Set(ex.habits.map(h => lc(h.name)))),
  }

  // Referensi yang belum ada → akan dibuat otomatis.
  const knownEx = new Set([...ex.exercises.map(e => lc(e.name)), ...sections.custom_exercises.fresh.map(e => lc(e.name))])
  const needEx = new Map<string, string>()
  const addEx = (n: string) => { if (!knownEx.has(lc(n)) && !needEx.has(lc(n))) needEx.set(lc(n), n) }
  sections.training_history.fresh.forEach(s => s.sets.forEach(x => addEx(x.exercise)))
  sections.workout_plans.fresh.forEach(pl => pl.exercises.forEach(x => addEx(x.exercise)))
  const knownHabit = new Set([...ex.habits.map(h => lc(h.name)), ...sections.habit_definitions.fresh.map(h => lc(h.name))])
  const needHabit = new Map<string, string>()
  sections.habit_history.fresh.forEach(h => { if (!knownHabit.has(lc(h.habit)) && !needHabit.has(lc(h.habit))) needHabit.set(lc(h.habit), h.habit) })
  void planName
  return { sections, newExercises: [...needEx.values()], newHabits: [...needHabit.values()], recHashes: hashes }
}

// ─── Eksekusi ──────────────────────────────────────────────────────────────
export type ImportCounts = Partial<Record<SectionKey, number>> & { autoExercises?: number; autoHabits?: number }
export class ImportError extends Error {
  constructor(message: string, public counts: ImportCounts) { super(message) }
}

async function insertChunks(table: string, rows: Record<string, unknown>[], size = 500) {
  for (const part of chunk(rows, size)) unwrap(await db().from(table).insert(part).select('id'), `Gagal menyimpan ke ${table}.`)
}

export async function runImport(
  userId: string, plan: ImportPlan, selected: Set<SectionKey>, existing: UserData,
  onProgress?: (label: string, done: number, total: number) => void,
): Promise<ImportCounts> {
  const counts: ImportCounts = {}
  const S = plan.sections
  const steps = [...selected].length + 2
  let step = 0
  const tick = (label: string) => onProgress?.(label, ++step, steps)
  try {
    // 1. exercise
    tick('Exercise')
    const exId = new Map(existing.exercises.map(e => [lc(e.name), e.id]))
    const newEx: Record<string, unknown>[] = []
    if (selected.has('custom_exercises')) for (const e of S.custom_exercises.fresh) {
      const id = crypto.randomUUID(); exId.set(lc(e.name), id)
      newEx.push({ id, user_id: userId, name: e.name, category: e.category, measure: e.measure, uses_load: e.uses_load, description: e.description })
    }
    const usedBy = (name: string) => S.training_history.fresh.flatMap(s => s.sets).filter(x => lc(x.exercise) === lc(name))
    const needed = new Set<string>()
    if (selected.has('training_history')) S.training_history.fresh.forEach(s => s.sets.forEach(x => needed.add(lc(x.exercise))))
    if (selected.has('workout_plans')) S.workout_plans.fresh.forEach(p => p.exercises.forEach(x => needed.add(lc(x.exercise))))
    let auto = 0
    for (const name of plan.newExercises) {
      if (!needed.has(lc(name)) || exId.has(lc(name))) continue
      const sets = usedBy(name)
      const id = crypto.randomUUID(); exId.set(lc(name), id); auto++
      newEx.push({ id, user_id: userId, name, category: 'conditioning', uses_load: sets.some(x => x.load_kg), measure: sets.length && sets.every(x => x.reps == null) ? 'duration' : 'reps' })
    }
    await insertChunks('exercises', newEx)
    if (selected.has('custom_exercises')) counts.custom_exercises = S.custom_exercises.fresh.length
    counts.autoExercises = auto

    // 2. plan
    const planId = new Map(existing.plans.map(p => [lc(p.name), p.id]))
    if (selected.has('workout_plans')) {
      tick('Workout plan')
      const plans: Record<string, unknown>[] = []; const items: Record<string, unknown>[] = []
      for (const p of S.workout_plans.fresh) {
        const id = crypto.randomUUID(); planId.set(lc(p.name), id)
        plans.push({ id, user_id: userId, name: p.name, notes: p.notes, weekdays: [...new Set(p.weekdays)].sort() })
        const seen = new Set<string>()
        p.exercises.forEach((x, i) => {
          const eid = exId.get(lc(x.exercise)); if (!eid || seen.has(eid)) return; seen.add(eid)
          items.push({ user_id: userId, plan_id: id, exercise_id: eid, position: i, target_sets: x.target_sets, target_reps: x.target_reps, target_duration_seconds: x.target_duration_seconds })
        })
      }
      await insertChunks('workout_plans', plans); await insertChunks('plan_exercises', items)
      counts.workout_plans = plans.length
    }

    // 3. sesi + set (dengan pembatalan per batch bila set gagal)
    if (selected.has('training_history')) {
      tick('Riwayat latihan')
      let n = 0
      for (const part of chunk(S.training_history.fresh, 100)) {
        const sess = part.map(s => ({ id: crypto.randomUUID(), s }))
        unwrap(await db().from('workout_sessions').insert(sess.map(({ id, s }) => ({
          id, user_id: userId, plan_id: s.plan ? planId.get(lc(s.plan)) ?? null : null, performed_on: s.date, duration_minutes: s.duration_minutes, notes: s.notes,
        }))).select('id'), 'Gagal menyimpan sesi latihan.')
        try {
          const sets = sess.flatMap(({ id, s }) => {
            const seen = new Set<string>()
            return s.sets.flatMap(x => {
              const eid = exId.get(lc(x.exercise)); const k = `${eid}:${x.set_number}`
              if (!eid || seen.has(k)) return []; seen.add(k)
              return [{ user_id: userId, session_id: id, exercise_id: eid, set_number: x.set_number, reps: x.reps, duration_seconds: x.duration_seconds, load_kg: x.load_kg, difficulty: x.difficulty, notes: x.notes }]
            })
          })
          await insertChunks('workout_sets', sets)
        } catch (e) {
          await db().from('workout_sessions').delete().in('id', sess.map(x => x.id))
          throw e
        }
        n += part.length
      }
      counts.training_history = n
    }

    if (selected.has('nutrition_history')) {
      tick('Riwayat nutrisi')
      await insertChunks('nutrition_logs', S.nutrition_history.fresh.map(x => ({
        user_id: userId, logged_on: x.date, meal: x.meal, food_name: x.food, portion: x.portion, protein_g: x.protein_g, estimated_kcal: x.estimated_kcal, notes: x.notes })))
      counts.nutrition_history = S.nutrition_history.fresh.length
    }
    if (selected.has('recovery_history')) {
      tick('Riwayat pemulihan')
      await insertChunks('recovery_logs', S.recovery_history.fresh.map(x => ({
        user_id: userId, log_date: x.date, sleep_start: x.sleep_start, sleep_end: x.sleep_end, sleep_minutes: x.sleep_minutes, sleep_quality: x.sleep_quality,
        energy: x.energy, fatigue: x.fatigue, is_rest_day: x.is_rest_day, body_notes: x.body_notes, body_weight_kg: x.body_weight_kg })))
      counts.recovery_history = S.recovery_history.fresh.length
    }

    // kebiasaan
    const habitId = new Map(existing.habits.map(h => [lc(h.name), h.id]))
    const needHab = new Map<string, HabitDefItem>()
    if (selected.has('habit_definitions')) S.habit_definitions.fresh.forEach(h => needHab.set(lc(h.name), h))
    if (selected.has('habit_history')) for (const h of S.habit_history.fresh) {
      if (!habitId.has(lc(h.habit)) && !needHab.has(lc(h.habit))) needHab.set(lc(h.habit), { name: h.habit, category: h.category ?? 'other', target_per_day: h.target_per_day ?? 1 })
    }
    if (needHab.size) {
      const rows = [...needHab.values()].map(h => { const id = crypto.randomUUID(); habitId.set(lc(h.name), id); return { id, user_id: userId, name: h.name, category: h.category, target_per_day: h.target_per_day, is_default: false } })
      await insertChunks('habit_definitions', rows)
      counts.autoHabits = rows.length - (selected.has('habit_definitions') ? S.habit_definitions.fresh.length : 0)
      if (selected.has('habit_definitions')) counts.habit_definitions = S.habit_definitions.fresh.length
    }
    if (selected.has('habit_history')) {
      tick('Riwayat kebiasaan')
      await insertChunks('habit_logs', S.habit_history.fresh.flatMap(h => {
        const id = habitId.get(lc(h.habit)); return id ? [{ user_id: userId, habit_id: id, log_date: h.date, completed_count: h.completed_count }] : []
      }))
      counts.habit_history = S.habit_history.fresh.length
    }

    if (selected.has('recommendations')) {
      tick('Rekomendasi')
      await insertChunks('ai_recommendations', S.recommendations.fresh.map(r => ({
        user_id: userId, title: r.title, category: r.category, body: r.body, rationale: r.rationale, source: r.source, status: r.status,
        start_date: r.start_date, user_note: r.user_note, import_hash: plan.recHashes.get(r) ?? null, ...(r.created_at ? { created_at: r.created_at } : {}) })))
      counts.recommendations = S.recommendations.fresh.length
    }
    onProgress?.('Selesai', steps, steps)
    return counts
  } catch (e) {
    throw new ImportError(e instanceof Error ? e.message : 'Impor gagal.', counts)
  }
}
