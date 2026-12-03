/**
 * Menjalankan SEMUA migrasi SQL di Postgres sungguhan (PGlite/WASM) dan menguji RLS, trigger, FK, dan hapus akun.
 * `auth` Supabase di-stub secukupnya (auth.users, auth.uid(), role anon/authenticated).
 */
import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
let db: PGlite
let sessionA = ''

async function as(user: string | null, fn: () => Promise<unknown>) {
  await db.exec(user ? `set role authenticated; select set_config('request.jwt.claim.sub','${user}',false);` : `set role anon; select set_config('request.jwt.claim.sub','',false);`)
  try { return await fn() } finally { await db.exec('reset role') }
}
const q = (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params)
const fails = async (p: Promise<unknown>, re?: RegExp) => { let err: Error | null = null; try { await p } catch (e) { err = e as Error } expect(err).not.toBeNull(); if (re) expect(err!.message).toMatch(re) }

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema public, auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
  `)
  const dir = join(__dirname, '../../supabase/migrations')
  for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await db.exec(readFileSync(join(dir, f), 'utf8'))
  await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ('${A}','a@x.id','{"display_name":"Alice"}'), ('${B}','b@x.id','{}')`)
}, 60_000)

describe('migrasi & trigger', () => {
  it('seed: 10 exercise bawaan dengan user_id NULL', async () => {
    expect((await q('select count(*)::int c from exercises where user_id is null')).rows[0].c).toBe(10)
  })
  it('handle_new_user membuat profil (nama dari metadata / default) dan 7 kebiasaan', async () => {
    expect((await q(`select display_name from profiles where id='${A}'`)).rows[0].display_name).toBe('Alice')
    expect((await q(`select display_name from profiles where id='${B}'`)).rows[0].display_name).toBe('Atlet')
    expect((await q(`select count(*)::int c from habit_definitions where user_id='${A}' and is_default`)).rows[0].c).toBe(7)
  })
  it('semua tabel public ber-RLS dan punya policy; semua PK bertipe uuid', async () => {
    const t = await q(`select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r'`)
    expect(t.rows.length).toBe(11); expect(t.rows.every(r => r.relrowsecurity)).toBe(true)
    const pol = await q(`select count(distinct tablename)::int c from pg_policies where schemaname='public'`)
    expect(pol.rows[0].c).toBe(11)
    const pk = await q(`select count(*)::int c from information_schema.columns col join information_schema.table_constraints tc on tc.table_name=col.table_name and tc.constraint_type='PRIMARY KEY' join information_schema.key_column_usage k on k.constraint_name=tc.constraint_name and k.column_name=col.column_name where col.table_schema='public' and col.data_type<>'uuid'`)
    expect(pk.rows[0].c).toBe(0)
  })
  it('migrasi Stage 3: kolom is_archived dan body_weight_kg ada', async () => {
    const c = await q(`select column_name from information_schema.columns where table_schema='public' and column_name in ('is_archived','body_weight_kg') order by 1`)
    expect(c.rows.map(r => r.column_name)).toEqual(['body_weight_kg', 'is_archived', 'is_archived'])
  })
})

describe('RLS: isolasi antar pengguna', () => {
  it('pengguna A bisa menulis & membaca datanya sendiri', async () => {
    await as(A, async () => {
      sessionA = (await q(`insert into workout_sessions (user_id, performed_on) values ('${A}','2026-12-01') returning id`)).rows[0].id as string
      const ex = (await q(`select id from exercises where name='Push-up'`)).rows[0].id
      await q(`insert into workout_sets (user_id, session_id, exercise_id, set_number, reps) values ('${A}','${sessionA}','${ex}',1,10)`)
      await q(`insert into nutrition_logs (user_id, meal, food_name) values ('${A}','lunch','Nasi')`)
      await q(`insert into recovery_logs (user_id, log_date, sleep_minutes, body_weight_kg) values ('${A}','2026-12-01',420,70.5)`)
      await q(`insert into ai_recommendations (user_id, title, category, body) values ('${A}','t','training','b')`)
      expect((await q('select count(*)::int c from workout_sets')).rows[0].c).toBe(1)
    })
  })
  it('pengguna B tidak melihat satu pun data A', async () => {
    await as(B, async () => {
      for (const t of ['workout_sessions', 'workout_sets', 'nutrition_logs', 'recovery_logs', 'ai_recommendations']) expect((await q(`select count(*)::int c from ${t}`)).rows[0].c, t).toBe(0)
      expect((await q('select count(*)::int c from profiles')).rows[0].c).toBe(1)           // hanya miliknya
      expect((await q('select count(*)::int c from habit_definitions')).rows[0].c).toBe(7)  // hanya miliknya
    })
  })
  it('B tidak bisa mengubah/menghapus data A (0 baris terpengaruh)', async () => {
    await as(B, async () => {
      expect((await q(`update workout_sessions set notes='hack' where id='${sessionA}' returning id`)).rows).toHaveLength(0)
      expect((await q(`delete from nutrition_logs returning id`)).rows).toHaveLength(0)
      expect((await q(`update profiles set display_name='Pwned' where id='${A}' returning id`)).rows).toHaveLength(0)
    })
    expect((await q(`select display_name from profiles where id='${A}'`)).rows[0].display_name).toBe('Alice')
  })
  it('B tidak bisa menyisipkan baris atas nama A, atau set ke sesi milik A', async () => {
    await as(B, async () => {
      await fails(q(`insert into nutrition_logs (user_id, meal, food_name) values ('${A}','lunch','x')`), /row-level security/)
      const ex = (await q(`select id from exercises where name='Squat'`)).rows[0].id
      await fails(q(`insert into workout_sets (user_id, session_id, exercise_id, set_number, reps) values ('${B}','${sessionA}','${ex}',1,5)`), /foreign key|violates/)
      await fails(q(`insert into workout_sets (user_id, session_id, exercise_id, set_number, reps) values ('${A}','${sessionA}','${ex}',9,5)`), /row-level security/)
    })
  })
  it('exercise custom A tidak terlihat dan tidak bisa dipakai B; exercise bawaan tidak bisa diubah/dihapus', async () => {
    let exA = ''
    await as(A, async () => { exA = (await q(`insert into exercises (user_id,name,category) values ('${A}','Dips','push') returning id`)).rows[0].id as string })
    await as(B, async () => {
      expect((await q(`select count(*)::int c from exercises where name='Dips'`)).rows[0].c).toBe(0)
      const s = (await q(`insert into workout_sessions (user_id) values ('${B}') returning id`)).rows[0].id
      await fails(q(`insert into workout_sets (user_id, session_id, exercise_id, set_number, reps) values ('${B}','${s}','${exA}',1,5)`), /row-level security/)
    })
    await as(A, async () => {
      expect((await q(`update exercises set name='X' where user_id is null returning id`)).rows).toHaveLength(0)
      expect((await q(`delete from exercises where user_id is null returning id`)).rows).toHaveLength(0)
      await fails(q(`insert into exercises (user_id,name,category) values (null,'Palsu','push')`), /row-level security/)
    })
  })
  it('anon tidak punya akses ke tabel mana pun', async () => {
    await as(null, async () => {
      for (const t of ['profiles', 'workout_sessions', 'nutrition_logs', 'exercises', 'ai_recommendations']) await fails(q(`select * from ${t}`), /permission denied/)
    })
  })
  it('fungsi hak istimewa tidak bisa dipanggil anon', async () => {
    await as(null, async () => { await fails(q('select delete_my_account()'), /permission denied/) })
  })
})

describe('constraint & integritas', () => {
  it('menolak data di luar rentang / enum tidak valid', async () => {
    await as(A, async () => {
      await fails(q(`insert into nutrition_logs (user_id, meal, food_name) values ('${A}','brunch','x')`), /check/)
      await fails(q(`insert into recovery_logs (user_id, log_date, sleep_quality) values ('${A}','2026-12-02',9)`), /check/)
      await fails(q(`insert into recovery_logs (user_id, log_date, body_weight_kg) values ('${A}','2026-12-03',5)`), /check/)
      await fails(q(`insert into ai_recommendations (user_id,title,category,body) values ('${A}','t','astrologi','b')`), /check/)
      await fails(q(`insert into ai_recommendations (user_id,title,category,body,status) values ('${A}','t','habit','b','done')`), /check/)
    })
  })
  it('satu catatan pemulihan per hari dan satu log kebiasaan per hari', async () => {
    await as(A, async () => {
      await fails(q(`insert into recovery_logs (user_id, log_date) values ('${A}','2026-12-01')`), /duplicate key/)
      const h = (await q(`select id from habit_definitions where user_id='${A}' limit 1`)).rows[0].id
      await q(`insert into habit_logs (user_id,habit_id,log_date,completed_count) values ('${A}','${h}','2026-12-01',1)`)
      await fails(q(`insert into habit_logs (user_id,habit_id,log_date) values ('${A}','${h}','2026-12-01')`), /duplicate key/)
    })
  })
  it('exercise yang dipakai di riwayat tidak bisa dihapus (FK), tetapi bisa diarsipkan', async () => {
    await as(A, async () => {
      const dips = (await q(`select id from exercises where name='Dips'`)).rows[0].id
      await q(`insert into workout_sets (user_id, session_id, exercise_id, set_number, duration_seconds) values ('${A}','${sessionA}','${dips}',1,30)`)
      await fails(q(`delete from exercises where id='${dips}'`), /foreign key/)
      expect((await q(`update exercises set is_archived=true where id='${dips}' returning id`)).rows).toHaveLength(1)
    })
  })
  it('set wajib punya reps atau durasi', async () => {
    await as(A, async () => {
      const ex = (await q(`select id from exercises where name='Plank'`)).rows[0].id
      await fails(q(`insert into workout_sets (user_id, session_id, exercise_id, set_number) values ('${A}','${sessionA}','${ex}',1)`), /check/)
    })
  })
  it('updated_at diperbarui otomatis', async () => {
    await as(A, async () => {
      const before = (await q(`select updated_at from profiles where id='${A}'`)).rows[0].updated_at as Date
      await new Promise(r => setTimeout(r, 15))
      await q(`update profiles set weekly_training_goal=4 where id='${A}'`)
      expect(((await q(`select updated_at from profiles where id='${A}'`)).rows[0].updated_at as Date).getTime()).toBeGreaterThan(before.getTime())
    })
  })
})
describe('hapus akun', () => {
  it('delete_my_account menghapus user dan seluruh datanya; data pengguna lain utuh', async () => {
    await as(A, async () => { await q('select delete_my_account()') })
    for (const t of ['profiles', 'workout_sessions', 'workout_sets', 'nutrition_logs', 'recovery_logs', 'habit_definitions', 'habit_logs', 'ai_recommendations', 'exercises']) {
      const col = t === 'profiles' ? 'id' : 'user_id'
      expect((await q(`select count(*)::int c from ${t} where ${col}='${A}'`)).rows[0].c, t).toBe(0)
    }
    expect((await q(`select count(*)::int c from profiles where id='${B}'`)).rows[0].c).toBe(1)
    expect((await q(`select count(*)::int c from exercises where user_id is null`)).rows[0].c).toBe(10)
  })
})
