const { execFileSync, spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PGDATA = path.join(ROOT, '.pgdata');
const PGLOG = path.join(PGDATA, 'postgres.log');
const ENV_PATH = path.join(ROOT, '.env');

const CANDIDATE_BINS = [
  process.env.PG_BIN_DIR,
  path.join(process.env.LOCALAPPDATA || '', 'fittrack-postgres', 'pgsql', 'bin'),
  'C:\\Program Files\\PostgreSQL\\17\\bin',
  'C:\\Program Files\\PostgreSQL\\16\\bin',
  'C:\\Program Files\\PostgreSQL\\15\\bin',
].filter(Boolean);

function findPgBin() {
  for (const dir of CANDIDATE_BINS) {
    if (fs.existsSync(path.join(dir, 'pg_ctl.exe'))) return dir;
  }
  throw new Error('Tidak menemukan pg_ctl.exe. Set environment PG_BIN_DIR ke folder bin PostgreSQL.');
}

function ensureEnv() {
  if (fs.existsSync(ENV_PATH)) return;
  const secret = crypto.randomBytes(48).toString('base64url');
  const lines = [
    'DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/ppweb_prak?schema=public"',
    'TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/ppweb_prak_test?schema=public"',
    `JWT_SECRET="${secret}"`,
    'JWT_EXPIRES_IN="15m"',
    'PORT=3002',
    'WEB_PORT=4174',
    'FRONTEND_ORIGIN="http://localhost:5173,http://127.0.0.1:5173,http://localhost:4174,http://127.0.0.1:4174"',
    'AI_MODE="mock"',
    'GROQ_API_KEY=""',
    'GROQ_MODEL="llama-3.3-70b-versatile"',
    '',
  ];
  fs.writeFileSync(ENV_PATH, lines.join('\n'), 'utf8');
  console.log('File .env dibuat dengan JWT_SECRET acak.');
}

function ensureDb(psql, dbName) {
  const exists = execFileSync(
    psql,
    ['-h', '127.0.0.1', '-p', '5432', '-U', 'postgres', '-tAc', `SELECT 1 FROM pg_database WHERE datname='${dbName}'`],
    { encoding: 'utf8' },
  ).trim();
  if (exists !== '1') {
    execFileSync(
      psql,
      ['-h', '127.0.0.1', '-p', '5432', '-U', 'postgres', '-c', `CREATE DATABASE ${dbName};`],
      { stdio: 'inherit' },
    );
    console.log(`Database ${dbName} berhasil dibuat.`);
  }
}

function main() {
  const action = process.argv[2] || 'start';
  ensureEnv();
  const binDir = findPgBin();
  const initdb = path.join(binDir, 'initdb.exe');
  const pgCtl = path.join(binDir, 'pg_ctl.exe');
  const psql = path.join(binDir, 'psql.exe');

  if (action === 'stop') {
    if (fs.existsSync(path.join(PGDATA, 'postmaster.pid'))) {
      execFileSync(pgCtl, ['-D', PGDATA, '-m', 'fast', 'stop'], { stdio: 'inherit' });
    } else {
      console.log('PostgreSQL lokal tidak sedang berjalan.');
    }
    return;
  }

  if (action === 'status') {
    const res = spawnSync(pgCtl, ['-D', PGDATA, 'status'], { stdio: 'inherit' });
    process.exitCode = res.status || 0;
    return;
  }

  if (!fs.existsSync(path.join(PGDATA, 'PG_VERSION'))) {
    fs.mkdirSync(PGDATA, { recursive: true });
    execFileSync(initdb, ['-D', PGDATA, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--no-locale'], {
      stdio: 'inherit',
    });
  }

  const status = spawnSync(pgCtl, ['-D', PGDATA, 'status'], { stdio: 'ignore' }).status;
  if (status !== 0) {
    execFileSync(
      pgCtl,
      ['-D', PGDATA, '-l', PGLOG, '-o', '-h 127.0.0.1 -p 5432', '-w', 'start'],
      { stdio: 'inherit' },
    );
  } else {
    console.log('PostgreSQL lokal sudah aktif di 127.0.0.1:5432.');
  }

  ensureDb(psql, 'ppweb_prak');
  ensureDb(psql, 'ppweb_prak_test');
  console.log('PostgreSQL siap digunakan pada 127.0.0.1:5432 (ppweb_prak & ppweb_prak_test).');
}

main();
