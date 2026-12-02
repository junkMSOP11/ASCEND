-- ASCEND · Stage 3 · Tambahan skema
-- 1) Exercise bisa diarsipkan (menggantikan hapus bila sudah dipakai di riwayat set).
-- 2) Berat badan bersifat OPSIONAL dan bukan indikator utama; disimpan di catatan pemulihan harian.

alter table public.exercises
  add column if not exists is_archived boolean not null default false;

alter table public.recovery_logs
  add column if not exists body_weight_kg numeric(5, 1)
  check (body_weight_kg is null or (body_weight_kg >= 20 and body_weight_kg <= 400));
