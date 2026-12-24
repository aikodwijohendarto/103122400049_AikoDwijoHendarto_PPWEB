export default function LeaderSummary({ teams }) {
  const maxScore = Math.max(...teams.map((t) => t.score));

  if (maxScore === 0) {
    return (
      <div className="alert alert-info" data-testid="leader-summary">
        <strong>Status Peringkat:</strong> Kuis belum berjalan
      </div>
    );
  }

  const leaders = teams.filter((t) => t.score === maxScore);
  const isTie = leaders.length > 1;

  return (
    <div className="alert alert-success" data-testid="leader-summary">
      <strong>{isTie ? 'Pemimpin Sementara (Seri):' : 'Pemimpin Sementara:'}</strong>{' '}
      {leaders.map((t) => t.name).join(', ')} — <strong>{maxScore} poin</strong>
    </div>
  );
}
