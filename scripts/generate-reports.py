import os
import re
import zipfile
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
TEMPLATE_DOCX = r'C:\Users\Aiko Dwijo Hendarto\.gemini\antigravity\brain\a292ac8c-19d7-49db-9c54-379e105362d0\.user_uploaded\media_1798105083077_0aaf0e93.docx'

MAX_WIDTH_EMU = int(5.9 * 914400)   # 5.9 in inside 6.27 in printable width
MAX_HEIGHT_EMU = int(5.2 * 914400)  # prevent oversized tall fullPage captures from clipping

def read_text(rel_path, max_lines=None):
    full = os.path.join(ROOT, rel_path)
    with open(full, 'r', encoding='utf-8') as f:
        lines = f.read().splitlines()
    if max_lines is not None and len(lines) > max_lines:
        lines = lines[:max_lines] + ['... (dipotong agar ringkas; kode lengkap tersedia di repositori)']
    return '\n'.join(lines)

def find_migration_sql(substr):
    mig_root = os.path.join(ROOT, 'prisma', 'migrations')
    for name in sorted(os.listdir(mig_root)):
        if substr in name:
            p = os.path.join(mig_root, name, 'migration.sql')
            if os.path.exists(p):
                with open(p, 'r', encoding='utf-8') as f:
                    return f'-- prisma/migrations/{name}/migration.sql\n' + f.read().strip()
    return ''

def p_heading1(text, page_break_before=False):
    pb = '<w:pageBreakBefore/>' if page_break_before else ''
    return (
        f'<w:p><w:pPr>{pb}<w:keepNext/><w:spacing w:before="240" w:after="100"/>'
        '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="4" w:color="CBD5E1"/></w:pBdr></w:pPr>'
        '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>'
        '<w:b/><w:bCs/><w:sz w:val="28"/><w:szCs w:val="28"/><w:color w:val="1E293B"/></w:rPr>'
        f'<w:t xml:space="preserve">{escape(text)}</w:t></w:r></w:p>'
    )

def p_heading2(text):
    return (
        '<w:p><w:pPr><w:keepNext/><w:spacing w:before="180" w:after="80"/></w:pPr>'
        '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>'
        '<w:b/><w:bCs/><w:sz w:val="24"/><w:szCs w:val="24"/><w:color w:val="0F172A"/></w:rPr>'
        f'<w:t xml:space="preserve">{escape(text)}</w:t></w:r></w:p>'
    )

def p_body(text):
    return (
        '<w:p><w:pPr><w:jc w:val="both"/><w:spacing w:before="40" w:after="120" w:line="276" w:lineRule="auto"/></w:pPr>'
        '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>'
        '<w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr>'
        f'<w:t xml:space="preserve">{escape(text)}</w:t></w:r></w:p>'
    )

def p_caption(text):
    return (
        '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="40" w:after="140"/></w:pPr>'
        '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>'
        '<w:i/><w:iCs/><w:sz w:val="20"/><w:szCs w:val="20"/><w:color w:val="475569"/></w:rPr>'
        f'<w:t xml:space="preserve">{escape(text)}</w:t></w:r></w:p>'
    )

def p_code(title, code_text):
    blocks = []
    if title:
        blocks.append(
            '<w:p><w:pPr><w:keepNext/><w:spacing w:before="100" w:after="40"/></w:pPr>'
            '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>'
            '<w:b/><w:bCs/><w:sz w:val="21"/><w:szCs w:val="21"/><w:color w:val="334155"/></w:rPr>'
            f'<w:t xml:space="preserve">{escape(title)}</w:t></w:r></w:p>'
        )
    lines = code_text.splitlines()
    runs = []
    for idx, line in enumerate(lines):
        if idx > 0:
            runs.append('<w:br/>')
        runs.append(f'<w:t xml:space="preserve">{escape(line)}</w:t>')
    blocks.append(
        '<w:p><w:pPr><w:spacing w:before="40" w:after="140" w:line="220" w:lineRule="auto"/>'
        '<w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/>'
        '<w:pBdr>'
        '<w:left w:val="single" w:sz="12" w:space="8" w:color="94A3B8"/>'
        '<w:top w:val="single" w:sz="4" w:space="4" w:color="E2E8F0"/>'
        '<w:bottom w:val="single" w:sz="4" w:space="4" w:color="E2E8F0"/>'
        '<w:right w:val="single" w:sz="4" w:space="8" w:color="E2E8F0"/>'
        '</w:pBdr></w:pPr>'
        '<w:r><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/>'
        '<w:sz w:val="17"/><w:szCs w:val="17"/><w:color w:val="0F172A"/></w:rPr>'
        + ''.join(runs)
        + '</w:r></w:p>'
    )
    return ''.join(blocks)

def p_image(rid, img_path, doc_pr_id):
    with Image.open(img_path) as im:
        w_px, h_px = im.size
    # Assume 96 DPI base, scale to fit MAX_WIDTH_EMU and MAX_HEIGHT_EMU while keeping aspect ratio
    cx = w_px * 9525
    cy = h_px * 9525
    scale = min(MAX_WIDTH_EMU / cx, MAX_HEIGHT_EMU / cy, 1.0)
    # Also gently scale up small screenshots slightly only if narrower than 4.8in? No, avoid blur, keep crisp or max width
    if cx < MAX_WIDTH_EMU and w_px >= 600:
        scale = min(MAX_WIDTH_EMU / cx, MAX_HEIGHT_EMU / cy)
    cx = int(cx * scale)
    cy = int(cy * scale)

    return (
        '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="80" w:after="160"/></w:pPr>'
        '<w:r><w:rPr><w:noProof/></w:rPr><w:drawing>'
        '<wp:inline distT="0" distB="0" distL="0" distR="0">'
        f'<wp:extent cx="{cx}" cy="{cy}"/>'
        '<wp:effectExtent l="0" t="0" r="0" b="0"/>'
        f'<wp:docPr id="{doc_pr_id}" name="Gambar {doc_pr_id}"/>'
        '<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>'
        '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'
        '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'
        '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">'
        f'<pic:nvPicPr><pic:cNvPr id="{doc_pr_id}" name="Gambar {doc_pr_id}"/><pic:cNvPicPr/></pic:nvPicPr>'
        f'<pic:blipFill><a:blip r:embed="{rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
        f'<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm>'
        '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>'
        '<a:ln w="6350"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:ln>'
        '</pic:spPr>'
        '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'
    )

def p_page_break():
    return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'

def build_docx(week_num, modul_code, title, sections):
    out_dir = os.path.join(ROOT, f'WEEK {week_num}')
    out_path = os.path.join(out_dir, f'Modul{week_num}_103122400049_Aiko Dwijo Hendarto.docx')

    with zipfile.ZipFile(TEMPLATE_DOCX, 'r') as zin:
        doc_xml = zin.read('word/document.xml').decode('utf-8')
        rels_xml = zin.read('word/_rels/document.xml.rels').decode('utf-8')
        other_files = {
            name: zin.read(name)
            for name in zin.namelist()
            if name not in ('word/document.xml', 'word/_rels/document.xml.rels')
        }

    # Replace cover page placeholders cleanly
    doc_xml = re.sub(
        r'<w:p\b[^>]*w14:paraId="1E1AD78F"[^>]*>.*?</w:p>',
        (
            '<w:p><w:pPr><w:jc w:val="center"/><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>'
            '<w:b/><w:bCs/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>'
            f'<w:b/><w:bCs/></w:rPr><w:t>MODUL {escape(modul_code)}</w:t></w:r></w:p>'
        ),
        doc_xml,
        count=1,
    )
    doc_xml = doc_xml.replace('>JUDUL LAPORAN<', f'>{escape(title.upper())}<')
    doc_xml = doc_xml.replace('FAKULTAS INFOMARTIKA', 'FAKULTAS INFORMATIKA')
    doc_xml = doc_xml.replace('REKAYASA  PERANGKAT', 'REKAYASA PERANGKAT')

    # Prepare body content + media images (use pageBreakBefore on first heading so no blank page 2)
    body_parts = []
    media_entries = {}
    new_rel_tags = []
    rid_counter = 20
    doc_pr_counter = 100
    fig_counter = 1

    for sec_idx, sec in enumerate(sections):
        if sec.get('heading'):
            body_parts.append(p_heading1(sec['heading'], page_break_before=(sec_idx == 0)))
        for item in sec['items']:
            kind = item['type']
            if kind == 'h2':
                body_parts.append(p_heading2(item['text']))
            elif kind == 'p':
                body_parts.append(p_body(item['text']))
            elif kind == 'code':
                body_parts.append(p_code(item.get('title', ''), item['code']))
            elif kind == 'img':
                img_abs = os.path.join(ROOT, item['path'])
                if not os.path.exists(img_abs):
                    raise FileNotFoundError(f'Screenshot hilang: {img_abs}')
                rid = f'rId{rid_counter}'
                rid_counter += 1
                media_name = f'media/bukti_{week_num}_{fig_counter}.png'
                with open(img_abs, 'rb') as imf:
                    media_entries[f'word/{media_name}'] = imf.read()
                new_rel_tags.append(
                    f'<Relationship Id="{rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="{media_name}"/>'
                )
                body_parts.append(p_image(rid, img_abs, doc_pr_counter))
                doc_pr_counter += 1
                fig_counter += 1

    # Remove trailing empty cover paragraph 22696896 and placeholder 1E6E5A0D to avoid a blank page 2
    doc_xml = re.sub(r'<w:p\b[^>]*w14:paraId="22696896"[^>]*>.*?</w:p>', '', doc_xml, count=1)
    doc_xml = re.sub(r'<w:p\b[^>]*w14:paraId="1E6E5A0D"[^>]*>.*?</w:p>', '', doc_xml, count=1)
    sect_idx = doc_xml.rfind('<w:sectPr')
    if sect_idx == -1:
        raise RuntimeError('Tidak menemukan <w:sectPr pada template.')
    doc_xml = doc_xml[:sect_idx] + ''.join(body_parts) + doc_xml[sect_idx:]

    # Inject new image relationships
    rels_xml = rels_xml.replace('</Relationships>', ''.join(new_rel_tags) + '</Relationships>')

    with zipfile.ZipFile(out_path, 'w', zipfile.ZIP_DEFLATED) as zout:
        for name, data in other_files.items():
            zout.writestr(name, data)
        zout.writestr('word/document.xml', doc_xml.encode('utf-8'))
        zout.writestr('word/_rels/document.xml.rels', rels_xml.encode('utf-8'))
        for mname, mbytes in media_entries.items():
            zout.writestr(mname, mbytes)

    print(f'Generated DOCX: {out_path} ({fig_counter - 1} screenshots)')
    return out_path

def build_all():
    reports = [
        # ---------------- MODUL 02 ----------------
        (
            2,
            '02',
            'HTML Semantik dan Aksesibilitas Dasar',
            [
                {
                    'heading': 'A. Soal 1 — Panduan Festival Film Kampus',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Pada soal pertama, saya menyusun halaman Panduan Festival Film Kampus "Sinema Purwokerto 2026" di berkas WEEK 2/index.html. '
                                'Struktur dokumen dibangun memakai elemen semantik header, nav, main, section, article, dan footer. '
                                'Di seluruh halaman hanya ada satu tag h1 sebagai judul utama festival, sementara setiap bagian menggunakan h2 dan judul artikel film memakai h3 agar hierarki dokumen tetap rapi.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 2/bukti/01-program.png',
                            'caption': 'Bagian Program setelah tautan navigasi diklik, menampilkan dua artikel film dengan poster SVG lokal',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Ketika tautan Program pada navigasi diklik, browser langsung mengarahkan tampilan ke bagian #program. '
                                'Dua artikel film yang saya buat—Senja di Stasiun Lama dan Di Balik Jembatan Serayu—masing-masing menampilkan judul, sinopsis singkat, serta poster lokal berformat SVG yang dilengkapi atribut alt deskriptif.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 2/bukti/02-jadwal.png',
                            'caption': 'Tabel jadwal empat pemutaran menggunakan caption, rowspan untuk hari, dan colspan untuk ruang pemutaran',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Di bagian #jadwal, saya menyusun empat sesi pemutaran ke dalam tabel yang memiliki caption dan header bertingkat. '
                                'Atribut rowspan="2" dipakai pada kolom hari supaya nama hari yang sama tidak perlu diulang dua kali, sedangkan colspan="2" mengelompokkan kolom Auditorium Utama dan Teater Mini di bawah tajuk Ruang Pemutaran.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 2/bukti/03-video-lokasi.png',
                            'caption': 'Video lokal cuplikan-festival.webm dijeda dengan kontrol pemutar aktif serta ringkasan teks di bawahnya',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Untuk media lokal, saya menyertakan berkas video cuplikan-festival.webm pada elemen video dengan atribut controls. '
                                'Saat diuji di browser, video dapat diputar dan dijeda kembali dengan bilah durasi yang bergeser, disertai ringkasan teks di bawahnya serta tautan navigasi Lokasi yang membawa pengunjung langsung ke informasi gedung pemutaran.'
                            ),
                        },
                        {
                            'type': 'code',
                            'title': 'Cuplikan struktur semantik & tabel jadwal (WEEK 2/index.html)',
                            'code': read_text('WEEK 2/index.html', 95),
                        },
                    ],
                },
                {
                    'heading': 'B. Soal 2 — Formulir Laporan Koleksi Rusak',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Pada soal kedua, saya membuat WEEK 2/laporan.html dan WEEK 2/konfirmasi.html yang dijalankan lewat server lokal Vite. '
                                'Kontrol formulir dibagi ke dalam dua fieldset—Data Pelapor dan Kondisi Buku—masing-masing memiliki legend dan label yang terhubung ke id kontrol. '
                                'Kode buku diisi B-104 dengan atribut readonly agar tidak bisa diubah oleh pengguna tetapi nilainya tetap ikut terkirim pada parameter GET.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 2/bukti/04-tab-fokus.png',
                            'caption': 'Uji navigasi keyboard memakai tombol Tab yang memindahkan fokus dari Nama Lengkap ke Email',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Pengujian aksesibilitas keyboard dilakukan dengan mengetik nama pelapor lalu menekan tombol Tab sekali. '
                                'Indikator fokus berwarna kuning-oranye berpindah rapi ke kolom Email tanpa terlewat, membuktikan urutan fokus dan kaitan label berjalan semestinya.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 2/bukti/05-email-salah.png',
                            'caption': 'Validasi HTML5 menolak alamat email dinda.example.org karena tidak memuat tanda @',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 2/bukti/06-halaman-51.png',
                            'caption': 'Validasi batas atas HTML5 (max="50") menolak angka 51 pada kolom jumlah halaman rusak',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Saya menguji dua skenario kegagalan validasi bawaan browser: pertama memasukkan dinda.example.org pada input type="email", lalu memasukkan angka 51 pada input type="number" dengan batas min="1" dan max="50". '
                                'Pada kedua percobaan tersebut browser menahan pengiriman formulir dan menampilkan pesan peringatan langsung pada kontrol yang bermasalah.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 2/bukti/07-konfirmasi-get.png',
                            'caption': 'Halaman konfirmasi.html menampilkan seluruh parameter GET yang dikirim termasuk kode buku B-104',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Setelah email diperbaiki menjadi dinda@example.org dan jumlah halaman diubah menjadi 4, formulir berhasil terkirim ke konfirmasi.html dengan metode GET. '
                                'Skrip konfirmasi.js membaca parameter URL lewat URLSearchParams sehingga nama, email, kode B-104, jenis kerusakan, tingkat kerusakan, jumlah halaman, serta catatan tampil sesuai data yang diisi.'
                            ),
                        },
                        {
                            'type': 'code',
                            'title': 'Cuplikan pembacaan parameter GET (WEEK 2/konfirmasi.js)',
                            'code': read_text('WEEK 2/konfirmasi.js'),
                        },
                    ],
                },
            ],
        ),
        # ---------------- MODUL 05 ----------------
        (
            5,
            '05',
            'JavaScript dan jQuery',
            [
                {
                    'heading': 'A. Soal 1 — Kasir Penitipan Helm',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Pada soal pertama, saya membangun halaman Kasir Penitipan Helm menggunakan JavaScript dan manipulasi DOM di WEEK 5/kasir.html serta WEEK 5/kasir.js. '
                                'Data transaksi disimpan dalam array objek transaksiList. Saya memisahkan fungsi hitungTarif(durasiJam, jenisRak) yang murni menghitung biaya dari fungsi perbaruiTampilan() yang memperbarui isi tabel dan total tagihan.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 5/bukti/01-kasir-tarif.png',
                            'caption': 'Pengujian tarif durasi 2 jam (Rp3.000), 3 jam (Rp4.500), dan rak besar 3 jam (Rp6.500) dengan total Rp14.000',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Dari uji coba tiga tiket di atas terlihat rumus tarif berjalan tepat: HLM-01 selama 2 jam dikenai Rp3.000, HLM-02 selama 3 jam menjadi Rp4.500 (+Rp1.500 jam tambahan), '
                                'dan HLM-03 selama 3 jam dengan Rak Besar menjadi Rp6.500 (+Rp2.000). Total seluruh tagihan otomatis terhitung Rp14.000.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 5/bukti/02-kasir-ganda.png',
                            'caption': 'Validasi menolak kode tiket ganda hlm-01 karena HLM-01 sudah tercatat di daftar',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 5/bukti/03-kasir-pecahan.png',
                            'caption': 'Validasi menolak durasi pecahan 2,5 jam menggunakan pemeriksaan Number.isInteger',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Saat saya mencoba memasukkan kembali kode hlm-01 (huruf kecil), penyeragaman lewat trim().toUpperCase() mendeteksi bahwa kode HLM-01 sudah ada sehingga transaksi ditolak. '
                                'Begitu pula ketika durasi 2.5 dimasukkan, pemeriksaan Number.isInteger menolaknya sebelum fungsi hitungTarif dipanggil.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 5/bukti/04-kasir-hapus.png',
                            'caption': 'Total tagihan langsung berubah menjadi Rp9.500 tanpa reload setelah HLM-02 dihapus',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 5/bukti/05-kasir-kosong.png',
                            'caption': 'Pesan daftar kosong muncul kembali dan total kembali ke Rp0 setelah semua transaksi dihapus',
                        },
                        {
                            'type': 'code',
                            'title': 'Fungsi perhitungan tarif & pembaruan DOM (WEEK 5/kasir.js)',
                            'code': read_text('WEEK 5/kasir.js', 75),
                        },
                    ],
                },
                {
                    'heading': 'B. Soal 2 — Arsip Pengumuman Perpustakaan',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Pada soal kedua, saya menyiapkan berkas WEEK 5/pengumuman.json berisi enam pengumuman perpustakaan (kategori Layanan, Koleksi, dan Kegiatan) lalu menampilkannya di WEEK 5/arsip.html dan WEEK 5/arsip.js. '
                                'Pengambilan data memakai Fetch API dengan async/await di dalam satu fungsi muatPengumuman() yang dipakai baik untuk pemuatan awal maupun saat tombol Coba Lagi diklik.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 5/bukti/06-arsip-filter-kosong.png',
                            'caption': 'Filter kategori Beasiswa menampilkan jumlah hasil 0 dan pesan bahwa kategori belum memiliki pengumuman',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 5/bukti/07-arsip-panel1.png',
                            'caption': 'Panel pengumuman pertama pada kategori Layanan terbuka menggunakan efek slide jQuery',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 5/bukti/08-arsip-panel2.png',
                            'caption': 'Saat panel kedua dibuka, panel pertama otomatis menutup sehingga hanya satu isi pengumuman yang terbuka',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Karena kartu pengumuman dibuat dinamis setelah Fetch selesai, event klik saya pasang memakai delegated event jQuery pada kontainer #daftar-arsip. '
                                'Ketika judul pengumuman lain diklik, panel lain yang masih terbuka ditutup dengan slideUp(200) sementara panel terpilih dibuka memakai slideToggle(200).'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 5/bukti/09-arsip-gagal-404.png',
                            'caption': 'Kondisi gagal ketika berkas JSON mengembalikan HTTP 404 menampilkan pesan kesalahan dan tombol Coba Lagi',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 5/bukti/10-arsip-coba-lagi.png',
                            'caption': 'Setelah berkas tersedia kembali dan Coba Lagi diklik, keenam kartu pengumuman berhasil dimuat ulang tanpa duplikasi',
                        },
                        {
                            'type': 'code',
                            'title': 'Fetch async/await & event delegation jQuery (WEEK 5/arsip.js)',
                            'code': read_text('WEEK 5/arsip.js'),
                        },
                    ],
                },
            ],
        ),
        # ---------------- MODUL 06 ----------------
        (
            6,
            '06',
            'React Dasar',
            [
                {
                    'heading': 'A. Soal 1 — Papan Skor Kuis Kelas',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Aplikasi Papan Skor Kuis Kelas saya bangun dengan React dan Vite di folder WEEK 6/kuis/. '
                                'Empat tim awal (Tim Merapi, Tim Slamet, Tim Sindoro, dan Tim Prau) disimpan di state teams pada komponen induk App.jsx. '
                                'Tampilan dipisah ke komponen fungsional LeaderSummary.jsx dan TeamRow.jsx yang menerima data dan callback aksi lewat props, lalu dirender dengan map() memakai team.id sebagai key.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 6/bukti/01-kuis-batas-nol.png',
                            'caption': 'Menekan -5 pada skor 0 tetap ditahan di nol dan ringkasan menampilkan "Kuis belum berjalan"',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 6/bukti/02-kuis-pergantian-posisi.png',
                            'caption': 'Tim Prau naik dari urutan terbawah ke peringkat #1 setelah mendapat +10 poin',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 6/bukti/03-kuis-seri.png',
                            'caption': 'Saat skor tertinggi seri (10 poin), ringkasan menampilkan semua tim pemimpin (Tim Merapi dan Tim Prau)',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 6/bukti/04-kuis-reset.png',
                            'caption': 'Tombol Reset Semua mengembalikan skor seluruh tim ke nol dan status kembali "Kuis belum berjalan"',
                        },
                        {
                            'type': 'h2',
                            'text': 'Penjelasan Alur Pembaruan Ringkasan dari Tombol Baris Tim',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'State daftar tim disimpan di komponen induk App.jsx (pola lifting state up). Komponen App mengirimkan fungsi handleAdjustScore(teamId, delta) ke setiap TeamRow melalui prop onAdjustScore. '
                                'Saat tombol +10 atau -5 pada salah satu baris diklik, TeamRow memanggil onAdjustScore(team.id, delta). '
                                'Di dalam App, setTeams membuat salinan array baru dengan map() sehingga hanya skor tim yang cocok saja yang berubah (dibatasi Math.max(0, team.score + delta)). '
                                'Perubahan state ini memicu render ulang App, yang sekaligus meneruskan array teams terbaru ke LeaderSummary agar nama pemimpin dan kondisi seri langsung terbarui.'
                            ),
                        },
                        {
                            'type': 'code',
                            'title': 'Komponen induk Papan Skor (WEEK 6/kuis/App.jsx)',
                            'code': read_text('WEEK 6/kuis/App.jsx'),
                        },
                    ],
                },
                {
                    'heading': 'B. Soal 2 — Pelacak Bacaan Klub Buku',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Pada soal kedua (WEEK 6/buku/), saya memisahkan antarmuka menjadi komponen BookForm.jsx, BookCard.jsx, dan ReadingSummary.jsx dengan tiga buku lokal awal. '
                                'Input judul dan jumlah halaman di BookForm dibuat sebagai controlled input sehingga validasi bisa langsung memeriksa string hasil trim() dan memastikan jumlah halaman berupa bilangan bulat positif.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 6/bukti/05-buku-tolak-nol.png',
                            'caption': 'Formulir menolak penambahan buku dengan jumlah halaman nol dan menampilkan pesan validasi',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 6/bukti/06-buku-tambah-25.png',
                            'caption': 'Penambahan buku "Catatan Hujan" 25 halaman berhasil dengan kemajuan awal 0 / 25 halaman',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 6/bukti/07-buku-20-halaman.png',
                            'caption': 'Dua kali klik +10 Halaman menaikkan kemajuan bacaan menjadi 20 / 25 halaman (80%)',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 6/bukti/08-buku-tepat-25.png',
                            'caption': 'Klik ketiga berhenti tepat di 25 / 25 halaman (Selesai) dan ringkasan selesai langsung berubah menjadi 2 dari 4 buku',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 6/bukti/09-buku-filter-selesai.png',
                            'caption': 'Filter Selesai menampilkan buku "Catatan Hujan" bersama buku lain yang sudah tamat',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Penambahan kemajuan dibatasi dengan Math.min(book.totalPages, book.readPages + 10) sehingga klik ketiga pada buku 25 halaman berhenti tepat di 25, bukan 30. '
                                'Karena ReadingSummary selalu menghitung dari seluruh array books (bukan hasil filter), jumlah buku selesai langsung berubah menjadi 2 dari 4 begitu halaman terakhir tercapai.'
                            ),
                        },
                        {
                            'type': 'code',
                            'title': 'Pengelolaan daftar buku & filter (WEEK 6/buku/App.jsx)',
                            'code': read_text('WEEK 6/buku/App.jsx'),
                        },
                    ],
                },
            ],
        ),
        # ---------------- MODUL 07 ----------------
        (
            7,
            '07',
            'AJAX dan Konsumsi API',
            [
                {
                    'heading': 'A. Soal 1 — Papan Jadwal Bus Kampus (Fetch API)',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Untuk Modul 07 Soal 1 (WEEK 7/bus/App.jsx), saya menyiapkan endpoint mock lokal GET /routes (tiga jalur) dan GET /departures?routeId=<id> di mock-api.mjs yang terintegrasi dengan dev server Vite. '
                                'Dua jalur memiliki daftar keberangkatan berbeda, sedangkan jalur ketiga (Jalur Lingkar Malam) sengaja dibuat kosong untuk menguji tampilan empty state.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 7/bukti/01-bus-berisi.png',
                            'caption': 'Jalur Utara berhasil dimuat tanpa reload dengan daftar empat keberangkatan',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 7/bukti/02-bus-kosong.png',
                            'caption': 'Memilih Jalur Lingkar Malam menampilkan pesan bahwa belum ada jadwal keberangkatan',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 7/bukti/03-bus-gagal-500.png',
                            'caption': 'Simulasi HTTP 500 ditangkap lewat pemeriksaan res.ok dan memunculkan tombol Coba Lagi',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 7/bukti/04-bus-pulih.png',
                            'caption': 'Setelah layanan dipulihkan dan Coba Lagi diklik, jadwal Jalur Selatan tampil kembali',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 7/bukti/05-bus-pindah-jalur.png',
                            'caption': 'Uji perpindahan jalur saat permintaan lama masih lambat: hanya jadwal Jalur Selatan yang dipertahankan',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Untuk mencegah race condition saat pengguna berpindah jalur sebelum respons lama selesai, setiap pemanggilan loadDepartures membatalkan permintaan sebelumnya memakai AbortController sekaligus memeriksa nomor urut permintaan (requestSeqRef). '
                                'Pada uji di atas, permintaan lambat (1,4 detik) ke Jalur Utara langsung ditinggalkan saat pengguna pindah ke Jalur Selatan, sehingga setelah 1,6 detik jadwal yang tampil tetap milik Jalur Selatan.'
                            ),
                        },
                        {
                            'type': 'code',
                            'title': 'Fetch API dengan AbortController & pencegahan race condition (WEEK 7/bus/App.jsx)',
                            'code': read_text('WEEK 7/bus/App.jsx', 88),
                        },
                    ],
                },
                {
                    'heading': 'B. Soal 2 — Buku Tamu Pameran (Axios)',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Pada soal kedua (WEEK 7/tamu/App.jsx), saya memakai Axios untuk GET /visits dan POST /visits dengan dua tamu awal di server mock. '
                                'Sebelum POST dikirim, nama dibersihkan dengan trim() dan format email diperiksa terlebih dahulu di sisi klien.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 7/bukti/06-tamu-validasi.png',
                            'caption': 'Input nama berisi spasi saja dan email tidak valid ditolak sebelum permintaan POST dikirim',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 7/bukti/07-tamu-loading-disabled.png',
                            'caption': 'Saat POST berlangsung, status pengiriman tampil dan tombol Kirim dinonaktifkan untuk mencegah klik ganda',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 7/bukti/08-tamu-gagal-500.png',
                            'caption': 'Ketika POST mengembalikan HTTP 500, pesan galat muncul sementara nama dan email tetap dipertahankan di form',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 7/bukti/09-tamu-pulih.png',
                            'caption': 'Pengiriman ulang setelah server pulih menambahkan tepat satu entri baru (Citra Lestari) dan mengosongkan form',
                        },
                        {
                            'type': 'code',
                            'title': 'Penanganan POST Axios, proteksi klik ganda & pertahankan input saat 500 (WEEK 7/tamu/App.jsx)',
                            'code': read_text('WEEK 7/tamu/App.jsx', 85),
                        },
                    ],
                },
            ],
        ),
        # ---------------- MODUL 08 ----------------
        (
            8,
            '08',
            'Coding on the Spot 1 (COTS 1)',
            [
                {
                    'heading': 'A. Soal 1 — Pemilih Jadwal Relawan Festival',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Aplikasi Pemilih Jadwal Relawan Festival (WEEK 8/relawan/) memuat delapan jadwal giliran dari endpoint mock GET /shifts. '
                                'Di dalam data contoh terdapat dua jadwal pada jam yang sama (08:00–10:00) dan satu jadwal penuh (0 slot) agar seluruh aturan validasi bisa diuji nyata. '
                                'Kartu jadwal dipisahkan ke komponen ShiftCard.jsx yang menerima prop shift, isSelected, dan onToggle.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 8/bukti/01-relawan-filter.png',
                            'caption': 'Filter area Auditorium menyaring daftar jadwal secara langsung berdasarkan state filter',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 8/bukti/02-relawan-penuh.png',
                            'caption': 'Memilih jadwal dengan slots bernilai 0 ditolak dengan pesan pemberitahuan yang jelas',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 8/bukti/03-relawan-bentrok.png',
                            'caption': 'Memilih dua jadwal pada jam yang sama (08:00-10:00) ditolak karena bentrok waktu',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 8/bukti/04-relawan-batas-2.png',
                            'caption': 'Percobaan memilih jadwal ketiga ditolak karena batas maksimal adalah dua jadwal per relawan',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 8/bukti/05-relawan-1280.png',
                            'caption': 'Tampilan responsif Pemilih Jadwal Relawan pada lebar layar 1280 piksel (desktop)',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 8/bukti/06-relawan-768.png',
                            'caption': 'Tampilan responsif Pemilih Jadwal Relawan pada lebar layar 768 piksel (tablet)',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 8/bukti/07-relawan-360.png',
                            'caption': 'Tampilan responsif Pemilih Jadwal Relawan pada lebar layar 360 piksel (ponsel, tanpa scroll horizontal)',
                        },
                        {
                            'type': 'h2',
                            'text': 'Penjelasan Individu Pengelolaan State Pilihan Jadwal',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Pilihan relawan disimpan secara ringkas sebagai array ID di state selectedIds pada App.jsx, sedangkan daftar objek jadwal terpilih (selectedShifts) diturunkan langsung dari array shifts. '
                                'Setiap kali pengguna menekan tombol di ShiftCard, handler handleToggleShift memeriksa secara berurutan: apakah ID sudah dipilih (jika ya, dihapus dari array), apakah shift.slots === 0, apakah ada item pada selectedShifts dengan nilai time yang sama, dan apakah selectedIds.length >= 2. '
                                'Jika seluruh pemeriksaan lolos, ID baru ditambahkan secara immutable ([...prev, shift.id]), lalu kartu dan panel ringkasan ikut terbarui bersamaan.'
                            ),
                        },
                        {
                            'type': 'code',
                            'title': 'Pengelolaan state pilihan jadwal (WEEK 8/relawan/App.jsx)',
                            'code': read_text('WEEK 8/relawan/App.jsx', 78),
                        },
                    ],
                },
                {
                    'heading': 'B. Soal 2 — Simulasi Belanja Koperasi',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Pada soal kedua (WEEK 8/koperasi/), saya membangun katalog sembilan barang dari endpoint mock GET /products dengan memisahkan komponen CategoryFilter.jsx, ProductList.jsx, dan CartSummary.jsx. '
                                'Seluruh perubahan jumlah barang, validasi stok, serta perhitungan subtotal dan total belanja dikelola terpusat di App.jsx agar isi keranjang tetap utuh meskipun kategori aktif diubah.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 8/bukti/08-koperasi-gagal.png',
                            'caption': 'Penanganan gagal saat API /products mengembalikan HTTP 500 lengkap dengan tombol Coba Lagi',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 8/bukti/09-koperasi-batas-stok.png',
                            'caption': 'Penambahan barang melebihi stok (Stabilo Pastel Set maks. 3 unit) ditahan dengan pesan peringatan',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 8/bukti/10-koperasi-lintas-kategori.png',
                            'caption': 'Isi keranjang dari kategori Alat Tulis tetap tersimpan saat berpindah ke Minuman, dengan subtotal dan total otomatis',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 8/bukti/11-koperasi-1280.png',
                            'caption': 'Tampilan Simulasi Belanja Koperasi pada lebar layar 1280 piksel',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 8/bukti/12-koperasi-768.png',
                            'caption': 'Tampilan Simulasi Belanja Koperasi pada lebar layar 768 piksel',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 8/bukti/13-koperasi-360.png',
                            'caption': 'Tampilan Simulasi Belanja Koperasi pada lebar layar 360 piksel (tanpa overflow horizontal)',
                        },
                        {
                            'type': 'h2',
                            'text': 'Penjelasan Individu Aliran Perubahan Jumlah Antar Komponen',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'State keranjang disimpan sebagai objek pasangan { [productId]: qty } di App.jsx. Objek cart dan callback handleUpdateQty(product, delta) diteruskan melalui props ke ProductList maupun CartSummary. '
                                'Ketika pengguna menekan tombol + atau − di salah satu komponen, callback memanggil setCart: jika jumlah baru melebihi product.stock maka pembaruan dibatalkan dan pesan peringatan ditampilkan; jika jumlah turun sampai 0 maka key produk dihapus dari objek cart sehingga otomatis hilang dari CartSummary. '
                                'Setiap kali cart berubah, CartSummary menghitung ulang subtotal tiap barang dan total belanja dari seluruh array products lintas kategori.'
                            ),
                        },
                        {
                            'type': 'code',
                            'title': 'Aliran state keranjang lintas kategori (WEEK 8/koperasi/App.jsx)',
                            'code': read_text('WEEK 8/koperasi/App.jsx', 72),
                        },
                    ],
                },
            ],
        ),
        # ---------------- MODUL 09 ----------------
        (
            9,
            '09',
            'NestJS Dasar dan Struktur MVC',
            [
                {
                    'heading': 'A. Soal 1 — Antrean Servis Sepeda',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Pada soal pertama, saya membangun modul NestJS Antrean Servis Sepeda di WEEK 9/tickets/ yang terbagi jelas menjadi ticket.entity.ts, create-ticket.dto.ts, update-ticket-status.dto.ts, tickets.service.ts, tickets.controller.ts, dan tickets.module.ts. '
                                'TicketsController menerima TicketsService lewat dependency injection, sementara data tiket disimpan di array memori dengan id UUID, waktu createdAt, dan status awal menunggu.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 9/bukti/01-antrean-tiket.png',
                            'caption': 'Hasil pengujian lengkap POST, GET urut paling lama, penolakan transisi 409, dua PATCH sah, DELETE 204, dan GET 404',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Saat diuji langsung terhadap server NestJS, pembuatan dua tiket menghasilkan status 201 dengan status awal menunggu dan GET /tickets mengurutkannya mulai dari tiket paling lama. '
                                'Percobaan melompat langsung dari menunggu ke selesai ditolak dengan 409 Conflict. Perubahan berurutan menunggu -> dikerjakan -> selesai berhasil dengan 200 OK. '
                                'Penghapusan mengembalikan 204 No Content dengan body 0 byte, dan pembacaan ulang id yang sudah dihapus mengembalikan 404 Not Found.'
                            ),
                        },
                        {
                            'type': 'code',
                            'title': 'Logika antrean dan validasi transisi status (WEEK 9/tickets/tickets.service.ts)',
                            'code': read_text('WEEK 9/tickets/tickets.service.ts'),
                        },
                    ],
                },
                {
                    'heading': 'B. Soal 2 — Reservasi Ruang Diskusi (Lintas Port, CORS & Exception Filter)',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Pada soal kedua, saya membuat API NestJS di WEEK 9/reservations/ (berjalan di port 3002) serta formulir HTML sederhana di WEEK 9/form-reservasi.html yang dilayani terpisah oleh Vite di port 5173. '
                                'Pada src/main.ts saya mengaktifkan CORS untuk origin http://127.0.0.1:5173 dan memasang HttpExceptionFilter global (src/common/filters/http-exception.filter.ts) agar setiap respons galat 400, 404, maupun 409 memakai struktur seragam berisi statusCode, path, dan message.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 9/bukti/02-form-reservasi-lintas-port.png',
                            'caption': 'Pengujian lintas port (:5173 -> :3002) di Chrome menampilkan balasan 400, 201 bersebelahan, 409 konflik, 201 ruang R2, dan 404',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 9/bukti/03-reservasi-api.png',
                            'caption': 'Log lengkap respons API NestJS untuk seluruh skenario uji Modul 09 Soal 2',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Pengecekan bentrok memakai kondisi startMs < existingEnd && endMs > existingStart pada ruang yang sama. '
                                'Dengan syarat tersebut, dua slot bersebelahan di R1 (09:00–10:00 dan 10:00–11:00) sama-sama diterima (201), sedangkan slot 09:30–10:30 di R1 ditolak (409) namun diterima di ruang R2 (201). '
                                'Waktu terbalik menghasilkan 400 dan pencarian id yang belum terdaftar menghasilkan 404 dengan format JSON yang langsung tampil pada formulir.'
                            ),
                        },
                        {
                            'type': 'code',
                            'title': 'Exception filter penyeragaman respons galat (src/common/filters/http-exception.filter.ts)',
                            'code': read_text('src/common/filters/http-exception.filter.ts'),
                        },
                    ],
                },
            ],
        ),
        # ---------------- MODUL 10 ----------------
        (
            10,
            '10',
            'REST API, PostgreSQL, dan Prisma',
            [
                {
                    'heading': 'A. Skema Prisma dan Migrasi Awal',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Pada Modul 10, penyimpanan dipindahkan ke basis data PostgreSQL lokal menggunakan Prisma ORM. '
                                'Saya mendefinisikan enum EquipmentCategory (audio, video, lighting), model Equipment (id UUID, code unik, stock default 0), serta relasi satu-ke-banyak antara Workshop dan Registration dengan keunikan gabungan @@unique([workshopId, participantEmail]).'
                            ),
                        },
                        {
                            'type': 'code',
                            'title': 'Cuplikan model Modul 10 pada prisma/schema.prisma',
                            'code': read_text('prisma/schema.prisma', 48),
                        },
                        {
                            'type': 'code',
                            'title': 'Migrasi SQL awal yang diterapkan ke PostgreSQL',
                            'code': find_migration_sql('_init'),
                        },
                    ],
                },
                {
                    'heading': 'B. Soal 1 — Inventaris Peralatan Studio',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Endpoint POST /equipment dan GET /equipment di WEEK 10/equipment/ menginjeksikan PrismaService ke EquipmentService. '
                                'DTO memvalidasi stock agar selalu bilangan bulat tidak negatif (@IsInt() dan @Min(0)), sedangkan kode ganda dari Prisma P2002 diterjemahkan menjadi 409 Conflict.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 10/bukti/01-equipment-create-validasi.png',
                            'caption': 'Pembuatan tiga peralatan (stock default 0 pada AUD-001), penolakan kode ganda 409, serta penolakan stock -2 dan 1,5 (400)',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 10/bukti/02-equipment-restart-persistensi.png',
                            'caption': 'Verifikasi setelah server NestJS dimulai ulang (PID 12088 -> 43576): data tetap terbaca lewat GET, filter category=audio, dan query PostgreSQL',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 10/bukti/03-prisma-studio.png',
                            'caption': 'Verifikasi isi tabel Equipment secara visual melalui Prisma Studio pada port 5555',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Untuk membuktikan persistensi data, proses server NestJS pertama (PID 12088) dihentikan lalu dinyalakan ulang menjadi proses baru (PID 43576). '
                                'Seluruh tiga barang dengan UUID yang sama tetap muncul lewat GET /equipment, filter category=audio dijalankan langsung di level basis data melalui klausa where Prisma, dan isi tabel terkonfirmasi baik lewat query SQL langsung maupun Prisma Studio.'
                            ),
                        },
                        {
                            'type': 'code',
                            'title': 'EquipmentService dengan injeksi PrismaService (WEEK 10/equipment/equipment.service.ts)',
                            'code': read_text('WEEK 10/equipment/equipment.service.ts'),
                        },
                    ],
                },
                {
                    'heading': 'C. Soal 2 — Pendaftaran Lokakarya',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Satu data contoh Workshop diisi lewat skrip prisma/seed.ts. Endpoint di WEEK 10/workshops/ menyediakan pendaftaran peserta, pembaruan kehadiran parsial (PATCH), dan penghapusan pendaftaran (DELETE 204). '
                                'Setiap operasi PATCH dan DELETE yang menyasar id tidak ada menangkap galat Prisma P2025 lalu mengembalikan 404 Not Found.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 10/bukti/04-workshop-registrasi.png',
                            'caption': 'Bukti pendaftaran 201, penolakan ganda 409, lokakarya 404, pemeriksaan DB sebelum/sesudah PATCH & DELETE, serta P2025 -> 404',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Pemeriksaan langsung ke tabel Registration di PostgreSQL memperlihatkan bahwa sebelum PATCH status kehadiran bernilai pending, dan setelah PATCH hanya kolom attendance yang berubah menjadi hadir sedangkan participantEmail dan workshopId tetap terjaga. '
                                'Sesudah DELETE mengembalikan 204, query SELECT mengembalikan array kosong dan percobaan PATCH/DELETE berikutnya mengembalikan 404.'
                            ),
                        },
                        {
                            'type': 'code',
                            'title': 'WorkshopsService dengan penerjemahan P2002 dan P2025 (WEEK 10/workshops/workshops.service.ts)',
                            'code': read_text('WEEK 10/workshops/workshops.service.ts'),
                        },
                    ],
                },
            ],
        ),
        # ---------------- MODUL 11 ----------------
        (
            11,
            '11',
            'JWT Auth dan Keamanan Dasar',
            [
                {
                    'heading': 'A. Soal 1 — Akun Portal Mentor',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Pada soal pertama, saya membuat modul autentikasi di WEEK 11/auth/ yang menyimpan akun mentor ke tabel MentorAccount pada PostgreSQL. '
                                'Saat registrasi, RegisterDto memeriksa format email dan panjang kata sandi minimal 8 karakter, lalu AuthService meng-hash kata sandi memakai bcrypt (cost factor 10) sebelum disimpan. '
                                'Kunci JWT_SECRET dibaca dari environment backend (.env) melalui ConfigService dengan validasi fail-fast di src/config/validate-env.ts sehingga server menolak berjalan jika secret kosong.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 11/bukti/01-auth-mentor.png',
                            'caption': 'Uji POST /auth/register, isi kolom passwordHash bcrypt di PostgreSQL (disamarkan), login 200, duplikat 409, dan kredensial salah 401',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Dari hasil pengujian terlihat registrasi berhasil (201) dan login mengembalikan 200 dengan accessToken (masa berlaku 15 menit / 900 detik, klaim sub berisi id akun) tanpa pernah menyertakan kata sandi maupun hash di respons JSON. '
                                'Isi kolom passwordHash di PostgreSQL diawali $2b$10$ dan lolos verifikasi bcrypt.compare(). Seluruh token, nilai hash, dan secret disamarkan pada bukti. '
                                'Registrasi email yang sama mengembalikan 409 Conflict, sedangkan login dengan kata sandi salah maupun email tidak terdaftar sama-sama mengembalikan 401 dengan pesan identik "Email atau kata sandi salah" agar tidak membocorkan keberadaan akun.'
                            ),
                        },
                        {
                            'type': 'code',
                            'title': 'Implementasi AuthService dengan bcrypt & JwtService (WEEK 11/auth/auth.service.ts)',
                            'code': read_text('WEEK 11/auth/auth.service.ts'),
                        },
                    ],
                },
                {
                    'heading': 'B. Soal 2 — Akses Laporan Perawatan Gedung (Guard, Helmet & Rate Limiting)',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Pada soal kedua (WEEK 11/reports/), saya menyiapkan dua akun uji (mentor-1 dan mentor-2) serta dua laporan perawatan di memori. '
                                'Rute GET /reports/:id dilindungi dengan JwtStrategy dan JwtAuthGuard untuk memverifikasi tanda tangan serta masa berlaku token lalu mengisi req.user.userId dari klaim sub. '
                                'Keamanan tambahan diterapkan menggunakan middleware helmet() pada src/main.ts dan pembatasan permintaan @nestjs/throttler pada ReportsController dengan batas 8 permintaan per 60 detik per alamat IP.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 11/bukti/02-reports-guard-helmet-ratelimit.png',
                            'caption': 'Uji pemilik 200 (header Helmet & RateLimit), akun lain 403, token kedaluwarsa/kosong 401, id hilang 404, dan batas 429 pada permintaan ke-9',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Seluruh skenario otorisasi dan keamanan berjalan tepat: pemilik laporan 1 (mentor-1) menerima 200 OK beserta header keamanan Helmet (x-content-type-options: nosniff, x-frame-options: SAMEORIGIN, dan header x-powered-by dihapus) serta header x-ratelimit-limit: 8. '
                                'Akun mentor-2 ditolak dengan 403 Forbidden karena ownerId tidak cocok, token kedaluwarsa maupun tanpa token ditolak dengan 401 Unauthorized, dan laporan id 99 menghasilkan 404 Not Found. '
                                'Begitu kuota 8 permintaan dalam 60 detik habis, permintaan ke-9 langsung diblokir dengan 429 Too Many Requests dan header retry-after.'
                            ),
                        },
                        {
                            'type': 'code',
                            'title': 'JwtStrategy & ReportsController dengan Guard + Rate Limit (WEEK 11/reports/reports.controller.ts)',
                            'code': read_text('WEEK 11/auth/jwt.strategy.ts') + '\n\n// --- reports.controller.ts ---\n' + read_text('WEEK 11/reports/reports.controller.ts'),
                        },
                    ],
                },
                {
                    'heading': 'C. Implementasi JWT Auth dan Keamanan Dasar pada Project Inventaris Toko',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Selain kedua soal di atas, saya juga menerapkan seluruh tahapan Modul 11 pada project utama Inventaris Toko (WEEK 14/inventaris-web/) berbasis NestJS 12 (ESM), Prisma 6.19.3, PostgreSQL, dan React Vite. '
                                'Pada sisi basis data, model User ditambahkan ke prisma/schema.prisma dengan kolom id UUID, email unik, passwordHash, serta pemetaan tabel @@map("users"), lalu diterapkan melalui migrasi add_user. '
                                'Konfigurasi JWT_SECRET dibaca melalui @nestjs/config dengan fungsi validateEnv yang menerapkan pola fail-fast agar server menolak berjalan jika secret belum diisi di .env.'
                            ),
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Autentikasi dijalankan oleh AuthModule (POST /auth/register dan POST /auth/login) menggunakan hashing bcrypt (cost factor 10) dan JwtService.sign({ sub, email }) bermasa berlaku 1 hari (86.400 detik). '
                                'Seluruh endpoint /categories dan /products diproteksi dengan @UseGuards(JwtAuthGuard) yang memicu JwtStrategy untuk memverifikasi tanda tangan, masa berlaku token, serta memastikan akun masih terdaftar di tabel users. '
                                'Untuk pencatatan request dan keamanan dasar, saya menambahkan LoggerMiddleware (berjalan sebelum Guard), helmet() untuk memasang header keamanan dan menghapus X-Powered-By, CORS allowlist, serta ThrottlerGuard dengan batas 10 permintaan per menit pada POST /auth/login.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 11/bukti/03-inventaris-auth-guard-security.png',
                            'caption': '',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Pada sisi antarmuka React (inventaris-fe/src/), saya menambahkan halaman AuthPage.tsx untuk mode Masuk dan Daftar Akun, helper penyimpanan sesi di auth.ts (localStorage), serta pembaruan api.ts agar menyisipkan header Authorization: Bearer secara otomatis pada request selain /auth/*. '
                                'Saat login memakai kata sandi yang salah, pesan galat "Email atau password salah" langsung muncul pada kotak peringatan merah.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 11/bukti/04-inventaris-login-error.png',
                            'caption': '',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Setelah mendaftar dengan akun baru (ani@example.com), pengguna diarahkan ke halaman Inventaris Toko dengan alamat email dan tombol Logout di bilah atas. '
                                'Seluruh fitur kategori (Alat Tulis, Makanan Ringan, Minuman) dan produk beserta penanda stok menipis berjalan normal dan tetap tersimpan ketika halaman dimuat ulang.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 11/bukti/05-inventaris-dashboard-auth.png',
                            'caption': '',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Sebagai pengujian penanganan sesi tidak valid, nilai inventaris_token di localStorage saya ubah satu karakter lalu halaman dimuat ulang. '
                                'Server membalas 401 Unauthorized, sehingga api.ts otomatis menghapus sesi di localStorage, memicu event auth:unauthorized, dan mengembalikan pengguna ke halaman Masuk dengan pesan "Sesi berakhir, silakan login lagi".'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 11/bukti/06-inventaris-session-expired.png',
                            'caption': '',
                        },
                        {
                            'type': 'code',
                            'title': 'AuthService, JwtStrategy & LoggerMiddleware pada Inventaris Toko (WEEK 14/inventaris-web/inventaris-be/src/)',
                            'code': (
                                read_text('WEEK 14/inventaris-web/inventaris-be/src/auth/auth.service.ts')
                                + '\n\n// --- auth/strategies/jwt.strategy.ts ---\n'
                                + read_text('WEEK 14/inventaris-web/inventaris-be/src/auth/strategies/jwt.strategy.ts')
                                + '\n\n// --- common/middleware/logger.middleware.ts ---\n'
                                + read_text('WEEK 14/inventaris-web/inventaris-be/src/common/middleware/logger.middleware.ts')
                            ),
                        },
                    ],
                },
            ],
        ),
        # ---------------- MODUL 12 ----------------
        (
            12,
            '12',
            'Testing dan Optimisasi Performa',
            [
                {
                    'heading': 'A. Soal 1 — Uji Otomatis Reservasi Konsultasi (Jest & Supertest)',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Untuk Modul 12 Soal 1 (WEEK 12/bookings/), saya membangun endpoint POST /bookings dan GET /bookings/:id di atas tabel Slot (3 slot awal) dan Booking (slotId unik). '
                                'Pengujian dibagi menjadi dua lapisan: unit test service dengan Jest (bookings.service.spec.ts) yang memalsukan PrismaService memakai pola Arrange-Act-Assert, serta tes E2E dengan Supertest (bookings.e2e-spec.ts) terhadap basis data PostgreSQL terpisah (ppweb_prak_test).'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 12/bukti/01-jest-unit-coverage.png',
                            'caption': 'Hasil menjalankan npm test: 5 unit test lulus dengan cakupan 100% Stmts, Branch, Funcs, dan Lines pada bookings.service.ts',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Catatan laporan cakupan cabang (branch coverage): seluruh cabang pada BookingsService mencapai 100%, mencakup percabangan slot tidak ditemukan (!slot -> 404 tanpa memanggil booking.create), '
                                'penangkapan Prisma error P2002 (-> 409 Conflict saat slot sudah dipesan), penerusan galat tak terduga selain P2002 (rethrow), serta percabangan booking tidak ditemukan (!booking -> 404) pada metode findOne.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 12/bukti/02-supertest-e2e.png',
                            'caption': 'Hasil menjalankan npm run test:e2e menggunakan Supertest pada database uji ppweb_prak_test (4 skenario lulus)',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Pada pengujian E2E, aplikasi uji mengaktifkan ValidationPipe dan HttpExceptionFilter yang sama dengan produksi. '
                                'Alur POST 201 lalu GET 200, benturan slot sama (409), validasi email tidak valid (400), serta slot/booking tidak ada (404) seluruhnya lulus, kemudian data uji dibersihkan dan koneksi ditutup rapi pada afterAll.'
                            ),
                        },
                        {
                            'type': 'code',
                            'title': 'Cuplikan Unit Test Jest pola AAA (WEEK 12/bookings/bookings.service.spec.ts)',
                            'code': read_text('WEEK 12/bookings/bookings.service.spec.ts', 62),
                        },
                    ],
                },
                {
                    'heading': 'B. Soal 2 — Optimisasi Riwayat Pengiriman (Pagination & Composite Index)',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Pada soal kedua (WEEK 12/shipments/), saya mengisi tabel Shipment di PostgreSQL dengan 10.000 baris data sintetis berstatus pending, in_transit, dan delivered. '
                                'Endpoint GET /shipments menerapkan filter where, skip (>= 0), dan take (1–100, default 20) langsung di basis data, memakai select agar kolom notes yang panjang tidak ikut ditarik, serta mengurutkan berdasarkan createdAt DESC dengan id DESC sebagai pemecah seri.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 12/bukti/05-shipments-pagination.png',
                            'caption': 'Uji dua halaman berurutan (skip=0 & skip=5, take=5) status in_transit tanpa duplikasi serta validasi batas skip/take',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 12/bukti/03-explain-sebelum-index.png',
                            'caption': 'EXPLAIN (ANALYZE, BUFFERS) sebelum index pada 10.000 baris: Seq Scan + Sort dengan waktu eksekusi 1,708 ms',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 12/bukti/04-explain-sesudah-index.png',
                            'caption': 'EXPLAIN (ANALYZE, BUFFERS) sesudah migrasi composite index: Index Scan tanpa Sort dengan waktu eksekusi 0,113 ms',
                        },
                        {
                            'type': 'h2',
                            'text': 'Perbandingan Query Plan & Analisis Pilihan Planner PostgreSQL',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'SQL aktual diambil langsung dari log kueri Prisma, lalu diukur memakai EXPLAIN (ANALYZE, BUFFERS) pada data dan parameter yang sama persis (["in_transit", 20, 0]). '
                                'Sebelum index dibuat, PostgreSQL melakukan Seq Scan pada seluruh 10.000 baris (menyisihkan 6.666 baris, membaca 176 shared buffer) dilanjutkan tahap top-N heapsort dengan waktu eksekusi 1,708 ms. '
                                'Sesudah migrasi composite index (status, "createdAt" DESC, id DESC) diterapkan, planner berpindah ke Index Scan menggunakan "Shipment_status_createdAt_id_idx" tanpa tahap Sort terpisah, hanya membaca 7 buffer, dengan waktu eksekusi turun drastis menjadi 0,113 ms (sekitar 15 kali lebih cepat).'
                            ),
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Perlu dipahami pula mengapa pada kondisi tertentu planner PostgreSQL bisa tetap memilih Sequential Scan meskipun index sudah ada: hal itu terjadi apabila jumlah baris tabel sangat kecil (membaca beberapa halaman tabel langsung lebih murah dibanding menelusuri B-Tree lalu melompat ke heap), '
                                'apabila selektivitas filter rendah (misalnya hampir semua baris cocok dengan syarat WHERE sehingga akses acak heap lebih mahal), atau bila statistik tabel belum diperbarui (ANALYZE belum berjalan).'
                            ),
                        },
                        {
                            'type': 'code',
                            'title': 'Migrasi Composite Index & ShipmentsService',
                            'code': find_migration_sql('add_shipment_index') + '\n\n// --- WEEK 12/shipments/shipments.service.ts ---\n' + read_text('WEEK 12/shipments/shipments.service.ts'),
                        },
                    ],
                },
            ],
        ),
        # ---------------- MODUL 13 ----------------
        (
            13,
            '13',
            'Integrasi AI Berbasis API',
            [
                {
                    'heading': 'A. Soal 1 — Klasifikasi Pesan Pusat Bantuan',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Pada soal pertama, saya membuat endpoint POST /ai/classify-request di NestJS (WEEK 13/ai/) yang menerima pesan pusat bantuan berbahasa Indonesia dan mengembalikan objek JSON berisi category, urgency, dan summary. '
                                'Endpoint ini dilindungi dengan JwtAuthGuard menggunakan token uji lokal, sedangkan ClassifyRequestDto memvalidasi panjang message antara 3 sampai 500 karakter setelah trim(). '
                                'Pada AiService, kunci GROQ_API_KEY dan model dibaca dari environment backend (.env) agar tidak pernah terekspos ke klien. Untuk pengujian deterministik lokal dipakai AI_MODE=mock.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 13/bukti/01-ai-klasifikasi.png',
                            'caption': '',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Hasil pengujian menunjukkan seluruh status dan aturan normalisasi berjalan sesuai ketentuan: pesan akun portal mengembalikan 200 OK dengan kategori akun dan urgensi tinggi. '
                                'Ketika mock mengembalikan kategori dan urgensi di luar daftar baku, service menormalkannya menjadi lainnya dan normal. '
                                'Saat ringkasan kosong, service otomatis mengambil potongan pesan awal hingga 160 karakter. '
                                'Pesan terlalu pendek ("  ok  ") ditolak dengan 400, permintaan tanpa token ditolak dengan 401, serta respons JSON rusak, array non-objek, maupun kegagalan provider semuanya dipetakan ke 502 Bad Gateway. Seluruh token dan kredensial disamarkan pada bukti.'
                            ),
                        },
                        {
                            'type': 'code',
                            'title': 'Implementasi klasifikasi, pemanggilan Groq, dan normalisasi (WEEK 13/ai/ai.service.ts)',
                            'code': read_text('WEEK 13/ai/ai.service.ts', 92),
                        },
                    ],
                },
                {
                    'heading': 'B. Soal 2 — Penyusun Draf Pengumuman',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Pada soal kedua, saya membuat aplikasi React di WEEK 13/draf/ yang terhubung ke endpoint mock lokal POST /ai/draft-announcement dan POST /announcements. '
                                'Saat pengguna menuliskan brief lalu menekan Buat Draf, indikator proses muncul dan tombol Buat Draf dinonaktifkan selama permintaan berjalan.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 13/bukti/02-draf-memproses.png',
                            'caption': '',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Setelah respons diterima, judul dan isi draf masuk ke kolom editor yang masih bisa diubah sementara daftar pengumuman tersimpan tetap kosong (0 tersimpan). '
                                'Pengguna dapat membuang draf memakai tombol Buang Draf tanpa menciptakan entri baru.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 13/bukti/03-draf-terisi.png',
                            'caption': '',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 13/bukti/04-draf-dibuang.png',
                            'caption': '',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Selanjutnya saya menyusun ulang draf dari brief yang sama, mengedit judulnya menjadi lebih spesifik ("Penutupan Sementara Perpustakaan Jumat Pukul 14.00"), lalu menekan Simpan Pengumuman. '
                                'Daftar pengumuman langsung menampilkan data balasan dari POST /announcements lengkap dengan ID #1.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 13/bukti/05-draf-diedit.png',
                            'caption': '',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 13/bukti/06-draf-tersimpan.png',
                            'caption': '',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Untuk menguji kondisi gagal, saya mengaktifkan simulasi HTTP 502 saat meminta draf baru. Pesan galat muncul sementara isi brief tetap dipertahankan, lalu saya tetap dapat menuliskan judul dan isi pengumuman secara manual hingga tersimpan menjadi entri kedua pada daftar.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 13/bukti/07-draf-gagal-manual.png',
                            'caption': '',
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 13/bukti/08-draf-hasil-akhir.png',
                            'caption': '',
                        },
                        {
                            'type': 'code',
                            'title': 'Alur penyusunan draf, buang draf, edit & fallback manual (WEEK 13/draf/App.jsx)',
                            'code': read_text('WEEK 13/draf/App.jsx', 95),
                        },
                    ],
                },
            ],
        ),
        # ---------------- MODUL 14 ----------------
        (
            14,
            '14',
            'Deployment Aplikasi Web (Inventaris Toko)',
            [
                {
                    'heading': 'A. Arsitektur Deployment Online (Vercel + Prisma Postgres)',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Pada Modul 14, aplikasi Inventaris Toko dari Modul 11 (WEEK 14/inventaris-web/) saya deploy secara online ke internet menggunakan platform Vercel untuk layanan frontend dan backend, serta Prisma Postgres pada Vercel Marketplace sebagai basis data PostgreSQL cloud. '
                                'Aplikasi dipisah menjadi dua project produksi: inventaris-toko (React + Vite) yang disajikan melalui CDN HTTPS Vercel pada https://inventaris-toko-aiko-119f.vercel.app (alias https://inventaris-toko-beta.vercel.app), dan inventaris-toko-api (NestJS 12 + Prisma 6) yang berjalan pada Vercel Functions (Node.js 24.x, Fluid Compute) di https://inventaris-toko-api-aiko-119f.vercel.app (alias https://inventaris-toko-api.vercel.app).'
                            ),
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Sebelum deploy, seluruh konfigurasi rahasia dan alamat lingkungan dipisahkan dari kode sumber menggunakan Environment Variables di Vercel: DATABASE_URL (koneksi langsung untuk migrasi), DATABASE_URL_POOLED (koneksi ter-pool untuk trafik runtime fungsi serverless), JWT_SECRET terenkripsi acak 48-byte, JWT_EXPIRES_IN=1d, serta CORS_ORIGIN yang membatasi akses hanya untuk origin frontend produksi. '
                                'Pada sisi frontend, VITE_API_URL diarahkan ke https://inventaris-toko-api-aiko-119f.vercel.app dan file inventaris-fe/vercel.json mengatur rewrite SPA ke /index.html. '
                                'Pada prisma/schema.prisma ditambahkan binaryTargets = ["native", "rhel-openssl-3.0.x"] agar mesin Prisma berjalan di lingkungan Linux Vercel, sedangkan perintah instalasi menjalankan npm install && npx prisma migrate deploy sehingga kedua migrasi (init dan add_user) diterapkan otomatis ke database cloud.'
                            ),
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Saat uji runtime awal di Vercel, sempat muncul kendala ERR_REQUIRE_ESM karena paket @nestjs/throttler masih berformat CommonJS sementara seluruh paket @nestjs/* versi 12 sudah berformat ESM penuh. '
                                'Masalah tersebut saya selesaikan dengan membuat guard pembatas permintaan murni ESM (RateLimitGuard pada src/common/guards/rate-limit.guard.ts) yang mempertahankan batas 10 permintaan per menit pada POST /auth/login beserta header X-RateLimit-Limit, X-RateLimit-Remaining, dan Retry-After saat 429, serta menyesuaikan pemanggilan helmet pada src/main.ts agar lolos kompilasi bundler TypeScript Vercel.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 14/bukti/01-vercel-online-login.png',
                            'caption': '',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Pengujian langsung ke URL publik HTTPS menunjukkan frontend merespons HTTP 200 melalui CDN Vercel dengan header HSTS aktif, sedangkan GET https://inventaris-toko-api-aiko-119f.vercel.app/health mengembalikan HTTP 200 OK dengan status database connected terhadap Prisma Postgres cloud. '
                                'Header keamanan Helmet (x-content-type-options: nosniff, x-frame-options: SAMEORIGIN, dan penghapusan x-powered-by), header CORS allowlist untuk origin frontend Vercel, serta penolakan 401 Unauthorized pada GET /products tanpa token seluruhnya aktif di lingkungan produksi online.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 14/bukti/02-vercel-online-health-api.png',
                            'caption': '',
                        },
                    ],
                },
                {
                    'heading': 'B. Verifikasi Fungsionalitas Aplikasi pada URL Publik',
                    'items': [
                        {
                            'type': 'p',
                            'text': (
                                'Pengujian antarmuka dilakukan langsung pada https://inventaris-toko-aiko-119f.vercel.app menggunakan Chrome: saya mendaftarkan akun ani@example.com, masuk ke dashboard inventaris, menambahkan tiga kategori (Alat Tulis, Makanan Ringan, Minuman) serta empat produk contoh, lalu memuat ulang halaman (reload). '
                                'Sesi autentikasi tetap aktif dan seluruh data kategori maupun produk tetap termuat dari basis data Prisma Postgres cloud.'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 14/bukti/03-vercel-online-dashboard.png',
                            'caption': '',
                        },
                        {
                            'type': 'p',
                            'text': (
                                'Pengujian filter Stok menipis saja pada web online mengirim kueri GET /products?lowStock=true dengan header Authorization Bearer ke API Vercel dan menyaring tampilan secara tepat menjadi dua produk yang stoknya berada di bawah batas minimum (Pulpen Gel Hitam dengan stok 4 dan Teh Botol Sosro dengan stok 3).'
                            ),
                        },
                        {
                            'type': 'img',
                            'path': 'WEEK 14/bukti/04-vercel-online-filter-menipis.png',
                            'caption': '',
                        },
                        {
                            'type': 'code',
                            'title': 'Konfigurasi Runtime Cloud (PrismaService pooled, RateLimitGuard ESM & vercel.json)',
                            'code': (
                                '// --- WEEK 14/inventaris-web/inventaris-be/src/prisma/prisma.service.ts ---\n'
                                + read_text('WEEK 14/inventaris-web/inventaris-be/src/prisma/prisma.service.ts')
                                + '\n\n// --- WEEK 14/inventaris-web/inventaris-be/src/health.controller.ts ---\n'
                                + read_text('WEEK 14/inventaris-web/inventaris-be/src/health.controller.ts')
                                + '\n\n// --- WEEK 14/inventaris-web/inventaris-fe/vercel.json ---\n'
                                + read_text('WEEK 14/inventaris-web/inventaris-fe/vercel.json')
                            ),
                        },
                    ],
                },
            ],
        ),
    ]

    generated = []
    for week_num, modul_code, title, sections in reports:
        generated.append(build_docx(week_num, modul_code, title, sections))
    return generated

if __name__ == '__main__':
    build_all()
