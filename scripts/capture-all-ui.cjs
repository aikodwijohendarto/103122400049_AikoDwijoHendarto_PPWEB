const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');

async function waitForUrl(url, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timeout menunggu ${url}`);
}

function killTree(child) {
  if (!child || child.exitCode !== null) return;
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  } catch {
    // ignore
  }
}

async function capturePrismaStudio() {
  const studio = spawn('npx', ['prisma', 'studio', '--port', '5555', '--browser', 'none'], {
    cwd: ROOT,
    env: { ...process.env },
    shell: process.platform === 'win32',
    stdio: 'ignore',
  });
  try {
    await waitForUrl('http://127.0.0.1:5555', 20000);
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1220, height: 780 } });
      await page.goto('http://127.0.0.1:5555', { waitUntil: 'networkidle' });
      await page.waitForTimeout(1500);
      // Klik model Equipment bila muncul pada daftar model
      const eqBtn = page.getByText('Equipment', { exact: true }).first();
      if (await eqBtn.isVisible().catch(() => false)) {
        await eqBtn.click();
        await page.waitForTimeout(1800);
      }
      const outPath = path.join(ROOT, 'WEEK 10', 'bukti', '03-prisma-studio.png');
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      await page.screenshot({ path: outPath });
      console.log('Saved WEEK 10/bukti/03-prisma-studio.png');
    } finally {
      await browser.close();
    }
  } finally {
    killTree(studio);
  }
}

async function main() {
  const vite = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', '5173', '--strictPort'], {
    cwd: ROOT,
    env: { ...process.env },
    shell: process.platform === 'win32',
    stdio: 'ignore',
  });

  const nest = spawn(process.execPath, [path.join(ROOT, 'dist', 'be', 'src', 'main.js')], {
    cwd: ROOT,
    env: { ...process.env },
    stdio: 'ignore',
  });

  try {
    const apiPort = Number(process.env.PORT || 3002);
    await waitForUrl('http://127.0.0.1:5173/', 20000);
    await waitForUrl(`http://127.0.0.1:${apiPort}/health`, 20000);
    console.log(`Vite (:5173) dan NestJS (:${apiPort}) aktif.`);

    execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'capture-frontend.cjs'), '2', '5', '6', '7', '8', '9'], {
      cwd: ROOT,
      env: { ...process.env, WEB_URL: 'http://127.0.0.1:5173' },
      stdio: 'inherit',
    });

    execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'render-terminal-proofs.cjs')], {
      cwd: ROOT,
      env: { ...process.env },
      stdio: 'inherit',
    });

    await capturePrismaStudio();
    console.log('Seluruh tangkapan layar asli berhasil dibuat!');
  } finally {
    killTree(vite);
    killTree(nest);
  }
}

main().catch((err) => {
  console.error('ERROR capture-all-ui:', err);
  process.exit(1);
});
