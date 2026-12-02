-- ASCEND · Stage 2 · Fungsi bantu, trigger, dan hapus akun

-- ─── updated_at otomatis ───────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger exercises_set_updated_at before update on public.exercises
  for each row execute function public.set_updated_at();
create trigger workout_plans_set_updated_at before update on public.workout_plans
  for each row execute function public.set_updated_at();
create trigger workout_sessions_set_updated_at before update on public.workout_sessions
  for each row execute function public.set_updated_at();
create trigger nutrition_logs_set_updated_at before update on public.nutrition_logs
  for each row execute function public.set_updated_at();
create trigger recovery_logs_set_updated_at before update on public.recovery_logs
  for each row execute function public.set_updated_at();
create trigger habit_definitions_set_updated_at before update on public.habit_definitions
  for each row execute function public.set_updated_at();
create trigger ai_recommendations_set_updated_at before update on public.ai_recommendations
  for each row execute function public.set_updated_at();

-- ─── Fungsi pemeriksaan kepemilikan (dipakai di policy RLS) ────────────────
create or replace function public.can_use_exercise(p_exercise_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.exercises e
    where e.id = p_exercise_id
      and (e.user_id is null or e.user_id = auth.uid())
  );
$$;

create or replace function public.owns_plan(p_plan_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workout_plans p
    where p.id = p_plan_id and p.user_id = auth.uid()
  );
$$;

-- ─── Profil & default kebiasaan dibuat otomatis saat daftar ────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := btrim(coalesce(new.raw_user_meta_data ->> 'display_name', ''));
  if char_length(v_name) not between 2 and 40 then
    v_name := 'Atlet';
  end if;

  insert into public.profiles (id, display_name)
  values (new.id, v_name)
  on conflict (id) do nothing;

  -- Kebiasaan bawaan. Pengguna bisa mengubah target atau mengarsipkannya.
  insert into public.habit_definitions (user_id, name, category, target_per_day, is_default) values
    (new.id, 'Minum air',      'hydration', 8, true),
    (new.id, 'Makan teratur',  'nutrition', 3, true),
    (new.id, 'Sarapan',        'nutrition', 1, true),
    (new.id, 'Latihan',        'training',  1, true),
    (new.id, 'Tidur teratur',  'sleep',     1, true),
    (new.id, 'Mobilitas',      'mobility',  1, true),
    (new.id, 'Istirahat',      'recovery',  1, true);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─── Hapus akun: hanya untuk pengguna yang sedang login ────────────────────
-- Menghapus baris auth.users; seluruh data personal ikut terhapus lewat ON DELETE CASCADE.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Tidak ada sesi aktif.' using errcode = '42501';
  end if;
  delete from auth.users where id = v_uid;
end;
$$;

-- Batasi eksekusi: fungsi hak istimewa tidak boleh dipanggil anonim.
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.can_use_exercise(uuid) from public, anon;
revoke execute on function public.owns_plan(uuid) from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.can_use_exercise(uuid) to authenticated;
grant execute on function public.owns_plan(uuid) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
