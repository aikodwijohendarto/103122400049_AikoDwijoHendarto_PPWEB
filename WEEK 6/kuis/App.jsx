import { useState } from 'react';
import LeaderSummary from './LeaderSummary.jsx';
import TeamRow from './TeamRow.jsx';

const INITIAL_TEAMS = [
  { id: 'tim-1', name: 'Tim Merapi', score: 0 },
  { id: 'tim-2', name: 'Tim Slamet', score: 0 },
  { id: 'tim-3', name: 'Tim Sindoro', score: 0 },
  { id: 'tim-4', name: 'Tim Prau', score: 0 },
];

export default function App() {
  const [teams, setTeams] = useState(INITIAL_TEAMS);

  function handleAdjustScore(teamId, delta) {
    setTeams((prev) =>
      prev.map((team) =>
        team.id === teamId
          ? { ...team, score: Math.max(0, team.score + delta) }
          : team,
      ),
    );
  }

  function handleResetAll() {
    setTeams(INITIAL_TEAMS.map((t) => ({ ...t })));
  }

  const sortedTeams = [...teams].sort((a, b) => b.score - a.score);

  return (
    <>
      <header className="site-header">
        <div className="container">
          <a className="breadcrumb" href="/">← Kembali ke Daftar Modul</a>
          <p className="eyebrow">Modul 06 · Soal 1 · React Dasar (Props &amp; useState)</p>
          <h1>Papan Skor Kuis Kelas</h1>
          <p className="subtitle">
            Peringkat tim otomatis terurut berdasarkan skor tertinggi dengan batas skor minimum nol.
          </p>
        </div>
      </header>

      <main className="container">
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
            <h2 style={{ margin: 0 }}>Papan Peringkat</h2>
            <div className="row-actions">
              <button type="button" className="btn-danger" onClick={handleResetAll}>
                Reset Semua
              </button>
              <a className="btn btn-secondary" style={{ textDecoration: 'none' }} href="./buku.html">
                Soal 2: Klub Buku →
              </a>
            </div>
          </div>

          <LeaderSummary teams={teams} />

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style={{ width: '90px' }}>Peringkat</th>
                  <th>Nama Tim</th>
                  <th style={{ width: '140px' }}>Skor</th>
                  <th style={{ width: '180px' }}>Ubah Skor</th>
                </tr>
              </thead>
              <tbody>
                {sortedTeams.map((team, idx) => (
                  <TeamRow
                    key={team.id}
                    rank={idx + 1}
                    team={team}
                    onAdjustScore={handleAdjustScore}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
}
