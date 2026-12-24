const params = new URLSearchParams(window.location.search);
const tbody = document.getElementById('tabel-parameter');
const rawUrlEl = document.getElementById('raw-url');

const labelMap = {
  nama: 'Nama Pelapor',
  email: 'Email Pelapor',
  kode_buku: 'Kode Buku',
  jenis_kerusakan: 'Jenis Kerusakan',
  tingkat_kerusakan: 'Tingkat Kerusakan',
  jumlah_halaman: 'Jumlah Halaman Rusak',
  catatan: 'Catatan Tambahan',
};

if ([...params.keys()].length === 0) {
  const row = document.createElement('tr');
  row.innerHTML = '<td colspan="2">Belum ada parameter GET yang dikirim. Silakan isi formulir terlebih dahulu.</td>';
  tbody.appendChild(row);
} else {
  for (const [key, value] of params.entries()) {
    const row = document.createElement('tr');
    const tdKey = document.createElement('td');
    const tdVal = document.createElement('td');
    tdKey.textContent = labelMap[key] ? `${labelMap[key]} (${key})` : key;
    tdVal.textContent = value || '(kosong)';
    row.append(tdKey, tdVal);
    tbody.appendChild(row);
  }
}

rawUrlEl.textContent = `URL GET: ${window.location.pathname}${window.location.search}`;
