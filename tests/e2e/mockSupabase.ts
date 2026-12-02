/**
 * Mock in-memory untuk pengujian E2E (hanya dipakai saat `vite --mode e2e`).
 * Meniru sebagian kecil API supabase-js yang dipakai aplikasi. BUKAN bagian build produksi.
 */
type Row = Record<string, any>
type Filter = (r: Row) => boolean

const uid = () => (crypto as any).randomUUID() as string
const USER_ID = '00000000-0000-4000-8000-000000000001'
const now = () => new Date().toISOString()

const BUILTIN = [
  ['Push-up', 'push', 'reps', false], ['Pull-up', 'pull', 'reps', false], ['Squat', 'legs', 'reps', false],
  ['Reverse lunge', 'legs', 'reps', false], ['Plank', 'core', 'duration', false], ['Backpack row', 'pull', 'reps', true],
  ['Glute bridge', 'legs', 'reps', false], ['Pike push-up', 'push', 'reps', false], ['Dead bug', 'core', 'reps', false],
  ['Calf raise', 'legs', 'reps', false],
]
const DEFAULT_HABITS = [['Minum air', 'hydration', 8], ['Makan teratur', 'nutrition', 3], ['Sarapan', 'nutrition', 1], ['Latihan', 'training', 1], ['Tidur teratur', 'sleep', 1], ['Mobilitas', 'mobility', 1], ['Istirahat', 'recovery', 1]]

const tables: Record<string, Row[]> = {
  profiles: [{ id: USER_ID, display_name: 'Rafi', timezone: 'Asia/Jakarta', weekly_training_goal: 3, created_at: now(), updated_at: now() }],
  exercises: BUILTIN.map(([name, category, measure, uses_load]) => ({ id: uid(), user_id: null, name, category, measure, uses_load, description: null, is_archived: false, created_at: now() })),
  workout_plans: [], plan_exercises: [], workout_sessions: [], workout_sets: [], nutrition_logs: [], recovery_logs: [],
  habit_definitions: DEFAULT_HABITS.map(([name, category, target_per_day]) => ({ id: uid(), user_id: USER_ID, name, category, target_per_day, is_default: true, is_archived: false, created_at: now() })),
  habit_logs: [], ai_recommendations: [],
}
// Persist antar reload halaman (hanya untuk pengujian).
try {
  const saved = sessionStorage.getItem('__mockDb')
  if (saved) Object.assign(tables, JSON.parse(saved))
} catch { /* abaikan */ }
const persist = () => { try { sessionStorage.setItem('__mockDb', JSON.stringify(tables)) } catch { /* abaikan */ } }
const uniques: Record<string, string[][]> = {
  recovery_logs: [['user_id', 'log_date']], habit_logs: [['habit_id', 'log_date']],
  habit_definitions: [['user_id', 'name']], exercises: [['user_id', 'name']],
}
const fks: Record<string, { table: string; col: string; guard: string }[]> = {
  exercises: [{ table: 'workout_sets', col: 'exercise_id', guard: 'id' }, { table: 'plan_exercises', col: 'exercise_id', guard: 'id' }],
}
const cascade: Record<string, { table: string; col: string }[]> = {
  workout_sessions: [{ table: 'workout_sets', col: 'session_id' }], workout_plans: [{ table: 'plan_exercises', col: 'plan_id' }],
  habit_definitions: [{ table: 'habit_logs', col: 'habit_id' }],
}

function conflict(table: string, row: Row, ignoreId?: string): boolean {
  return (uniques[table] ?? []).some(cols => tables[table].some(r => r.id !== ignoreId && cols.every(c => String(r[c] ?? '').toLowerCase() === String(row[c] ?? '').toLowerCase())))
}

class Builder implements PromiseLike<any> {
  private op: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select'
  private filters: Filter[] = []
  private payload: any
  private opts: any
  private orders: { col: string; asc: boolean }[] = []
  private rng: [number, number] | null = null
  private lim: number | null = null
  private mode: 'many' | 'single' | 'maybe' = 'many'
  constructor(private table: string) {}
  select() { return this }
  insert(p: any) { this.op = 'insert'; this.payload = p; return this }
  update(p: any) { this.op = 'update'; this.payload = p; return this }
  delete() { this.op = 'delete'; return this }
  upsert(p: any, o?: any) { this.op = 'upsert'; this.payload = p; this.opts = o; return this }
  eq(c: string, v: any) { this.filters.push(r => r[c] === v); return this }
  in(c: string, v: any[]) { this.filters.push(r => v.includes(r[c])); return this }
  gte(c: string, v: any) { this.filters.push(r => r[c] >= v); return this }
  lte(c: string, v: any) { this.filters.push(r => r[c] <= v); return this }
  order(col: string, o?: { ascending?: boolean }) { this.orders.push({ col, asc: o?.ascending !== false }); return this }
  range(a: number, b: number) { this.rng = [a, b]; return this }
  limit(n: number) { this.lim = n; return this }
  single() { this.mode = 'single'; return this }
  maybeSingle() { this.mode = 'maybe'; return this }
  then<T1, T2>(ok?: any, bad?: any): Promise<T1 | T2> { return Promise.resolve(this.run()).then(ok, bad) }

  private run(): { data: any; error: any } {
    const t = tables[this.table]
    const err = (code: string, message: string) => ({ data: null, error: { code, message } })
    let out: Row[] = []
    if (this.op === 'insert' || this.op === 'upsert') {
      const items: Row[] = Array.isArray(this.payload) ? this.payload : [this.payload]
      for (const it of items) {
        const row: Row = { id: uid(), created_at: now(), updated_at: now(), ...it }
        if (this.table === 'exercises') row.is_archived = row.is_archived ?? false
        if (this.table === 'workout_sets') {
          if (row.reps == null && row.duration_seconds == null) return err('23514', 'check violation')
          if (!tables.workout_sessions.some(s => s.id === row.session_id)) return err('23503', 'fk')
        }
        if (this.op === 'upsert') {
          const cols = String(this.opts?.onConflict ?? '').split(',')
          const ex = t.find(r => cols.every(c => r[c] === row[c]))
          if (ex) { Object.assign(ex, it, { updated_at: now() }); out.push(ex); continue }
        }
        if (conflict(this.table, row)) return err('23505', 'duplicate')
        t.push(row); out.push(row)
      }
    } else if (this.op === 'update') {
      out = t.filter(r => this.filters.every(f => f(r)))
      for (const r of out) Object.assign(r, this.payload, { updated_at: now() })
    } else if (this.op === 'delete') {
      const hit = t.filter(r => this.filters.every(f => f(r)))
      for (const r of hit) {
        for (const fk of fks[this.table] ?? []) if (tables[fk.table].some(x => x[fk.col] === r.id)) return err('23503', 'fk violation')
      }
      for (const r of hit) {
        t.splice(t.indexOf(r), 1)
        for (const c of cascade[this.table] ?? []) tables[c.table] = tables[c.table].filter(x => x[c.col] !== r.id)
        if (this.table === 'workout_plans') tables.workout_sessions.forEach(s => { if (s.plan_id === r.id) s.plan_id = null })
      }
      out = hit
    } else {
      out = t.filter(r => this.filters.every(f => f(r)))
      for (const o of [...this.orders].reverse()) out = [...out].sort((a, b) => (a[o.col] > b[o.col] ? 1 : a[o.col] < b[o.col] ? -1 : 0) * (o.asc ? 1 : -1))
      if (this.rng) out = out.slice(this.rng[0], this.rng[1] + 1)
      if (this.lim != null) out = out.slice(0, this.lim)
    }
    if (this.op !== 'select') persist()
    const copy = JSON.parse(JSON.stringify(out))
    if (this.mode === 'single') return copy.length === 1 ? { data: copy[0], error: null } : err('PGRST116', 'single row expected')
    if (this.mode === 'maybe') return { data: copy[0] ?? null, error: null }
    return { data: copy, error: null }
  }
}

const user = { id: USER_ID, email: 'rafi@example.com' }
const session = { user, access_token: 'mock' }
const listeners = new Set<(e: string, s: any) => void>()
let signedIn = true

export const supabaseConfigError: string | null = null
export const getSupabaseConfigError = () => null
export const supabase: any = {
  from: (t: string) => new Builder(t),
  rpc: async () => ({ data: null, error: null }),
  auth: {
    getSession: async () => ({ data: { session: signedIn ? session : null } }),
    onAuthStateChange: (cb: any) => { listeners.add(cb); return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } } },
    signInWithPassword: async () => { signedIn = true; listeners.forEach(l => l('SIGNED_IN', session)); return { error: null } },
    signUp: async () => ({ data: { session }, error: null }),
    signOut: async () => { signedIn = false; listeners.forEach(l => l('SIGNED_OUT', null)); return { error: null } },
  },
}
;(window as any).__mockDb = tables
