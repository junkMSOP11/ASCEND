-- ASCEND · Stage 2 · Row Level Security
-- Prinsip: setiap baris personal hanya bisa dibaca dan diubah oleh pemiliknya (auth.uid()).

alter table public.profiles            enable row level security;
alter table public.exercises           enable row level security;
alter table public.workout_plans       enable row level security;
alter table public.plan_exercises      enable row level security;
alter table public.workout_sessions    enable row level security;
alter table public.workout_sets        enable row level security;
alter table public.nutrition_logs      enable row level security;
alter table public.recovery_logs       enable row level security;
alter table public.habit_definitions   enable row level security;
alter table public.habit_logs          enable row level security;
alter table public.ai_recommendations  enable row level security;

-- ─── profiles: baca & ubah milik sendiri. Insert hanya lewat trigger; hapus lewat delete_my_account ──
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ─── exercises: bawaan dibaca semua; custom hanya oleh pemiliknya; bawaan tidak bisa diubah pengguna ──
create policy exercises_select on public.exercises for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));
create policy exercises_insert_own on public.exercises for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy exercises_update_own on public.exercises for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy exercises_delete_own on public.exercises for delete to authenticated
  using (user_id = (select auth.uid()));

-- ─── workout_plans ─────────────────────────────────────────────────────────
create policy workout_plans_all_own on public.workout_plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ─── plan_exercises: plan harus milik sendiri dan exercise harus bisa dipakai ──
create policy plan_exercises_all_own on public.plan_exercises for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_plan(plan_id) and public.can_use_exercise(exercise_id));

-- ─── workout_sessions ──────────────────────────────────────────────────────
create policy workout_sessions_all_own on public.workout_sessions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (plan_id is null or public.owns_plan(plan_id)));

-- ─── workout_sets ──────────────────────────────────────────────────────────
create policy workout_sets_all_own on public.workout_sets for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.can_use_exercise(exercise_id));

-- ─── nutrition_logs, recovery_logs, habit_definitions, habit_logs, ai_recommendations ──
create policy nutrition_logs_all_own on public.nutrition_logs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy recovery_logs_all_own on public.recovery_logs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy habit_definitions_all_own on public.habit_definitions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy habit_logs_all_own on public.habit_logs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy ai_recommendations_all_own on public.ai_recommendations for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Anon tidak punya akses ke tabel mana pun.
revoke all on all tables in schema public from anon;
