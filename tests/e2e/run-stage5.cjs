// Uji Stage 5: AI Coach (impor rekomendasi) dan Data Center (ekspor/impor, duplikasi, validasi) terhadap mock in-memory.
const { chromium } = require('playwright')
const fs = require('fs')
const BASE = process.env.BASE || 'http://127.0.0.1:5199'
const OUT = process.env.OUT || '/tmp/e2e-shots'
fs.mkdirSync(OUT, { recursive: true })
let failed = 0
const vis = async loc => { try { await loc.waitFor({ timeout: 5000 }); return true } catch { return false } }
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failed++ }

;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })
  const page = await ctx.newPage()
  const errors = []
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL/.test(m.text())) errors.push(m.text()) })
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(BASE + '/'); await page.waitForSelector('h1')
  await page.evaluate(() => sessionStorage.removeItem('__mockDb')); await page.reload(); await page.waitForSelector('h1')

  await page.evaluate(() => {
    const db = window.__mockDb, U = '00000000-0000-4000-8000-000000000001', id = () => crypto.randomUUID()
    const ex = n => db.exercises.find(e => e.name === n).id
    const iso = off => { const d = new Date(); d.setDate(d.getDate() - off); return d.toLocaleDateString('en-CA') }
    for (let off = 5; off >= 0; off--) {
      const s = id(); db.workout_sessions.push({ id: s, user_id: U, plan_id: null, performed_on: iso(off), duration_minutes: 30, notes: off === 0 ? '=HYPERLINK("x")' : null, created_at: new Date().toISOString() })
      db.workout_sets.push({ id: id(), user_id: U, session_id: s, exercise_id: ex('Push-up'), set_number: 1, reps: 10 + off, duration_seconds: null, load_kg: null, difficulty: 7 })
      db.nutrition_logs.push({ id: id(), user_id: U, logged_on: iso(off), meal: 'lunch', food_name: 'Nasi, ayam', portion: '1 "piring"', protein_g: 25, estimated_kcal: null, notes: null, created_at: new Date().toISOString() })
      db.recovery_logs.push({ id: id(), user_id: U, log_date: iso(off), sleep_minutes: 420, sleep_quality: 4, energy: 3, fatigue: 2, is_rest_day: false, body_notes: null, body_weight_kg: null, created_at: new Date().toISOString() })
    }
  })

  // ── AI Coach
  await page.getByRole('link', { name: 'AI Coach' }).first().click()
  await page.getByText('1 · Unduh laporan').waitFor()
  const [dl0] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Unduh laporan JSON' }).click()])
  const rep0 = JSON.parse(fs.readFileSync(await dl0.path(), 'utf8'))
  ok(rep0.training_history.length === 6 && rep0.app === 'ASCEND', 'AI Coach: laporan JSON terunduh dengan data nyata')
  ok(!/user_id|rafi@example|access_token/.test(JSON.stringify(rep0)), 'Laporan tidak memuat user_id/email/token')

  await page.getByRole('button', { name: 'Lihat prompt' }).click()
  ok(await page.getByText('Jangan mengarang data.').isVisible(), 'Prompt AI tampil dengan aturan keselamatan')

  await page.getByLabel(/Tempel jawaban AI/).fill('Judul: Tambah hari istirahat\nKategori: Recovery\nIsi: Jadwalkan satu hari istirahat penuh tiap minggu.\nAlasan: 6 hari latihan beruntun di laporan.\n---\nJudul: Konsumsi kreatin\nKategori: Nutrition\nIsi: Minum kreatin 5 mg setiap hari.\n---\nJudul: Salah kategori\nKategori: Astrologi\nIsi: Apa saja.')
  await page.getByRole('button', { name: 'Periksa & pratinjau' }).click()
  await page.getByText('Pratinjau (3)').waitFor()
  ok(await page.getByText(/Perlu dicek: isi ini menyebut suplemen atau dosis/).isVisible(), 'Konten suplemen ditandai peringatan')
  ok(await page.getByText(/Kategori “Astrologi” tidak dikenal/).isVisible(), 'Kategori tidak valid ditolak dengan pesan jelas')
  ok(await page.getByRole('button', { name: 'Simpan 1 rekomendasi' }).isVisible(), 'Hanya item aman yang terpilih otomatis')
  await page.getByLabel('Sumber rekomendasi').fill('ChatGPT')
  await page.getByLabel('Status', { exact: true }).selectOption('active')
  await page.getByRole('button', { name: 'Simpan 1 rekomendasi' }).click()
  await page.getByText('1 rekomendasi disimpan.').last().waitFor()
  ok(await page.getByRole('heading', { name: 'Rekomendasimu' }).isVisible() && await page.getByText('Tambah hari istirahat').first().isVisible(), 'Rekomendasi tersimpan dan tampil di daftar')
  ok(await page.getByText('ChatGPT').first().isVisible(), 'Sumber rekomendasi tersimpan')
  ok(await page.getByText(/Mulai /).first().isVisible(), 'Status active mengisi tanggal mulai otomatis')

  // duplikat
  await page.getByLabel(/Tempel jawaban AI/).fill('Judul: tambah hari   istirahat\nKategori: Recovery\nIsi: Jadwalkan satu hari istirahat penuh tiap minggu.')
  await page.getByRole('button', { name: 'Periksa & pratinjau' }).click()
  ok(await page.getByText('Duplikat', { exact: true }).isVisible(), 'Rekomendasi duplikat terdeteksi')
  await page.getByRole('button', { name: 'Batal' }).click()

  // ubah status + catatan
  await page.getByRole('button', { name: /^Ubah Tambah hari istirahat/ }).click()
  await page.getByLabel('Status', { exact: true }).selectOption('completed')
  await page.getByLabel('Catatanmu').fill('Sudah dicoba')
  await page.getByRole('button', { name: 'Simpan perubahan' }).click()
  await page.getByText('Rekomendasi diperbarui.').last().waitFor()
  ok(await page.getByRole('button', { name: /Completed \(1\)/ }).isVisible(), 'Status diperbarui ke completed')
  await page.getByRole('button', { name: /^Hapus Tambah hari istirahat/ }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Hapus' }).click()
  await page.getByText('Rekomendasi dihapus.').last().waitFor()
  ok(await page.getByText('Belum ada rekomendasi').isVisible(), 'Hapus rekomendasi dengan konfirmasi')

  // ── Data Center
  await page.getByRole('link', { name: 'Data Center' }).first().click()
  await page.getByText('Laporan pribadi lengkap').waitFor()
  await page.getByText('6 sesi latihan').waitFor()
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'DOWNLOAD COMPLETE REPORT' }).click()])
  const reportPath = '/tmp/e2e-report.json'; await dl.saveAs(reportPath)
  const rep = JSON.parse(fs.readFileSync(reportPath, 'utf8'))
  ok(['profile', 'training_history', 'nutrition_history', 'recovery_history', 'habit_history', 'recommendations', 'generated_at'].every(k => k in rep), 'Complete report memuat semua kunci sesuai spesifikasi')
  ok(rep.training_history[0].sets[0].exercise === 'Push-up', 'Set memakai nama exercise (portabel), bukan ID')

  const [dlCsv] = await Promise.all([page.waitForEvent('download'), page.getByRole('listitem').filter({ hasText: 'Riwayat latihan' }).getByRole('button', { name: 'CSV' }).click()])
  const csv = fs.readFileSync(await dlCsv.path(), 'utf8')
  ok(csv.includes('date,plan,session_duration_minutes,exercise') && csv.includes("'=HYPERLINK"), 'CSV latihan: header benar & formula injection dinetralkan')
  const [dlN] = await Promise.all([page.waitForEvent('download'), page.getByRole('listitem').filter({ hasText: 'Riwayat nutrisi' }).getByRole('button', { name: 'CSV' }).click()])
  ok(fs.readFileSync(await dlN.path(), 'utf8').includes('"Nasi, ayam","1 ""piring"""'), 'CSV nutrisi: koma & kutip di-escape')

  // impor file yang sama → semua duplikat
  await page.setInputFiles('input[type=file]', reportPath)
  await page.getByText('Duplikat', { exact: true }).first().waitFor()
  ok(await page.getByRole('button', { name: /Impor 0 data baru/ }).isDisabled(), 'Impor ulang laporan sendiri: semuanya duplikat, tombol impor nonaktif')

  // file dimodifikasi: 1 sesi baru dengan exercise baru, 2 nutrisi baru, 1 baris invalid
  const mod = {
    app: 'ASCEND', schema_version: 1,
    training_history: [{ date: '2026-01-10', sets: [{ exercise: 'Dips', set_number: 1, reps: 8, load_kg: 10 }] }],
    nutrition_history: [{ date: '2026-01-10', meal: 'breakfast', food: 'Oat' }, { date: '2026-01-10', meal: 'dinner', food: 'Tempe' }, { date: '31-02-2026', meal: 'lunch', food: 'X' }],
    habit_history: [{ date: '2026-01-10', habit: 'Peregangan', completed_count: 1 }],
    recommendations: [{ title: 'Jalan pagi', category: 'habit', body: 'Jalan 15 menit.' }],
  }
  fs.writeFileSync('/tmp/e2e-mod.json', JSON.stringify(mod))
  await page.setInputFiles('input[type=file]', '/tmp/e2e-mod.json')
  await page.getByText('1 baris tidak valid').waitFor()
  ok(await page.getByText(/Akan dibuat otomatis/).isVisible() && await page.getByText('Dips').first().isVisible(), 'Preview: exercise baru akan dibuat otomatis')
  ok(await page.getByRole('button', { name: 'Impor 5 data baru' }).isVisible(), 'Preview: hanya baris valid dihitung (1+2+1+1)')
  await page.screenshot({ path: `${OUT}/datacenter-preview.png`, fullPage: true })
  await page.getByRole('button', { name: 'Impor 5 data baru' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Impor sekarang' }).click()
  await page.getByText('Impor selesai').first().waitFor()
  const after = await page.evaluate(() => ({ s: window.__mockDb.workout_sessions.length, n: window.__mockDb.nutrition_logs.length, ex: window.__mockDb.exercises.filter(e => e.name === 'Dips').length,
    h: window.__mockDb.habit_definitions.filter(h => h.name === 'Peregangan').length, hl: window.__mockDb.habit_logs.length, r: window.__mockDb.ai_recommendations.length,
    hash: window.__mockDb.ai_recommendations[0]?.import_hash?.length, sets: window.__mockDb.workout_sets.length }))
  ok(after.s === 7 && after.n === 8 && after.ex === 1 && after.h === 1 && after.hl === 1 && after.r === 1 && after.hash === 64 && after.sets === 7, 'Data baru tersimpan di database (sesi, set, nutrisi, exercise, kebiasaan, rekomendasi+hash)')

  // impor ulang file yang sama → tidak dobel
  await page.getByRole('button', { name: 'Tutup', exact: true }).click()
  await page.setInputFiles('input[type=file]', '/tmp/e2e-mod.json')
  await page.getByText('Duplikat', { exact: true }).first().waitFor()
  ok(await page.getByRole('button', { name: /Impor 0 data baru/ }).isDisabled(), 'Impor ulang file yang sama tidak membuat duplikat')
  await page.getByRole('button', { name: 'Batal' }).click()

  // error handling
  fs.writeFileSync('/tmp/e2e-bad.json', '{ bukan json')
  await page.setInputFiles('input[type=file]', '/tmp/e2e-bad.json')
  ok(await vis(page.getByText(/bukan JSON yang valid/)), 'Error: JSON rusak ditolak dengan pesan jelas')
  fs.writeFileSync('/tmp/e2e-bad.json', JSON.stringify({ hello: 'world' }))
  await page.setInputFiles('input[type=file]', '/tmp/e2e-bad.json')
  ok(await vis(page.getByText(/Tidak ada bagian data yang dikenali/)), 'Error: struktur tidak dikenal ditolak')
  fs.writeFileSync('/tmp/e2e-bad.txt', 'x')
  await page.setInputFiles('input[type=file]', '/tmp/e2e-bad.txt')
  ok(await vis(page.getByText(/berekstensi .json/)), 'Error: ekstensi salah ditolak')

  for (const [n, w, h] of [['tablet', 768, 1024], ['mobile', 390, 844]]) {
    await page.setViewportSize({ width: w, height: h })
    for (const r of ['ai-coach', 'data-center']) {
      await page.goto(`${BASE}/${r}`); await page.waitForTimeout(500)
      await page.screenshot({ path: `${OUT}/${n}-${r}.png`, fullPage: true })
      ok(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), `Tanpa scroll horizontal: ${n} /${r}`)
    }
  }
  ok(errors.length === 0, 'Tidak ada error console' + (errors.length ? ': ' + errors[0] : ''))
  await browser.close(); console.log(failed ? `\n${failed} GAGAL` : '\nSEMUA LULUS'); process.exit(failed ? 1 : 0)
})().catch(e => { console.error(e); process.exit(2) })
