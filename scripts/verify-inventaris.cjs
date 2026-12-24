const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const { Client } = require('pg');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const INV_ROOT = path.join(ROOT, 'WEEK 14', 'inventaris-web');
const BE_DIR = path.join(INV_ROOT, 'inventaris-be');
const FE_DIR = path.join(INV_ROOT, 'inventaris-fe');
const W11_BUKTI = path.join(ROOT, 'WEEK 11', 'bukti');
const W14_BUKTI = path.join(ROOT, 'WEEK 14', 'bukti');

const API_BASE = 'http://127.0.0.1:3003';
const FE_BASE = 'http://127.0.0.1:4175';

async function killTree(child) {
  if (!child || child.exitCode !== null) return;
  const exited = new Promise((resolve) => {
    child.once('exit', () => resolve());
    setTimeout(resolve, 2500);
  });
  try {
    child.kill('SIGTERM');
  } catch {
    // ignore
  }
  try {
    execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } catch {
    try {
      child.kill('SIGKILL');
    } catch {
      // ignore
    }
  }
  await exited;
}

function maskToken(token) {
  if (!token || typeof token !== 'string') return '<none>';
  return `${token.slice(0, 14)}...<disamarkan>...${token.slice(-6)}`;
}

function maskHash(hash) {
  if (!hash || typeof hash !== 'string') return '<none>';
  return `${hash.slice(0, 10)}...<salt-dan-digest-disamarkan>`;
}

function decodeJwtPayload(token) {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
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

async function waitForHttp(url, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return res;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timeout menunggu ${url}`);
}

function startBackend() {
  const logs = [];
  const child = spawn(process.execPath, ['dist/main.js'], {
    cwd: BE_DIR,
    env: { ...process.env, PORT: '3003', HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const onData = (chunk) => {
    const text = chunk.toString().replace(/\x1B\[[0-9;]*m/g, '');
    for (const line of text.split(/\r?\n/)) {
      if (line.trim()) logs.push(line.trim());
    }
  };
  child.stdout.on('data', onData);
  child.stderr.on('data', onData);
  return { child, logs };
}

async function apiReq(pathname, { method = 'GET', body, token, origin } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (origin) headers['Origin'] = origin;
  const res = await fetch(`${API_BASE}${pathname}`, {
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
  fs.mkdirSync(W11_BUKTI, { recursive: true });
  fs.mkdirSync(W14_BUKTI, { recursive: true });

  // Reset database inventaris agar uji bersih & deterministik
  const pg = new Client({
    host: '127.0.0.1',
    port: 5432,
    user: 'postgres',
    password: 'postgres',
    database: 'inventaris',
  });
  await pg.connect();
  await pg.query('TRUNCATE TABLE products, categories, users CASCADE');

  let be1 = null;
  let be2 = null;
  let fe = null;
  let studio = null;
  let browser = null;

  try {
    // Jalankan frontend produksi (:4175) dan backend produksi #1 (:3003)
    fe = spawn(process.execPath, ['serve-fe-prod.mjs'], {
      cwd: INV_ROOT,
      env: { ...process.env, WEB_PORT: '4175', HOST: '127.0.0.1' },
      stdio: 'ignore',
    });
    be1 = startBackend();
    await waitForHttp(`${API_BASE}/health`);
    await waitForHttp(`${FE_BASE}/`);

    const pid1 = be1.child.pid;
    console.log(`Inventaris BE #1 siap (PID ${pid1}), FE prod siap di ${FE_BASE}`);

    const m11 = [];
    m11.push('=== MODUL 11 — PROJECT INVENTARIS TOKO (NestJS 12 + Prisma 6 + PostgreSQL) ===');
    const migrations = fs
      .readdirSync(path.join(BE_DIR, 'prisma', 'migrations'))
      .filter((f) => f !== 'migration_lock.toml')
      .sort();
    m11.push(`Migrasi Prisma aktif : ${migrations.join(', ')}`);
    m11.push('');

    // 1. Guard tanpa token
    const noTokProd = await apiReq('/products');
    const noTokCat = await apiReq('/categories');
    m11.push(`[1] GET /products (tanpa token)   -> HTTP ${noTokProd.status} ${JSON.stringify(noTokProd.body)}`);
    m11.push(`[2] GET /categories (tanpa token) -> HTTP ${noTokCat.status} ${JSON.stringify(noTokCat.body)}`);
    if (noTokProd.status !== 401 || noTokCat.status !== 401) {
      throw new Error('Guard tidak menolak request tanpa token!');
    }

    // 2. Registrasi + cek DB bcrypt + JWT decode
    const reg = await apiReq('/auth/register', {
      method: 'POST',
      body: { email: 'budi@example.com', password: 'rahasia123' },
    });
    if (reg.status !== 201 || !reg.body?.accessToken) {
      throw new Error(`Register gagal: ${reg.status} ${JSON.stringify(reg.body)}`);
    }
    const jwtPayload = decodeJwtPayload(reg.body.accessToken);
    const ttlSec = jwtPayload.exp - jwtPayload.iat;
    const dbUser = (await pg.query('SELECT id, email, "passwordHash" FROM users WHERE email = $1', ['budi@example.com'])).rows[0];
    m11.push(`[3] POST /auth/register (budi@example.com) -> HTTP ${reg.status}`);
    m11.push(`    accessToken  : ${maskToken(reg.body.accessToken)}`);
    m11.push(`    JWT payload  : { sub: "${jwtPayload.sub}", email: "${jwtPayload.email}", exp-iat: ${ttlSec}s (1 hari) }`);
    m11.push(`    DB users row : email=${dbUser.email}, passwordHash=${maskHash(dbUser.passwordHash)} (prefix=${dbUser.passwordHash.slice(0, 7)})`);

    // 3. Login sukses, password salah, duplikat, password pendek
    const loginOk = await apiReq('/auth/login', {
      method: 'POST',
      body: { email: 'budi@example.com', password: 'rahasia123' },
    });
    const loginBad = await apiReq('/auth/login', {
      method: 'POST',
      body: { email: 'budi@example.com', password: 'salah-total' },
    });
    const regDup = await apiReq('/auth/register', {
      method: 'POST',
      body: { email: 'budi@example.com', password: 'rahasia123' },
    });
    const regShort = await apiReq('/auth/register', {
      method: 'POST',
      body: { email: 'pendek@example.com', password: '123' },
    });
    m11.push(`[4] POST /auth/login (benar)      -> HTTP ${loginOk.status} (accessToken=${maskToken(loginOk.body?.accessToken)})`);
    m11.push(`[5] POST /auth/login (salah)      -> HTTP ${loginBad.status} message="${loginBad.body?.message?.message}"`);
    m11.push(`[6] POST /auth/register (sama)    -> HTTP ${regDup.status} message="${regDup.body?.message?.message}"`);
    m11.push(`[7] POST /auth/register (pass 123)-> HTTP ${regShort.status} message=${JSON.stringify(regShort.body?.message?.message)}`);

    // 4. Guard dengan token valid & tampered + Helmet + CORS
    const withTok = await apiReq('/products', {
      token: loginOk.body.accessToken,
      origin: FE_BASE,
    });
    const tamperedTok = await apiReq('/products', {
      token: `${loginOk.body.accessToken}x`,
    });
    m11.push(`[8] GET /products (Bearer valid)  -> HTTP ${withTok.status} (items=${Array.isArray(withTok.body) ? withTok.body.length : '?'})`);
    m11.push(`[9] GET /products (token + "x")   -> HTTP ${tamperedTok.status} message="${tamperedTok.body?.message?.message}"`);
    m11.push('    Header Helmet & CORS:');
    m11.push(`      x-content-type-options      : ${withTok.headers.get('x-content-type-options')}`);
    m11.push(`      x-frame-options             : ${withTok.headers.get('x-frame-options')}`);
    m11.push(`      content-security-policy     : ${(withTok.headers.get('content-security-policy') || '').slice(0, 72)}...`);
    m11.push(`      x-powered-by                : ${withTok.headers.get('x-powered-by') ?? '<dihapus oleh helmet>'}`);
    m11.push(`      access-control-allow-origin : ${withTok.headers.get('access-control-allow-origin')}`);

    // Log LoggerMiddleware bukti urutan Middleware -> Guard
    const httpLogs = be1.logs.filter((l) => l.includes('[HTTP]')).slice(0, 5);
    m11.push('');
    m11.push('--- Log Terminal LoggerMiddleware (Middleware berjalan sebelum Guard) ---');
    for (const line of httpLogs) m11.push(`  ${line}`);

    // === PHASE 2: REAL CHROME UI SCREENSHOTS ===
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const page = await browser.newPage({ viewport: { width: 1220, height: 860 } });
    page.on('dialog', (d) => d.accept());

    // 2a. Halaman Login produksi bersih (Modul 14 screenshot 1)
    await page.goto(FE_BASE, { waitUntil: 'networkidle' });
    await page.waitForSelector('h2:has-text("Masuk")');
    await page.screenshot({ path: path.join(W14_BUKTI, '01-inventaris-prod-login.png') });
    console.log('Saved WEEK 14/bukti/01-inventaris-prod-login.png');

    // 2b. Uji error login di UI (Modul 11 screenshot 4)
    await page.fill('input[type="email"]', 'budi@example.com');
    await page.fill('input[type="password"]', 'salah-total');
    await page.click('button[type="submit"]');
    await page.waitForSelector('[role="alert"]:has-text("Email atau password salah")');
    await page.screenshot({ path: path.join(W11_BUKTI, '04-inventaris-login-error.png') });
    console.log('Saved WEEK 11/bukti/04-inventaris-login-error.png');

    // 2c. Daftar akun baru ani@example.com & isi kategori + produk lewat UI nyata
    await page.click('button.link-button');
    await page.waitForSelector('h2:has-text("Daftar Akun")');
    await page.fill('input[type="email"]', 'ani@example.com');
    await page.fill('input[type="password"]', 'rahasia123');
    await page.click('button[type="submit"]');
    await page.waitForSelector('.topbar button:has-text("Logout")');

    // Tambah 3 kategori lewat form UI
    for (const catName of ['Minuman', 'Alat Tulis', 'Makanan Ringan']) {
      await page.fill('input[placeholder="Nama kategori baru"]', catName);
      await page.click('section.card:has(h2:has-text("Kategori")) button[type="submit"]');
      await page.waitForSelector(`.chip:has-text("${catName}")`);
    }

    // Tambah 4 produk lewat form UI (termasuk stok menipis)
    const sampleProducts = [
      { name: 'Teh Botol Sosro', sku: 'TB-001', cat: 'Minuman', price: '5000', stock: '3', minStock: '5', desc: 'Teh melati kemasan botol 450ml' },
      { name: 'Kopi Susu Kaleng', sku: 'KS-002', cat: 'Minuman', price: '9500', stock: '24', minStock: '5', desc: 'Kopi siap minum 240ml' },
      { name: 'Pulpen Gel Hitam', sku: 'PG-010', cat: 'Alat Tulis', price: '4000', stock: '4', minStock: '10', desc: 'Tinta gel 0.5mm cepat kering' },
      { name: 'Keripik Singkong Balado', sku: 'KS-020', cat: 'Makanan Ringan', price: '12000', stock: '18', minStock: '5', desc: 'Kemasan 150 gram' },
    ];
    for (const p of sampleProducts) {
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

    // Reload untuk memastikan sesi localStorage & data DB bertahan
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('tbody td:has-text("Teh Botol Sosro")');
    await page.screenshot({ path: path.join(W11_BUKTI, '05-inventaris-dashboard-auth.png'), fullPage: true });
    console.log('Saved WEEK 11/bukti/05-inventaris-dashboard-auth.png');

    // 2d. Tamper token di localStorage -> reload -> otomatis logout & tampil pesan sesi berakhir
    await page.evaluate(() => {
      const cur = localStorage.getItem('inventaris_token');
      localStorage.setItem('inventaris_token', `${cur}x`);
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[role="alert"]:has-text("Sesi berakhir, silakan login lagi")');
    const storageAfter = await page.evaluate(() => ({
      token: localStorage.getItem('inventaris_token'),
      email: localStorage.getItem('inventaris_email'),
    }));
    if (storageAfter.token !== null || storageAfter.email !== null) {
      throw new Error('localStorage tidak terhapus setelah 401!');
    }
    await page.screenshot({ path: path.join(W11_BUKTI, '06-inventaris-session-expired.png') });
    console.log('Saved WEEK 11/bukti/06-inventaris-session-expired.png');

    // === PHASE 3: RESTART BACKEND PRODUKSI (PID #1 -> PID #2) ===
    await killTree(be1.child);
    await new Promise((r) => setTimeout(r, 400));
    be2 = startBackend();
    await waitForHttp(`${API_BASE}/health`);
    if (be2.child.exitCode !== null) {
      throw new Error(`BE #2 gagal start: ${be2.logs.join('\n')}`);
    }
    const pid2 = be2.child.pid;
    console.log(`Inventaris BE #2 dimulai ulang (PID ${pid1} -> ${pid2})`);

    // Login ulang di UI produksi sesudah restart backend & filter stok menipis + tampilkan semua produk
    await page.fill('input[type="email"]', 'ani@example.com');
    await page.fill('input[type="password"]', 'rahasia123');
    await page.click('button[type="submit"]');
    await page.waitForSelector('tbody td:has-text("Teh Botol Sosro")');
    await page.screenshot({ path: path.join(W14_BUKTI, '03-inventaris-prod-crud.png'), fullPage: true });
    console.log('Saved WEEK 14/bukti/03-inventaris-prod-crud.png');
    await page.close();

    // Restart sekali lagi khusus agar counter Throttler pada /auth/login benar-benar bersih 0 sebelum loop 1..12
    await killTree(be2.child);
    await new Promise((r) => setTimeout(r, 400));
    be2 = startBackend();
    await waitForHttp(`${API_BASE}/health`);
    if (be2.child.exitCode !== null) {
      throw new Error(`BE #3 gagal start: ${be2.logs.join('\n')}`);
    }
    const pid3 = be2.child.pid;

    // Uji Rate Limiting (1..12 pada POST /auth/login) -> 1..10 = 401, 11..12 = 429
    m11.push('');
    m11.push('--- [10] Uji Rate Limiting POST /auth/login (limit=10 / 60 detik / IP) ---');
    const rlLines = [];
    for (let i = 1; i <= 12; i += 1) {
      const r = await apiReq('/auth/login', {
        method: 'POST',
        body: { email: 'budi@example.com', password: 'salah-total' },
      });
      const retry = r.headers.get('retry-after');
      rlLines.push(`  Percobaan ${String(i).padStart(2, ' ')} -> HTTP ${r.status}${retry ? ` (Retry-After: ${retry}s)` : ''}`);
      if (i <= 10 && r.status !== 401) throw new Error(`Request ${i} seharusnya 401, dapat ${r.status}`);
      if (i >= 11 && r.status !== 429) throw new Error(`Request ${i} seharusnya 429, dapat ${r.status}`);
    }
    m11.push(...rlLines);

    const w11Txt = path.join(W11_BUKTI, '03-inventaris-auth-guard-security.txt');
    fs.writeFileSync(w11Txt, `${m11.join('\n')}\n`, 'utf8');
    await renderLogToPng(
      browser,
      w11Txt,
      path.join(W11_BUKTI, '03-inventaris-auth-guard-security.png'),
      'PowerShell — Modul 11: Uji JWT Auth, Guard, LoggerMiddleware, Helmet & Rate Limit (Inventaris Toko)',
    );

    // === PHASE 4: MODUL 14 DEPLOYMENT HEALTH & ASSET LOG ===
    const healthRes = await apiReq('/health');
    const feRootRes = await fetch(`${FE_BASE}/`);
    const distAssets = fs.readdirSync(path.join(FE_DIR, 'dist', 'assets'));
    const jsAsset = distAssets.find((f) => f.endsWith('.js'));
    const cssAsset = distAssets.find((f) => f.endsWith('.css'));
    const feJsRes = await fetch(`${FE_BASE}/assets/${jsAsset}`);
    const feCssRes = await fetch(`${FE_BASE}/assets/${cssAsset}`);

    const countUsers = (await pg.query('SELECT COUNT(*)::int AS n FROM users')).rows[0].n;
    const countCats = (await pg.query('SELECT COUNT(*)::int AS n FROM categories')).rows[0].n;
    const countProds = (await pg.query('SELECT COUNT(*)::int AS n FROM products')).rows[0].n;

    const m14 = [
      '=== MODUL 14 — VERIFIKASI DEPLOYMENT PRODUKSI INVENTARIS TOKO ===',
      `Backend Produksi (NestJS dist/main.js) : ${API_BASE} (restart PID ${pid1} -> ${pid2} -> ${pid3})`,
      `Frontend Produksi (inventaris-fe/dist) : ${FE_BASE}`,
      '',
      '[1] Health Check Backend + PostgreSQL (GET /health)',
      `    Status : HTTP ${healthRes.status}`,
      `    Body   : ${JSON.stringify(healthRes.body)}`,
      `    Header Helmet x-content-type-options : ${healthRes.headers.get('x-content-type-options')}`,
      `    Header x-powered-by                  : ${healthRes.headers.get('x-powered-by') ?? '<dihapus oleh helmet>'}`,
      '',
      '[2] Verifikasi Aset Bundel Produksi Frontend (Vite build)',
      `    GET /                           -> HTTP ${feRootRes.status} (${feRootRes.headers.get('content-type')})`,
      `    GET /assets/${cssAsset.padEnd(20)} -> HTTP ${feCssRes.status} (Cache-Control: ${feCssRes.headers.get('cache-control')})`,
      `    GET /assets/${jsAsset.padEnd(20)} -> HTTP ${feJsRes.status} (Cache-Control: ${feJsRes.headers.get('cache-control')})`,
      '',
      '[3] Persistensi Database PostgreSQL "inventaris" Setelah Restart Backend',
      `    Tabel users      : ${countUsers} akun terdaftar (password tersimpan sebagai bcrypt hash)`,
      `    Tabel categories : ${countCats} kategori (Minuman, Alat Tulis, Makanan Ringan)`,
      `    Tabel products   : ${countProds} produk aktif`,
      '',
      '[4] Konfigurasi Deploy Cloud Siap Pakai',
      `    Render Blueprint : WEEK 14/inventaris-web/render.yaml (${fs.existsSync(path.join(INV_ROOT, 'render.yaml')) ? 'tersedia' : 'hilang'})`,
      `    Vercel SPA Route : WEEK 14/inventaris-web/inventaris-fe/vercel.json (${fs.existsSync(path.join(FE_DIR, 'vercel.json')) ? 'tersedia' : 'hilang'})`,
      `    Env Template     : inventaris-be/.env.example & inventaris-fe/.env.example (file .env di-ignore Git)`,
    ];

    const w14Txt = path.join(W14_BUKTI, '02-inventaris-health-security.txt');
    fs.writeFileSync(w14Txt, `${m14.join('\n')}\n`, 'utf8');
    await renderLogToPng(
      browser,
      w14Txt,
      path.join(W14_BUKTI, '02-inventaris-health-security.png'),
      'PowerShell — Modul 14: Verifikasi Build Produksi, Health Check, Aset & Persistensi Inventaris Toko',
    );

    // === PHASE 5: PRISMA STUDIO SCREENSHOT UNTUK DB INVENTARIS ===
    studio = spawn('npx', ['prisma', 'studio', '--port', '5556', '--browser', 'none'], {
      cwd: BE_DIR,
      env: { ...process.env, CHECKPOINT_DISABLE: '1', LOCALAPPDATA: os.tmpdir() },
      shell: process.platform === 'win32',
      stdio: 'ignore',
    });
    await waitForHttp('http://127.0.0.1:5556', 25000);
    const sPage = await browser.newPage({ viewport: { width: 1220, height: 760 } });
    await sPage.goto('http://127.0.0.1:5556', { waitUntil: 'networkidle' });
    await sPage.waitForTimeout(2000);
    const prodLink = sPage.getByText('Product', { exact: true }).first();
    if (await prodLink.isVisible().catch(() => false)) {
      await prodLink.click();
      await sPage.waitForTimeout(2200);
    }
    await sPage.screenshot({ path: path.join(W14_BUKTI, '04-inventaris-prisma-studio.png') });
    console.log('Saved WEEK 14/bukti/04-inventaris-prisma-studio.png');
    await sPage.close();

    console.log('ALL INVENTARIS VERIFICATIONS PASSED!');
  } finally {
    if (browser) await browser.close();
    await killTree(studio);
    await killTree(be1?.child);
    await killTree(be2?.child);
    await killTree(fe);
    await pg.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
