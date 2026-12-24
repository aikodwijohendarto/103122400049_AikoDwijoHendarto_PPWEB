const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { spawn } = require('node:child_process');
const fs = require('node:fs');

const ROOT = path.resolve(__dirname, '..');

function main() {
  const feIndex = path.join(ROOT, 'dist', 'fe', 'index.html');
  const beMain = path.join(ROOT, 'dist', 'be', 'src', 'main.js');

  if (!fs.existsSync(feIndex) || !fs.existsSync(beMain)) {
    console.error('Hasil build belum ditemukan. Jalankan "npm run build" terlebih dahulu.');
    process.exit(1);
  }

  const be = spawn(process.execPath, [beMain], { cwd: ROOT, stdio: 'inherit' });
  const fe = spawn(process.execPath, [path.join(ROOT, 'WEEK 14', 'web-server.mjs')], {
    cwd: ROOT,
    stdio: 'inherit',
  });

  const shutdown = () => {
    if (be.exitCode === null) be.kill();
    if (fe.exitCode === null) fe.kill();
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  be.on('exit', (code) => {
    if (code) process.exitCode = code;
    shutdown();
  });
  fe.on('exit', (code) => {
    if (code) process.exitCode = code;
    shutdown();
  });
}

main();
