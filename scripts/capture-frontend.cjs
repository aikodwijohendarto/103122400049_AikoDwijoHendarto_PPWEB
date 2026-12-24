const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const BASE = process.env.WEB_URL || 'http://127.0.0.1:5173';

function out(week, name) {
  const dir = path.join(ROOT, `WEEK ${week}`, 'bukti');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, name);
}

async function assertNoOverflow(page, label) {
  const res = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
  }));
  if (res.scrollW > res.innerW + 2) {
    throw new Error(`Horizontal overflow pada ${label}: scrollWidth=${res.scrollW} > innerWidth=${res.innerW}`);
  }
}

async function runModul2(browser) {
  const page = await browser.newPage({ viewport: { width: 1120, height: 820 } });
  await page.goto(`${BASE}/WEEK%202/index.html`, { waitUntil: 'networkidle' });

  // 1. Navigasi ke Program
  await page.click('nav a[href="#program"]');
  await page.waitForTimeout(250);
  await page.screenshot({ path: out(2, '01-program.png') });

  // 2. Navigasi ke Jadwal
  await page.click('nav a[href="#jadwal"]');
  await page.waitForTimeout(250);
  await page.locator('#jadwal').scrollIntoViewIfNeeded();
  await page.screenshot({ path: out(2, '02-jadwal.png') });

  // 3. Putar video lokal lalu jeda di detik ke-2 dan tampilkan Lokasi
  await page.click('nav a[href="#lokasi"]');
  await page.locator('#video-festival').scrollIntoViewIfNeeded();
  await page.evaluate(async () => {
    const v = document.getElementById('video-festival');
    v.muted = true;
    await v.play();
    await new Promise((r) => setTimeout(r, 1800));
    v.pause();
  });
  await page.waitForTimeout(200);
  await page.screenshot({ path: out(2, '03-video-lokasi.png') });

  // 4. Formulir Laporan: navigasi Tab
  await page.goto(`${BASE}/WEEK%202/laporan.html`, { waitUntil: 'networkidle' });
  await page.fill('#nama', 'Dinda Maharani');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  const focusedId = await page.evaluate(() => document.activeElement?.id);
  if (focusedId !== 'email') throw new Error(`Expected focus on email after Tab, got ${focusedId}`);
  await page.screenshot({ path: out(2, '04-tab-fokus.png') });

  // 5. Email tidak valid
  await page.fill('#email', 'dinda.example.org');
  await page.fill('#jumlah_halaman', '4');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(250);
  const emailValid = await page.evaluate(() => document.getElementById('email').checkValidity());
  if (emailValid) throw new Error('Expected invalid email to fail checkValidity');
  await page.screenshot({ path: out(2, '05-email-salah.png') });

  // 6. Angka 51 ditolak (max 50)
  await page.fill('#email', 'dinda@example.org');
  await page.fill('#jumlah_halaman', '51');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(250);
  const pagesValid = await page.evaluate(() => document.getElementById('jumlah_halaman').checkValidity());
  if (pagesValid) throw new Error('Expected 51 pages to fail checkValidity');
  await page.screenshot({ path: out(2, '06-halaman-51.png') });

  // 7. Data valid -> dikirim via GET ke konfirmasi.html
  await page.fill('#jumlah_halaman', '4');
  await page.fill('#catatan', 'Halaman 14 sampai 17 sobek di bagian tepi bawah.');
  await Promise.all([
    page.waitForURL(/konfirmasi\.html\?/),
    page.click('button[type="submit"]'),
  ]);
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: out(2, '07-konfirmasi-get.png') });
  await page.close();
  console.log('Modul 02 selesai diverifikasi & di-screenshot (7 gambar).');
}

async function runModul5(browser) {
  const page = await browser.newPage({ viewport: { width: 1120, height: 800 } });
  await page.goto(`${BASE}/WEEK%205/kasir.html`, { waitUntil: 'networkidle' });

  // 1. Durasi 2 jam (Rp3.000), 3 jam (Rp4.500), rak besar 3 jam (Rp6.500)
  await page.fill('#kode-tiket', 'HLM-01');
  await page.fill('#durasi-jam', '2');
  await page.selectOption('#jenis-rak', 'biasa');
  await page.click('button[type="submit"]');

  await page.fill('#kode-tiket', 'HLM-02');
  await page.fill('#durasi-jam', '3');
  await page.selectOption('#jenis-rak', 'biasa');
  await page.click('button[type="submit"]');

  await page.fill('#kode-tiket', 'HLM-03');
  await page.fill('#durasi-jam', '3');
  await page.selectOption('#jenis-rak', 'besar');
  await page.click('button[type="submit"]');

  await page.screenshot({ path: out(5, '01-kasir-tarif.png') });

  // 2. Tiket ganda ditolak
  await page.fill('#kode-tiket', 'hlm-01');
  await page.fill('#durasi-jam', '2');
  await page.click('button[type="submit"]');
  await page.screenshot({ path: out(5, '02-kasir-ganda.png') });

  // 3. Durasi pecahan ditolak
  await page.fill('#kode-tiket', 'HLM-04');
  await page.fill('#durasi-jam', '2.5');
  await page.click('button[type="submit"]');
  await page.screenshot({ path: out(5, '03-kasir-pecahan.png') });

  // 4. Hapus satu transaksi (HLM-02) -> total Rp9.500
  await page.click('button.btn-hapus[data-kode="HLM-02"]');
  await page.screenshot({ path: out(5, '04-kasir-hapus.png') });

  // 5. Hapus sisanya -> pesan kosong & Rp0
  await page.click('button.btn-hapus[data-kode="HLM-01"]');
  await page.click('button.btn-hapus[data-kode="HLM-03"]');
  await page.screenshot({ path: out(5, '05-kasir-kosong.png') });

  // 6. Arsip Perpustakaan: filter kategori kosong (Beasiswa)
  await page.goto(`${BASE}/WEEK%205/arsip.html`, { waitUntil: 'networkidle' });
  await page.waitForSelector('#daftar-arsip .arsip-card');
  await page.click('#filter-kategori button[data-kategori="Beasiswa"]');
  await page.waitForTimeout(150);
  await page.screenshot({ path: out(5, '06-arsip-filter-kosong.png') });

  // 7. Filter Layanan -> buka panel 1
  await page.click('#filter-kategori button[data-kategori="Layanan"]');
  await page.waitForTimeout(150);
  const toggles = page.locator('#daftar-arsip .arsip-card:visible .arsip-toggle');
  await toggles.nth(0).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: out(5, '07-arsip-panel1.png') });

  // 8. Buka panel 2 -> panel 1 otomatis tertutup
  await toggles.nth(1).click();
  await page.waitForTimeout(350);
  const visibleBodies = await page.locator('#daftar-arsip .arsip-body:visible').count();
  if (visibleBodies !== 1) throw new Error(`Expected 1 open accordion panel, got ${visibleBodies}`);
  await page.screenshot({ path: out(5, '08-arsip-panel2.png') });

  // 9. Simulasi berkas 404 gagal
  await page.goto(`${BASE}/WEEK%205/arsip.html?gagal=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('#status-gagal:not([hidden])');
  await page.screenshot({ path: out(5, '09-arsip-gagal-404.png') });

  // 10. Pulihkan & klik Coba Lagi -> 6 kartu muncul
  await page.uncheck('#toggle-gagal');
  await page.click('#btn-coba-lagi');
  await page.waitForSelector('#daftar-arsip .arsip-card');
  await page.waitForTimeout(150);
  const count = await page.locator('#daftar-arsip .arsip-card').count();
  if (count !== 6) throw new Error(`Expected 6 announcements after retry, got ${count}`);
  await page.screenshot({ path: out(5, '10-arsip-coba-lagi.png') });

  await page.close();
  console.log('Modul 05 selesai diverifikasi & di-screenshot (10 gambar).');
}

async function runModul6(browser) {
  const page = await browser.newPage({ viewport: { width: 1120, height: 800 } });
  await page.goto(`${BASE}/WEEK%206/kuis.html`, { waitUntil: 'networkidle' });

  // 1. Batas nol: klik -5 saat skor 0
  await page.locator('[data-testid="team-row-tim-1"] button', { hasText: '-5' }).click();
  await page.screenshot({ path: out(6, '01-kuis-batas-nol.png') });

  // 2. Pergantian posisi: Tim Prau (tim-4) +10 naik ke peringkat #1
  await page.locator('[data-testid="team-row-tim-4"] button', { hasText: '+10' }).click();
  await page.screenshot({ path: out(6, '02-kuis-pergantian-posisi.png') });

  // 3. Skor seri: Tim Merapi (tim-1) +10 -> seri 10 poin bersama Tim Prau
  await page.locator('[data-testid="team-row-tim-1"] button', { hasText: '+10' }).click();
  await page.screenshot({ path: out(6, '03-kuis-seri.png') });

  // 4. Reset Semua
  await page.click('button:has-text("Reset Semua")');
  await page.screenshot({ path: out(6, '04-kuis-reset.png') });

  // 5. Klub Buku: tolak halaman nol
  await page.goto(`${BASE}/WEEK%206/buku.html`, { waitUntil: 'networkidle' });
  await page.fill('#judul-buku', 'Catatan Hujan');
  await page.fill('#jumlah-halaman', '0');
  await page.click('button[type="submit"]');
  await page.screenshot({ path: out(6, '05-buku-tolak-nol.png') });

  // 6. Tambah buku 25 halaman
  await page.fill('#jumlah-halaman', '25');
  await page.click('button[type="submit"]');
  await page.screenshot({ path: out(6, '06-buku-tambah-25.png') });

  // 7. Klik +10 dua kali (20 / 25)
  const card = page.locator('article.card', { hasText: 'Catatan Hujan' });
  await card.locator('button', { hasText: '+10 Halaman' }).click();
  await card.locator('button', { hasText: '+10 Halaman' }).click();
  await page.screenshot({ path: out(6, '07-buku-20-halaman.png') });

  // 8. Klik ke-3 mencapai tepat 25 / 25 & ringkasan selesai naik jadi 2 dari 4
  await card.locator('button', { hasText: '+10 Halaman' }).click();
  await page.screenshot({ path: out(6, '08-buku-tepat-25.png') });

  // 9. Filter Selesai menemukan Catatan Hujan
  await page.click('.pill-bar button:has-text("Selesai")');
  await page.screenshot({ path: out(6, '09-buku-filter-selesai.png') });

  await page.close();
  console.log('Modul 06 selesai diverifikasi & di-screenshot (9 gambar).');
}

async function runModul7(browser) {
  const page = await browser.newPage({ viewport: { width: 1120, height: 800 } });
  await page.goto(`${BASE}/WEEK%207/bus.html`, { waitUntil: 'networkidle' });

  // 1. Jalur berisi jadwal (Jalur Utara)
  await page.waitForSelector('table tbody tr');
  await page.screenshot({ path: out(7, '01-bus-berisi.png') });

  // 2. Jalur kosong (Jalur Lingkar Malam r3)
  await page.click('button[data-route-id="r3"]');
  await page.waitForSelector('[data-testid="dep-empty"]');
  await page.screenshot({ path: out(7, '02-bus-kosong.png') });

  // 3. Respons 500
  await page.check('#sim-500');
  await page.click('button[data-route-id="r2"]');
  await page.waitForSelector('.alert-error button:has-text("Coba Lagi")');
  await page.screenshot({ path: out(7, '03-bus-gagal-500.png') });

  // 4. Pulih lewat Coba Lagi
  await page.uncheck('#sim-500');
  await page.click('button:has-text("Coba Lagi")');
  await page.waitForSelector('table tbody tr');
  await page.screenshot({ path: out(7, '04-bus-pulih.png') });

  // 5. Pergantian jalur saat respons lama tertunda (race condition guard)
  await page.check('#sim-slow');
  await page.click('button[data-route-id="r1"]'); // slow 1.4s
  await page.waitForTimeout(200);
  await page.uncheck('#sim-slow');
  await page.click('button[data-route-id="r2"]'); // fast
  await page.waitForTimeout(1600); // tunggu lebih lama dari 1.4s agar yakin r1 tidak menimpa r2
  const headingText = await page.locator('h2').textContent();
  const tableText = await page.locator('table').textContent();
  if (!headingText.includes('Selatan') || !tableText.includes('Perpustakaan Pusat')) {
    throw new Error('Race condition gagal: jadwal lama menimpa jalur aktif');
  }
  await page.screenshot({ path: out(7, '05-bus-pindah-jalur.png') });

  // Reset mock visits
  await page.request.post(`${BASE}/__reset-visits`);

  // 6. Buku Tamu: validasi input tidak valid
  await page.goto(`${BASE}/WEEK%207/tamu.html`, { waitUntil: 'networkidle' });
  await page.fill('#tamu-nama', '   ');
  await page.fill('#tamu-email', 'salah-format');
  await page.click('button[type="submit"]');
  await page.screenshot({ path: out(7, '06-tamu-validasi.png') });

  // 7. Klik ganda saat pengiriman (tombol disabled & status mengirim)
  await page.check('#tamu-sim-slow');
  await page.fill('#tamu-nama', 'Bagas Saputra');
  await page.fill('#tamu-email', 'bagas@example.org');
  await page.click('button[type="submit"]');
  await page.waitForSelector('[data-testid="tamu-submitting"]');
  await page.screenshot({ path: out(7, '07-tamu-loading-disabled.png') });
  await page.waitForSelector('.alert-success');

  // 8. Respons gagal 500 -> nama & email tetap dipertahankan
  await page.uncheck('#tamu-sim-slow');
  await page.check('#tamu-sim-500');
  await page.fill('#tamu-nama', 'Citra Lestari');
  await page.fill('#tamu-email', 'citra@example.org');
  await page.click('button[type="submit"]');
  await page.waitForSelector('.alert-error');
  await page.screenshot({ path: out(7, '08-tamu-gagal-500.png') });

  // 9. Pulih & kirim ulang -> satu data baru masuk, form kosong
  await page.uncheck('#tamu-sim-500');
  await page.click('button[type="submit"]');
  await page.waitForSelector('.alert-success');
  await page.screenshot({ path: out(7, '09-tamu-pulih.png') });

  await page.close();
  console.log('Modul 07 selesai diverifikasi & di-screenshot (9 gambar).');
}

async function runModul8(browser) {
  // Relawan Festival
  const page = await browser.newPage({ viewport: { width: 1280, height: 840 } });
  await page.goto(`${BASE}/WEEK%208/relawan.html`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="shift-card-s1"]');

  // 1. Filter area & pencarian
  await page.selectOption('#filter-area', 'Auditorium');
  await page.screenshot({ path: out(8, '01-relawan-filter.png') });

  // 2. Jadwal penuh ditolak (s4 slots = 0)
  await page.locator('[data-testid="shift-card-s4"] button').click();
  await page.waitForSelector('[data-testid="shift-notice"]');
  await page.screenshot({ path: out(8, '02-relawan-penuh.png') });

  // 3. Bentrok waktu (pilih s1 08:00-10:00, lalu klik s2 08:00-10:00)
  await page.selectOption('#filter-area', 'Semua');
  await page.locator('[data-testid="shift-card-s1"] button').click();
  await page.locator('[data-testid="shift-card-s2"] button').click();
  await page.waitForSelector('[data-testid="shift-notice"]');
  await page.screenshot({ path: out(8, '03-relawan-bentrok.png') });

  // 4. Batas maksimal 2 jadwal (pilih s3, lalu coba pilih s5)
  await page.locator('[data-testid="shift-card-s3"] button').click();
  await page.locator('[data-testid="shift-card-s5"] button').click();
  await page.waitForSelector('[data-testid="shift-notice"]');
  await page.screenshot({ path: out(8, '04-relawan-batas-2.png') });

  // 5-7. Responsive Relawan 1280, 768, 360
  await assertNoOverflow(page, 'Relawan 1280px');
  await page.screenshot({ path: out(8, '05-relawan-1280.png'), fullPage: true });

  await page.setViewportSize({ width: 768, height: 900 });
  await page.waitForTimeout(150);
  await assertNoOverflow(page, 'Relawan 768px');
  await page.screenshot({ path: out(8, '06-relawan-768.png'), fullPage: true });

  await page.setViewportSize({ width: 360, height: 780 });
  await page.waitForTimeout(150);
  await assertNoOverflow(page, 'Relawan 360px');
  await page.screenshot({ path: out(8, '07-relawan-360.png') });

  // Simulasi Belanja Koperasi
  await page.setViewportSize({ width: 1280, height: 840 });
  await page.goto(`${BASE}/WEEK%208/koperasi.html?fail=1`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.alert-error button:has-text("Coba Lagi")');
  await page.screenshot({ path: out(8, '08-koperasi-gagal.png') });

  // Klik Coba Lagi -> pulih
  await page.click('button:has-text("Coba Lagi")');
  await page.waitForSelector('[data-testid="product-p1"]');

  // Batas stok (p3 Stabilo stock=3 -> klik + 4 kali)
  const plusP3 = page.locator('[data-testid="product-p3"] button', { hasText: '+' });
  await plusP3.click();
  await plusP3.click();
  await plusP3.click();
  await plusP3.click();
  await page.waitForSelector('[data-testid="shop-notice"]');
  await page.screenshot({ path: out(8, '09-koperasi-batas-stok.png') });

  // Keranjang lintas kategori & subtotal (kurangi p3 jadi 1, pindah kategori Minuman, tambah p4 2x)
  const minusP3 = page.locator('[data-testid="product-p3"] button', { hasText: '−' });
  await minusP3.click();
  await minusP3.click();
  await page.click('.pill-bar button:has-text("Minuman")');
  const plusP4 = page.locator('[data-testid="product-p4"] button', { hasText: '+' });
  await plusP4.click();
  await plusP4.click();
  await page.screenshot({ path: out(8, '10-koperasi-lintas-kategori.png') });

  // Responsive Koperasi 1280, 768, 360
  await page.click('.pill-bar button:has-text("Semua")');
  await assertNoOverflow(page, 'Koperasi 1280px');
  await page.screenshot({ path: out(8, '11-koperasi-1280.png'), fullPage: true });

  await page.setViewportSize({ width: 768, height: 900 });
  await page.waitForTimeout(150);
  await assertNoOverflow(page, 'Koperasi 768px');
  await page.screenshot({ path: out(8, '12-koperasi-768.png'), fullPage: true });

  await page.setViewportSize({ width: 360, height: 780 });
  await page.waitForTimeout(150);
  await assertNoOverflow(page, 'Koperasi 360px');
  await page.screenshot({ path: out(8, '13-koperasi-360.png') });

  await page.close();
  console.log('Modul 08 selesai diverifikasi & di-screenshot (13 gambar).');
}

async function runModul9Form(browser) {
  const page = await browser.newPage({ viewport: { width: 1180, height: 860 } });
  await page.goto(`${BASE}/WEEK%209/form-reservasi.html`, { waitUntil: 'networkidle' });

  // 1. Waktu tidak valid (endAt <= startAt -> 400)
  await page.selectOption('#ruang', 'R1');
  await page.fill('#mulai', '2026-11-10T10:00:00.000Z');
  await page.fill('#selesai', '2026-11-10T09:00:00.000Z');
  await page.click('button[type="submit"]');
  await page.waitForSelector('.log-entry');

  // 2. Slot pertama R1 09:00-10:00 -> 201
  await page.fill('#mulai', '2026-11-10T09:00:00.000Z');
  await page.fill('#selesai', '2026-11-10T10:00:00.000Z');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(250);

  // 3. Slot bersebelahan R1 10:00-11:00 -> 201
  await page.fill('#mulai', '2026-11-10T10:00:00.000Z');
  await page.fill('#selesai', '2026-11-10T11:00:00.000Z');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(250);

  // 4. Konflik di R1 09:30-10:30 -> 409
  await page.fill('#mulai', '2026-11-10T09:30:00.000Z');
  await page.fill('#selesai', '2026-11-10T10:30:00.000Z');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(250);

  // 5. Slot serentak di ruang berbeda R2 09:30-10:30 -> 201
  await page.selectOption('#ruang', 'R2');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(250);

  // 6. Cek ID tidak ada -> 404
  await page.fill('#cek-id', 'id-belum-terdaftar');
  await page.click('#btn-cek');
  await page.waitForTimeout(300);

  await page.screenshot({ path: out(9, '02-form-reservasi-lintas-port.png'), fullPage: true });
  await page.close();
  console.log('Modul 09 form lintas port selesai diverifikasi & di-screenshot.');
}

async function main() {
  const only = process.argv.slice(2);
  const runAll = only.length === 0;
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    if (runAll || only.includes('2')) await runModul2(browser);
    if (runAll || only.includes('5')) await runModul5(browser);
    if (runAll || only.includes('6')) await runModul6(browser);
    if (runAll || only.includes('7')) await runModul7(browser);
    if (runAll || only.includes('8')) await runModul8(browser);
    if (only.includes('9')) await runModul9Form(browser);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
