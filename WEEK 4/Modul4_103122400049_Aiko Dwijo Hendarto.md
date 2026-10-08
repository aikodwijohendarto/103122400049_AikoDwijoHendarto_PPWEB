# LAPORAN PRAKTIKUM MODUL 4
## Bootstrap dan Tailwind CSS

**Nama:** Aiko Dwijo Hendarto  
**NIM:** 103122400049  
**Kelas:** SE-08-02  

---

# A. Soal 1 — Bootstrap

## 1. Deskripsi Implementasi

Pada soal pertama dibuat halaman **Pendaftaran Praktikum Pemrograman Web** menggunakan Bootstrap 5.3.0.

Halaman terdiri dari judul utama, informasi praktikum, form pendaftaran, dan tabel daftar peserta. Bootstrap digunakan untuk membantu mengatur struktur halaman, tata letak, form, tombol, tabel, serta responsivitas halaman.

## 2. Tampilan Halaman

Halaman menampilkan judul **“Pendaftaran Praktikum Pemrograman Web”** di bagian atas dengan posisi rata tengah, huruf kapital, dan cetak tebal.

Di bawah judul terdapat dua bagian utama. Bagian kiri berisi informasi praktikum dan gambar kegiatan, sedangkan bagian kanan berisi form pendaftaran. Pada layar yang lebih kecil, kedua bagian tersebut berubah menjadi susunan vertikal sehingga informasi berada di atas form.

### Output pada lebar 390 px

![Output Bootstrap 390 px](bootstrap-390.png)

**Penjelasan:**  
Pada lebar layar 390 px, kolom informasi dan form ditampilkan secara vertikal. Hal ini membuat konten tetap mudah dibaca pada perangkat dengan layar kecil.

### Output pada lebar 800 px

![Output Bootstrap 800 px](bootstrap-800.png)

**Penjelasan:**  
Pada lebar layar 800 px, bagian informasi praktikum dan form ditampilkan berdampingan dengan ukuran kolom yang seimbang. Susunan ini sesuai dengan breakpoint Bootstrap yang digunakan.

### Output pada lebar 1280 px

![Output Bootstrap 1280 px](bootstrap-1280.png)

**Penjelasan:**  
Pada layar 1280 px, bagian informasi dan form tetap berada berdampingan dengan ruang yang lebih luas. Tabel peserta juga dapat ditampilkan dengan lebar yang cukup.

## 3. Form Pendaftaran

Form pendaftaran terdiri dari beberapa isian, yaitu:

- Nama Lengkap
- NIM
- Email
- Kelas

Setiap input wajib diisi. Field Email menggunakan validasi tipe email sehingga browser dapat memeriksa format email sebelum form dikirim.

Tersedia dua tombol, yaitu **Daftar** sebagai tombol submit berwarna hijau dan **Reset** sebagai tombol untuk mengosongkan kembali seluruh isian form.

## 4. Tabel Peserta

Di bawah bagian informasi dan form terdapat tabel peserta. Tabel berisi tiga data contoh:

| No. | Nama Lengkap | NIM | Kelas |
|---|---|---|---|
| 1 | Alya Putri | 101142400101 | IF-45-01 |
| 2 | Bima Pratama | 101142400102 | IF-45-02 |
| 3 | Nabila Zahra | 101142400103 | IF-45-01 |

Tabel menggunakan tampilan bergaris, efek belang pada baris, serta efek ketika kursor diarahkan ke baris. Tabel juga dibungkus dengan area responsif agar tetap dapat digunakan pada layar sempit.

---

# B. Soal 2 — Tailwind CSS

## 1. Deskripsi Implementasi

Pada soal kedua dibuat halaman **“Toko Kampus”** menggunakan Tailwind CSS melalui Play CDN.

Halaman terdiri dari bagian beranda, navigasi, katalog empat produk, detail produk, dan bagian kontak. Seluruh tampilan disusun menggunakan utility class Tailwind CSS.

## 2. Tampilan Halaman

Bagian beranda menampilkan judul **“Toko Kampus”** dan deskripsi **“Perlengkapan kuliah untuk kebutuhan sehari-hari”**.

Terdapat navigasi yang terdiri dari **Beranda**, **Produk**, dan **Kontak**. Masing-masing navigasi diarahkan ke bagian halaman yang sesuai.

### Output pada lebar 390 px

![Output Tailwind 390 px](tailwind-390.png)

**Penjelasan:**  
Pada lebar 390 px, kartu produk disusun menjadi satu kolom. Susunan ini membuat setiap produk mendapatkan ruang yang cukup untuk menampilkan gambar, nama, harga, deskripsi, dan tombol detail.

### Output pada lebar 800 px

![Output Tailwind 800 px](tailwind-800.png)

**Penjelasan:**  
Pada lebar 800 px, kartu produk berubah menjadi dua kolom. Perubahan tersebut membuat penggunaan ruang horizontal menjadi lebih efektif dibandingkan tampilan satu kolom.

### Output pada lebar 1280 px

![Output Tailwind 1280 px](tailwind-1280.png)

**Penjelasan:**  
Pada lebar 1280 px, empat kartu produk dapat ditampilkan dalam satu baris. Setiap kartu memiliki gambar, nama produk, harga, deskripsi singkat, dan tombol **Lihat Detail**.

## 3. Katalog Produk

Produk yang ditampilkan terdiri dari:

- **Buku Catatan** — Rp15.000
- **Pulpen** — Rp5.000
- **Tumbler** — Rp35.000
- **Tas Kuliah** — Rp120.000

Setiap produk ditampilkan dalam bentuk kartu dengan latar putih, padding, sudut membulat, bayangan, gambar, informasi produk, dan tombol **Lihat Detail**.

Tombol menggunakan warna biru dengan teks putih dan memiliki perubahan warna ketika kursor diarahkan ke tombol.

## 4. Detail Produk

Setiap tombol **Lihat Detail** diarahkan ke bagian detail produk yang sesuai menggunakan tautan anchor.

Detail produk menjelaskan informasi tambahan seperti bahan, ukuran, kapasitas, atau karakteristik produk. Dengan demikian, pengguna dapat berpindah dari kartu produk langsung menuju informasi produk yang dipilih.

## 5. Bagian Kontak

Bagian terakhir halaman berisi informasi kontak:

**Toko Kampus**  
**Email:** toko@example.com

Bagian kontak diberi pengaturan lebar, padding, warna latar, dan tipografi menggunakan utility class Tailwind CSS.

---

# C. Hasil Responsivitas

Berdasarkan hasil implementasi, kedua halaman dapat menyesuaikan tampilan berdasarkan ukuran layar.

Pada halaman Bootstrap, informasi praktikum dan form berubah dari susunan vertikal menjadi berdampingan pada layar minimal 768 px.

Pada halaman Tailwind, katalog produk menggunakan tiga susunan berbeda:

- Lebar kurang dari 640 px: **1 kolom**
- Lebar 640–1023 px: **2 kolom**
- Lebar minimal 1024 px: **4 kolom**

Perubahan tersebut membuat halaman tetap dapat digunakan pada perangkat dengan ukuran layar yang berbeda.

---

# D. Kesimpulan

Praktikum Modul 4 memberikan pemahaman mengenai penggunaan Bootstrap dan Tailwind CSS untuk membangun halaman web responsif.

Bootstrap mempermudah pembuatan layout menggunakan sistem grid serta menyediakan komponen dan class siap pakai untuk form, tombol, dan tabel. Tailwind CSS menggunakan pendekatan utility class sehingga pengaturan tampilan dapat dilakukan secara langsung pada elemen HTML.

Dari kedua implementasi tersebut dapat disimpulkan bahwa framework CSS dapat membantu mempercepat proses pembuatan antarmuka serta mempermudah penerapan desain responsif pada halaman web.
