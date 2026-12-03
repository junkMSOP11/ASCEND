# ASCEND — Personal Fitness System

**BUILD STRENGTH. BUILD CONSISTENCY.**

Aplikasi web pencatatan kebugaran pribadi: latihan, nutrisi, pemulihan, kebiasaan, analitik, dan AI Coach manual — dengan database persisten dan privasi per pengguna.

React + TypeScript + Vite · Tailwind CSS · Supabase (PostgreSQL + Auth + RLS) · Recharts · Lucide · Vercel.

## Status

| Stage | Isi | Status |
|---|---|---|
| 1 | Inisialisasi, design system, navigasi responsif, layout dashboard | ✅ |
| 2 | Supabase client, Auth, migrasi DB, RLS, Settings & hapus akun | ✅ |
| 3 | Training, Nutrition, Recovery, Habits + Dashboard dari database | ✅ |
| 4 | Analytics (7/30/90 hari + custom), grafik dari data nyata | ✅ |
| 5 | AI Coach, Data Center (ekspor/impor JSON & CSV) | ✅ |
| 6 | Pengujian, tinjauan keamanan, build produksi | ✅ kode · ⏳ deploy butuh akunmu (lihat `remidi.md`) |

## Fitur

- **Dashboard** — sapaan, jadwal latihan dari plan, status pemulihan, nutrisi hari ini, jam tidur 7 hari, konsistensi mingguan, rekomendasi aktif, riwayat terbaru. Semua dari database; data kosong menampilkan empty state, bukan angka palsu.
- **Training** — workout plan (hari + exercise + target), exercise library (10 bawaan + buatan sendiri, arsip/hapus), pencatatan set (reps/durasi, beban, RPE 1–10), riwayat, personal records, progres per exercise.
- **Nutrition** — food diary per waktu makan, porsi, protein opsional, estimasi kkal opsional, catatan, pola 14 hari. **Tanpa target kalori.**
- **Recovery** — jam tidur/bangun (durasi otomatis), kualitas, energi, kelelahan, hari istirahat, catatan, berat badan opsional; pengingat tidur & istirahat berbasis data (bahasa non-medis).
- **Habits** — 7 kebiasaan bawaan + buatan sendiri, penghitung harian, streak, arsip.
- **Analytics** — frekuensi, volume, progres push-up/pull-up/squat, durasi plank, konsistensi tidur, penyelesaian kebiasaan, konsistensi nutrisi, berat badan (hanya bila diisi). Tombol tampilan tabel untuk aksesibilitas.
- **AI Coach** — unduh laporan → kirim ke AI eksternal (prompt siap pakai dengan aturan keselamatan) → tempel hasil → pratinjau + validasi → simpan dengan status, tanggal mulai, sumber. Pemindai keamanan menandai saran suplemen/dosis, diagnosis, diet ekstrem, latihan berlebihan, target lemak tubuh; item bertanda tidak dipilih otomatis.
- **Data Center** — `DOWNLOAD COMPLETE REPORT`, JSON/CSV per kategori, impor JSON dengan validasi struktur, pratinjau, deteksi duplikasi, konfirmasi, dan penanganan error.
- **Settings** — profil, hapus akun (hapus permanen + seluruh data), keluar.

## Menjalankan lokal

```bash
npm install
cp .env.example .env.local   # isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY
npm run dev                  # http://localhost:5173
```

Tanpa env, aplikasi menampilkan panduan setup (tidak crash). Panduan lengkap GitHub → Supabase → Vercel ada di **[remidi.md](./remidi.md)**.

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run typecheck` | Cek tipe TypeScript |
| `npm test` | Unit test + test migrasi/RLS di Postgres (PGlite) |
| `npm run build` | Build produksi |
| `npm run verify` | typecheck + test + build |
| `npx playwright install chromium` (sekali), lalu `npm run dev:e2e` di satu terminal dan `npm run test:e2e` di terminal lain | Uji UI di browser dengan Supabase tiruan dalam memori (hanya mode `e2e`, tidak ikut build produksi) |

## Environment variables

| Nama | Keterangan |
|---|---|
| `VITE_SUPABASE_URL` | URL project Supabase |
| `VITE_SUPABASE_ANON_KEY` | Anon / publishable key (aman di frontend karena RLS) |

**Jangan pernah** memakai `service_role` / `sb_secret_*` di variabel `VITE_*`; aplikasi menolak key tersebut otomatis.

## Database

Migrasi di `supabase/migrations/` (jalankan berurutan):

| File | Isi |
|---|---|
| `…100000_core_schema.sql` | 11 tabel, UUID PK, `user_id`, constraint, indeks |
| `…100100_functions_triggers.sql` | `updated_at`, profil + kebiasaan bawaan saat daftar, `delete_my_account` |
| `…100200_rls_policies.sql` | RLS di semua tabel; anon tanpa akses |
| `…100300_seed_exercise_library.sql` | 10 exercise bawaan |
| `…100400_stage3_additions.sql` | `exercises.is_archived`, `recovery_logs.body_weight_kg` |

Verifikasi di Supabase: jalankan `supabase/tests/verify_rls.sql`.

## Format laporan (ekspor/impor)

```jsonc
{
  "app": "ASCEND", "schema_version": 1, "generated_at": "…", "about": "…penjelasan satuan untuk AI…",
  "profile": { "display_name": "", "timezone": "", "weekly_training_goal": 3 },
  "training_history":  [{ "date": "YYYY-MM-DD", "plan": null, "duration_minutes": 40, "notes": null,
                          "sets": [{ "exercise": "Push-up", "set_number": 1, "reps": 10, "duration_seconds": null, "load_kg": null, "difficulty": 7 }] }],
  "nutrition_history": [], "recovery_history": [], "habit_history": [], "recommendations": [],
  "custom_exercises": [], "workout_plans": [], "habit_definitions": [], "summary": {}
}
```

Referensi memakai **nama** (exercise, plan, kebiasaan), bukan ID, sehingga laporan portabel antar akun. Laporan tidak memuat email, ID akun, atau token.

**Aturan duplikasi impor:** sesi latihan = tanggal + isi set; nutrisi = tanggal + waktu makan + makanan + porsi; pemulihan = tanggal; log kebiasaan = kebiasaan + tanggal; rekomendasi = hash(kategori, judul, isi); exercise/plan/kebiasaan = nama. Impor tidak pernah menimpa data yang ada, dan mengimpor file yang sama dua kali aman. Impor bukan transaksi tunggal: bila berhenti di tengah, bagian yang sudah tersimpan tetap ada dan impor ulang melewati duplikat.

## Keamanan & privasi

- RLS aktif di semua tabel personal; diuji di Postgres nyata (isolasi A↔B, anon ditolak, insert atas nama orang lain ditolak, FK komposit mencegah set menunjuk sesi milik orang lain).
- Tidak ada service role key di frontend; client menolaknya.
- Tidak ada `dangerouslySetInnerHTML`/`eval`; ekspor CSV menetralkan formula injection; impor dibatasi 5 MB dan 20.000 baris per bagian.
- Header keamanan (CSP, nosniff, frame deny, referrer, permissions) di `vercel.json`.
- `npm audit --omit=dev`: 0 kerentanan.
- Hapus akun lewat RPC `delete_my_account` (SECURITY DEFINER, hanya untuk user yang login); seluruh data ikut terhapus (ON DELETE CASCADE).
- Tidak ada target kalori, diet ekstrem, rekomendasi suplemen/dosis, atau target body fat. Berat badan opsional dan bukan indikator.

## Uji manual setelah terhubung ke Supabase

Uji otomatis memakai database tiruan/PGlite. Setelah `remidi.md` selesai, cek dengan akun nyata:

- [ ] Buat plan + exercise → mulai sesi dari plan → simpan → muncul di Riwayat & Dashboard.
- [ ] Catat nutrisi, recovery (jam tidur–bangun melewati tengah malam), habit; refresh halaman, data tetap.
- [ ] Analytics menampilkan grafik dan berubah saat filter 7/30/90/custom diganti.
- [ ] AI Coach: unduh laporan, tempel contoh rekomendasi, simpan, ubah status.
- [ ] Data Center: unduh laporan lengkap → impor ulang file yang sama → semua terdeteksi duplikat.
- [ ] Akun kedua tidak melihat data akun pertama.
- [ ] Hapus akun uji → data hilang.

## Struktur

```
src/
  components/{ui,layout,auth,charts}/   komponen reusable
  features/training/                    komponen modul Training
  lib/data/                             akses database per modul
  lib/report/                           skema, builder, CSV, importer
  lib/recs/                             parser rekomendasi + pemindai keamanan
  lib/{stats,analytics,date,format}.ts  logika murni (diuji)
  pages/                                halaman per rute
supabase/{migrations,tests}/            SQL
tests/{db,e2e}/                         test RLS (PGlite) dan e2e (Playwright + mock)
```
