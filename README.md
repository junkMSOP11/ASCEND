# ASCEND — Personal Fitness System

**BUILD STRENGTH. BUILD CONSISTENCY.**

React + TypeScript + Vite · Tailwind CSS · Supabase (Postgres + Auth + RLS) · Recharts · Lucide · Vercel.

## Status pengembangan

| Stage | Isi | Status |
|---|---|---|
| 1 | Inisialisasi, design system, navigasi responsif, layout dashboard | ✅ Selesai & diuji |
| 2 | Supabase, Auth, migrasi DB, RLS | ⏳ Berikutnya |
| 3 | Training, Nutrition, Recovery, Habits | ⏳ |
| 4 | Analytics & grafik | ⏳ |
| 5 | AI Coach, Data Center (export/import) | ⏳ |
| 6 | Testing, security review, deploy | ⏳ |

## Menjalankan lokal

```bash
npm install
cp .env.example .env.local   # isi setelah Stage 2
npm run dev                  # http://localhost:5173
npm run typecheck
npm run build
```

## Environment variables

| Nama | Keterangan |
|---|---|
| `VITE_SUPABASE_URL` | URL project Supabase |
| `VITE_SUPABASE_ANON_KEY` | Public anon key (aman di frontend, dilindungi RLS) |

**Jangan pernah** memakai `service_role` key di variabel `VITE_*` — key itu akan ikut terkirim ke browser.

## Struktur

```
src/
  components/layout/  Sidebar, BottomNav, AppShell, PageHeader, Logo
  components/ui/      Button, Card, EmptyState, Skeleton, Toast, ConfirmDialog
  pages/              Dashboard, Upcoming (placeholder modul stage berikutnya)
  lib/                nav, date
```

## Design system

Charcoal/hitam/putih + aksen emerald. Font Barlow Condensed (judul) & Barlow (isi).
Token ada di `tailwind.config.js`. Aksesibilitas: kontras ≥ 4.5:1, focus ring terlihat,
`prefers-reduced-motion` dihormati, target sentuh ≥ 44px, tanpa emoji sebagai ikon.
