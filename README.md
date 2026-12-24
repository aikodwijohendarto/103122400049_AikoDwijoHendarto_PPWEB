# Praktikum Pemrograman Web — Aiko Dwijo Hendarto (103122400049)

Program Studi S1 Rekayasa Perangkat Lunak · Fakultas Informatika · Telkom University Purwokerto

## Daftar Modul & Laporan

| Modul | Materi | Kode | Laporan | Bukti Uji Asli |
| --- | --- | --- | --- | --- |
| 01 | HTML Dasar (sebelumnya) | [WEEK 1](WEEK%201/) | [PDF](WEEK%201/WEEK_1_103122400049_Aiko%20Dwijo%20Hendarto.pdf) | — |
| 02 | HTML Semantik dan Aksesibilitas Dasar | [WEEK 2](WEEK%202/) | [PDF](WEEK%202/Modul2_103122400049_Aiko%20Dwijo%20Hendarto.pdf) · [Word](WEEK%202/Modul2_103122400049_Aiko%20Dwijo%20Hendarto.docx) | [Bukti](WEEK%202/bukti/) |
| 03 | CSS Dasar & Responsive (sebelumnya) | [WEEK 3](WEEK%203/) | [PDF](WEEK%203/Modul3_103122400049_Aiko%20Dwijo%20Hendarto.pdf) | — |
| 04 | Bootstrap & Tailwind CSS (sebelumnya) | [WEEK 4](WEEK%204/) | [Markdown](WEEK%204/Modul4_103122400049_Aiko%20Dwijo%20Hendarto.md) | [WEEK 4](WEEK%204/) |
| 05 | JavaScript dan jQuery | [WEEK 5](WEEK%205/) | [PDF](WEEK%205/Modul5_103122400049_Aiko%20Dwijo%20Hendarto.pdf) · [Word](WEEK%205/Modul5_103122400049_Aiko%20Dwijo%20Hendarto.docx) | [Bukti](WEEK%205/bukti/) |
| 06 | React Dasar | [WEEK 6](WEEK%206/) | [PDF](WEEK%206/Modul6_103122400049_Aiko%20Dwijo%20Hendarto.pdf) · [Word](WEEK%206/Modul6_103122400049_Aiko%20Dwijo%20Hendarto.docx) | [Bukti](WEEK%206/bukti/) |
| 07 | AJAX dan Konsumsi API | [WEEK 7](WEEK%207/) | [PDF](WEEK%207/Modul7_103122400049_Aiko%20Dwijo%20Hendarto.pdf) · [Word](WEEK%207/Modul7_103122400049_Aiko%20Dwijo%20Hendarto.docx) | [Bukti](WEEK%207/bukti/) |
| 08 | Coding on the Spot 1 (COTS 1) | [WEEK 8](WEEK%208/) | [PDF](WEEK%208/Modul8_103122400049_Aiko%20Dwijo%20Hendarto.pdf) · [Word](WEEK%208/Modul8_103122400049_Aiko%20Dwijo%20Hendarto.docx) | [Bukti](WEEK%208/bukti/) |
| 09 | NestJS Dasar dan Struktur MVC | [WEEK 9](WEEK%209/) | [PDF](WEEK%209/Modul9_103122400049_Aiko%20Dwijo%20Hendarto.pdf) · [Word](WEEK%209/Modul9_103122400049_Aiko%20Dwijo%20Hendarto.docx) | [Bukti](WEEK%209/bukti/) |
| 10 | REST API, PostgreSQL, dan Prisma | [WEEK 10](WEEK%2010/) | [PDF](WEEK%2010/Modul10_103122400049_Aiko%20Dwijo%20Hendarto.pdf) · [Word](WEEK%2010/Modul10_103122400049_Aiko%20Dwijo%20Hendarto.docx) | [Bukti](WEEK%2010/bukti/) |
| 11 | JWT Auth dan Keamanan Dasar | [WEEK 11](WEEK%2011/) | [PDF](WEEK%2011/Modul11_103122400049_Aiko%20Dwijo%20Hendarto.pdf) · [Word](WEEK%2011/Modul11_103122400049_Aiko%20Dwijo%20Hendarto.docx) | [Bukti](WEEK%2011/bukti/) |
| 12 | Testing dan Optimisasi Performa | [WEEK 12](WEEK%2012/) | [PDF](WEEK%2012/Modul12_103122400049_Aiko%20Dwijo%20Hendarto.pdf) · [Word](WEEK%2012/Modul12_103122400049_Aiko%20Dwijo%20Hendarto.docx) | [Bukti](WEEK%2012/bukti/) |
| 13 | Integrasi AI Berbasis API | [WEEK 13](WEEK%2013/) | [PDF](WEEK%2013/Modul13_103122400049_Aiko%20Dwijo%20Hendarto.pdf) · [Word](WEEK%2013/Modul13_103122400049_Aiko%20Dwijo%20Hendarto.docx) | [Bukti](WEEK%2013/bukti/) |
| 14 | Deployment Aplikasi Web (Inventaris Toko) | [WEEK 14](WEEK%2014/) | [PDF](WEEK%2014/Modul14_103122400049_Aiko%20Dwijo%20Hendarto.pdf) · [Word](WEEK%2014/Modul14_103122400049_Aiko%20Dwijo%20Hendarto.docx) | [Bukti](WEEK%2014/bukti/) |

## Cara Menjalankan Secara Lokal

### 1. Jalankan PostgreSQL Lokal & Migrasi
```powershell
node scripts/pg-local.cjs start
npx prisma migrate deploy
npm run prisma:seed
```
> Pastikan `.env` sudah ada (salin dari `.env.example` dan isi `JWT_SECRET` acak minimal 16 karakter; file `.env` tidak di-commit ke Git).

### 2. Jalankan Frontend (Vite — Port 5173)
```powershell
npm run dev
```
Buka **http://127.0.0.1:5173/** di browser untuk melihat seluruh halaman Modul 02, 05, 06, 07, 08, serta Form Reservasi Lintas Port Modul 09.

### 3. Jalankan Backend (NestJS — Port 3002)
```powershell
npm run dev:be
```
Endpoint API tersedia di **http://127.0.0.1:3002** (`/health`, `/tickets`, `/reservations`, `/equipment`, `/workshops/:id/registrations`, `/registrations/:id`, `/auth/register`, `/auth/login`, `/reports/:id`, `/bookings`, `/shipments`).

### 4. Deployment Online Inventaris Toko (Modul 11 & 14 — Vercel + Prisma Postgres)
- **Frontend Online (React + Vite di Vercel):** https://inventaris-toko-aiko-119f.vercel.app (alias: https://inventaris-toko-beta.vercel.app)
- **Backend API Online (NestJS 12 + Prisma 6 di Vercel Functions):** https://inventaris-toko-api-aiko-119f.vercel.app (Health Check: https://inventaris-toko-api-aiko-119f.vercel.app/health)
- **Database Cloud:** Prisma Postgres (`DATABASE_URL` & `DATABASE_URL_POOLED`)

Untuk menjalankan versi produksi lokal:
```powershell
cd "WEEK 14/inventaris-web/inventaris-be"
npx prisma migrate deploy
npm run build
cd "../inventaris-fe"
npm run build
cd ..
node start-inventaris-prod.cjs
```
Buka **http://127.0.0.1:4175/** (frontend produksi lokal) dan **http://127.0.0.1:3003/health** (backend lokal).

### 5. Jalankan Mode Produksi Aplikasi Modul 02–13
```powershell
npm run build
npm run start:prod
```
Buka **http://127.0.0.1:4174/** (frontend hasil build) dan **http://127.0.0.1:3002/health** (backend NestJS).

### 6. Jalankan Pengujian Otomatis (Modul 12)
```powershell
npm test
npm run test:e2e
```
