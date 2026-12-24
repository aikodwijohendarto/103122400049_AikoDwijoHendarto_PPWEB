import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMockApiMiddleware } from '../mock-api.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_FE = path.join(ROOT, 'dist', 'fe');
const PORT = Number(process.env.WEB_PORT || 4174);

const app = express();

// Mock API untuk modul frontend (Modul 7, 8, 13) pada server hasil build lokal
app.use(createMockApiMiddleware());

// Sajikan data JSON statis Modul 5 & aset hasil build Vite
app.use('/WEEK 5/pengumuman.json', express.static(path.join(ROOT, 'WEEK 5', 'pengumuman.json')));
app.use(express.static(DIST_FE));

app.listen(PORT, '127.0.0.1', () => {
  console.log(`Server produksi frontend berjalan di http://127.0.0.1:${PORT}`);
});
