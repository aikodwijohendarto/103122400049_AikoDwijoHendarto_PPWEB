import { useEffect, useRef, useState } from 'react';

export default function App() {
  const [routes, setRoutes] = useState([]);
  const [routesLoading, setRoutesLoading] = useState(true);
  const [routesError, setRoutesError] = useState('');

  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [departures, setDepartures] = useState([]);
  const [depLoading, setDepLoading] = useState(false);
  const [depError, setDepError] = useState('');

  const [simulate500, setSimulate500] = useState(false);
  const [simulateSlow, setSimulateSlow] = useState(false);

  const abortRef = useRef(null);
  const requestSeqRef = useRef(0);

  async function loadRoutes() {
    setRoutesLoading(true);
    setRoutesError('');
    try {
      const res = await fetch('/routes');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setRoutes(data);
      if (data.length > 0 && !selectedRouteId) {
        setSelectedRouteId(data[0].id);
      }
    } catch (err) {
      setRoutesError(`Gagal memuat daftar jalur bus: ${err.message}`);
    } finally {
      setRoutesLoading(false);
    }
  }

  async function loadDepartures(routeId, opts = {}) {
    if (!routeId) return;

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    const seq = ++requestSeqRef.current;
    setDepLoading(true);
    setDepError('');

    const params = new URLSearchParams({ routeId });
    if (opts.fail ?? simulate500) params.set('fail', '1');
    const delayVal = opts.delay ?? (simulateSlow ? 1400 : 0);
    if (delayVal > 0) params.set('delay', String(delayVal));

    try {
      const res = await fetch(`/departures?${params.toString()}`, {
        signal: controller.signal,
      });
      if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try {
          const body = await res.json();
          if (body.message) detail = body.message;
        } catch {
          // ignore
        }
        throw new Error(detail);
      }
      const data = await res.json();
      if (seq === requestSeqRef.current) {
        setDepartures(data);
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (seq === requestSeqRef.current) {
        setDepartures([]);
        setDepError(err.message || 'Gagal mengambil jadwal keberangkatan.');
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setDepLoading(false);
      }
    }
  }

  useEffect(() => {
    loadRoutes();
  }, []);

  useEffect(() => {
    if (selectedRouteId) {
      loadDepartures(selectedRouteId);
    }
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [selectedRouteId]);

  const activeRoute = routes.find((r) => r.id === selectedRouteId);

  return (
    <>
      <header className="site-header">
        <div className="container">
          <a className="breadcrumb" href="/">← Kembali ke Daftar Modul</a>
          <p className="eyebrow">Modul 07 · Soal 1 · Fetch API &amp; AbortController</p>
          <h1>Papan Jadwal Bus Kampus</h1>
          <p className="subtitle">
            Pilih jalur bus untuk memuat jadwal keberangkatan tanpa reload. Permintaan lama dibatalkan otomatis saat jalur berpindah.
          </p>
        </div>
      </header>

      <main className="container">
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
            <div className="row-actions">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', margin: 0, fontWeight: 500, fontSize: '0.88rem' }}>
                <input
                  id="sim-500"
                  type="checkbox"
                  style={{ width: 'auto' }}
                  checked={simulate500}
                  onChange={(e) => setSimulate500(e.target.checked)}
                />
                Simulasi respons HTTP 500
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', margin: 0, fontWeight: 500, fontSize: '0.88rem' }}>
                <input
                  id="sim-slow"
                  type="checkbox"
                  style={{ width: 'auto' }}
                  checked={simulateSlow}
                  onChange={(e) => setSimulateSlow(e.target.checked)}
                />
                Simulasi respons lambat (1,4 detik)
              </label>
            </div>
            <a className="btn btn-secondary" style={{ textDecoration: 'none' }} href="./tamu.html">
              Soal 2: Buku Tamu →
            </a>
          </div>

          {routesLoading && <div className="alert alert-info">Memuat daftar jalur bus...</div>}
          {routesError && (
            <div className="alert alert-error">
              {routesError}{' '}
              <button type="button" className="btn-primary" onClick={loadRoutes} style={{ marginLeft: '8px' }}>
                Coba Lagi
              </button>
            </div>
          )}

          {!routesLoading && !routesError && (
            <div className="pill-bar" role="tablist" aria-label="Pilih Jalur Bus">
              {routes.map((route) => (
                <button
                  key={route.id}
                  type="button"
                  data-route-id={route.id}
                  className={`pill ${selectedRouteId === route.id ? 'active' : ''}`}
                  onClick={() => {
                    if (route.id === selectedRouteId) {
                      loadDepartures(route.id);
                    } else {
                      setSelectedRouteId(route.id);
                    }
                  }}
                >
                  {route.name}
                </button>
              ))}
            </div>
          )}

          {activeRoute && (
            <h2 style={{ marginBottom: '12px' }}>Jadwal: {activeRoute.name}</h2>
          )}

          {depLoading && (
            <div className="alert alert-info" data-testid="dep-loading">
              Sedang mengambil jadwal keberangkatan untuk {activeRoute?.name}...
            </div>
          )}

          {!depLoading && depError && (
            <div className="alert alert-error" role="alert">
              <p style={{ margin: '0 0 10px' }}>{depError}</p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => loadDepartures(selectedRouteId, { fail: simulate500 })}
              >
                Coba Lagi
              </button>
            </div>
          )}

          {!depLoading && !depError && departures.length === 0 && selectedRouteId && (
            <div className="alert alert-warn" data-testid="dep-empty">
              Tidak ada jadwal keberangkatan yang tersedia untuk jalur ini.
            </div>
          )}

          {!depLoading && !depError && departures.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '120px' }}>Jam</th>
                    <th>Tujuan Keberangkatan</th>
                    <th style={{ width: '120px' }}>Kode</th>
                  </tr>
                </thead>
                <tbody>
                  {departures.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.time} WIB</strong></td>
                      <td>{item.destination}</td>
                      <td><span className="badge">{item.id}</span></td>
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
