export default function TeamRow({ rank, team, onAdjustScore }) {
  return (
    <tr data-testid={`team-row-${team.id}`}>
      <td>
        <strong>#{rank}</strong>
      </td>
      <td>{team.name}</td>
      <td>
        <strong style={{ fontSize: '1.08rem' }}>{team.score}</strong> poin
      </td>
      <td>
        <div className="row-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={() => onAdjustScore(team.id, 10)}
          >
            +10
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onAdjustScore(team.id, -5)}
          >
            -5
          </button>
        </div>
      </td>
    </tr>
  );
}
