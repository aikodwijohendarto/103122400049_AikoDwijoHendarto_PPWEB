import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { createMockApiMiddleware } from './mock-api.mjs';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'ppweb-mock-api',
      configureServer(server) {
        server.middlewares.use(createMockApiMiddleware());
      },
      configurePreviewServer(server) {
        server.middlewares.use(createMockApiMiddleware());
      },
    },
  ],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: 'dist/fe',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        modul2Festival: resolve(__dirname, 'WEEK 2/index.html'),
        modul2Laporan: resolve(__dirname, 'WEEK 2/laporan.html'),
        modul2Konfirmasi: resolve(__dirname, 'WEEK 2/konfirmasi.html'),
        modul5Kasir: resolve(__dirname, 'WEEK 5/kasir.html'),
        modul5Arsip: resolve(__dirname, 'WEEK 5/arsip.html'),
        modul6Kuis: resolve(__dirname, 'WEEK 6/kuis.html'),
        modul6Buku: resolve(__dirname, 'WEEK 6/buku.html'),
        modul7Bus: resolve(__dirname, 'WEEK 7/bus.html'),
        modul7Tamu: resolve(__dirname, 'WEEK 7/tamu.html'),
        modul8Relawan: resolve(__dirname, 'WEEK 8/relawan.html'),
        modul8Koperasi: resolve(__dirname, 'WEEK 8/koperasi.html'),
        modul9Reservasi: resolve(__dirname, 'WEEK 9/form-reservasi.html'),
        modul13Draf: resolve(__dirname, 'WEEK 13/draf.html'),
      },
    },
  },
});
