const API_BASE = 'http://127.0.0.1:3002';

const form = document.getElementById('form-reservasi');
const selectRoom = document.getElementById('ruang');
const inputStart = document.getElementById('mulai');
const inputEnd = document.getElementById('selesai');
const inputCekId = document.getElementById('cek-id');
const btnCek = document.getElementById('btn-cek');
const statusBox = document.getElementById('api-status');
const logBox = document.getElementById('riwayat-log');

function showStatus(ok, text) {
  statusBox.hidden = false;
  statusBox.className = `alert ${ok ? 'alert-success' : 'alert-error'}`;
  statusBox.textContent = text;
}

function appendLog(label, status, data) {
  const div = document.createElement('div');
  div.className = 'log-entry';
  const ok = status >= 200 && status < 300;
  div.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
      <strong>${label}</strong>
      <span class="badge ${ok ? 'badge-ok' : 'badge-err'}">HTTP ${status}</span>
    </div>
    <pre>${JSON.stringify(data, null, 2)}</pre>
  `;
  logBox.prepend(div);
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const payload = {
    room: selectRoom.value,
    startAt: inputStart.value.trim(),
    endAt: inputEnd.value.trim(),
  };

  try {
    const res = await fetch(`${API_BASE}/reservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    appendLog(`POST /reservations (${payload.room})`, res.status, data);

    if (res.ok) {
      inputCekId.value = data.id;
      showStatus(true, `Berhasil memesan ${data.room} (${data.startAt} – ${data.endAt}). ID: ${data.id}`);
    } else {
      const msg = Array.isArray(data.message) ? data.message.join(', ') : data.message;
      showStatus(false, `Ditolak (${data.statusCode}): ${msg}`);
    }
  } catch (err) {
    showStatus(false, `Gagal menghubungi API NestJS: ${err.message}`);
  }
});

btnCek.addEventListener('click', async () => {
  const id = inputCekId.value.trim();
  if (!id) {
    showStatus(false, 'Isi ID reservasi yang ingin dicek.');
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/reservations/${encodeURIComponent(id)}`);
    const data = await res.json();
    appendLog(`GET /reservations/${id}`, res.status, data);

    if (res.ok) {
      showStatus(true, `Reservasi ditemukan: Ruang ${data.room} (${data.startAt} – ${data.endAt}).`);
    } else {
      showStatus(false, `Error (${data.statusCode}): ${data.message}`);
    }
  } catch (err) {
    showStatus(false, `Gagal menghubungi API NestJS: ${err.message}`);
  }
});
