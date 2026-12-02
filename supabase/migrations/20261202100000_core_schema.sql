-- ASCEND · Stage 2 · Skema inti
-- Semua primary key memakai UUID. Setiap data personal memiliki user_id.
-- Exercise dengan user_id NULL adalah exercise bawaan (library) dan dibaca semua pengguna terautentikasi.

-- ─── Profil ────────────────────────────────────────────────────────────────
create table public.profiles (
  id                   uuid primary key references auth.users (id) on delete cascade,
  display_name         text not null default 'Atlet' check (char_length(display_name) between 2 and 40),
  timezone             text not null default 'Asia/Jakarta' check (char_length(timezone) between 3 and 64),
  weekly_training_goal smallint not null default 3 check (weekly_training_goal between 1 and 7),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- ─── Exercise library ──────────────────────────────────────────────────────
create table public.exercises (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references auth.users (id) on delete cascade,  -- NULL = bawaan
  name         text not null check (char_length(name) between 1 and 80),
  category     text not null check (category in ('push', 'pull', 'legs', 'core', 'mobility', 'conditioning')),
  measure      text not null default 'reps' check (measure in ('reps', 'duration')),
  uses_load    boolean not null default false,
  description  text check (char_length(description) <= 500),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index exercises_user_name_key on public.exercises (user_id, lower(name));

-- ─── Workout plan ──────────────────────────────────────────────────────────
create table public.workout_plans (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  notes       text check (char_length(notes) <= 500),
  weekdays    smallint[] not null default '{}' check (weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, user_id)
);

-- Tabel penghubung plan ↔ exercise (diperlukan untuk "menambahkan exercise" ke plan).
create table public.plan_exercises (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references auth.users (id) on delete cascade,
  plan_id                  uuid not null,
  exercise_id              uuid not null references public.exercises (id),
  position                 smallint not null default 0 check (position >= 0),
  target_sets              smallint check (target_sets between 1 and 20),
  target_reps              smallint check (target_reps between 1 and 500),
  target_duration_seconds  int check (target_duration_seconds between 1 and 7200),
  constraint plan_exercises_plan_fk foreign key (plan_id, user_id)
    references public.workout_plans (id, user_id) on delete cascade,
  unique (plan_id, exercise_id)
);

-- ─── Sesi latihan & set ────────────────────────────────────────────────────
create table public.workout_sessions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  plan_id          uuid references public.workout_plans (id) on delete set null,
  performed_on     date not null default current_date,
  duration_minutes smallint check (duration_minutes between 1 and 600),
  notes            text check (char_length(notes) <= 1000),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (id, user_id)
);

create table public.workout_sets (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  session_id       uuid not null,
  exercise_id      uuid not null references public.exercises (id),
  set_number       smallint not null check (set_number between 1 and 100),
  reps             smallint check (reps between 0 and 1000),
  duration_seconds int check (duration_seconds between 0 and 7200),
  load_kg          numeric(6, 2) check (load_kg >= 0 and load_kg <= 1000),
  difficulty       smallint check (difficulty between 1 and 10),  -- tingkat kesulitan yang dirasakan
  notes            text check (char_length(notes) <= 300),
  created_at       timestamptz not null default now(),
  constraint workout_sets_session_fk foreign key (session_id, user_id)
    references public.workout_sessions (id, user_id) on delete cascade,
  unique (session_id, exercise_id, set_number),
  check (reps is not null or duration_seconds is not null)
);

-- ─── Nutrisi ───────────────────────────────────────────────────────────────
-- Tidak ada target kalori. estimated_kcal hanya opsional sebagai catatan estimasi.
create table public.nutrition_logs (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  logged_on      date not null default current_date,
  meal           text not null check (meal in ('breakfast', 'lunch', 'dinner', 'snack')),
  food_name      text not null check (char_length(food_name) between 1 and 120),
  portion        text check (char_length(portion) <= 80),
  protein_g      numeric(6, 1) check (protein_g >= 0 and protein_g <= 500),
  estimated_kcal int check (estimated_kcal between 0 and 10000),
  notes          text check (char_length(notes) <= 500),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ─── Pemulihan ─────────────────────────────────────────────────────────────
create table public.recovery_logs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  log_date      date not null default current_date,
  sleep_start   timestamptz,
  sleep_end     timestamptz,
  sleep_minutes int check (sleep_minutes between 0 and 1440),
  sleep_quality smallint check (sleep_quality between 1 and 5),
  energy        smallint check (energy between 1 and 5),
  fatigue       smallint check (fatigue between 1 and 5),
  is_rest_day   boolean not null default false,
  body_notes    text check (char_length(body_notes) <= 1000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, log_date),
  check (sleep_start is null or sleep_end is null or sleep_end > sleep_start)
);

-- ─── Kebiasaan ─────────────────────────────────────────────────────────────
create table public.habit_definitions (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  name           text not null check (char_length(name) between 1 and 60),
  category       text not null default 'other'
                 check (category in ('hydration', 'nutrition', 'training', 'sleep', 'mobility', 'recovery', 'other')),
  target_per_day smallint not null default 1 check (target_per_day between 1 and 20),
  is_default     boolean not null default false,
  is_archived    boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (id, user_id)
);
create unique index habit_definitions_user_name_key on public.habit_definitions (user_id, lower(name));

create table public.habit_logs (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  habit_id        uuid not null,
  log_date        date not null default current_date,
  completed_count smallint not null default 1 check (completed_count between 0 and 20),
  created_at      timestamptz not null default now(),
  constraint habit_logs_habit_fk foreign key (habit_id, user_id)
    references public.habit_definitions (id, user_id) on delete cascade,
  unique (habit_id, log_date)
);

-- ─── Rekomendasi AI Coach (diisi manual dari hasil saran AI eksternal) ─────
create table public.ai_recommendations (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 160),
  category     text not null check (category in ('training', 'nutrition', 'recovery', 'habit', 'general_wellness')),
  body         text not null check (char_length(body) between 1 and 8000),
  rationale    text check (char_length(rationale) <= 2000),
  source       text not null default 'manual' check (char_length(source) between 1 and 80),
  status       text not null default 'pending' check (status in ('pending', 'active', 'completed', 'rejected')),
  start_date   date,
  user_note    text check (char_length(user_note) <= 1000),
  import_hash  text,  -- dipakai untuk deteksi duplikasi saat impor (Stage 5)
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ─── Indeks untuk query per pengguna & rentang tanggal ─────────────────────
create index workout_sessions_user_date_idx on public.workout_sessions (user_id, performed_on desc);
create index workout_sets_session_idx on public.workout_sets (session_id);
create index workout_sets_user_exercise_idx on public.workout_sets (user_id, exercise_id);
create index nutrition_logs_user_date_idx on public.nutrition_logs (user_id, logged_on desc);
create index recovery_logs_user_date_idx on public.recovery_logs (user_id, log_date desc);
create index habit_logs_user_date_idx on public.habit_logs (user_id, log_date desc);
create index ai_recommendations_user_status_idx on public.ai_recommendations (user_id, status);
create index ai_recommendations_user_hash_idx on public.ai_recommendations (user_id, import_hash);
create index workout_plans_user_idx on public.workout_plans (user_id);
