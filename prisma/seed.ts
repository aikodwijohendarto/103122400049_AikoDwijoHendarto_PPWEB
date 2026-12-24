import 'dotenv/config';
import { PrismaClient, ShipmentStatus } from '@prisma/client';

const prisma = new PrismaClient();

async function seed() {
  // 1. Seed satu contoh Workshop untuk Modul 10 Soal 2
  const workshopCount = await prisma.workshop.count();
  if (workshopCount === 0) {
    await prisma.workshop.create({
      data: {
        title: 'Lokakarya Produksi Audio & Video Kampus',
      },
    });
    console.log('Seeded 1 Workshop contoh.');
  }

  // 2. Seed tiga Slot konsultasi untuk Modul 12 Soal 1
  const slotCount = await prisma.slot.count();
  if (slotCount === 0) {
    await prisma.slot.createMany({
      data: [
        { label: 'Sesi Pagi 09:00', startsAt: new Date('2026-11-02T09:00:00.000Z') },
        { label: 'Sesi Siang 11:00', startsAt: new Date('2026-11-02T11:00:00.000Z') },
        { label: 'Sesi Sore 14:00', startsAt: new Date('2026-11-02T14:00:00.000Z') },
      ],
    });
    console.log('Seeded 3 Slot konsultasi.');
  }

  // 3. Seed 10.000 data pengiriman sintetis untuk Modul 12 Soal 2
  const shipmentCount = await prisma.shipment.count();
  if (shipmentCount < 10000) {
    await prisma.shipment.deleteMany();
    const statuses: ShipmentStatus[] = [
      ShipmentStatus.pending,
      ShipmentStatus.in_transit,
      ShipmentStatus.delivered,
    ];
    const baseMs = new Date('2026-01-01T00:00:00.000Z').getTime();
    const batchSize = 1000;

    for (let offset = 0; offset < 10000; offset += batchSize) {
      const batch = [];
      for (let i = 0; i < batchSize; i++) {
        const n = offset + i + 1;
        // Gunakan timestamp dengan beberapa nilai sama agar tie-breaker id DESC teruji
        const createdAt = new Date(baseMs + Math.floor(n / 2) * 60_000);
        batch.push({
          trackingCode: `SHP-${String(n).padStart(6, '0')}`,
          status: statuses[n % statuses.length],
          createdAt,
          notes: `Catatan paket sintetis #${n} untuk pengujian optimisasi pagination PostgreSQL.`,
        });
      }
      await prisma.shipment.createMany({ data: batch });
    }
    console.log('Seeded 10.000 Shipment sintetis.');
  }
}

seed()
  .catch((err) => {
    console.error('Gagal melakukan seed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
