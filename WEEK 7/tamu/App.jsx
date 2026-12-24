import { useEffect, useState } from 'react';
import axios from 'axios';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function App() {
  const [visits, setVisits] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState('');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [simulate500, setSimulate500] = useState(false);
  const [simulateSlow, setSimulateSlow] = useState(false);

  async function loadVisits() {
    setLoadingList(true);
    setListError('');
    try {
      const { data } = await axios.get('/visits');
      setVisits(data);
    } catch (err) {
      setListError(err.response?.data?.message || 'Gagal memuat daftar buku tamu.');
    } finally {
      setLoadingList(false);
    }
  }

  useEffect(() => {
    loadVisits();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;

    setFormError('');
    setFormSuccess('');

    const cleanName = name.trim();
    const cleanEmail = email.trim();

    if (!cleanName) {
      setFormError('Nama tamu wajib diisi (tidak boleh hanya spasi).');
      return;
    }

    if (!EMAIL_RE.test(cleanEmail)) {
      setFormError('Format email tidak valid. Contoh: pengunjung@example.org');
      return;
    }

    setSubmitting(true);
    const params = {};
    if (simulate500) params.fail = '1';
    if (simulateSlow) params.delay = '1000';

    try {
      const { data } = await axios.post(
        '/visits',
        { name: cleanName, email: cleanEmail },
        { params },
      );
      setVisits((prev) => [...prev, data]);
      setName('');
      setEmail('');
      setFormSuccess(`Tamu "${data.name}" berhasil dicatat (ID #${data.id}).`);
    } catch (err) {
      // Pertahankan input name dan email saat permintaan gagal agar bisa dikirim ulang
      setFormError(
        err.response?.data?.message ||
          `Pengiriman gagal (HTTP ${err.response?.status || 'Error'}). Data Anda tetap tersimpan di form.`,
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <header className="site-header">
        <div className="container">
          <a className="breadcrumb" href="/">← Kembali ke Daftar Modul</a>
          <p className="eyebrow">Modul 07 · Soal 2 · Axios GET &amp; POST</p>
          <h1>Buku Tamu Pameran</h1>
          <p className="subtitle">
            Catat pengunjung pameran dengan validasi lokal, proteksi klik ganda saat pengiriman, dan pemulihan saat gagal.
          </p>
        </div>
      </header>

      <main className="container" style={{ display: 'grid', gridTemplateColumns: 'minmax(290px, 380px) 1fr', gap: '18px', alignItems: 'start' }}>
        <section className="card">
          <h2>Tambah Tamu Baru</h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px', padding: '10px', background: 'var(--surface-alt)', borderRadius: '8px' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', margin: 0, fontWeight: 500, fontSize: '0.86rem' }}>
              <input
                id="tamu-sim-500"
                type="checkbox"
                style={{ width: 'auto' }}
                checked={simulate500}
                onChange={(e) => setSimulate500(e.target.checked)}
              />
              Simulasi gagal POST (HTTP 500)
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', margin: 0, fontWeight: 500, fontSize: '0.86rem' }}>
              <input
                id="tamu-sim-slow"
                type="checkbox"
                style={{ width: 'auto' }}
                checked={simulateSlow}
                onChange={(e) => setSimulateSlow(e.target.checked)}
              />
              Simulasi proses pengiriman lambat (1 detik)
            </label>
          </div>

          {formError && (
            <div className="alert alert-error" role="alert">
              {formError}
            </div>
          )}
          {formSuccess && (
            <div className="alert alert-success" role="status">
              {formSuccess}
            </div>
          )}
          {submitting && (
            <div className="alert alert-info" data-testid="tamu-submitting">
              Mengirim data tamu ke server... Tombol dinonaktifkan sementara.
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="tamu-nama">Nama Pengunjung</label>
              <input
                id="tamu-nama"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Bagas Saputra"
              />
            </div>

            <div className="field">
              <label htmlFor="tamu-email">Email Pengunjung</label>
              <input
                id="tamu-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Contoh: bagas@example.org"
              />
            </div>

            <div className="row-actions">
              <button type="submit" className="btn-primary" disabled={submitting}>
                {submitting ? 'Mengirim...' : 'Kirim'}
              </button>
              <a className="btn btn-secondary" style={{ textDecoration: 'none' }} href="./bus.html">
                ← Soal 1: Jadwal Bus
              </a>
            </div>
          </form>
        </section>

        <section className="card">
          <h2>Daftar Tamu Tercatat ({visits.length})</h2>
          {loadingList && <div className="alert alert-info">Memuat daftar tamu...</div>}
          {listError && (
            <div className="alert alert-error">
              {listError}{' '}
              <button type="button" className="btn-primary" onClick={loadVisits}>
                Coba Lagi
              </button>
            </div>
          )}

          {!loadingList && !listError && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '70px' }}>ID</th>
                    <th>Nama</th>
                    <th>Email</th>
                  </tr>
                </thead>
                <tbody>
                  {visits.map((visit) => (
                    <tr key={visit.id}>
                      <td>#{visit.id}</td>
                      <td><strong>{visit.name}</strong></td>
                      <td>{visit.email}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </>
  );
}
