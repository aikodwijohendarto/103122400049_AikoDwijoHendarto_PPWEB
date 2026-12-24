const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');

async function generateLocalVideo() {
  const outPath = path.resolve(__dirname, '..', 'WEEK 2', 'assets', 'cuplikan-festival.webm');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
  });

  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    await page.setContent(`
      <!doctype html>
      <html>
        <body style="margin:0;background:#0f172a;">
          <canvas id="c" width="640" height="360"></canvas>
        </body>
      </html>
    `);

    const base64 = await page.evaluate(async () => {
      const canvas = document.getElementById('c');
      const ctx = canvas.getContext('2d');
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm;codecs=vp8';
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1_200_000 });
      const chunks = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      const done = new Promise((resolve) => {
        recorder.onstop = async () => {
          const blob = new Blob(chunks, { type: 'video/webm' });
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result).split(',')[1]);
          reader.readAsDataURL(blob);
        };
      });

      recorder.start();
      const durationMs = 5500;
      const start = performance.now();

      function draw(now) {
        const elapsed = now - start;
        const p = Math.min(1, elapsed / durationMs);

        // Background gradient transition
        const grad = ctx.createLinearGradient(0, 0, 640, 360);
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(0.55, p < 0.5 ? '#9a3412' : '#1d4ed8');
        grad.addColorStop(1, p < 0.5 ? '#f59e0b' : '#38bdf8');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 640, 360);

        // Moving sun/moon circle
        const cx = 120 + p * 400;
        const cy = 125 - Math.sin(p * Math.PI) * 35;
        ctx.fillStyle = 'rgba(254, 243, 199, 0.9)';
        ctx.beginPath();
        ctx.arc(cx, cy, 38, 0, Math.PI * 2);
        ctx.fill();

        // Hills silhouette
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(0, 270);
        ctx.quadraticCurveTo(180, 215, 340, 265);
        ctx.quadraticCurveTo(500, 300, 640, 245);
        ctx.lineTo(640, 360);
        ctx.lineTo(0, 360);
        ctx.closePath();
        ctx.fill();

        // Text overlay
        ctx.fillStyle = '#fef3c7';
        ctx.font = '700 15px "Segoe UI", sans-serif';
        ctx.fillText('FESTIVAL FILM KAMPUS · 24–25 OKTOBER 2026', 36, 56);

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 36px "Segoe UI", sans-serif';
        ctx.fillText('Sinema Purwokerto 2026', 36, 102);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 18px "Segoe UI", sans-serif';
        const subtitle =
          p < 0.5
            ? 'Film 1: Senja di Stasiun Lama (Drama · 21 Menit)'
            : 'Film 2: Di Balik Jembatan Serayu (Dokumenter · 26 Menit)';
        ctx.fillText(subtitle, 36, 316);

        // Progress bar at bottom
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(36, 334, 568, 6);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(36, 334, 568 * p, 6);

        if (elapsed < durationMs) {
          requestAnimationFrame(draw);
        } else {
          recorder.stop();
        }
      }

      requestAnimationFrame(draw);
      return done;
    });

    fs.writeFileSync(outPath, Buffer.from(base64, 'base64'));
    console.log('Video lokal berhasil dibuat:', outPath, fs.statSync(outPath).size, 'bytes');
  } finally {
    await browser.close();
  }
}

generateLocalVideo().catch((err) => {
  console.error(err);
  process.exit(1);
});
