const transaksiList = [];

const formKasir = document.getElementById('form-kasir');
const inputKode = document.getElementById('kode-tiket');
const inputDurasi = document.getElementById('durasi-jam');
const selectRak = document.getElementById('jenis-rak');
const pesanKasir = document.getElementById('pesan-kasir');
const pesanKosong = document.getElementById('pesan-kosong');
const tbodyKasir = document.getElementById('tbody-kasir');
const totalTagihanEl = document.getElementById('total-tagihan');
const jumlahTransaksiEl = document.getElementById('jumlah-transaksi');

function formatRupiah(nominal) {
  return 'Rp' + nominal.toLocaleString('id-ID');
}

/**
 * Fungsi murni untuk menghitung tarif penitipan helm.
 * 1-2 jam = Rp3.000, tiap jam setelah jam ke-2 = +Rp1.500, rak besar = +Rp2.000.
 */
function hitungTarif(durasiJam, jenisRak) {
  const biayaDasar = durasiJam <= 2 ? 3000 : 3000 + (durasiJam - 2) * 1500;
  const tambahanRak = jenisRak === 'besar' ? 2000 : 0;
  return biayaDasar + tambahanRak;
}

function tampilkanPesan(teks) {
  if (!teks) {
    pesanKasir.hidden = true;
    pesanKasir.textContent = '';
    return;
  }
  pesanKasir.hidden = false;
  pesanKasir.textContent = teks;
}

/**
 * Fungsi terpisah untuk memperbarui tabel, pesan kosong, dan total tagihan.
 */
function perbaruiTampilan() {
  tbodyKasir.innerHTML = '';

  if (transaksiList.length === 0) {
    pesanKosong.hidden = false;
    pesanKosong.textContent = 'Daftar transaksi kosong. Tambahkan transaksi baru untuk menghitung tagihan.';
  } else {
    pesanKosong.hidden = true;
    transaksiList.forEach((item, index) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${index + 1}</td>
        <td><strong>${item.kode}</strong></td>
        <td>${item.durasi} jam</td>
        <td>${item.rak === 'besar' ? 'Rak Besar' : 'Rak Biasa'}</td>
        <td>${formatRupiah(item.tarif)}</td>
        <td><button type="button" class="btn-danger btn-hapus" data-kode="${item.kode}">Hapus</button></td>
      `;
      tbodyKasir.appendChild(tr);
    });
  }

  const total = transaksiList.reduce((acc, item) => acc + item.tarif, 0);
  totalTagihanEl.textContent = formatRupiah(total);
  jumlahTransaksiEl.textContent = String(transaksiList.length);
}

formKasir.addEventListener('submit', (event) => {
  event.preventDefault();
  tampilkanPesan('');

  const kode = inputKode.value.trim().toUpperCase();
  const durasiRaw = inputDurasi.value.trim().replace(',', '.');
  const durasi = Number(durasiRaw);
  const rak = selectRak.value;

  if (!kode) {
    tampilkanPesan('Kode tiket tidak boleh kosong.');
    inputKode.focus();
    return;
  }

  const sudahAda = transaksiList.some((item) => item.kode === kode);
  if (sudahAda) {
    tampilkanPesan(`Kode tiket "${kode}" sudah ada dalam daftar. Gunakan kode tiket lain.`);
    inputKode.focus();
    return;
  }

  if (!durasiRaw || Number.isNaN(durasi) || !Number.isInteger(durasi) || durasi < 1 || durasi > 24) {
    tampilkanPesan('Durasi tidak valid. Masukkan bilangan bulat antara 1 sampai 24 jam (bukan pecahan).');
    inputDurasi.focus();
    return;
  }

  const tarif = hitungTarif(durasi, rak);
  transaksiList.push({ kode, durasi, rak, tarif });

  perbaruiTampilan();
  formKasir.reset();
  inputKode.focus();
});

tbodyKasir.addEventListener('click', (event) => {
  const tombol = event.target.closest('.btn-hapus');
  if (!tombol) return;

  const kodeTarget = tombol.dataset.kode;
  const idx = transaksiList.findIndex((item) => item.kode === kodeTarget);
  if (idx !== -1) {
    transaksiList.splice(idx, 1);
    tampilkanPesan('');
    perbaruiTampilan();
  }
});

perbaruiTampilan();
