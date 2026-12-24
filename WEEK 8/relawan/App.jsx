import { useEffect, useState } from 'react';
import ShiftCard from './ShiftCard.jsx';

export default function App() {
  const initialFail = new URLSearchParams(window.location.search).get('fail') === '1';

  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [simulateFail, setSimulateFail] = useState(initialFail);

  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('Semua');
  const [selectedIds, setSelectedIds] = useState([]);
  const [notice, setNotice] = useState('');

  async function loadShifts(shouldFail = simulateFail) {
    setLoading(true);
    setError('');
    try {
      const url = shouldFail ? '/shifts?fail=1' : '/shifts';
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Gagal memuat jadwal (HTTP ${res.status})`);
      const data = await res.json();
      setShifts(data);
    } catch (err) {
      setError(err.message || 'Gagal menghubungi server jadwal relawan.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadShifts(initialFail);
  }, []);

  const selectedShifts = selectedIds
    .map((id) => shifts.find((s) => s.id === id))
    .filter(Boolean);

  function handleToggleShift(shift) {
    setNotice('');

    if (selectedIds.includes(shift.id)) {
      setSelectedIds((prev) => prev.filter((id) => id !== shift.id));
      return;
    }

    if (shift.slots === 0) {
      setNotice(`Jadwal "${shift.activity}" sudah penuh (0 slot tersisa).`);
      return;
    }

    const conflict = selectedShifts.find((item) => item.time === shift.time);
    if (conflict) {
      setNotice(
        `Bentrok waktu (${shift.time} WIB) dengan jadwal "${conflict.activity}" yang sudah dipilih.`,
      );
      return;
    }

    if (selectedIds.length >= 2) {
      setNotice('Maksimal 2 jadwal relawan yang boleh dipilih. Hapus salah satu jadwal terlebih dahulu.');
      return;
    }

    setSelectedIds((prev) => [...prev, shift.id]);
  }

  function handleRemoveSelected(id) {
    setNotice('');
    setSelectedIds((prev) => prev.filter((item) => item !== id));
  }

  const areas = ['Semua', ...new Set(shifts.map((s) => s.area))];
  const filteredShifts = shifts.filter((shift) => {
    const matchArea = areaFilter === 'Semua' || shift.area === areaFilter;
    const matchSearch = shift.activity.toLowerCase().includes(search.trim().toLowerCase());
    return matchArea && matchSearch;
  });

  return (
    <>
      <header className="site-header">
        <div className="container">
          <a className="breadcrumb" href="/">← Kembali ke Daftar Modul</a>
          <p className="eyebrow">Modul 08 · COTS 1 · Soal 1</p>
          <h1>Pemilih Jadwal Relawan Festival</h1>
          <p className="subtitle">
            Pilih maksimal 2 jadwal giliran tanpa bentrok waktu pada layar 360px, 768px, maupun 1280px.
          </p>
        </div>
      </header>

      <main className="container cots-layout">
        <section>
          <div className="card" style={{ marginBottom: '14px' }}>
            <div className="filter-controls">
              <div>
                <label htmlFor="cari-kegiatan">Cari Nama Kegiatan</label>
                <input
                  id="cari-kegiatan"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Ketik misal: Registrasi, Audio..."
                />
              </div>
              <div>
                <label htmlFor="filter-area">Filter Area</label>
                <select
                  id="filter-area"
                  value={areaFilter}
                  onChange={(e) => setAreaFilter(e.target.value)}
                >
                  {areas.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <span className="muted-note">
                Menampilkan <strong>{filteredShifts.length}</strong> dari {shifts.length} jadwal
              </span>
              <div className="row-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    const next = !simulateFail;
                    setSimulateFail(next);
                    loadShifts(next);
                  }}
                >
                  {simulateFail ? 'Pulihkan API' : 'Simulasi API Gagal'}
                </button>
                <a className="btn btn-secondary" style={{ textDecoration: 'none' }} href="./koperasi.html">
                  Soal 2: Koperasi →
                </a>
              </div>
            </div>
          </div>

          {notice && (
            <div className="alert alert-error" role="alert" data-testid="shift-notice">
              {notice}
            </div>
          )}

          {loading && <div className="alert alert-info">Memuat jadwal relawan dari server...</div>}

          {!loading && error && (
            <div className="alert alert-error" role="alert">
              <p style={{ margin: '0 0 10px' }}>{error}</p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setSimulateFail(false);
                  loadShifts(false);
                }}
              >
                Coba Lagi
              </button>
            </div>
          )}

          {!loading && !error && filteredShifts.length === 0 && (
            <div className="alert alert-warn">Tidak ada jadwal yang cocok dengan pencarian atau filter area.</div>
          )}

          {!loading && !error && filteredShifts.length > 0 && (
            <div className="shift-grid">
              {filteredShifts.map((shift) => (
                <ShiftCard
                  key={shift.id}
                  shift={shift}
                  isSelected={selectedIds.includes(shift.id)}
                  onToggle={handleToggleShift}
                />
              ))}
            </div>
          )}
        </section>

        <aside className="card cots-summary" aria-label="Ringkasan Jadwal Pilihan">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <h2 style={{ margin: 0, fontSize: '1.12rem' }}>Ringkasan Pilihan</h2>
            <span className="badge badge-ok">{selectedShifts.length} / 2</span>
          </div>

          {selectedShifts.length === 0 ? (
            <p className="muted-note" style={{ margin: 0 }}>
              Belum ada jadwal dipilih. Klik tombol <strong>Pilih Jadwal</strong> pada kartu di samping.
            </p>
          ) : (
            <div>
              {selectedShifts.map((item) => (
                <div key={item.id} className="summary-item">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{item.activity}</div>
                    <div className="muted-note" style={{ fontSize: '0.82rem' }}>
                      {item.time} WIB · {item.area}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-danger"
                    style={{ padding: '5px 9px', fontSize: '0.82rem', flexShrink: 0 }}
                    onClick={() => handleRemoveSelected(item.id)}
                  >
                    Hapus
                  </button>
                </div>
              ))}
            </div>
          )}
        </aside>
      </main>
    </>
  );
}
