# ASCEND — Personal Fitness System

**BUILD STRENGTH. BUILD CONSISTENCY.**

React + TypeScript + Vite · Tailwind CSS · Supabase (Postgres + Auth + RLS) · Recharts · Lucide · Vercel.

## Status pengembangan

| Stage | Isi | Status |
|---|---|---|
| 1 | Inisialisasi, design system, navigasi responsif, layout dashboard | ✅ Selesai |
| 2 | Supabase client, Auth (daftar/masuk/keluar), migrasi DB, RLS, Settings & hapus akun | ✅ Kode selesai · ⏳ perlu dihubungkan ke project Supabase (lihat `remidi.md`) |
| 3 | Training, Nutrition, Recovery, Habits | ⏳ |
| 4 | Analytics & grafik | ⏳ |
| 5 | AI Coach, Data Center (export/import) | ⏳ |
| 6 | Testing, security review, deploy | ⏳ |

Panduan menghubungkan GitHub, Supabase, dan Vercel ada di **[remidi.md](./remidi.md)**.

## Menjalankan lokal

```bash
npm install
cp .env.example .env.local   # isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY
npm run dev                  # http://localhost:5173
npm run typecheck
npm run build
```

Jika env belum diisi, aplikasi tidak crash: halaman akan menampilkan panduan setup.

## Environment variables

| Nama | Keterangan |
|---|---|
| `VITE_SUPABASE_URL` | URL project Supabase (`https://xxxx.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Anon / publishable key. Aman di frontend karena dilindungi RLS. |

**Jangan pernah** memakai `service_role` key (atau `sb_secret_*`) di variabel `VITE_*`. Variabel `VITE_*` ikut dikirim ke browser. Aplikasi menolak key bertipe service role secara otomatis.

## Database

Migrasi ada di `supabase/migrations/` dan dijalankan berurutan:

| File | Isi |
|---|---|
| `20261202100000_core_schema.sql` | Tabel, constraint, indeks. Semua PK bertipe UUID, setiap data personal punya `user_id`. |
| `20261202100100_functions_triggers.sql` | `updated_at` otomatis, profil & kebiasaan bawaan saat daftar, fungsi hapus akun. |
| `20261202100200_rls_policies.sql` | Row Level Security. Pengguna hanya bisa membaca dan mengubah datanya sendiri. |
| `20261202100300_seed_exercise_library.sql` | 10 exercise bawaan (read-only untuk pengguna). |

Verifikasi setelah migrasi: jalankan `supabase/tests/verify_rls.sql` di SQL Editor. Skrip ini gagal dengan pesan jelas bila ada tabel tanpa RLS atau tanpa policy.

## Struktur

```
src/
  components/auth/    RequireAuth (route guard), SetupNotice
  components/layout/  Sidebar, BottomNav, AppShell, PageHeader, Logo
  components/ui/      Button, Card, Field, EmptyState, Skeleton, Toast, ConfirmDialog
  lib/auth/           AuthContext: sesi, profil, aksi akun
  lib/supabase.ts     Client Supabase + pengaman konfigurasi
  pages/              Dashboard, Login, Settings, Upcoming (placeholder stage berikutnya)
  types/              Tipe domain
supabase/
  migrations/         SQL migrasi berurutan
  tests/              verify_rls.sql
```

## Design system

Charcoal/hitam/putih + aksen emerald. Font Barlow Condensed (judul) & Barlow (isi).
Token ada di `tailwind.config.js`. Aksesibilitas: kontras ≥ 4.5:1, focus ring terlihat,
`prefers-reduced-motion` dihormati, target sentuh ≥ 44px, tanpa emoji sebagai ikon.

## Privasi & keamanan

- Data personal hanya bisa diakses pemilik akun (RLS).
- Hapus akun menghapus seluruh data personal lewat `ON DELETE CASCADE`.
- Tidak ada diagnosis medis, rekomendasi suplemen, atau target kalori yang dipaksakan.
