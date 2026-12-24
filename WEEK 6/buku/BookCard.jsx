export default function BookCard({ book, onAddProgress }) {
  const isFinished = book.readPages >= book.totalPages;
  const percent = Math.round((book.readPages / book.totalPages) * 100);

  return (
    <article className="card" data-testid={`book-card-${book.id}`}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: '8px', marginBottom: '8px' }}>
        <h3 style={{ margin: 0 }}>{book.title}</h3>
        <span className={`badge ${isFinished ? 'badge-ok' : 'badge-warn'}`}>
          {isFinished ? 'Selesai' : 'Berlangsung'}
        </span>
      </div>

      <p className="muted-note" style={{ margin: '0 0 8px' }}>
        Kemajuan: <strong>{book.readPages}</strong> / {book.totalPages} halaman ({percent}%)
      </p>

      <div
        style={{
          height: '8px',
          background: '#e2e8f0',
          borderRadius: '999px',
          overflow: 'hidden',
          marginBottom: '12px',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${percent}%`,
            background: isFinished ? '#15803d' : '#1d4ed8',
            transition: 'width 0.15s ease',
          }}
        />
      </div>

      <button
        type="button"
        className={isFinished ? 'btn-secondary' : 'btn-primary'}
        disabled={isFinished}
        onClick={() => onAddProgress(book.id)}
      >
        {isFinished ? 'Sudah Selesai' : '+10 Halaman'}
      </button>
    </article>
  );
}
