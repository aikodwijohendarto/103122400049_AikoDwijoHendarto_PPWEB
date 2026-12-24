export default function ReadingSummary({ books }) {
  const total = books.length;
  const finished = books.filter((b) => b.readPages >= b.totalPages).length;
  const ongoing = total - finished;

  return (
    <div className="alert alert-info" data-testid="reading-summary" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
      <span>
        <strong>Ringkasan Klub Buku:</strong> {finished} dari {total} buku selesai dibaca
      </span>
      <span>Sedang berlangsung: <strong>{ongoing}</strong> buku</span>
    </div>
  );
}
