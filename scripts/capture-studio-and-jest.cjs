const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { spawn, spawnSync, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');

function runCombined(cmd, args) {
  const res = spawnSync(cmd, args, {
    cwd: ROOT,
    env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  const combined = `${res.stderr || ''}\n${res.stdout || ''}`
    .replace(/\x1B\[[0-9;]*m/g, '')
    .replace(/\r\n/g, '\n')
    .trim();
  if (res.status !== 0) throw new Error(`Failed ${cmd} ${args.join(' ')}:\n${combined}`);
  return combined;
}

function killTree(child) {
  if (!child || child.exitCode !== null) return;
  try {
    execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } catch {
    // ignore
  }
}

async function captureStudio() {
  const studio = spawn('npx', ['prisma', 'studio', '--port', '5555', '--browser', 'none'], {
    cwd: ROOT,
    env: { ...process.env, CHECKPOINT_DISABLE: '1', LOCALAPPDATA: os.tmpdir() },
    shell: process.platform === 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  studio.stdout.on('data', (d) => {
    out += d.toString();
    process.stdout.write('[studio] ' + d.toString());
  });
  studio.stderr.on('data', (d) => {
    out += d.toString();
    process.stderr.write('[studio-err] ' + d.toString());
  });

  try {
    const deadline = Date.now() + 25000;
    let urlReady = null;
    while (Date.now() < deadline) {
      for (const candidate of ['http://localhost:5555', 'http://127.0.0.1:5555']) {
        try {
          const r = await fetch(candidate);
          if (r.status < 500) {
            urlReady = candidate;
            break;
          }
        } catch {
          // retry
        }
      }
      if (urlReady) break;
      await new Promise((r) => setTimeout(r, 400));
    }

    if (!urlReady) throw new Error('Prisma Studio tidak siap: ' + out);

    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1220, height: 760 } });
      await page.goto(urlReady, { waitUntil: 'networkidle' });
      await page.waitForTimeout(2000);
      const eqLink = page.getByText('Equipment', { exact: true }).first();
      if (await eqLink.isVisible().catch(() => false)) {
        await eqLink.click();
        await page.waitForTimeout(2200);
      }
      const dst = path.join(ROOT, 'WEEK 10', 'bukti', '03-prisma-studio.png');
      await page.screenshot({ path: dst });
      console.log('Saved WEEK 10/bukti/03-prisma-studio.png');
    } finally {
      await browser.close();
    }
  } finally {
    killTree(studio);
  }
}

async function main() {
  if (!process.argv.includes('--studio-only')) {
    const unit = runCombined('npm', ['test']);
    fs.writeFileSync(
      path.join(ROOT, 'WEEK 12', 'bukti', '01-jest-unit-coverage.txt'),
      `$ npm test\n\n${unit}\n`,
      'utf8',
    );
    console.log('Refreshed 01-jest-unit-coverage.txt');

    const e2e = runCombined('npm', ['run', 'test:e2e']);
    fs.writeFileSync(
      path.join(ROOT, 'WEEK 12', 'bukti', '02-supertest-e2e.txt'),
      `$ npm run test:e2e\n\n${e2e}\n`,
      'utf8',
    );
    console.log('Refreshed 02-supertest-e2e.txt');

    execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'render-terminal-proofs.cjs')], {
      cwd: ROOT,
      stdio: 'inherit',
    });
  }

  await captureStudio();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
