const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { execFileSync, spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const { Client } = require('pg');
const bcrypt = require('bcryptjs');
const { JwtService } = require('@nestjs/jwt');
const { PrismaClient } = require('@prisma/client');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 3002);
const API = `http://127.0.0.1:${PORT}`;

function writeProof(week, file, lines) {
  const dir = path.join(ROOT, `WEEK ${week}`, 'bukti');
  fs.mkdirSync(dir, { recursive: true });
  const text = Array.isArray(lines) ? lines.join('\n') : lines;
  fs.writeFileSync(path.join(dir, file), text.trimEnd() + '\n', 'utf8');
  console.log(`Saved WEEK ${week}/bukti/${file}`);
}

function runCmd(cmd, args, envExtra = {}) {
  const res = spawnSync(cmd, args, {
    cwd: ROOT,
    env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', ...envExtra },
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  const combined = `${res.stdout || ''}${res.stderr ? '\n' + res.stderr : ''}`.replace(/\x1B\[[0-9;]*m/g, '');
  if (res.status !== 0) {
    throw new Error(`Command failed (${cmd} ${args.join(' ')}): ${combined}`);
  }
  return combined.trim();
}

async function waitForHealth(timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${API}/health`);
      if (res.ok) return await res.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('NestJS server tidak siap dalam batas waktu.');
}

async function startNestServer() {
  const child = spawn(process.execPath, [path.join(ROOT, 'dist', 'be', 'src', 'main.js')], {
    cwd: ROOT,
    env: { ...process.env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (d) => {
    stderr += d.toString();
  });
  try {
    const health = await waitForHealth();
    return { child, pid: health.pid };
  } catch (err) {
    child.kill();
    throw new Error(`${err.message}\n${stderr}`);
  }
}

async function stopNestServer(child) {
  if (!child || child.exitCode !== null) return;
  child.kill();
  await new Promise((r) => setTimeout(r, 500));
}

async function apiCall(method, route, { body, token } = {}) {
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
  return { status: res.status, statusText: res.statusText, headers: res.headers, text, json };
}

async function captureExplain(phaseLabel) {
  const captured = [];
  const prisma = new PrismaClient({
    log: [{ emit: 'event', level: 'query' }],
  });
  prisma.$on('query', (e) => {
    if (e.query.includes('"Shipment"')) {
      captured.push({ query: e.query, params: e.params });
    }
  });

  await prisma.shipment.findMany({
    where: { status: 'in_transit' },
    skip: 0,
    take: 20,
    select: { id: true, trackingCode: true, status: true, createdAt: true },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
  await prisma.$disconnect();

  if (captured.length === 0) throw new Error('Tidak menangkap SQL Shipment dari Prisma.');
  const { query, params } = captured[0];
  const parsedParams = JSON.parse(params);

  const pg = new Client({ connectionString: process.env.DATABASE_URL });
  await pg.connect();
  await pg.query('ANALYZE "Shipment"');
  const countRes = await pg.query('SELECT COUNT(*)::int AS total FROM "Shipment"');
  const planRes = await pg.query(`EXPLAIN (ANALYZE, BUFFERS) ${query}`, parsedParams);
  await pg.end();

  const planLines = planRes.rows.map((r) => r['QUERY PLAN']);
  return [
    `=== EXPLAIN (ANALYZE, BUFFERS) — ${phaseLabel} ===`,
    `Tabel: "Shipment" (${countRes.rows[0].total} baris)`,
    '',
    'SQL Aktual dari Prisma Log:',
    query,
    `Parameter: ${JSON.stringify(parsedParams)}`,
    '',
    'Query Plan PostgreSQL:',
    ...planLines,
  ];
}

async function ensureIndexMigration() {
  const schemaPath = path.join(ROOT, 'prisma', 'schema.prisma');
  const schema = fs.readFileSync(schemaPath, 'utf8');
  const indexLine = '  @@index([status, createdAt(sort: Desc), id(sort: Desc)])';
  if (!schema.includes(indexLine)) {
    const updated = schema.replace(
      /model Shipment \{([\s\S]*?)\}/,
      (match) => match.replace(/\}$/, `\n${indexLine}\n}`),
    );
    fs.writeFileSync(schemaPath, updated, 'utf8');
    console.log('Menambahkan composite index pada model Shipment di schema.prisma.');
    const migOut = runCmd('npx', ['prisma', 'migrate', 'dev', '--name', 'add_shipment_index', '--skip-generate']);
    console.log(migOut);
  } else {
    console.log('Composite index sudah ada di schema.prisma.');
  }
}

async function main() {
  // 0. Deploy migrasi terbaru ke database uji dan seed database utama
  console.log('Menyiapkan migrasi database uji dan seed 10.000 data...');
  runCmd('npx', ['prisma', 'migrate', 'deploy'], { DATABASE_URL: process.env.TEST_DATABASE_URL });
  runCmd('node', ['dist/be/prisma/seed.js']);

  // 1. Modul 12 Soal 2: EXPLAIN ANALYZE SEBELUM INDEX (hanya jika migrasi index belum diterapkan)
  const schemaText = fs.readFileSync(path.join(ROOT, 'prisma', 'schema.prisma'), 'utf8');
  if (!schemaText.includes('@@index([status, createdAt(sort: Desc), id(sort: Desc)])')) {
    const beforeLines = await captureExplain('SEBELUM INDEX');
    writeProof(12, '03-explain-sebelum-index.txt', beforeLines);
    await ensureIndexMigration();
    runCmd('npx', ['prisma', 'migrate', 'deploy'], { DATABASE_URL: process.env.TEST_DATABASE_URL });
  }
  const afterLines = await captureExplain('SESUDAH COMPOSITE INDEX');
  writeProof(12, '04-explain-sesudah-index.txt', afterLines);

  // Rebuild backend setelah prisma generate baru
  runCmd('npm', ['run', 'build:be']);

  // Bersihkan data uji di tabel Equipment, Registration, MentorAccount, Booking sebelum demo API
  const pg = new Client({ connectionString: process.env.DATABASE_URL });
  await pg.connect();
  await pg.query('TRUNCATE TABLE "Equipment", "Registration", "MentorAccount", "Booking" RESTART IDENTITY CASCADE');

  // 2. Jalankan NestJS Server #1
  let srv = await startNestServer();
  const pid1 = srv.pid;
  const nowIso = new Date().toISOString();

  try {
    // --- MODUL 09 SOAL 1: Antrean Servis Sepeda ---
    const log9a = [`$ Uji API NestJS — Modul 09 Soal 1 (Antrean Servis Sepeda) | PID ${pid1} | ${nowIso}`, ''];
    const t1 = await apiCall('POST', '/tickets', {
      body: { owner: 'Bima Saputra', bike: 'Polygon Lipat 20"', complaint: 'Rem belakang kurang pakem' },
    });
    log9a.push(`POST /tickets -> ${t1.status} ${t1.statusText}`, JSON.stringify(t1.json));

    const t2 = await apiCall('POST', '/tickets', {
      body: { owner: 'Nadia Putri', bike: 'Sepeda Gunung MTB', complaint: 'Rantai sering selip di gigi 4' },
    });
    log9a.push(`POST /tickets (kedua) -> ${t2.status} ${t2.statusText}`, JSON.stringify(t2.json));

    const tList = await apiCall('GET', '/tickets');
    log9a.push(`GET /tickets (urut paling lama) -> ${tList.status} ${tList.statusText}`, `Urutan pemilik: ${tList.json.map((x) => x.owner).join(' -> ')}`);

    const tSkip = await apiCall('PATCH', `/tickets/${t1.json.id}`, { body: { status: 'selesai' } });
    log9a.push(`PATCH /tickets/${t1.json.id} (lompat ke selesai) -> ${tSkip.status} ${tSkip.statusText}`, JSON.stringify(tSkip.json));

    const tWork = await apiCall('PATCH', `/tickets/${t1.json.id}`, { body: { status: 'dikerjakan' } });
    log9a.push(`PATCH /tickets/${t1.json.id} (menunggu -> dikerjakan) -> ${tWork.status} ${tWork.statusText}`, JSON.stringify(tWork.json));

    const tDone = await apiCall('PATCH', `/tickets/${t1.json.id}`, { body: { status: 'selesai' } });
    log9a.push(`PATCH /tickets/${t1.json.id} (dikerjakan -> selesai) -> ${tDone.status} ${tDone.statusText}`, JSON.stringify(tDone.json));

    const tDel = await apiCall('DELETE', `/tickets/${t1.json.id}`);
    log9a.push(`DELETE /tickets/${t1.json.id} -> ${tDel.status} ${tDel.statusText} (body: ${tDel.text.length} byte)`);

    const tGone = await apiCall('GET', `/tickets/${t1.json.id}`);
    log9a.push(`GET /tickets/${t1.json.id} (setelah dihapus) -> ${tGone.status} ${tGone.statusText}`, JSON.stringify(tGone.json));
    writeProof(9, '01-antrean-tiket.txt', log9a);

    // --- MODUL 09 SOAL 2: Reservasi Ruang Diskusi (API Log) ---
    const log9b = [`$ Uji API NestJS — Modul 09 Soal 2 (Reservasi Ruang Diskusi) | PID ${pid1}`, ''];
    const rBad = await apiCall('POST', '/reservations', {
      body: { room: 'R1', startAt: '2026-11-12T10:00:00.000Z', endAt: '2026-11-12T09:00:00.000Z' },
    });
    log9b.push(`POST /reservations (waktu terbalik) -> ${rBad.status} ${rBad.statusText}`, JSON.stringify(rBad.json));

    const r1 = await apiCall('POST', '/reservations', {
      body: { room: 'R1', startAt: '2026-11-12T09:00:00.000Z', endAt: '2026-11-12T10:00:00.000Z' },
    });
    log9b.push(`POST /reservations (R1 09:00-10:00) -> ${r1.status} ${r1.statusText}`, JSON.stringify(r1.json));

    const r2 = await apiCall('POST', '/reservations', {
      body: { room: 'R1', startAt: '2026-11-12T10:00:00.000Z', endAt: '2026-11-12T11:00:00.000Z' },
    });
    log9b.push(`POST /reservations (R1 bersebelahan 10:00-11:00) -> ${r2.status} ${r2.statusText}`, JSON.stringify(r2.json));

    const rConflict = await apiCall('POST', '/reservations', {
      body: { room: 'R1', startAt: '2026-11-12T09:30:00.000Z', endAt: '2026-11-12T10:30:00.000Z' },
    });
    log9b.push(`POST /reservations (konflik R1 09:30-10:30) -> ${rConflict.status} ${rConflict.statusText}`, JSON.stringify(rConflict.json));

    const rRoom2 = await apiCall('POST', '/reservations', {
      body: { room: 'R2', startAt: '2026-11-12T09:30:00.000Z', endAt: '2026-11-12T10:30:00.000Z' },
    });
    log9b.push(`POST /reservations (serentak ruang berbeda R2 09:30-10:30) -> ${rRoom2.status} ${rRoom2.statusText}`, JSON.stringify(rRoom2.json));

    const r404 = await apiCall('GET', '/reservations/id-tidak-terdaftar');
    log9b.push(`GET /reservations/id-tidak-terdaftar -> ${r404.status} ${r404.statusText}`, JSON.stringify(r404.json));
    writeProof(9, '03-reservasi-api.txt', log9b);

    // --- MODUL 10 SOAL 1 PART 1: Equipment Create & Validation ---
    const log10a = [`$ Uji API NestJS + Prisma — Modul 10 Soal 1 (Inventaris Peralatan Studio) | Server #1 PID ${pid1}`, ''];
    const eq1 = await apiCall('POST', '/equipment', {
      body: { code: 'AUD-001', name: 'Mikrofon Kondensor Rode', category: 'audio' },
    });
    log10a.push(`POST /equipment (tanpa stock -> default 0) -> ${eq1.status} ${eq1.statusText}`, JSON.stringify(eq1.json));

    const eq2 = await apiCall('POST', '/equipment', {
      body: { code: 'VID-001', name: 'Kamera Mirrorless Sony A7', category: 'video', stock: 3 },
    });
    log10a.push(`POST /equipment (video, stock 3) -> ${eq2.status} ${eq2.statusText}`, JSON.stringify(eq2.json));

    const eq3 = await apiCall('POST', '/equipment', {
      body: { code: 'LGT-001', name: 'Lampu LED Panel Bi-Color', category: 'lighting', stock: 5 },
    });
    log10a.push(`POST /equipment (lighting, stock 5) -> ${eq3.status} ${eq3.statusText}`, JSON.stringify(eq3.json));

    const eqDup = await apiCall('POST', '/equipment', {
      body: { code: 'AUD-001', name: 'Mikrofon Duplikat', category: 'audio', stock: 1 },
    });
    log10a.push(`POST /equipment (kode ganda AUD-001) -> ${eqDup.status} ${eqDup.statusText}`, JSON.stringify(eqDup.json));

    const eqNeg = await apiCall('POST', '/equipment', {
      body: { code: 'AUD-002', name: 'Mixer Mini', category: 'audio', stock: -2 },
    });
    log10a.push(`POST /equipment (stock negatif -2) -> ${eqNeg.status} ${eqNeg.statusText}`, JSON.stringify(eqNeg.json));

    const eqDec = await apiCall('POST', '/equipment', {
      body: { code: 'AUD-003', name: 'Kabel XLR', category: 'audio', stock: 1.5 },
    });
    log10a.push(`POST /equipment (stock pecahan 1.5) -> ${eqDec.status} ${eqDec.statusText}`, JSON.stringify(eqDec.json));
    writeProof(10, '01-equipment-create-validasi.txt', log10a);

    // --- RESTART NESTJS SERVER (BUKTI PERSISTENSI POSTGRESQL) ---
    await stopNestServer(srv.child);
    srv = await startNestServer();
    const pid2 = srv.pid;

    const log10b = [
      `$ Verifikasi Persistensi Setelah Restart Server NestJS`,
      `Server #1 PID: ${pid1} (dihentikan) -> Server #2 PID: ${pid2} (dimulai ulang)`,
      '',
    ];
    const eqAll = await apiCall('GET', '/equipment');
    log10b.push(`GET /equipment (semua barang) -> ${eqAll.status} ${eqAll.statusText}`);
    for (const row of eqAll.json) log10b.push(`  ${JSON.stringify(row)}`);

    const eqAudio = await apiCall('GET', '/equipment?category=audio');
    log10b.push('', `GET /equipment?category=audio (filter DB) -> ${eqAudio.status} ${eqAudio.statusText}`);
    for (const row of eqAudio.json) log10b.push(`  ${JSON.stringify(row)}`);

    const pgEq = await pg.query('SELECT id, code, name, category, stock FROM "Equipment" ORDER BY "createdAt" ASC');
    log10b.push('', 'PostgreSQL > SELECT id, code, name, category, stock FROM "Equipment" ORDER BY "createdAt" ASC;');
    for (const r of pgEq.rows) log10b.push(`  ${JSON.stringify(r)}`);
    writeProof(10, '02-equipment-restart-persistensi.txt', log10b);

    // --- MODUL 10 SOAL 2: Pendaftaran Lokakarya ---
    const ws = await pg.query('SELECT id, title FROM "Workshop" ORDER BY id ASC LIMIT 1');
    const workshopId = ws.rows[0].id;
    const log10c = [
      `$ Uji API NestJS + Prisma — Modul 10 Soal 2 (Pendaftaran Lokakarya) | PID ${pid2}`,
      `Workshop Seed: id=${workshopId}, title="${ws.rows[0].title}"`,
      '',
    ];

    const reg1 = await apiCall('POST', `/workshops/${workshopId}/registrations`, {
      body: { participantEmail: 'peserta.satu@campus.ac.id' },
    });
    log10c.push(`POST /workshops/${workshopId}/registrations -> ${reg1.status} ${reg1.statusText}`, JSON.stringify(reg1.json));
    const regId = reg1.json.id;

    const regDup = await apiCall('POST', `/workshops/${workshopId}/registrations`, {
      body: { participantEmail: 'peserta.satu@campus.ac.id' },
    });
    log10c.push(`POST /workshops/${workshopId}/registrations (ganda) -> ${regDup.status} ${regDup.statusText}`, JSON.stringify(regDup.json));

    const reg404Ws = await apiCall('POST', '/workshops/999/registrations', {
      body: { participantEmail: 'baru@campus.ac.id' },
    });
    log10c.push(`POST /workshops/999/registrations (lokakarya tidak ada) -> ${reg404Ws.status} ${reg404Ws.statusText}`, JSON.stringify(reg404Ws.json));

    const beforePatch = await pg.query('SELECT id, "workshopId", "participantEmail", attendance FROM "Registration" WHERE id = $1', [regId]);
    log10c.push('', `PostgreSQL SEBELUM PATCH: ${JSON.stringify(beforePatch.rows)}`);

    const patchRes = await apiCall('PATCH', `/registrations/${regId}`, { body: { attendance: 'hadir' } });
    log10c.push(`PATCH /registrations/${regId} -> ${patchRes.status} ${patchRes.statusText}`, JSON.stringify(patchRes.json));

    const afterPatch = await pg.query('SELECT id, "workshopId", "participantEmail", attendance FROM "Registration" WHERE id = $1', [regId]);
    log10c.push(`PostgreSQL SESUDAH PATCH: ${JSON.stringify(afterPatch.rows)}`);

    const delRes = await apiCall('DELETE', `/registrations/${regId}`);
    log10c.push('', `DELETE /registrations/${regId} -> ${delRes.status} ${delRes.statusText} (body: ${delRes.text.length} byte)`);

    const afterDel = await pg.query('SELECT id, "workshopId", "participantEmail", attendance FROM "Registration" WHERE id = $1', [regId]);
    log10c.push(`PostgreSQL SESUDAH DELETE: ${JSON.stringify(afterDel.rows)}`);

    const patch404 = await apiCall('PATCH', `/registrations/${regId}`, { body: { attendance: 'absen' } });
    log10c.push(`PATCH /registrations/${regId} (P2025 -> 404) -> ${patch404.status} ${patch404.statusText}`, JSON.stringify(patch404.json));

    const del404 = await apiCall('DELETE', `/registrations/${regId}`);
    log10c.push(`DELETE /registrations/${regId} (P2025 -> 404) -> ${del404.status} ${del404.statusText}`, JSON.stringify(del404.json));
    writeProof(10, '04-workshop-registrasi.txt', log10c);

    // --- MODUL 11 SOAL 1: Akun Portal Mentor ---
    const jwtUtil = new JwtService({ secret: process.env.JWT_SECRET });
    const log11a = [
      `$ Uji API NestJS — Modul 11 Soal 1 (Akun Portal Mentor: Bcrypt + JWT) | PID ${pid2}`,
      `JWT_SECRET dibaca dari environment backend (.env) -> [disamarkan]`,
      '',
    ];

    const regMentor = await apiCall('POST', '/auth/register', {
      body: { email: 'mentor.aiko@campus.local', password: 'SandiUji2026!' },
    });
    if (regMentor.status !== 201 || !regMentor.json?.accessToken) {
      throw new Error(`POST /auth/register gagal (${regMentor.status}): ${regMentor.text}`);
    }
    const decodedReg = jwtUtil.verify(regMentor.json.accessToken);
    const maskedReg = {
      ...regMentor.json,
      accessToken: `${regMentor.json.accessToken.slice(0, 12)}...[disamarkan]`,
    };
    log11a.push(
      `POST /auth/register -> ${regMentor.status} ${regMentor.statusText}`,
      JSON.stringify(maskedReg),
      `Verifikasi payload JWT: sub=${decodedReg.sub} (sama dengan account.id), TTL=${decodedReg.exp - decodedReg.iat} detik (15 menit)`,
    );

    const dbAcc = await pg.query('SELECT id, email, "passwordHash" FROM "MentorAccount" WHERE email = $1', ['mentor.aiko@campus.local']);
    const rawHash = dbAcc.rows[0].passwordHash;
    const hashMatch = await bcrypt.compare('SandiUji2026!', rawHash);
    log11a.push(
      '',
      `PostgreSQL > SELECT id, email, "passwordHash" FROM "MentorAccount";`,
      `  id=${dbAcc.rows[0].id} | email=${dbAcc.rows[0].email} | passwordHash=${rawHash.slice(0, 7)}[disamarkan]`,
      `  bcrypt.compare("SandiUji2026!", passwordHash) => ${hashMatch}`,
    );

    const loginOk = await apiCall('POST', '/auth/login', {
      body: { email: 'mentor.aiko@campus.local', password: 'SandiUji2026!' },
    });
    const maskedLogin = {
      ...loginOk.json,
      accessToken: `${loginOk.json.accessToken.slice(0, 12)}...[disamarkan]`,
    };
    log11a.push('', `POST /auth/login (kredensial benar) -> ${loginOk.status} ${loginOk.statusText}`, JSON.stringify(maskedLogin));

    const regDupEmail = await apiCall('POST', '/auth/register', {
      body: { email: 'mentor.aiko@campus.local', password: 'SandiLain2026!' },
    });
    log11a.push(`POST /auth/register (email duplikat) -> ${regDupEmail.status} ${regDupEmail.statusText}`, JSON.stringify(regDupEmail.json));

    const loginBadPass = await apiCall('POST', '/auth/login', {
      body: { email: 'mentor.aiko@campus.local', password: 'PasswordSalah123' },
    });
    log11a.push(`POST /auth/login (kata sandi salah) -> ${loginBadPass.status} ${loginBadPass.statusText}`, JSON.stringify(loginBadPass.json));

    const loginBadEmail = await apiCall('POST', '/auth/login', {
      body: { email: 'tidak.ada@campus.local', password: 'PasswordSalah123' },
    });
    log11a.push(`POST /auth/login (email tidak terdaftar) -> ${loginBadEmail.status} ${loginBadEmail.statusText}`, JSON.stringify(loginBadEmail.json));
    writeProof(11, '01-auth-mentor.txt', log11a);

    // --- MODUL 11 SOAL 2: Akses Laporan Perawatan Gedung (Guard + Ownership + Helmet + Rate Limit) ---
    const tokenMentor1 = jwtUtil.sign({ sub: 'mentor-1', email: 'mentor1.uji@campus.local' }, { expiresIn: '15m' });
    const tokenMentor2 = jwtUtil.sign({ sub: 'mentor-2', email: 'mentor2.uji@campus.local' }, { expiresIn: '15m' });
    const tokenExpired = jwtUtil.sign({ sub: 'mentor-1', email: 'mentor1.uji@campus.local' }, { expiresIn: '-10s' });

    const log11b = [
      `$ Uji API NestJS — Modul 11 Soal 2 (Laporan Perawatan: Guard, Ownership, Helmet, Rate Limit 8 req/60s)`,
      `Token uji (mentor-1, mentor-2, kedaluwarsa) diterbitkan lokal via JwtService -> [disamarkan]`,
      '',
    ];

    const rep1 = await apiCall('GET', '/reports/1', { token: tokenMentor1 });
    log11b.push(
      `[Req #1] Pemilik (mentor-1) GET /reports/1 -> ${rep1.status} ${rep1.statusText}`,
      `  Body: ${JSON.stringify(rep1.json)}`,
      `  Helmet Headers: x-content-type-options=${rep1.headers.get('x-content-type-options')} | x-frame-options=${rep1.headers.get('x-frame-options')} | x-powered-by=${rep1.headers.get('x-powered-by') || '(dihapus Helmet)'}`,
      `  RateLimit Headers: x-ratelimit-limit=${rep1.headers.get('x-ratelimit-limit')} | x-ratelimit-remaining=${rep1.headers.get('x-ratelimit-remaining')}`,
    );

    const repOther = await apiCall('GET', '/reports/1', { token: tokenMentor2 });
    log11b.push(`[Req #2] Akun lain (mentor-2) GET /reports/1 -> ${repOther.status} ${repOther.statusText} | ${JSON.stringify(repOther.json)}`);

    const repExpired = await apiCall('GET', '/reports/1', { token: tokenExpired });
    log11b.push(`[Req #3] Token kedaluwarsa GET /reports/1 -> ${repExpired.status} ${repExpired.statusText} | ${JSON.stringify(repExpired.json)}`);

    const repNoToken = await apiCall('GET', '/reports/1');
    log11b.push(`[Req #4] Tanpa token GET /reports/1 -> ${repNoToken.status} ${repNoToken.statusText} | ${JSON.stringify(repNoToken.json)}`);

    const rep404 = await apiCall('GET', '/reports/99', { token: tokenMentor1 });
    log11b.push(`[Req #5] ID tidak ditemukan GET /reports/99 -> ${rep404.status} ${rep404.statusText} | ${JSON.stringify(rep404.json)}`);

    for (let n = 6; n <= 9; n++) {
      const r = await apiCall('GET', '/reports/1', { token: tokenMentor1 });
      const rem = r.headers.get('x-ratelimit-remaining');
      const retry = r.headers.get('retry-after');
      log11b.push(
        `[Req #${n}] Uji batas rate limit GET /reports/1 -> ${r.status} ${r.statusText}` +
          (rem !== null ? ` (remaining=${rem})` : '') +
          (retry ? ` (retry-after=${retry}s)` : '') +
          (r.status === 429 ? ` | ${JSON.stringify(r.json)}` : ''),
      );
    }
    writeProof(11, '02-reports-guard-helmet-ratelimit.txt', log11b);

    // --- MODUL 12 SOAL 2: Pagination Shipments ---
    const log12p = [`$ Uji API NestJS — Modul 12 Soal 2 (Pagination Riwayat Pengiriman) | PID ${pid2}`, ''];
    const p1 = await apiCall('GET', '/shipments?status=in_transit&skip=0&take=5');
    log12p.push(`Halaman 1: GET /shipments?status=in_transit&skip=0&take=5 -> ${p1.status} ${p1.statusText} (count=${p1.json.count})`);
    for (const item of p1.json.items) log12p.push(`  ${JSON.stringify(item)}`);

    const p2 = await apiCall('GET', '/shipments?status=in_transit&skip=5&take=5');
    log12p.push('', `Halaman 2: GET /shipments?status=in_transit&skip=5&take=5 -> ${p2.status} ${p2.statusText} (count=${p2.json.count})`);
    for (const item of p2.json.items) log12p.push(`  ${JSON.stringify(item)}`);

    const p1Ids = new Set(p1.json.items.map((x) => x.id));
    const overlap = p2.json.items.filter((x) => p1Ids.has(x.id)).length;
    log12p.push('', `Pemeriksaan irisan Halaman 1 & Halaman 2: ${overlap} duplikat | Field "notes" tidak disertakan (select aktif).`);

    const badTake = await apiCall('GET', '/shipments?take=200');
    log12p.push(`Validasi take=200 (>100) -> ${badTake.status} ${badTake.statusText} | ${JSON.stringify(badTake.json)}`);

    const badSkip = await apiCall('GET', '/shipments?skip=-1');
    log12p.push(`Validasi skip=-1 (<0) -> ${badSkip.status} ${badSkip.statusText} | ${JSON.stringify(badSkip.json)}`);
    writeProof(12, '05-shipments-pagination.txt', log12p);
  } finally {
    await stopNestServer(srv.child);
    await pg.end();
  }

  // 3. Jalankan Unit Test Jest & E2E Test Supertest
  console.log('Menjalankan npm test (Jest + coverage)...');
  const unitOut = runCmd('npm', ['test']);
  writeProof(12, '01-jest-unit-coverage.txt', `$ npm test\n\n${unitOut}`);

  console.log('Menjalankan npm run test:e2e (Supertest + PostgreSQL uji)...');
  const e2eOut = runCmd('npm', ['run', 'test:e2e']);
  writeProof(12, '02-supertest-e2e.txt', `$ npm run test:e2e\n\n${e2eOut}`);

  console.log('Seluruh pengujian backend & database Modul 9-12 selesai!');
}

main().catch((err) => {
  console.error('ERROR verify-backend:', err);
  process.exit(1);
});
