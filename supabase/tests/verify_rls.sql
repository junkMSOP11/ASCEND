-- ASCEND · Verifikasi RLS & policy
-- Jalankan di Supabase Dashboard → SQL Editor setelah semua migrasi.
-- Jika ada masalah, skrip akan berhenti dengan pesan yang menyebut tabel terkait.

do $$
declare
  v_expected text[] := array[
    'profiles', 'exercises', 'workout_plans', 'plan_exercises', 'workout_sessions',
    'workout_sets', 'nutrition_logs', 'recovery_logs', 'habit_definitions',
    'habit_logs', 'ai_recommendations'
  ];
  v_missing_table text;
  v_no_rls text;
  v_no_policy text;
  v_no_fk text;
begin
  -- 1. Semua tabel harus ada
  select string_agg(t, ', ') into v_missing_table
  from unnest(v_expected) as t
  where to_regclass('public.' || t) is null;
  if v_missing_table is not null then
    raise exception 'Tabel belum dibuat: %. Jalankan migrasi.', v_missing_table;
  end if;

  -- 2. RLS harus aktif
  select string_agg(c.relname, ', ') into v_no_rls
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = any (v_expected) and not c.relrowsecurity;
  if v_no_rls is not null then
    raise exception 'RLS belum aktif pada: %', v_no_rls;
  end if;

  -- 3. Setiap tabel harus punya minimal satu policy
  select string_agg(t, ', ') into v_no_policy
  from unnest(v_expected) as t
  where not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = t);
  if v_no_policy is not null then
    raise exception 'Belum ada policy pada: %', v_no_policy;
  end if;

  -- 4. Setiap tabel personal harus punya kolom user_id
  select string_agg(t, ', ') into v_no_fk
  from unnest(v_expected) as t
  where t not in ('profiles') and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = t and column_name = 'user_id'
  );
  if v_no_fk is not null then
    raise exception 'Kolom user_id belum ada pada: %', v_no_fk;
  end if;

  raise notice 'OK — RLS aktif dan policy tersedia untuk %/% tabel.', array_length(v_expected, 1), array_length(v_expected, 1);
end $$;
