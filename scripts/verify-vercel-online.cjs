const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const W14_BUKTI = path.join(ROOT, 'WEEK 14', 'bukti');

const FE_URL = process.env.PROD_FE_URL || 'https://inventaris-toko-aiko-119f.vercel.app';
const API_URL = process.env.PROD_API_URL || 'https://inventaris-toko-api-aiko-119f.vercel.app';

function maskToken(token) {
  if (!token || typeof token !== 'string') return '<none>';
  return `${token.slice(0, 14)}...<disamarkan>...${token.slice(-6)}`;
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function renderLogToPng(browser, txtPath, pngPath, title) {
  const raw = fs.readFileSync(txtPath, 'utf8');
  const page = await browser.newPage({ viewport: { width: 1120, height: 700 } });
  try {
    await page.setContent(`
      <!doctype html>
      <html lang="id">
        <head>
          <meta charset="UTF-8" />
          <style>
            body { margin: 0; padding: 18px; background: #0f172a; font-family: "Cascadia Code", Consolas, "Courier New", monospace; }
            .win { background: #111827; border: 1px solid #334155; border-radius: 10px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.35); }
            .bar { background: #1e293b; padding: 9px 14px; display: flex; align-items: center; gap: 8px; border-bottom: 1px solid #334155; }
            .dot { width: 11px; height: 11px; border-radius: 50%; display: inline-block; }
            .r { background: #ef4444; } .y { background: #f59e0b; } .g { background: #22c55e; }
            .title { margin-left: 8px; color: #cbd5e1; font-family: "Segoe UI", sans-serif; font-size: 13px; font-weight: 600; }
            pre { margin: 0; padding: 16px 18px; color: #e2e8f0; font-size: 13px; line-height: 1.5; white-space: pre-wrap; word-break: break-word; }
          </style>
        </head>
        <body>
          <div class="win">
            <div class="bar">
              <span class="dot r"></span><span class="dot y"></span><span class="dot g"></span>
              <span class="title">${escapeHtml(title)}</span>
            </div>
            <pre>${escapeHtml(raw)}</pre>
          </div>
        </body>
      </html>
    `);
    const height = await page.evaluate(() => document.body.scrollHeight);
    await page.setViewportSize({ width: 1120, height: Math.min(Math.max(height + 8, 320), 2200) });
    await page.screenshot({ path: pngPath, fullPage: true });
    console.log(`Rendered ${path.relative(ROOT, pngPath)}`);
  } finally {
    await page.close();
  }
}

async function apiReq(pathname, { method = 'GET', body, token, origin } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (origin) headers['Origin'] = origin;
  const res = await fetch(`${API_URL}${pathname}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, headers: res.headers, body: json };
}

async function main() {
  fs.mkdirSync(W14_BUKTI, { recursive: true });
  const lines = [];
  lines.push('=== MODUL 14 — VERIFIKASI DEPLOYMENT ONLINE VERCEL (INVENTARIS TOKO) ===');
  lines.push(`Frontend Produksi (Vercel CDN)   : ${FE_URL}`);
  lines.push(`Backend API (Vercel Functions)   : ${API_URL}`);
  lines.push('Database Cloud                   : Prisma Postgres (db.prisma.io / pooled.db.prisma.io)');
  lines.push('');

  // 1. Cek Frontend publik HTTPS
  const feRes = await fetch(FE_URL);
  lines.push('[1] Uji Akses Publik Frontend HTTPS');
  lines.push(`    GET ${FE_URL}`);
  lines.push(`    Status  : HTTP ${feRes.status} (${feRes.headers.get('content-type')})`);
  lines.push(`    Server  : ${feRes.headers.get('server')} | Cache: ${feRes.headers.get('x-vercel-cache')} | HSTS: ${feRes.headers.get('strict-transport-security') ? 'aktif' : '-'}`);
  if (feRes.status !== 200) throw new Error(`Frontend gagal: HTTP ${feRes.status}`);

  // 2. Cek Backend Root & Health Check ke Prisma Postgres Cloud
  const rootRes = await apiReq('/');
  const healthRes = await apiReq('/health', { origin: FE_URL });
  lines.push('');
  lines.push('[2] Uji Health Check Backend & Koneksi PostgreSQL Cloud');
  lines.push(`    GET ${API_URL}/       -> HTTP ${rootRes.status} ${JSON.stringify(rootRes.body)}`);
  lines.push(`    GET ${API_URL}/health -> HTTP ${healthRes.status} ${JSON.stringify(healthRes.body)}`);
  lines.push(`    Header Helmet x-content-type-options      : ${healthRes.headers.get('x-content-type-options')}`);
  lines.push(`    Header Helmet x-frame-options             : ${healthRes.headers.get('x-frame-options')}`);
  lines.push(`    Header x-powered-by                       : ${healthRes.headers.get('x-powered-by') ?? '<dihapus oleh helmet>'}`);
  lines.push(`    Header CORS access-control-allow-origin   : ${healthRes.headers.get('access-control-allow-origin')}`);
  if (healthRes.status !== 200 || healthRes.body?.database !== 'connected') {
    throw new Error(`Health check gagal: ${healthRes.status} ${JSON.stringify(healthRes.body)}`);
  }

  // 3. Cek JwtAuthGuard tanpa token di produksi online
  const unauthRes = await apiReq('/products', { origin: FE_URL });
  lines.push('');
  lines.push('[3] Uji Proteksi JWT Guard & Autentikasi Produksi Online');
  lines.push(`    GET /products (tanpa token)               -> HTTP ${unauthRes.status} message="${unauthRes.body?.message?.message}"`);
  if (unauthRes.status !== 401) throw new Error(`Expected 401 without token, got ${unauthRes.status}`);

  // 4. Register atau Login akun demo ani@example.com
  let authRes = await apiReq('/auth/register', {
    method: 'POST',
    body: { email: 'ani@example.com', password: 'rahasia123' },
    origin: FE_URL,
  });
  let authAction = 'POST /auth/register';
  if (authRes.status === 409) {
    authRes = await apiReq('/auth/login', {
      method: 'POST',
      body: { email: 'ani@example.com', password: 'rahasia123' },
      origin: FE_URL,
    });
    authAction = 'POST /auth/login';
  }
  if (authRes.status !== 200 && authRes.status !== 201) {
    throw new Error(`Auth gagal: ${authRes.status} ${JSON.stringify(authRes.body)}`);
  }
  const token = authRes.body.accessToken;
  lines.push(`    ${authAction} (ani@example.com)   -> HTTP ${authRes.status} (accessToken=${maskToken(token)})`);

  // 5. Uji browser Chrome langsung ke URL publik HTTPS Vercel!
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1240, height: 860 } });
    page.on('dialog', (d) => d.accept());

    // 5a. Halaman Login online bersih
    await page.goto(FE_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('h2:has-text("Masuk")');
    await page.screenshot({ path: path.join(W14_BUKTI, '01-vercel-online-login.png') });
    console.log('Saved WEEK 14/bukti/01-vercel-online-login.png');

    // 5b. Login melalui antarmuka online
    await page.fill('input[type="email"]', 'ani@example.com');
    await page.fill('input[type="password"]', 'rahasia123');
    await page.click('button[type="submit"]');
    await page.waitForSelector('.topbar button:has-text("Logout")');

    // Pastikan kategori & produk contoh sudah ada di Prisma Postgres cloud
    const catsNow = await apiReq('/categories', { token });
    const existingCatNames = new Set((catsNow.body || []).map((c) => c.name));
    for (const catName of ['Minuman', 'Alat Tulis', 'Makanan Ringan']) {
      if (!existingCatNames.has(catName)) {
        await page.fill('input[placeholder="Nama kategori baru"]', catName);
        await page.click('section.card:has(h2:has-text("Kategori")) button[type="submit"]');
        await page.waitForSelector(`.chip:has-text("${catName}")`);
      }
    }

    const prodsNow = await apiReq('/products', { token });
    const existingSkus = new Set((prodsNow.body || []).map((p) => p.sku));
    const sampleProducts = [
      { name: 'Teh Botol Sosro', sku: 'TB-001', cat: 'Minuman', price: '5000', stock: '3', minStock: '5', desc: 'Teh melati kemasan botol 450ml' },
      { name: 'Kopi Susu Kaleng', sku: 'KS-002', cat: 'Minuman', price: '9500', stock: '24', minStock: '5', desc: 'Kopi siap minum 240ml' },
      { name: 'Pulpen Gel Hitam', sku: 'PG-010', cat: 'Alat Tulis', price: '4000', stock: '4', minStock: '10', desc: 'Tinta gel 0.5mm cepat kering' },
      { name: 'Keripik Singkong Balado', sku: 'KS-020', cat: 'Makanan Ringan', price: '12000', stock: '18', minStock: '5', desc: 'Kemasan 150 gram' },
    ];
    for (const p of sampleProducts) {
      if (!existingSkus.has(p.sku)) {
        const formSection = page.locator('section.card:has(h2:has-text("Tambah Produk"))');
        await formSection.locator('label:has-text("Nama") input').fill(p.name);
        await formSection.locator('label:has-text("SKU") input').fill(p.sku);
        await formSection.locator('label:has-text("Kategori") select').selectOption({ label: p.cat });
        await formSection.locator('label:has-text("Harga") input').fill(p.price);
        await formSection.locator('label:has-text("Stok") input').first().fill(p.stock);
        await formSection.locator('label:has-text("Batas stok menipis") input').fill(p.minStock);
        await formSection.locator('label:has-text("Deskripsi") input').fill(p.desc);
        await formSection.locator('button[type="submit"]').click();
        await page.waitForSelector(`tbody td:has-text("${p.name}")`);
      }
    }

    // Reload untuk membuktikan persistensi sesi & database cloud Prisma Postgres
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('tbody td:has-text("Teh Botol Sosro")');
    await page.screenshot({ path: path.join(W14_BUKTI, '03-vercel-online-dashboard.png'), fullPage: true });
    console.log('Saved WEEK 14/bukti/03-vercel-online-dashboard.png');

    // 5c. Uji filter Stok menipis saja pada aplikasi online
    await page.locator('label.check input[type="checkbox"]').check();
    await page.waitForTimeout(1000);
    await page.waitForSelector('tbody td:has-text("Teh Botol Sosro")');
    await page.screenshot({ path: path.join(W14_BUKTI, '04-vercel-online-filter-menipis.png'), fullPage: true });
    console.log('Saved WEEK 14/bukti/04-vercel-online-filter-menipis.png');
    await page.close();

    // Ambil ringkasan data cloud terakhir untuk log verifikasi
    const finalCats = await apiReq('/categories', { token, origin: FE_URL });
    const finalProds = await apiReq('/products', { token, origin: FE_URL });
    const lowProds = await apiReq('/products?lowStock=true', { token, origin: FE_URL });

    lines.push('');
    lines.push('[4] Verifikasi Data Tersimpan di Prisma Postgres Cloud (API Publik)');
    lines.push(`    GET /categories              -> HTTP ${finalCats.status} (${finalCats.body.length} kategori: ${finalCats.body.map((c) => c.name).join(', ')})`);
    lines.push(`    GET /products                -> HTTP ${finalProds.status} (${finalProds.body.length} produk aktif)`);
    lines.push(`    GET /products?lowStock=true  -> HTTP ${lowProds.status} (${lowProds.body.length} produk stok menipis: ${lowProds.body.map((p) => p.name).join(', ')})`);

    const txtPath = path.join(W14_BUKTI, '02-vercel-online-health-api.txt');
    fs.writeFileSync(txtPath, `${lines.join('\n')}\n`, 'utf8');
    await renderLogToPng(
      browser,
      txtPath,
      path.join(W14_BUKTI, '02-vercel-online-health-api.png'),
      'PowerShell — Modul 14: Verifikasi Live HTTPS Vercel (Frontend, NestJS API & Prisma Postgres Cloud)',
    );

    console.log('ALL ONLINE VERCEL VERIFICATIONS PASSED!');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
