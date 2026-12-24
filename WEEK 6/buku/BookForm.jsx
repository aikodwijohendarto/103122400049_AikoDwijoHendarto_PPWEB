import { useState } from 'react';

export default function BookForm({ onAddBook }) {
  const [title, setTitle] = useState('');
  const [totalPages, setTotalPages] = useState('');
  const [error, setError] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const cleanTitle = title.trim();
    const rawPages = totalPages.trim();
    const pagesNum = Number(rawPages);

    if (!cleanTitle) {
      setError('Judul buku tidak boleh kosong.');
      return;
    }

    if (!rawPages || Number.isNaN(pagesNum) || !Number.isInteger(pagesNum) || pagesNum <= 0) {
      setError('Jumlah halaman harus berupa bilangan bulat positif (minimal 1).');
      return;
    }

    onAddBook({ title: cleanTitle, totalPages: pagesNum });
    setTitle('');
    setTotalPages('');
  }

  return (
    <form className="card" onSubmit={handleSubmit} noValidate style={{ marginBottom: '16px' }}>
      <h2>Tambah Buku Baru</h2>
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: '12px', alignItems: 'end' }}>
        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor="judul-buku">Judul Buku</label>
          <input
            id="judul-buku"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Catatan Hujan"
          />
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor="jumlah-halaman">Jumlah Halaman</label>
          <input
            id="jumlah-halaman"
            type="text"
            inputMode="numeric"
            value={totalPages}
            onChange={(e) => setTotalPages(e.target.value)}
            placeholder="Contoh: 25"
          />
        </div>
        <button type="submit" className="btn-primary">
          Tambah Buku
        </button>
      </div>
    </form>
  );
}
