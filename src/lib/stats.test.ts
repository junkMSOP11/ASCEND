import { describe, expect, it } from 'vitest'
import { addDays, dateRange, isoWeekday, todayISO, weekStart } from '@/lib/date'
import { buildAnalytics, buckets, granularityFor, presetRange, validateRange } from '@/lib/analytics'
import {
  computeRecords, habitStreak, nutritionByDay, progression, recoveryReminders, recoveryStatus, sessionVolume,
  sleepMinutesFromTimes, stdev, type SessionWithSets,
} from '@/lib/stats'
import type { Exercise, HabitDefinition, HabitLog, RecoveryLog, WorkoutSet } from '@/types/domain'

const set = (p: Partial<WorkoutSet>): WorkoutSet => ({
  id: Math.random().toString(), user_id: 'u', session_id: 's', exercise_id: 'pu', set_number: 1,
  reps: null, duration_seconds: null, load_kg: null, difficulty: null, notes: null, ...p,
})
const session = (date: string, sets: WorkoutSet[]): SessionWithSets => ({
  id: date, user_id: 'u', plan_id: null, performed_on: date, duration_minutes: null, notes: null, created_at: date + 'T08:00:00Z', sets,
})
const rec = (date: string, p: Partial<RecoveryLog> = {}): RecoveryLog => ({
  id: date, user_id: 'u', log_date: date, sleep_start: null, sleep_end: null, sleep_minutes: null, sleep_quality: null,
  energy: null, fatigue: null, is_rest_day: false, body_notes: null, body_weight_kg: null, created_at: date, ...p,
})
const ex = (id: string, name: string, measure: 'reps' | 'duration' = 'reps'): Exercise =>
  ({ id, user_id: null, name, category: 'push', measure, uses_load: false, description: null, is_archived: false })

describe('date helpers', () => {
  it('isoWeekday: Senin=1 … Minggu=7', () => {
    expect(isoWeekday('2026-12-07')).toBe(1) // Senin
    expect(isoWeekday('2026-12-13')).toBe(7) // Minggu
  })
  it('weekStart & addDays melewati batas bulan/tahun', () => {
    expect(weekStart('2026-12-03')).toBe('2026-11-30')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(dateRange('2026-02-27', '2026-03-02')).toHaveLength(4)
  })
  it('todayISO memakai zona waktu', () => {
    const t = new Date('2026-12-02T20:00:00Z')
    expect(todayISO('Asia/Jakarta', t)).toBe('2026-12-03')
    expect(todayISO('UTC', t)).toBe('2026-12-02')
  })
})

describe('sleepMinutesFromTimes', () => {
  it('melewati tengah malam', () => expect(sleepMinutesFromTimes('23:00', '05:30')).toBe(390))
  it('hari yang sama', () => expect(sleepMinutesFromTimes('01:00', '08:00')).toBe(420))
  it('input tidak valid', () => expect(sleepMinutesFromTimes('', '08:00')).toBeNull())
})

describe('records & progression', () => {
  const sessions = [
    session('2026-12-01', [set({ reps: 10 }), set({ reps: 12, set_number: 2 })]),
    session('2026-12-03', [set({ reps: 15 }), set({ exercise_id: 'bk', load_kg: 20, reps: 8 })]),
  ]
  it('rekor repetisi terbanyak', () => {
    const r = computeRecords(sessions).get('pu')!
    expect(r.bestReps).toMatchObject({ value: 15, date: '2026-12-03' })
    expect(computeRecords(sessions).get('bk')!.bestLoad?.value).toBe(20)
  })
  it('progres = nilai terbaik per tanggal, urut naik', () => {
    expect(progression(sessions, 'pu', 'reps')).toEqual([{ date: '2026-12-01', value: 12 }, { date: '2026-12-03', value: 15 }])
  })
  it('volume: repetisi dan tonase', () => {
    expect(sessionVolume([set({ reps: 10, load_kg: 10 }), set({ reps: 5 })])).toEqual({ reps: 15, tonnage: 100, seconds: 0 })
  })
})

describe('reminders & status', () => {
  const today = '2026-12-03'
  it('mengingatkan mencatat bila belum ada log hari ini', () => {
    expect(recoveryReminders([], [], today).map(r => r.id)).toContain('log-today')
  })
  it('peringatan tidur kurang dari 7 jam (rata-rata) dengan bahasa non-medis', () => {
    const r = recoveryReminders([rec('2026-12-03', { sleep_minutes: 300 }), rec('2026-12-02', { sleep_minutes: 360 })], [], today)
    const w = r.find(x => x.id === 'short-sleep')!
    expect(w.text).toContain('5.5')
    expect(w.text.toLowerCase()).not.toMatch(/diagnos|penyakit|insomnia/)
  })
  it('pengingat hari istirahat setelah 5 hari latihan', () => {
    const sessions = ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'].map(d => session(d, []))
    expect(recoveryReminders([rec(today)], sessions, today).map(r => r.id)).toContain('rest-day')
    expect(recoveryReminders([rec(today, { is_rest_day: true, log_date: '2026-12-02' })], sessions, today).map(r => r.id)).not.toContain('rest-day')
  })
  it('status pemulihan', () => {
    expect(recoveryStatus(rec('d', { sleep_quality: 5, energy: 5, fatigue: 1 }))?.tone).toBe('good')
    expect(recoveryStatus(rec('d', { sleep_quality: 1, energy: 1, fatigue: 5 }))?.tone).toBe('low')
    expect(recoveryStatus(rec('d'))).toBeNull()
  })
})

describe('habits & nutrition', () => {
  const h: HabitDefinition = { id: 'h', user_id: 'u', name: 'Air', category: 'hydration', target_per_day: 2, is_default: false, is_archived: false }
  const log = (d: string, c: number): HabitLog => ({ id: d, user_id: 'u', habit_id: 'h', log_date: d, completed_count: c })
  it('streak berakhir kemarin bila hari ini belum tercapai', () => {
    expect(habitStreak(h, [log('2026-12-02', 2), log('2026-12-01', 3), log('2026-12-03', 1)], '2026-12-03')).toBe(2)
  })
  it('streak putus bila ada hari yang terlewat', () => {
    expect(habitStreak(h, [log('2026-12-03', 2), log('2026-12-01', 2)], '2026-12-03')).toBe(1)
  })
  it('nutrition: waktu makan unik & variasi', () => {
    const d = nutritionByDay([
      { id: '1', user_id: 'u', logged_on: 'x', meal: 'breakfast', food_name: 'Telur', portion: null, protein_g: 6, estimated_kcal: null, notes: null, created_at: '' },
      { id: '2', user_id: 'u', logged_on: 'x', meal: 'breakfast', food_name: 'telur ', portion: null, protein_g: 6, estimated_kcal: null, notes: null, created_at: '' },
      { id: '3', user_id: 'u', logged_on: 'x', meal: 'lunch', food_name: 'Nasi', portion: null, protein_g: null, estimated_kcal: null, notes: null, created_at: '' },
    ]).get('x')!
    expect(d).toMatchObject({ meals: 2, entries: 3, variety: 2, protein: 12 })
  })
  it('stdev', () => expect(stdev([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2))
})

describe('analytics', () => {
  const today = '2026-12-03'
  it('rentang & validasi', () => {
    expect(presetRange(7, today)).toEqual({ from: '2026-11-27', to: today })
    expect(validateRange({ from: '2026-12-05', to: '2026-12-01' }, today)).toMatch(/sebelum/)
    expect(validateRange({ from: '2026-12-01', to: '2026-12-09' }, today)).toMatch(/masa depan/)
    expect(validateRange({ from: '2025-01-01', to: today }, today)).toMatch(/maksimal/i)
    expect(validateRange({ from: '2026-11-01', to: today }, today)).toBeNull()
  })
  it('granularitas harian untuk ≤14 hari, mingguan di atasnya', () => {
    expect(granularityFor(presetRange(7, today))).toBe('day')
    expect(granularityFor(presetRange(30, today))).toBe('week')
    expect(buckets(presetRange(7, today), 'day')).toHaveLength(7)
  })
  it('buildAnalytics menghitung dari data nyata dan tidak mengarang data', () => {
    const empty = buildAnalytics({ range: presetRange(30, today), exercises: [], sessions: [], recovery: [], nutrition: [], habits: [], habitLogs: [] })
    expect(empty.summary.sessions).toBe(0)
    expect(empty.sleepAvgHours).toBeNull()
    expect(empty.habitAvg).toBeNull()
    expect(empty.weight).toEqual([])
    expect(empty.frequency.every(p => p.value === 0)).toBe(true)

    const a = buildAnalytics({
      range: presetRange(7, today),
      exercises: [ex('pu', 'Push-up'), ex('pl', 'Plank', 'duration')],
      sessions: [session('2026-12-01', [set({ reps: 10 }), set({ reps: 12, set_number: 2 })]), session('2026-12-03', [set({ exercise_id: 'pl', duration_seconds: 60 })])],
      recovery: [rec('2026-12-02', { sleep_minutes: 420, body_weight_kg: 70 }), rec('2026-12-03', { sleep_minutes: 480 })],
      nutrition: [], habits: [], habitLogs: [],
    })
    expect(a.summary).toEqual({ sessions: 2, trainingDays: 2 })
    expect(a.volume.reduce((s, p) => s + (p.value ?? 0), 0)).toBe(22)
    expect(a.progress['push-up'].pts.map(p => p.value)).toEqual([12])
    expect(a.progress.plank.pts.map(p => p.value)).toEqual([60])
    expect(a.sleepAvgHours).toBeCloseTo(7.5)
    expect(a.weight).toHaveLength(1)
  })
  it('data di luar rentang diabaikan', () => {
    const a = buildAnalytics({ range: presetRange(7, today), exercises: [], sessions: [session('2026-10-01', [])], recovery: [], nutrition: [], habits: [], habitLogs: [] })
    expect(a.summary.sessions).toBe(0)
  })
})
