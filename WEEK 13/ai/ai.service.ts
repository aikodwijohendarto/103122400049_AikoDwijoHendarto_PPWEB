import { BadGatewayException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const ALLOWED_CATEGORIES = ['akun', 'jadwal', 'fasilitas', 'lainnya'] as const;
const ALLOWED_URGENCIES = ['rendah', 'normal', 'tinggi'] as const;

export type HelpdeskCategory = (typeof ALLOWED_CATEGORIES)[number];
export type HelpdeskUrgency = (typeof ALLOWED_URGENCIES)[number];

export interface ClassifyResult {
  category: HelpdeskCategory;
  urgency: HelpdeskUrgency;
  summary: string;
}

@Injectable()
export class AiService {
  constructor(private readonly config: ConfigService) {}

  private mockProviderResponse(message: string): string {
    const lower = message.toLowerCase();
    if (lower === 'simulasi json rusak') {
      return '{ "category": "akun", ';
    }
    if (lower === 'simulasi bukan objek') {
      return '["akun", "tinggi"]';
    }
    if (lower === 'simulasi provider gagal') {
      throw new Error('Upstream Groq provider timeout');
    }
    if (lower === 'simulasi kategori asing') {
      return JSON.stringify({
        category: 'promosi',
        urgency: 'mendesak_sekali',
        summary: 'Pengguna menanyakan informasi umum yang berada di luar daftar kategori baku.',
      });
    }
    if (lower === 'simulasi ringkasan kosong') {
      return JSON.stringify({
        category: 'jadwal',
        urgency: 'rendah',
        summary: '   ',
      });
    }
    if (lower.includes('akun') || lower.includes('portal') || lower.includes('masuk')) {
      return JSON.stringify({
        category: 'akun',
        urgency: 'tinggi',
        summary: 'Pengguna mengalami kendala tidak bisa masuk ke akun portal kampus.',
      });
    }
    if (lower.includes('jadwal') || lower.includes('kuliah')) {
      return JSON.stringify({
        category: 'jadwal',
        urgency: 'normal',
        summary: 'Pengguna menanyakan penyesuaian jadwal kegiatan.',
      });
    }
    if (lower.includes('ac') || lower.includes('ruang') || lower.includes('proyektor')) {
      return JSON.stringify({
        category: 'fasilitas',
        urgency: 'normal',
        summary: 'Laporan kendala fasilitas ruang kampus.',
      });
    }
    return JSON.stringify({
      category: 'lainnya',
      urgency: 'normal',
      summary: message.slice(0, 160),
    });
  }

  private async callGroq(message: string): Promise<string> {
    const apiKey = this.config.get<string>('GROQ_API_KEY');
    if (!apiKey) {
      throw new Error('GROQ_API_KEY belum diatur pada environment backend');
    }

    const model = this.config.get<string>('GROQ_MODEL', 'llama-3.3-70b-versatile');
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        model,
        response_format: { type: 'json_object' },
        temperature: 0.1,
        messages: [
          {
            role: 'system',
            content:
              'Klasifikasikan pesan pusat bantuan kampus berbahasa Indonesia. ' +
              'Kembalikan HANYA objek JSON dengan properti: ' +
              'category ("akun" | "jadwal" | "fasilitas" | "lainnya"), ' +
              'urgency ("rendah" | "normal" | "tinggi"), dan ' +
              'summary (ringkasan singkat maksimal 160 karakter dalam bahasa Indonesia).',
          },
          { role: 'user', content: message },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`Groq API mengembalikan status HTTP ${response.status}`);
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (typeof content !== 'string') {
      throw new Error('Respons Groq tidak memuat teks JSON');
    }
    return content;
  }

  async classifyMessage(message: string): Promise<ClassifyResult> {
    const mode = this.config.get<string>('AI_MODE', 'mock').toLowerCase();

    let rawText: string;
    try {
      rawText = mode === 'groq' ? await this.callGroq(message) : this.mockProviderResponse(message);
    } catch {
      throw new BadGatewayException('Layanan provider AI gagal merespons permintaan klasifikasi');
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new BadGatewayException('Respons dari provider AI bukan JSON yang valid');
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new BadGatewayException('Respons dari provider AI harus berupa objek JSON');
    }

    const record = parsed as Record<string, unknown>;
    const rawCat = typeof record.category === 'string' ? record.category.trim().toLowerCase() : '';
    const rawUrg = typeof record.urgency === 'string' ? record.urgency.trim().toLowerCase() : '';
    const rawSum = typeof record.summary === 'string' ? record.summary.trim() : '';

    const category: HelpdeskCategory = (ALLOWED_CATEGORIES as readonly string[]).includes(rawCat)
      ? (rawCat as HelpdeskCategory)
      : 'lainnya';
    const urgency: HelpdeskUrgency = (ALLOWED_URGENCIES as readonly string[]).includes(rawUrg)
      ? (rawUrg as HelpdeskUrgency)
      : 'normal';
    const summary = rawSum.length > 0 ? rawSum.slice(0, 160) : message.slice(0, 160);

    return { category, urgency, summary };
  }
}
