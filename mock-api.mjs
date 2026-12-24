const initialRoutes = [
  { id: 'r1', name: 'Jalur Utara — Gerbang Utama ↔ Gedung Teknik' },
  { id: 'r2', name: 'Jalur Selatan — Asrama ↔ Perpustakaan Pusat' },
  { id: 'r3', name: 'Jalur Lingkar Malam — Halte Timur (Libur)' },
];

const departuresByRoute = {
  r1: [
    { id: 'd101', time: '07:15', destination: 'Gedung Teknik Informatika' },
    { id: 'd102', time: '07:45', destination: 'Laboratorium Terpadu' },
    { id: 'd103', time: '08:30', destination: 'Gedung Rektorat' },
    { id: 'd104', time: '09:15', destination: 'Gerbang Utama' },
  ],
  r2: [
    { id: 'd201', time: '07:20', destination: 'Perpustakaan Pusat' },
    { id: 'd202', time: '08:05', destination: 'Klinik Kampus' },
    { id: 'd203', time: '09:00', destination: 'Asrama Mahasiswa' },
  ],
  r3: [],
};

const initialVisits = [
  { id: 1, name: 'Raka Pratama', email: 'raka.pratama@campus.ac.id' },
  { id: 2, name: 'Nadia Kusuma', email: 'nadia.kusuma@campus.ac.id' },
];

const initialShifts = [
  { id: 's1', activity: 'Registrasi Peserta Pagi', area: 'Lobi Utama', time: '08:00-10:00', slots: 4 },
  { id: 's2', activity: 'Pengarah Parkir & Jalur', area: 'Gerbang Timur', time: '08:00-10:00', slots: 2 },
  { id: 's3', activity: 'Operator Proyektor & Audio', area: 'Auditorium', time: '10:00-12:00', slots: 3 },
  { id: 's4', activity: 'Dokumentasi Foto Panggung', area: 'Auditorium', time: '10:00-12:00', slots: 0 },
  { id: 's5', activity: 'Distribusi Konsumsi Panitia', area: 'Tenda Konsumsi', time: '12:00-14:00', slots: 5 },
  { id: 's6', activity: 'Pemandu Stan Pameran Karya', area: 'Galeri Timur', time: '13:00-15:00', slots: 3 },
  { id: 's7', activity: 'Pos Informasi & Kehilangan', area: 'Lobi Utama', time: '14:00-16:00', slots: 2 },
  { id: 's8', activity: 'Penutupan & Inventarisasi Alat', area: 'Auditorium', time: '16:00-18:00', slots: 4 },
];

const initialProducts = [
  { id: 'p1', name: 'Buku Tulis Kampus 58 Lembar', category: 'Alat Tulis', price: 6500, stock: 5 },
  { id: 'p2', name: 'Pulpen Gel Hitam 0.5mm', category: 'Alat Tulis', price: 4000, stock: 8 },
  { id: 'p3', name: 'Stabilo Pastel Set (3 Warna)', category: 'Alat Tulis', price: 18000, stock: 3 },
  { id: 'p4', name: 'Air Mineral 600ml', category: 'Minuman', price: 4500, stock: 6 },
  { id: 'p5', name: 'Kopi Susu Botol 250ml', category: 'Minuman', price: 11000, stock: 4 },
  { id: 'p6', name: 'Roti Isi Cokelat', category: 'Makanan', price: 8500, stock: 4 },
  { id: 'p7', name: 'Keripik Singkong Pedas', category: 'Makanan', price: 9000, stock: 5 },
  { id: 'p8', name: 'Map Plastik Kancing F4', category: 'Perlengkapan', price: 5000, stock: 7 },
  { id: 'p9', name: 'Lanyard Kartu Mahasiswa', category: 'Perlengkapan', price: 15000, stock: 3 },
];

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

export function createMockApiMiddleware() {
  let visits = initialVisits.map((v) => ({ ...v }));
  let nextVisitId = 3;
  let announcements = [];
  let nextAnnouncementId = 1;

  return async function mockApi(req, res, next) {
    const parsed = new URL(req.url, 'http://127.0.0.1');
    const path = parsed.pathname;
    const fail = parsed.searchParams.get('fail') === '1' || req.headers['x-mock-fail'] === '1';
    const delayMs = Number(parsed.searchParams.get('delay') || req.headers['x-mock-delay'] || 0);

    const waitDelay = () =>
      delayMs > 0 ? new Promise((r) => setTimeout(r, Math.min(delayMs, 5000))) : Promise.resolve();

    if (path === '/routes' && req.method === 'GET') {
      await waitDelay();
      if (fail) return sendJson(res, 500, { message: 'Server rute sedang bermasalah (500)' });
      return sendJson(res, 200, initialRoutes);
    }

    if (path === '/departures' && req.method === 'GET') {
      await waitDelay();
      if (fail) {
        return sendJson(res, 500, { message: 'Gagal memuat jadwal keberangkatan dari server (500)' });
      }
      const routeId = parsed.searchParams.get('routeId') || '';
      const list = departuresByRoute[routeId] || [];
      return sendJson(res, 200, list);
    }

    if (path === '/visits' && req.method === 'GET') {
      await waitDelay();
      if (fail) return sendJson(res, 500, { message: 'Layanan buku tamu sedang tidak tersedia (500)' });
      return sendJson(res, 200, visits);
    }

    if (path === '/visits' && req.method === 'POST') {
      await waitDelay();
      if (fail) {
        return sendJson(res, 500, { message: 'Gagal menyimpan data tamu, server error (500)' });
      }
      try {
        const body = await readBody(req);
        const name = String(body.name || '').trim();
        const email = String(body.email || '').trim();
        if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return sendJson(res, 400, { message: 'Nama dan email yang valid wajib diisi' });
        }
        const entry = { id: nextVisitId++, name, email };
        visits = [...visits, entry];
        return sendJson(res, 201, entry);
      } catch {
        return sendJson(res, 400, { message: 'Format JSON tidak valid' });
      }
    }

    if (path === '/__reset-visits' && req.method === 'POST') {
      visits = initialVisits.map((v) => ({ ...v }));
      nextVisitId = 3;
      return sendJson(res, 200, { ok: true });
    }

    if (path === '/shifts' && req.method === 'GET') {
      await waitDelay();
      if (fail) return sendJson(res, 500, { message: 'Server jadwal relawan sedang gangguan (500)' });
      return sendJson(res, 200, initialShifts);
    }

    if (path === '/products' && req.method === 'GET') {
      await waitDelay();
      if (fail) return sendJson(res, 500, { message: 'Server katalog koperasi gagal merespons (500)' });
      return sendJson(res, 200, initialProducts);
    }

    if (path === '/ai/draft-announcement' && req.method === 'POST') {
      await waitDelay();
      if (fail) {
        return sendJson(res, 502, {
          message: 'Layanan AI penyusun draf sedang gagal merespons (HTTP 502)',
        });
      }
      try {
        const body = await readBody(req);
        const brief = String(body.brief || '').trim();
        if (!brief) {
          return sendJson(res, 400, { message: 'Brief pengumuman tidak boleh kosong' });
        }
        const title = brief.toLowerCase().includes('perpustakaan')
          ? 'Pemberitahuan Layanan Perpustakaan Kampus'
          : 'Pengumuman Kegiatan Kampus';
        const draftBody =
          `Yth. Sivitas Akademika,\n\n` +
          `Sehubungan dengan agenda berikut: ${brief}\n` +
          `Mohon seluruh mahasiswa dan pengunjung menyesuaikan jadwal aktivitas masing-masing. ` +
          `Terima kasih atas perhatian dan kerja samanya.`;
        return sendJson(res, 200, { title, body: draftBody });
      } catch {
        return sendJson(res, 400, { message: 'Format JSON brief tidak valid' });
      }
    }

    if (path === '/announcements' && req.method === 'GET') {
      return sendJson(res, 200, announcements);
    }

    if (path === '/announcements' && req.method === 'POST') {
      try {
        const body = await readBody(req);
        const title = String(body.title || '').trim();
        const content = String(body.body || '').trim();
        if (!title || !content) {
          return sendJson(res, 400, { message: 'Judul dan isi pengumuman wajib diisi' });
        }
        const created = {
          id: nextAnnouncementId++,
          title,
          body: content,
          createdAt: new Date().toISOString(),
        };
        announcements = [created, ...announcements];
        return sendJson(res, 201, created);
      } catch {
        return sendJson(res, 400, { message: 'Format JSON tidak valid' });
      }
    }

    if (path === '/__reset-announcements' && req.method === 'POST') {
      announcements = [];
      nextAnnouncementId = 1;
      return sendJson(res, 200, { ok: true });
    }

    return next();
  };
}
