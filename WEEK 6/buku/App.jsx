import { useState } from 'react';
import BookForm from './BookForm.jsx';
import BookCard from './BookCard.jsx';
import ReadingSummary from './ReadingSummary.jsx';

const INITIAL_BOOKS = [
  { id: 'b-1', title: 'Laskar Pelangi', totalPages: 320, readPages: 120 },
  { id: 'b-2', title: 'Bumi Manusia', totalPages: 400, readPages: 400 },
  { id: 'b-3', title: 'Filosofi Teras', totalPages: 260, readPages: 40 },
];

export default function App() {
  const [books, setBooks] = useState(INITIAL_BOOKS);
  const [filter, setFilter] = useState('Semua');

  function handleAddBook({ title, totalPages }) {
    const newBook = {
      id: `b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      totalPages,
      readPages: 0,
    };
    setBooks((prev) => [newBook, ...prev]);
  }

  function handleAddProgress(bookId) {
    setBooks((prev) =>
      prev.map((book) =>
        book.id === bookId
          ? { ...book, readPages: Math.min(book.totalPages, book.readPages + 10) }
          : book,
      ),
    );
  }

  const visibleBooks = books.filter((book) => {
    if (filter === 'Berlangsung') return book.readPages < book.totalPages;
    if (filter === 'Selesai') return book.readPages >= book.totalPages;
    return true;
  });

  return (
    <>
      <header className="site-header">
        <div className="container">
          <a className="breadcrumb" href="/">← Kembali ke Daftar Modul</a>
          <p className="eyebrow">Modul 06 · Soal 2 · React Controlled Input &amp; Filter</p>
          <h1>Pelacak Bacaan Klub Buku</h1>
          <p className="subtitle">
            Catat kemajuan membaca 10 halaman per klik dengan ringkasan selesai yang otomatis diperbarui.
          </p>
        </div>
      </header>

      <main className="container">
        <ReadingSummary books={books} />
        <BookForm onAddBook={handleAddBook} />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
          <div className="pill-bar" style={{ marginBottom: 0 }}>
            {['Semua', 'Berlangsung', 'Selesai'].map((tab) => (
              <button
                key={tab}
                type="button"
                className={`pill ${filter === tab ? 'active' : ''}`}
                onClick={() => setFilter(tab)}
              >
                {tab}
              </button>
            ))}
          </div>
          <a className="btn btn-secondary" style={{ textDecoration: 'none' }} href="./kuis.html">
            ← Soal 1: Papan Skor Kuis
          </a>
        </div>

        {visibleBooks.length === 0 ? (
          <div className="alert alert-warn">Belum ada buku pada filter "{filter}".</div>
        ) : (
          <div className="grid-cards">
            {visibleBooks.map((book) => (
              <BookCard key={book.id} book={book} onAddProgress={handleAddProgress} />
            ))}
          </div>
        )}
      </main>
    </>
  );
}
