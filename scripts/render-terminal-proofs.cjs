const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');

const LOG_FILES = [
  { week: 9, txt: '01-antrean-tiket.txt', title: 'PowerShell — Modul 09 Soal 1: Uji API Antrean Servis Sepeda' },
  { week: 9, txt: '03-reservasi-api.txt', title: 'PowerShell — Modul 09 Soal 2: Uji API Reservasi Ruang Diskusi' },
  { week: 10, txt: '01-equipment-create-validasi.txt', title: 'PowerShell — Modul 10 Soal 1: POST /equipment & Validasi Stok' },
  { week: 10, txt: '02-equipment-restart-persistensi.txt', title: 'PowerShell — Modul 10 Soal 1: Verifikasi Persistensi Setelah Restart NestJS' },
  { week: 10, txt: '04-workshop-registrasi.txt', title: 'PowerShell — Modul 10 Soal 2: Registrasi Lokakarya, PATCH, DELETE & Cek DB' },
  { week: 11, txt: '01-auth-mentor.txt', title: 'PowerShell — Modul 11 Soal 1: Registrasi, Login, Hash Bcrypt & JWT (Disamarkan)' },
  { week: 11, txt: '02-reports-guard-helmet-ratelimit.txt', title: 'PowerShell — Modul 11 Soal 2: JwtAuthGuard, Ownership, Helmet & Rate Limit 429' },
  { week: 12, txt: '01-jest-unit-coverage.txt', title: 'PowerShell — Modul 12 Soal 1: npm test (Jest Unit Test & Laporan Cakupan)' },
  { week: 12, txt: '02-supertest-e2e.txt', title: 'PowerShell — Modul 12 Soal 1: npm run test:e2e (Supertest + PostgreSQL Uji)' },
  { week: 12, txt: '03-explain-sebelum-index.txt', title: 'PostgreSQL — Modul 12 Soal 2: EXPLAIN ANALYZE Sebelum Index (Seq Scan)' },
  { week: 12, txt: '04-explain-sesudah-index.txt', title: 'PostgreSQL — Modul 12 Soal 2: EXPLAIN ANALYZE Sesudah Composite Index (Index Scan)' },
  { week: 12, txt: '05-shipments-pagination.txt', title: 'PowerShell — Modul 12 Soal 2: Uji Pagination 2 Halaman Berurutan & Validasi' },
];

function escapeHtml(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1120, height: 700 } });
    for (const item of LOG_FILES) {
      const dir = path.join(ROOT, `WEEK ${item.week}`, 'bukti');
      const txtPath = path.join(dir, item.txt);
      if (!fs.existsSync(txtPath)) {
        throw new Error(`Log tidak ditemukan: ${txtPath}`);
      }
      const raw = fs.readFileSync(txtPath, 'utf8');
      const pngPath = txtPath.replace(/\.txt$/, '.png');

      await page.setContent(`
        <!doctype html>
        <html lang="id">
          <head>
            <meta charset="UTF-8" />
            <style>
              body {
                margin: 0;
                padding: 18px;
                background: #0f172a;
                font-family: "Cascadia Code", Consolas, "Courier New", monospace;
              }
              .win {
                background: #111827;
                border: 1px solid #334155;
                border-radius: 10px;
                overflow: hidden;
                box-shadow: 0 10px 30px rgba(0,0,0,0.35);
              }
              .bar {
                background: #1e293b;
                padding: 9px 14px;
                display: flex;
                align-items: center;
                gap: 8px;
                border-bottom: 1px solid #334155;
              }
              .dot { width: 11px; height: 11px; border-radius: 50%; display: inline-block; }
              .r { background: #ef4444; }
              .y { background: #f59e0b; }
              .g { background: #22c55e; }
              .title {
                margin-left: 8px;
                color: #cbd5e1;
                font-family: "Segoe UI", sans-serif;
                font-size: 13px;
                font-weight: 600;
              }
              pre {
                margin: 0;
                padding: 16px 18px;
                color: #e2e8f0;
                font-size: 13px;
                line-height: 1.5;
                white-space: pre-wrap;
                word-break: break-word;
              }
            </style>
          </head>
          <body>
            <div class="win">
              <div class="bar">
                <span class="dot r"></span>
                <span class="dot y"></span>
                <span class="dot g"></span>
                <span class="title">${escapeHtml(item.title)}</span>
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
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
