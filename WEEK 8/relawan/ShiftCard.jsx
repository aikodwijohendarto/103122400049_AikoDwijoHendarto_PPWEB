export default function ShiftCard({ shift, isSelected, onToggle }) {
  const isFull = shift.slots === 0;

  return (
    <article className="card shift-card" data-testid={`shift-card-${shift.id}`}>
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: '8px', marginBottom: '6px' }}>
          <h3 style={{ margin: 0, fontSize: '1.02rem' }}>{shift.activity}</h3>
          <span className={`badge ${isFull ? 'badge-err' : isSelected ? 'badge-ok' : ''}`}>
            {isFull ? 'Penuh' : `${shift.slots} slot`}
          </span>
        </div>
        <p className="muted-note" style={{ margin: '0 0 4px' }}>
          <strong>Area:</strong> {shift.area}
        </p>
        <p className="muted-note" style={{ margin: 0 }}>
          <strong>Waktu:</strong> {shift.time} WIB
        </p>
      </div>

      <button
        type="button"
        className={isSelected ? 'btn-danger' : isFull ? 'btn-secondary' : 'btn-primary'}
        onClick={() => onToggle(shift)}
      >
        {isSelected ? 'Batalkan Pilihan' : isFull ? 'Jadwal Penuh' : 'Pilih Jadwal'}
      </button>
    </article>
  );
}
