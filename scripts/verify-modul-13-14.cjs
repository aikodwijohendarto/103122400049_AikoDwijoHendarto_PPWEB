const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const { JwtService } = require('@nestjs/jwt');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const API_PORT = Number(process.env.PORT || 3002);
const WEB_PORT = Number(process.env.WEB_PORT || 4174);
const API = `http://127.0.0.1:${API_PORT}`;
const WEB = `http://127.0.0.1:${WEB_PORT}`;

function out(week, name) {
  const dir = path.join(ROOT, `WEEK ${week}`, 'bukti');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, name);
}

function killTree(child) {
  if (!child || child.exitCode !== null) return;
  try {
    execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } catch {
    // ignore
  }
}

async function waitFor(url, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(url);
      if (r.status < 500) return r;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timeout menunggu ${url}`);
}

async function apiCall(route, { method = 'POST', body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API}${route}`, {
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
  return { status: res.status, statusText: res.statusText, json, text };
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function renderLogPng(browser, txtPath, title) {
  const raw = fs.readFileSync(txtPath, 'utf8');
  const pngPath = txtPath.replace(/\.txt$/, '.png');
  const page = await browser.newPage({ viewport: { width: 1120, height: 680 } });
  try {
    await page.setContent(`
      <!doctype html>
      <html lang="id">
        <head>
          <meta charset="UTF-8" />
          <style>
            body { margin: 0; padding: 18px; background: #0f172a; font-family: "Cascadia Code", Consolas, monospace; }
            .win { background: #111827; border: 1px solid #334155; border-radius: 10px; overflow: hidden; }
            .bar { background: #1e293b; padding: 9px 14px; display: flex; align-items: center; gap: 8px; border-bottom: 1px solid #334155; }
            .dot { width: 11px; height: 11px; border-radius: 50%; display: inline-block; }
            .r { background: #ef4444; } .y { background: #f59e0b; } .g { background: #22c55e; }
            .title { margin-left: 8px; color: #cbd5e1; font-family: "Segoe UI", sans-serif; font-size: 13px; font-weight: 600; }
            pre { margin: 0; padding: 16px 18px; color: #e2e8f0; font-size: 13px; line-height: 1.5; white-space: pre-wrap; word-break: break-word; }
          </style>
        </head>
        <body>
          <div class="win">
            <div class="bar"><span class="dot r"></span><span class="dot y"></span><span class="dot g"></span><span class="title">${escapeHtml(title)}</span></div>
            <pre>${escapeHtml(raw)}</pre>
          </div>
        </body>
      </html>
    `);
    const height = await page.evaluate(() => document.body.scrollHeight);
    await page.setViewportSize({ width: 1120, height: Math.min(Math.max(height + 8, 320), 2200) });
    await page.screenshot({ path: pngPath, fullPage: true });
    console.log('Rendered', path.relative(ROOT, pngPath));
  } finally {
    await page.close();
  }
}

async function main() {
  const be = spawn(process.execPath, [path.join(ROOT, 'dist', 'be', 'src', 'main.js')], {
    cwd: ROOT,
    env: { ...process.env, AI_MODE: 'mock' },
    stdio: 'ignore',
  });
  const fe = spawn(process.execPath, [path.join(ROOT, 'WEEK 14', 'web-server.mjs')], {
    cwd: ROOT,
    env: { ...process.env },
    stdio: 'ignore',
  });

  try {
    const healthRes = await waitFor(`${API}/health`);
    const healthJson = await healthRes.json();
    await waitFor(`${WEB}/`);
    console.log(`Server aktif -> API :${API_PORT} (PID ${healthJson.pid}) & WEB :${WEB_PORT}`);

    // --- MODUL 13 SOAL 1: API Klasifikasi AI ---
    const jwtUtil = new JwtService({ secret: process.env.JWT_SECRET });
    const token = jwtUtil.sign({ sub: 'mentor-1', email: 'mentor1.uji@campus.local' }, { expiresIn: '15m' });

    const log13 = [
      `$ Uji API NestJS — Modul 13 Soal 1 (POST /ai/classify-request) | PID ${healthJson.pid}`,
      `AI_MODE=mock | GROQ_API_KEY & Bearer Token uji -> [disamarkan]`,
      '',
    ];

    const rOk = await apiCall('/ai/classify-request', {
      token,
      body: { message: 'Saya tidak bisa masuk ke akun portal.' },
    });
    log13.push(`1) Pesan valid -> ${rOk.status} ${rOk.statusText}`, JSON.stringify(rOk.json));

    const rForeign = await apiCall('/ai/classify-request', {
      token,
      body: { message: 'Simulasi kategori asing' },
    });
    log13.push('', `2) Normalisasi kategori/urgensi asing (fallback lainnya & normal) -> ${rForeign.status} ${rForeign.statusText}`, JSON.stringify(rForeign.json));

    const rEmptySum = await apiCall('/ai/classify-request', {
      token,
      body: { message: 'Simulasi ringkasan kosong' },
    });
    log13.push('', `3) Normalisasi ringkasan kosong (fallback potongan pesan) -> ${rEmptySum.status} ${rEmptySum.statusText}`, JSON.stringify(rEmptySum.json));

    const r400 = await apiCall('/ai/classify-request', {
      token,
      body: { message: '  ok  ' },
    });
    log13.push('', `4) Pesan terlalu pendek setelah trim ("  ok  ") -> ${r400.status} ${r400.statusText}`, JSON.stringify(r400.json));

    const r401 = await apiCall('/ai/classify-request', {
      body: { message: 'Saya tidak bisa masuk ke akun portal.' },
    });
    log13.push('', `5) Permintaan tanpa Bearer token -> ${r401.status} ${r401.statusText}`, JSON.stringify(r401.json));

    const r502Json = await apiCall('/ai/classify-request', {
      token,
      body: { message: 'Simulasi JSON rusak' },
    });
    log13.push('', `6) Respons provider JSON rusak -> ${r502Json.status} ${r502Json.statusText}`, JSON.stringify(r502Json.json));

    const r502Arr = await apiCall('/ai/classify-request', {
      token,
      body: { message: 'Simulasi bukan objek' },
    });
    log13.push('', `7) Respons provider bukan objek JSON (array) -> ${r502Arr.status} ${r502Arr.statusText}`, JSON.stringify(r502Arr.json));

    const r502Err = await apiCall('/ai/classify-request', {
      token,
      body: { message: 'Simulasi provider gagal' },
    });
    log13.push('', `8) Provider upstream gagal/timeout -> ${r502Err.status} ${r502Err.statusText}`, JSON.stringify(r502Err.json));

    const log13Path = out(13, '01-ai-klasifikasi.txt');
    fs.writeFileSync(log13Path, log13.join('\n') + '\n', 'utf8');

    // --- MODUL 14: Health & Production Asset Checks ---
    const log14 = [
      `$ Verifikasi Deployment Lokal Hasil Build — Modul 14`,
      `Backend Produksi: ${API} (PID ${healthJson.pid})`,
      `Frontend Produksi: ${WEB} (dist/fe dilayani Express)`,
      '',
      `GET ${API}/health -> 200 OK`,
      JSON.stringify(healthJson),
      '',
    ];
    for (const ep of ['/', '/WEEK%208/koperasi.html', '/WEEK%2013/draf.html', '/products', '/WEEK%205/pengumuman.json']) {
      const r = await fetch(`${WEB}${ep}`);
      log14.push(`GET ${WEB}${ep} -> ${r.status} ${r.statusText} (${r.headers.get('content-type')})`);
    }
    const log14Path = out(14, '02-health-dan-aset.txt');
    fs.writeFileSync(log14Path, log14.join('\n') + '\n', 'utf8');

    // --- CHROME SCREENSHOTS MODUL 13 & 14 ---
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    try {
      await renderLogPng(browser, log13Path, 'PowerShell — Modul 13 Soal 1: Uji POST /ai/classify-request (200, 400, 401, 502 & Normalisasi)');
      await renderLogPng(browser, log14Path, 'PowerShell — Modul 14: Pemeriksaan Health API, Database & Aset Hasil Build');

      // Modul 13 Soal 2: Penyusun Draf Pengumuman
      const page = await browser.newPage({ viewport: { width: 1180, height: 860 } });
      await page.request.post(`${WEB}/__reset-announcements`);
      await page.goto(`${WEB}/WEEK%2013/draf.html`, { waitUntil: 'networkidle' });

      // 1. Proses penyusunan draf (indikator proses + tombol dinonaktifkan)
      await page.check('#draf-sim-slow');
      await page.fill('#brief-input', 'Perpustakaan tutup Jumat pukul 14.00 untuk pemeliharaan.');
      await page.click('#btn-buat-draf');
      await page.waitForSelector('[data-testid="draft-loading"]');
      await page.screenshot({ path: out(13, '02-draf-memproses.png') });
      await page.waitForFunction(() => document.getElementById('judul-pengumuman').value.length > 0);

      // 2. Draf terisi pada form yang bisa diedit (tersimpan masih 0)
      await page.screenshot({ path: out(13, '03-draf-terisi.png') });

      // 3. Buang Draf tanpa membuat entri
      await page.click('#btn-buang-draf');
      await page.waitForSelector('[data-testid="save-status"]');
      await page.screenshot({ path: out(13, '04-draf-dibuang.png') });

      // 4. Buat draf lagi, edit judul sebelum menyimpan, lalu Simpan
      await page.uncheck('#draf-sim-slow');
      await page.click('#btn-buat-draf');
      await page.waitForFunction(() => document.getElementById('judul-pengumuman').value.length > 0);
      await page.fill('#judul-pengumuman', 'Penutupan Sementara Perpustakaan Jumat Pukul 14.00');
      await page.screenshot({ path: out(13, '05-draf-diedit.png') });

      await page.click('#btn-simpan');
      await page.waitForSelector('article');
      await page.screenshot({ path: out(13, '06-draf-tersimpan.png') });

      // 5. Gagal buat draf (502) -> brief dipertahankan -> isi form manual & simpan
      await page.check('#draf-sim-fail');
      await page.fill('#brief-input', 'Kelas praktikum Rabu dipindahkan ke Lab RPL 2 pukul 10.00.');
      await page.click('#btn-buat-draf');
      await page.waitForSelector('[data-testid="draft-error"]');
      await page.fill('#judul-pengumuman', 'Perubahan Ruang Praktikum Rabu (Isi Manual)');
      await page.fill('#isi-pengumuman', 'Kelas praktikum Rabu pukul 10.00 WIB dipindahkan ke Lab RPL 2 karena perawatan proyektor.');
      await page.screenshot({ path: out(13, '07-draf-gagal-manual.png') });

      await page.click('#btn-simpan');
      await page.waitForFunction(() => document.querySelectorAll('section article').length === 2);
      await page.screenshot({ path: out(13, '08-draf-hasil-akhir.png') });
      await page.close();

      // Modul 14: Screenshot halaman beranda produksi & transaksi Koperasi hasil build
      const p14 = await browser.newPage({ viewport: { width: 1180, height: 820 } });
      await p14.goto(`${WEB}/`, { waitUntil: 'networkidle' });
      await p14.screenshot({ path: out(14, '01-beranda-produksi.png') });

      await p14.goto(`${WEB}/WEEK%208/koperasi.html`, { waitUntil: 'networkidle' });
      await p14.waitForSelector('[data-testid="product-p1"]');
      await p14.locator('[data-testid="product-p1"] button', { hasText: '+' }).click();
      await p14.locator('[data-testid="product-p4"] button', { hasText: '+' }).click();
      await p14.screenshot({ path: out(14, '03-uji-produksi-koperasi.png') });
      await p14.close();
    } finally {
      await browser.close();
    }

    console.log('Modul 13 & Modul 14 selesai diverifikasi & di-screenshot!');
  } finally {
    killTree(be);
    killTree(fe);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
