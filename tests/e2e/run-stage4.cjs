// Seed 45 hari data ke mock lalu uji halaman Analytics (filter, grafik, tabel, validasi custom range).
const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://127.0.0.1:5199'
const OUT = process.env.OUT || '/tmp/e2e-shots'
require('fs').mkdirSync(OUT, { recursive: true })
let failed = 0
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failed++ }

;(async () => {
  const browser = await chromium.launch()
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage()
  const errors = []
  page.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL/.test(m.text())) errors.push(m.text()) })
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(BASE + '/'); await page.waitForSelector('h1')
  await page.evaluate(() => sessionStorage.removeItem('__mockDb'))
  await page.reload(); await page.waitForSelector('h1')

  await page.evaluate(() => {
    const db = window.__mockDb, U = '00000000-0000-4000-8000-000000000001'
    const id = () => crypto.randomUUID()
    const ex = n => db.exercises.find(e => e.name === n).id
    const iso = off => { const d = new Date(); d.setDate(d.getDate() - off); return d.toLocaleDateString('en-CA') }
    for (let off = 44; off >= 0; off--) {
      const date = iso(off)
      if (off % 2 === 0) {
        const s = id(); db.workout_sessions.push({ id: s, user_id: U, plan_id: null, performed_on: date, duration_minutes: 40, notes: null, created_at: new Date().toISOString() })
        const prog = Math.floor((44 - off) / 6)
        for (let i = 1; i <= 3; i++) {
          db.workout_sets.push({ id: id(), user_id: U, session_id: s, exercise_id: ex('Push-up'), set_number: i, reps: 8 + prog + (i === 1 ? 2 : 0), duration_seconds: null, load_kg: null, difficulty: 7 })
          db.workout_sets.push({ id: id(), user_id: U, session_id: s, exercise_id: ex('Squat'), set_number: i, reps: 12 + prog, duration_seconds: null, load_kg: null, difficulty: 6 })
        }
        db.workout_sets.push({ id: id(), user_id: U, session_id: s, exercise_id: ex('Plank'), set_number: 1, reps: null, duration_seconds: 30 + prog * 5, load_kg: null, difficulty: 6 })
        if (off % 4 === 0) db.workout_sets.push({ id: id(), user_id: U, session_id: s, exercise_id: ex('Pull-up'), set_number: 1, reps: 3 + Math.floor(prog / 2), duration_seconds: null, load_kg: null, difficulty: 8 })
      }
      db.recovery_logs.push({ id: id(), user_id: U, log_date: date, sleep_minutes: 380 + ((off * 37) % 90), sleep_quality: 3, energy: 3, fatigue: 2, is_rest_day: off % 7 === 3, body_notes: null, body_weight_kg: off % 10 === 0 ? 70 - off / 20 : null, created_at: new Date().toISOString() })
      if (off % 3 !== 0) { db.nutrition_logs.push({ id: id(), user_id: U, logged_on: date, meal: 'breakfast', food_name: 'Oat', portion: null, protein_g: null, estimated_kcal: null, notes: null, created_at: new Date().toISOString() }); db.nutrition_logs.push({ id: id(), user_id: U, logged_on: date, meal: 'lunch', food_name: 'Nasi', portion: null, protein_g: 20, estimated_kcal: null, notes: null, created_at: new Date().toISOString() }) }
      db.habit_definitions.slice(0, 3).forEach((h, i) => { if ((off + i) % 4 !== 0) db.habit_logs.push({ id: id(), user_id: U, habit_id: h.id, log_date: date, completed_count: h.target_per_day, created_at: '' }) })
    }
  })
  await page.getByRole('link', { name: 'Analytics' }).first().click()
  await page.getByText('Frekuensi latihan').waitFor()
  ok(await page.getByRole('button', { name: '30 hari' }).getAttribute('aria-pressed') === 'true', 'Default 30 hari')
  ok(await page.getByText('Progres Push-up').isVisible() && await page.getByText('Durasi plank').isVisible(), 'Semua judul grafik tampil')
  ok(await page.locator('svg.recharts-surface').count() >= 8, 'Grafik Recharts dirender (≥8)')
  ok(await page.getByText('Target 3/mgg').count() > 0, 'Garis target mingguan dari profil')
  ok(await page.getByText(/Variasi durasi tidur ±\d+ menit/).isVisible(), 'Statistik variasi tidur')
  ok(await page.getByText('Berat badan (opsional)').isVisible(), 'Grafik berat badan opsional muncul karena ada data')
  await page.screenshot({ path: `${OUT}/analytics-30.png`, fullPage: true })

  await page.getByRole('button', { name: '7 hari' }).click(); await page.waitForTimeout(400)
  ok(await page.getByText('Hari latihan per hari').isVisible(), '7 hari: granularitas harian')
  await page.getByRole('button', { name: '90 hari' }).click(); await page.waitForTimeout(400)
  ok(await page.getByText('Hari latihan per minggu').isVisible(), '90 hari: granularitas mingguan')

  await page.getByRole('button', { name: 'Custom' }).click()
  const [from, to] = await page.locator('input[type=date]').all()
  await from.fill('2026-12-02'); await to.fill('2026-11-20')
  ok(await page.getByText('Tanggal mulai harus sebelum tanggal akhir.').isVisible(), 'Custom: validasi urutan tanggal')
  const d = (o) => { const x = new Date(); x.setDate(x.getDate() - o); return x.toLocaleDateString('en-CA') }
  await from.fill(d(20)); await to.fill(d(0)); await page.waitForTimeout(400)
  ok(!(await page.getByText('Tanggal mulai harus sebelum tanggal akhir.').isVisible()), 'Custom: rentang valid diterima')

  // tabel alternatif
  await page.getByRole('button', { name: 'Tampilkan tabel' }).first().click()
  ok(await page.locator('table').first().isVisible(), 'Tampilan tabel alternatif tersedia')

  // hover tooltip
  await page.getByRole('button', { name: '30 hari' }).click(); await page.waitForTimeout(500)
  const bar = page.locator('.recharts-bar-rectangle').first()
  await bar.hover(); await page.waitForTimeout(200)
  ok(await page.locator('.recharts-tooltip-wrapper').first().isVisible(), 'Tooltip muncul saat hover')

  for (const [n, w, h] of [['tablet', 768, 1024], ['mobile', 390, 844]]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(500)
    await page.screenshot({ path: `${OUT}/analytics-${n}.png`, fullPage: true })
    ok(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), `Analytics tanpa scroll horizontal (${n})`)
  }
  ok(errors.length === 0, 'Tidak ada error console' + (errors.length ? ': ' + errors[0] : ''))
  await browser.close(); console.log(failed ? `\n${failed} GAGAL` : '\nSEMUA LULUS'); process.exit(failed ? 1 : 0)
})().catch(e => { console.error(e); process.exit(2) })
