import { chunk, db, fetchAll, unwrap } from '@/lib/db'
import type { WorkoutSession, WorkoutSet } from '@/types/domain'

export interface SetInput {
  exercise_id: string
  set_number: number
  reps: number | null
  duration_seconds: number | null
  load_kg: number | null
  difficulty: number | null
  notes?: string | null
}
export interface SessionInput {
  performed_on: string
  plan_id: string | null
  duration_minutes: number | null
  notes: string | null
  sets: SetInput[]
}

export interface SessionWithSets extends WorkoutSession { sets: WorkoutSet[] }

export async function listSessions(from?: string, to?: string): Promise<WorkoutSession[]> {
  return fetchAll<WorkoutSession>(
    (a, b) => {
      let q = db().from('workout_sessions').select('*')
      if (from) q = q.gte('performed_on', from)
      if (to) q = q.lte('performed_on', to)
      return q.order('performed_on', { ascending: false }).order('created_at', { ascending: false }).range(a, b)
    },
    'Riwayat latihan gagal dimuat.',
  )
}

export async function listSetsFor(sessionIds: string[]): Promise<WorkoutSet[]> {
  const out: WorkoutSet[] = []
  for (const ids of chunk(sessionIds, 80)) {
    out.push(...await fetchAll<WorkoutSet>(
      (a, b) => db().from('workout_sets').select('*').in('session_id', ids).order('set_number', { ascending: true }).range(a, b),
      'Data set gagal dimuat.',
    ))
  }
  return out
}

export async function listSessionsWithSets(from?: string, to?: string): Promise<SessionWithSets[]> {
  const sessions = await listSessions(from, to)
  const sets = await listSetsFor(sessions.map(s => s.id))
  const bySession = new Map<string, WorkoutSet[]>()
  for (const s of sets) {
    const arr = bySession.get(s.session_id) ?? []
    arr.push(s)
    bySession.set(s.session_id, arr)
  }
  return sessions.map(s => ({ ...s, sets: bySession.get(s.id) ?? [] }))
}

/** Menyimpan sesi lalu set-nya. Bila set gagal, sesi dibatalkan agar tidak ada sesi kosong. */
export async function createSession(userId: string, input: SessionInput): Promise<string> {
  const c = db()
  const res = await c.from('workout_sessions').insert({
    user_id: userId, plan_id: input.plan_id, performed_on: input.performed_on,
    duration_minutes: input.duration_minutes, notes: input.notes,
  }).select('id').single()
  const { id } = unwrap(res, 'Sesi latihan gagal disimpan.') as { id: string }
  try {
    if (input.sets.length) {
      unwrap(await c.from('workout_sets').insert(
        input.sets.map(s => ({ ...s, notes: s.notes ?? null, user_id: userId, session_id: id })),
      ).select('id'), 'Set latihan gagal disimpan.')
    }
  } catch (e) {
    await c.from('workout_sessions').delete().eq('id', id)
    throw e
  }
  return id
}

export async function deleteSession(id: string): Promise<void> {
  unwrap(await db().from('workout_sessions').delete().eq('id', id).select('id'), 'Sesi gagal dihapus.')
}
