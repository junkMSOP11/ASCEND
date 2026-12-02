// Uji alur UI Stage 3 terhadap mock in-memory. Jalankan: npx vite --mode e2e --port 5199 & node tests/e2e/run-stage3.cjs
const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://127.0.0.1:5199'
const OUT = process.env.OUT || '/tmp/e2e-shots'
require('fs').mkdirSync(OUT, { recursive: true })
let failed = 0
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failed++ }

;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const errors = []
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|Exercise gagal dihapus/.test(m.text())) errors.push(m.text()) })
  page.on('pageerror', e => errors.push('pageerror: ' + e.message))
  const toastText = async () => (await page.locator('[aria-live=polite]').innerText()).trim()

  await page.goto(BASE + '/'); await page.waitForSelector('h1')
  ok((await page.locator('h1').innerText()).includes('Rafi'), 'Dashboard menyapa nama dari database')
  ok(await page.getByText('Belum ada jadwal').isVisible(), 'Dashboard: empty state jadwal (belum ada data)')

  // ── Plan
  await page.goto(BASE + '/training'); await page.getByRole('tab', { name: 'Plan' }).click()
  await page.getByRole('button', { name: 'Plan baru' }).click()
  await page.getByLabel('Nama plan').fill('Upper A')
  const todayW = (new Date().getDay() + 6) % 7 // 0=Sen
  await page.getByRole('group', { name: 'Hari latihan' }).getByRole('button').nth(todayW).click()
  await page.getByRole('button', { name: 'Buat plan' }).click()
  await page.getByRole('heading', { name: 'Upper A' }).waitFor()
  ok(true, 'Plan dibuat')
  const addEx = async (name, sets, target) => {
    await page.getByLabel('Tambah exercise').selectOption({ label: name })
    await page.getByLabel('Set', { exact: true }).fill(sets)
    await page.getByLabel(/Target (reps|detik)/).fill(target)
    await page.getByRole('button', { name: 'Tambah', exact: true }).click()
    await page.getByText(name, { exact: true }).first().waitFor()
  }
  await addEx('Push-up', '3', '10'); await addEx('Plank', '2', '30')
  ok(await page.getByText('3 × 10 reps').isVisible(), 'Exercise ditambahkan ke plan dengan target')

  // ── Catat sesi dari plan
  await page.getByRole('button', { name: 'Mulai sesi' }).click()
  await page.getByRole('heading', { name: 'Push-up' }).waitFor()
  ok((await page.getByLabel('Reps').count()) === 3, 'Sesi terisi 3 set dari plan')
  await page.getByLabel('RPE').first().fill('7')
  await page.getByLabel('Durasi total (menit)').fill('40')
  await page.getByRole('button', { name: 'Simpan sesi' }).click()
  await page.getByText('Sesi latihan tersimpan.').last().waitFor()
  await page.getByRole('tab', { name: 'Riwayat' }).waitFor()
  ok(await page.getByText(/2 exercise · 5 set · 40 menit/).isVisible(), 'Riwayat menampilkan sesi tersimpan')
  await page.getByText(/2 exercise · 5 set/).click()
  ok(await page.getByText('Set 1: 10 reps · RPE 7').isVisible(), 'Detail set (reps, RPE) tampil')

  // validasi form: set kosong
  await page.getByRole('tab', { name: 'Catat sesi' }).click()
  await page.getByLabel('Tambah exercise').selectOption({ label: 'Squat' })
  await page.getByRole('button', { name: 'Simpan sesi' }).click()
  ok(await page.getByText('Isi nilainya atau hapus set ini').isVisible(), 'Validasi: set kosong ditolak')

  // ── Rekor
  await page.getByRole('tab', { name: 'Rekor & progres' }).click()
  ok(await page.getByRole('cell', { name: 'Push-up' }).isVisible(), 'Rekor pribadi muncul')

  // ── Exercise sendiri: tambah, pakai, hapus ditolak (FK), arsip
  await page.getByRole('tab', { name: 'Exercise' }).click()
  await page.getByRole('button', { name: 'Exercise baru' }).click()
  await page.getByLabel('Nama', { exact: true }).fill('Dips')
  await page.getByRole('button', { name: 'Simpan exercise' }).click()
  await page.getByText('Exercise ditambahkan.').last().waitFor()
  await page.getByRole('tab', { name: 'Catat sesi' }).click()
  await page.getByLabel('Tambah exercise').selectOption({ label: 'Dips' })
  await page.getByLabel('Reps').fill('8')
  await page.getByRole('button', { name: 'Simpan sesi' }).click()
  await page.getByText('Sesi latihan tersimpan.').last().waitFor()
  await page.getByRole('tab', { name: 'Exercise' }).click()
  await page.getByRole('button', { name: 'Hapus Dips' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Hapus' }).click()
  await page.getByText(/Arsipkan saja/).first().waitFor()
  ok(true, 'Hapus exercise terpakai ditolak dengan saran arsip')
  await page.getByRole('button', { name: 'Arsipkan Dips' }).click()
  await page.getByText('Exercise diarsipkan.').last().waitFor()
  ok((await page.getByText('Dips', { exact: true }).count()) === 0, 'Exercise terarsip disembunyikan')

  // ── Nutrition
  await page.goto(BASE + '/nutrition')
  await page.getByLabel('Nama makanan').fill('Nasi dan telur')
  await page.getByLabel('Porsi').fill('1 piring')
  await page.getByLabel('Protein (g)').fill('18,5')
  await page.getByRole('button', { name: 'Catat makanan' }).click()
  await page.getByText('Makanan dicatat.').last().waitFor()
  ok(await page.getByText('18,5 g protein').first().isVisible(), 'Nutrition: makanan + protein tersimpan')
  await page.getByLabel('Nama makanan').fill('')
  await page.getByRole('button', { name: 'Catat makanan' }).click()
  ok(await page.getByText('Nama makanan 1–120 karakter.').isVisible(), 'Nutrition: validasi nama kosong')

  // ── Recovery
  await page.goto(BASE + '/recovery')
  await page.getByLabel('Jam tidur').fill('23:00'); await page.getByLabel('Jam bangun').fill('05:30')
  ok(await page.getByText('6j 30m').isVisible(), 'Recovery: durasi tidur dihitung melewati tengah malam')
  await page.getByRole('group', { name: 'Kualitas tidur' }).getByRole('button', { name: '4' }).click()
  await page.getByRole('group', { name: 'Tingkat energi' }).getByRole('button', { name: '3' }).click()
  await page.getByRole('group', { name: 'Kelelahan' }).getByRole('button', { name: '2' }).click()
  await page.getByRole('button', { name: 'Simpan catatan' }).click()
  await page.getByText('Catatan pemulihan tersimpan.').last().waitFor()
  await page.getByRole('button', { name: 'Perbarui catatan' }).waitFor()
  ok(true, 'Recovery: tersimpan; simpan ulang = perbarui (satu catatan per hari)')

  // ── Habits
  await page.goto(BASE + '/habits')
  await page.getByRole('button', { name: 'Tambah Minum air' }).click()
  await page.getByRole('button', { name: 'Tambah Minum air' }).click()
  await page.getByText('2/8').last().waitFor()
  ok(true, 'Habits: penghitung naik dan tersimpan')
  await page.getByLabel('Nama', { exact: true }).fill('Jalan kaki'); await page.getByRole('button', { name: 'Tambah kebiasaan' }).click()
  await page.getByText('Kebiasaan ditambahkan.').last().waitFor()
  await page.getByRole('button', { name: 'Tambah Jalan kaki' }).click(); await page.getByText('1/1').last().waitFor()
  ok(await page.getByText('1 hari beruntun').isVisible(), 'Habits: streak dihitung')

  // ── Dashboard dari data nyata
  await page.goto(BASE + '/'); await page.getByText('Upper A').first().waitFor()
  ok(await page.getByText('Hari ini', { exact: true }).first().isVisible(), 'Dashboard: jadwal dari plan')
  ok(await page.getByText('6j 30m').first().isVisible(), 'Dashboard: jam tidur dari database')
  ok(await page.getByText('Nasi dan telur').first().isVisible(), 'Dashboard: catatan nutrisi dari database')
  ok(await page.getByText(/sesi dari target 3 minggu ini/).isVisible(), 'Dashboard: konsistensi mingguan dari database')

  // ── Screenshot responsif
  for (const [n, w, h] of [['desktop', 1280, 900], ['tablet', 768, 1024], ['mobile', 390, 844]]) {
    await page.setViewportSize({ width: w, height: h })
    for (const r of ['', 'training', 'nutrition', 'recovery', 'habits']) {
      await page.goto(`${BASE}/${r}`); await page.waitForLoadState('networkidle'); await page.waitForTimeout(450)
      await page.screenshot({ path: `${OUT}/${n}-${r || 'dashboard'}.png`, fullPage: true })
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
      ok(!overflow, `Tanpa scroll horizontal: ${n} /${r}`)
    }
  }
  ok(errors.length === 0, 'Tidak ada error console' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''))
  await browser.close()
  console.log(failed ? `\n${failed} GAGAL` : '\nSEMUA LULUS'); process.exit(failed ? 1 : 0)
})().catch(e => { console.error(e); process.exit(2) })
