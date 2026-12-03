# REMIDI — Panduan Menghubungkan ASCEND ke GitHub, Supabase, dan Vercel

Dokumen ini khusus untuk langkah yang butuh akun dan server. Kode sudah siap; kamu tinggal mengikuti urutan di bawah.

Urutan: **1. Prasyarat → 2. GitHub → 3. Supabase → 4. Migrasi database → 5. Konfigurasi Auth → 6. Jalankan lokal & uji → 7. Deploy Vercel → 8. Troubleshooting**

---

## 1. Prasyarat

| Kebutuhan | Versi / catatan |
|---|---|
| Node.js | 20 atau lebih baru (`node -v`) |
| Git | `git --version` |
| Akun GitHub | github.com |
| Akun Supabase | supabase.com (paket Free cukup untuk tahap ini) |
| Akun Vercel | vercel.com (login dengan GitHub memudahkan) |

---

## 2. GitHub

### 2.1 Buat repository kosong

1. Buka https://github.com/new
2. Repository name: `ascend`
3. Pilih **Private**.
4. **Jangan** centang "Add a README", ".gitignore", atau "license". Repo harus kosong.
5. Klik **Create repository**.

### 2.2 Push kode yang sudah di-commit

Buka terminal di folder project (`ascend/`), lalu jalankan:

```bash
git status                       # pastikan working tree bersih
git log --oneline                # lihat riwayat commit Stage 1 & 2
git branch -M main
git remote add origin https://github.com/USERNAME-KAMU/ascend.git
git push -u origin main
```

Ganti `USERNAME-KAMU` dengan username GitHub kamu. Bila diminta login, gunakan **Personal Access Token** (Settings → Developer settings → Fine-grained tokens) sebagai password, atau login lewat GitHub CLI: `gh auth login`.

### 2.3 Pastikan file rahasia tidak ikut ter-push

```bash
git check-ignore -v .env.local   # harus menampilkan aturan .gitignore
```

Jika `.env.local` pernah ter-commit, segera hapus dari riwayat dan **rotasi key** di Supabase (lihat bagian 8).

---

## 3. Supabase

### 3.1 Buat project

1. Login ke https://supabase.com/dashboard → **New project**.
2. Organization: pilih yang tersedia.
3. Name: `ascend`.
4. Database password: buat yang kuat dan **simpan** di password manager. Pilih "Generate a password".
5. Region: pilih **Southeast Asia (Singapore)** agar latensi dari Indonesia rendah.
6. Klik **Create new project**, tunggu sekitar 1–2 menit sampai status hijau.

### 3.2 Ambil URL dan anon key

1. Di dashboard project: **Project Settings → API Keys** (atau **Connect**, tergantung tampilan).
2. Salin:
   - **Project URL** → contoh `https://abcdefghijkl.supabase.co`
   - **anon / publishable key** → biasanya diawali `eyJ...` atau `sb_publishable_...`

**PERINGATAN:** jangan salin **service_role** atau **secret key** (`sb_secret_...`). Key itu punya akses penuh dan melewati RLS. Aplikasi akan menolaknya dengan pesan error, tapi lebih baik tidak pernah menyimpannya di project ini.

### 3.3 Buat file env lokal

Di folder project:

```bash
cp .env.example .env.local
```

Buka `.env.local` lalu isi:

```
VITE_SUPABASE_URL=https://abcdefghijkl.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...isi-anon-key-kamu...
```

File ini sudah di-ignore Git dan tidak akan ter-push.

---

## 4. Migrasi database

Ada dua cara. Pilih salah satu.

### Cara A — SQL Editor (paling cepat, tanpa instalasi tambahan)

Jalankan kelima file **berurutan** di Supabase Dashboard → **SQL Editor** → **New query**. Untuk setiap file: buka file di editor lokal, salin seluruh isinya, tempel ke SQL Editor, klik **Run**.

1. `supabase/migrations/20261202100000_core_schema.sql`
2. `supabase/migrations/20261202100100_functions_triggers.sql`
3. `supabase/migrations/20261202100200_rls_policies.sql`
4. `supabase/migrations/20261202100300_seed_exercise_library.sql`
5. `supabase/migrations/20261202100400_stage3_additions.sql` — kolom arsip exercise dan berat badan opsional (**wajib untuk Stage 3 ke atas**)

> Sudah menjalankan empat migrasi sebelumnya? Cukup jalankan file nomor 5 saja. Dengan Cara B, `npx supabase db push` otomatis menjalankan yang belum pernah dijalankan.

Setiap skrip harus selesai dengan "Success. No rows returned". Bila ada error, berhenti dan lihat bagian 8.

### Cara B — Supabase CLI (disarankan untuk jangka panjang)

```bash
npx supabase login
npx supabase link --project-ref abcdefghijkl     # ref = bagian depan URL project
npx supabase db push
```

`db push` menjalankan semua file di `supabase/migrations/` yang belum pernah dijalankan.

### 4.1 Verifikasi RLS

Di SQL Editor, buka `supabase/tests/verify_rls.sql`, salin, lalu **Run**. Output yang benar:

```
NOTICE: OK — RLS aktif dan policy tersedia untuk 11/11 tabel.
```

Bila gagal, pesannya menyebut tabel yang bermasalah.

### 4.2 Periksa seed

Di **Table Editor** → tabel `exercises`, harus ada 10 baris dengan `user_id` kosong (NULL).

---

## 5. Konfigurasi Auth

### 5.1 Email provider

**Authentication → Sign In / Providers → Email**: pastikan **Enabled**.

### 5.2 Konfirmasi email (opsional tapi disarankan)

**Authentication → Sign In / Providers → Email → Confirm email**

- **ON** (disarankan untuk produksi): pengguna baru harus klik link di email dulu. Aplikasi sudah menangani kondisi ini dan menampilkan instruksi.
- **OFF** (untuk uji cepat): akun langsung aktif dan pengguna langsung masuk.

Catatan: email konfirmasi bawaan Supabase dibatasi jumlahnya per jam. Untuk uji intensif, pakai akun dengan email berbeda atau atur SMTP sendiri di **Project Settings → Auth → SMTP Settings**.

### 5.3 URL Configuration

**Authentication → URL Configuration**:

| Field | Isi untuk lokal | Isi setelah deploy Vercel |
|---|---|---|
| Site URL | `http://localhost:5173` | `https://NAMA-PROJECT.vercel.app` |
| Redirect URLs | `http://localhost:5173/**` | tambahkan `https://NAMA-PROJECT.vercel.app/**` |

Tanpa ini, link konfirmasi email akan mengarah ke alamat yang salah atau ditolak.

### 5.4 Nama panggilan

Saat daftar, nama panggilan dikirim sebagai metadata dan trigger `handle_new_user` menyimpannya ke tabel `profiles`. Tidak perlu konfigurasi tambahan.

---

## 6. Jalankan lokal dan uji

```bash
npm install
npm run dev
```

Buka http://localhost:5173. Lakukan checklist berikut dan centang satu per satu:

- [ ] Halaman `/login` tampil tanpa panel "Supabase belum terhubung".
- [ ] **Daftar**: isi nama panggilan, email, kata sandi ≥ 8 karakter. Dengan konfirmasi ON, muncul pesan "Cek email". Dengan konfirmasi OFF, langsung masuk ke Dashboard.
- [ ] Dashboard menyapa dengan nama panggilan yang didaftarkan (bukan "Atlet").
- [ ] Di **Table Editor → profiles**, ada baris dengan `id` sama dengan user di **Authentication → Users**.
- [ ] Di **Table Editor → habit_definitions**, ada 7 kebiasaan bawaan untuk user tersebut.
- [ ] **Settings**: ubah nama, zona waktu, dan target latihan → klik **Simpan profil** → toast "Profil tersimpan." → refresh halaman dan nilainya tetap.
- [ ] **Keluar** → kembali ke `/login`. Coba buka `/training` langsung: harus diarahkan ke `/login`.
- [ ] Masuk lagi dengan kata sandi yang salah → muncul "Email atau kata sandi salah."
- [ ] Buat **akun kedua** (email lain). Pastikan akun kedua tidak bisa melihat data akun pertama. Verifikasi di Table Editor: `profiles` hanya menampilkan baris milik akun yang login saat memakai client. Untuk uji RLS yang nyata, lihat bagian 6.1.
- [ ] **Hapus akun** (gunakan akun uji, bukan akun utama): ketik `HAPUS` → **Hapus permanen**. Akun hilang dari **Authentication → Users** dan datanya ikut terhapus.

### 6.1 Uji RLS secara langsung (opsional, untuk keamanan)

Di SQL Editor, jalankan blok berikut sebagai role `anon`. Hasilnya harus kosong (0 baris) karena anon tidak punya akses:

```sql
set local role anon;
select count(*) from public.profiles;
select count(*) from public.workout_sessions;
reset role;
```

Hasil yang diharapkan: error permission atau `count = 0`, bukan data.

### 6.2 Build produksi lokal

```bash
npm run typecheck
npm run build
npm run preview    # buka http://localhost:4173 dan ulangi checklist singkat
```

---

## 7. Deploy ke Vercel

1. Buka https://vercel.com/new → **Import Git Repository** → pilih repo `ascend`. Bila belum terlihat, klik **Adjust GitHub App Permissions** dan izinkan repo tersebut.
2. Framework Preset: **Vite** (terdeteksi otomatis).
3. Buka **Environment Variables**, tambahkan:

   | Name | Value | Environment |
   |---|---|---|
   | `VITE_SUPABASE_URL` | URL project Supabase | Production, Preview |
   | `VITE_SUPABASE_ANON_KEY` | anon / publishable key | Production, Preview |

4. Klik **Deploy**. Tunggu sampai selesai dan catat URL-nya (contoh `https://ascend-xyz.vercel.app`).
5. Kembali ke Supabase → **Authentication → URL Configuration**, perbarui **Site URL** dan tambahkan `https://URL-VERCEL-KAMU/**` ke **Redirect URLs** (lihat 5.3).
6. Buka URL Vercel, ulangi checklist bagian 6.

Setiap `git push` ke `main` akan otomatis men-deploy ulang.

File `vercel.json` sudah berisi rewrite agar refresh di route seperti `/training` tidak menghasilkan 404.

---

## 8. Troubleshooting

| Gejala | Penyebab umum | Solusi |
|---|---|---|
| Panel "Supabase belum terhubung" | `.env.local` belum ada atau belum diisi | Isi file, lalu **restart** `npm run dev` (Vite hanya membaca env saat start). |
| "Key yang terpasang adalah service_role/secret" | Key yang dipasang salah jenis | Ganti dengan anon / publishable key dari **API Keys**. |
| "Profil belum termuat" di Settings | Trigger `handle_new_user` belum ada atau migrasi belum jalan | Jalankan ulang migrasi `20261202100100_functions_triggers.sql`, lalu periksa `verify_rls.sql`. Untuk user yang sudah terlanjur dibuat tanpa profil, buat barisnya manual di Table Editor dengan `id` = id user. |
| Error `relation "public.profiles" does not exist` | Migrasi pertama belum dijalankan | Jalankan kelima migrasi berurutan. |
| Error `permission denied for function delete_my_account` | Grant belum dijalankan | Jalankan ulang `20261202100100_functions_triggers.sql` (bagian `grant`). |
| Link konfirmasi email menuju localhost atau error "redirect" | Site URL / Redirect URLs belum diatur | Ikuti bagian 5.3. |
| Email konfirmasi tidak datang | Spam, atau batas kirim email tercapai | Cek folder spam. Tunggu beberapa menit atau atur SMTP sendiri. |
| Refresh di `/training` menampilkan 404 di Vercel | `vercel.json` belum ikut ter-push | Pastikan file ada di root repo, lalu push ulang. |
| Hapus akun gagal: "Akun gagal dihapus" | Fungsi belum ada atau sesi kedaluwarsa | Masuk ulang lalu coba lagi. Periksa **Logs** di Supabase. |
| Hapus custom exercise gagal (FK violation) | Exercise masih dipakai di riwayat set | Ini perilaku yang disengaja agar riwayat tidak rusak. Gunakan tombol **Arsipkan** di Training → Exercise; exercise terarsip disembunyikan tetapi riwayatnya utuh. |

Lihat log error: Supabase Dashboard → **Logs** (Postgres, Auth, API). Di browser: buka DevTools → Console.

---

## 9. Keamanan — checklist wajib

- [ ] `service_role` / `sb_secret_*` **tidak pernah** ada di file, commit, atau variabel `VITE_*`.
- [ ] `.env.local` tidak ter-push ke GitHub.
- [ ] RLS aktif di semua tabel (`verify_rls.sql` lulus).
- [ ] Repo GitHub **Private**.
- [ ] Bila key bocor: di Supabase → **Project Settings → API Keys** → buat key baru dan cabut yang lama. Lalu perbarui di `.env.local` dan Vercel.
- [ ] Aktifkan **2FA** di akun GitHub, Supabase, dan Vercel.

---

## 10. Setelah semua di atas berhasil

Stage 3–6 sudah dibangun. Setelah migrasi kelima dijalankan, uji alur berikut dengan akun nyata (checklist lengkap ada di README bagian *Uji manual setelah terhubung*):

1. URL repo GitHub.
2. Hasil `verify_rls.sql` (OK atau pesan error).
3. Apakah daftar, masuk, ubah profil, dan hapus akun berjalan.
4. URL Vercel (jika sudah deploy).
