import $ from 'jquery';

let kategoriAktif = 'Semua';

function terapkanFilter() {
  const $kartu = $('#daftar-arsip .arsip-card');
  let terlihat = 0;

  $kartu.each(function () {
    const kat = $(this).data('kategori');
    const cocok = kategoriAktif === 'Semua' || kat === kategoriAktif;
    $(this).toggle(cocok);
    if (!cocok) {
      $(this).find('.arsip-body').hide();
      $(this).find('.arsip-toggle').attr('aria-expanded', 'false');
    } else {
      terlihat += 1;
    }
  });

  $('#jumlah-hasil').text(`Menampilkan ${terlihat} dari ${$kartu.length} pengumuman (Kategori: ${kategoriAktif}).`);
  $('#status-kosong').prop('hidden', terlihat > 0 || $kartu.length === 0);
}

function bangunKartu(daftar) {
  const $wadah = $('#daftar-arsip');
  $wadah.empty();

  daftar.forEach((item) => {
    const $kartu = $('<article>', {
      class: 'arsip-card',
      'data-id': item.id,
      'data-kategori': item.kategori,
    });

    const $tombol = $('<button>', {
      type: 'button',
      class: 'arsip-toggle',
      'aria-expanded': 'false',
    });

    const $judul = $('<span>').text(item.judul);
    const $badge = $('<span>', { class: 'badge' }).text(item.kategori);
    $tombol.append($judul, $badge);

    const $isi = $('<div>', { class: 'arsip-body' }).append($('<p>').text(item.isi));
    $kartu.append($tombol, $isi);
    $wadah.append($kartu);
  });

  terapkanFilter();
}

/**
 * Satu fungsi yang sama untuk pemuatan awal maupun tombol Coba Lagi.
 */
async function muatPengumuman() {
  $('#status-memuat').prop('hidden', false);
  $('#status-gagal').prop('hidden', true);
  $('#status-kosong').prop('hidden', true);
  $('#jumlah-hasil').text('');
  $('#daftar-arsip').empty();

  const simulasiGagal = $('#toggle-gagal').is(':checked');
  const url = simulasiGagal ? './pengumuman-tidak-ada.json' : './pengumuman.json';

  try {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} (${response.statusText || 'Berkas tidak ditemukan'})`);
    }
    const data = await response.json();
    bangunKartu(data);
  } catch (err) {
    $('#pesan-gagal').text(`Gagal mengambil pengumuman.json: ${err.message}`);
    $('#status-gagal').prop('hidden', false);
  } finally {
    $('#status-memuat').prop('hidden', true);
  }
}

$('#filter-kategori').on('click', '.pill', function () {
  $('#filter-kategori .pill').removeClass('active');
  $(this).addClass('active');
  kategoriAktif = $(this).data('kategori');
  terapkanFilter();
});

// Event delegation agar kartu yang dibuat setelah Fetch selesai tetap merespons
$('#daftar-arsip').on('click', '.arsip-toggle', function () {
  const $tombol = $(this);
  const $body = $tombol.next('.arsip-body');
  const sedangTerbuka = $body.is(':visible');

  // Tutup kartu lain yang sedang terbuka
  $('#daftar-arsip .arsip-body').not($body).slideUp(200);
  $('#daftar-arsip .arsip-toggle').not($tombol).attr('aria-expanded', 'false');

  $body.slideToggle(200);
  $tombol.attr('aria-expanded', sedangTerbuka ? 'false' : 'true');
});

$('#btn-coba-lagi').on('click', () => {
  muatPengumuman();
});

// Jika user/penguji membuka dengan ?gagal=1, centang simulasi sebelum muat awal
if (new URLSearchParams(window.location.search).get('gagal') === '1') {
  $('#toggle-gagal').prop('checked', true);
}

muatPengumuman();
