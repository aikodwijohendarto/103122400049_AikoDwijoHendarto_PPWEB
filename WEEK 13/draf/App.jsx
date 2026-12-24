import { useEffect, useState } from 'react';

export default function App() {
  const [brief, setBrief] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [hasDraft, setHasDraft] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draftError, setDraftError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const [announcements, setAnnouncements] = useState([]);

  const [simulateFail, setSimulateFail] = useState(false);
  const [simulateSlow, setSimulateSlow] = useState(false);

  useEffect(() => {
    fetch('/announcements')
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setAnnouncements(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, []);

  async function handleGenerateDraft(e) {
    e.preventDefault();
    if (generating) return;

    setDraftError('');
    setSaveMessage('');

    const cleanBrief = brief.trim();
    if (!cleanBrief) {
      setDraftError('Tuliskan brief singkat terlebih dahulu sebelum menyusun draf.');
      return;
    }

    setGenerating(true);
    const params = new URLSearchParams();
    if (simulateFail) params.set('fail', '1');
    if (simulateSlow) params.set('delay', '1000');
    const qs = params.toString();

    try {
      const res = await fetch(`/ai/draft-announcement${qs ? `?${qs}` : ''}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brief: cleanBrief }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || `Gagal menyusun draf (HTTP ${res.status})`);
      }
      setTitle(data.title || '');
      setBody(data.body || '');
      setHasDraft(true);
    } catch (err) {
      // Pertahankan brief agar bisa dicoba ulang, sambil membuka pengisian manual
      setDraftError(
        `${err.message}. Brief tetap disimpan agar bisa dicoba lagi, atau isi judul dan isi pengumuman secara manual di bawah.`,
      );
    } finally {
      setGenerating(false);
    }
  }

  function handleDiscardDraft() {
    setTitle('');
    setBody('');
    setHasDraft(false);
    setDraftError('');
    setSaveMessage('Draf dibuang tanpa membuat entri pengumuman.');
  }

  async function handleSaveAnnouncement(e) {
    e.preventDefault();
    if (saving) return;

    setDraftError('');
    setSaveMessage('');

    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (!cleanTitle || !cleanBody) {
      setDraftError('Judul dan isi pengumuman wajib diisi sebelum disimpan.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: cleanTitle, body: cleanBody }),
      });
      const saved = await res.json();
      if (!res.ok) {
        throw new Error(saved.message || `Gagal menyimpan pengumuman (HTTP ${res.status})`);
      }
      setAnnouncements((prev) => [saved, ...prev]);
      setTitle('');
      setBody('');
      setHasDraft(false);
      setSaveMessage(`Pengumuman "${saved.title}" berhasil disimpan (ID #${saved.id}).`);
    } catch (err) {
      setDraftError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <header className="site-header">
        <div className="container">
          <a className="breadcrumb" href="/">← Kembali ke Daftar Modul</a>
          <p className="eyebrow">Modul 13 · Soal 2 · Integrasi AI &amp; Fallback Manual</p>
          <h1>Penyusun Draf Pengumuman</h1>
          <p className="subtitle">
            Susun draf pengumuman dari brief singkat, tinjau atau ubah hasilnya sebelum disimpan, atau isi manual saat layanan AI gagal.
          </p>
        </div>
      </header>

      <main className="container" style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 1.15fr) 1fr', gap: '18px', alignItems: 'start' }}>
        <section className="card">
          <h2>1. Brief untuk Draf AI</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', marginBottom: '12px', padding: '10px', background: 'var(--surface-alt)', borderRadius: '8px' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', margin: 0, fontWeight: 500, fontSize: '0.86rem' }}>
              <input
                id="draf-sim-fail"
                type="checkbox"
                style={{ width: 'auto' }}
                checked={simulateFail}
                onChange={(e) => setSimulateFail(e.target.checked)}
              />
              Simulasi pemrosesan draf gagal (502)
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', margin: 0, fontWeight: 500, fontSize: '0.86rem' }}>
              <input
                id="draf-sim-slow"
                type="checkbox"
                style={{ width: 'auto' }}
                checked={simulateSlow}
                onChange={(e) => setSimulateSlow(e.target.checked)}
              />
              Simulasi proses lambat (1 detik)
            </label>
          </div>

          <form onSubmit={handleGenerateDraft}>
            <div className="field">
              <label htmlFor="brief-input">Brief Singkat Kegiatan</label>
              <textarea
                id="brief-input"
                rows="3"
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                placeholder="Contoh: Perpustakaan tutup Jumat pukul 14.00 untuk pemeliharaan."
              />
            </div>

            <div className="row-actions" style={{ marginBottom: '14px' }}>
              <button type="submit" id="btn-buat-draf" className="btn-primary" disabled={generating}>
                {generating ? 'Menyusun Draf...' : 'Buat Draf'}
              </button>
              <button
                type="button"
                id="btn-buang-draf"
                className="btn-danger"
                onClick={handleDiscardDraft}
                disabled={generating || (!hasDraft && !title && !body)}
              >
                Buang Draf
              </button>
            </div>
          </form>

          {generating && (
            <div className="alert alert-info" data-testid="draft-loading">
              Sedang menyusun draf pengumuman dari brief... Tombol Buat Draf dinonaktifkan sementara.
            </div>
          )}

          {draftError && (
            <div className="alert alert-error" role="alert" data-testid="draft-error">
              {draftError}
            </div>
          )}

          {saveMessage && (
            <div className="alert alert-success" role="status" data-testid="save-status">
              {saveMessage}
            </div>
          )}

          <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '16px 0' }} />

          <h2>2. Editor Pengumuman (Bisa Diedit / Isi Manual)</h2>
          <form onSubmit={handleSaveAnnouncement}>
            <div className="field">
              <label htmlFor="judul-pengumuman">Judul Pengumuman</label>
              <input
                id="judul-pengumuman"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Judul akan terisi otomatis atau dapat diketik manual"
              />
            </div>

            <div className="field">
              <label htmlFor="isi-pengumuman">Isi Pengumuman</label>
              <textarea
                id="isi-pengumuman"
                rows="5"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Isi pengumuman dapat diperbaiki sebelum disimpan"
              />
            </div>

            <button type="submit" id="btn-simpan" className="btn-primary" disabled={saving || generating}>
              {saving ? 'Menyimpan...' : 'Simpan Pengumuman'}
            </button>
          </form>
        </section>

        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h2 style={{ margin: 0 }}>Pengumuman Tersimpan</h2>
            <span className="badge badge-ok" data-testid="saved-count">
              {announcements.length} tersimpan
            </span>
          </div>

          {announcements.length === 0 ? (
            <p className="muted-note" style={{ margin: 0 }}>
              Belum ada pengumuman yang disimpan. Buat draf atau isi formulir manual lalu tekan Simpan.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {announcements.map((item) => (
                <article
                  key={item.id}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    padding: '12px',
                    background: 'var(--surface-alt)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '6px' }}>
                    <strong>{item.title}</strong>
                    <span className="badge">#{item.id}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--muted)', whiteSpace: 'pre-line' }}>
                    {item.body}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
