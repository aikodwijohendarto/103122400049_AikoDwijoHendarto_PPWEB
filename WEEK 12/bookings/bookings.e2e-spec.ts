import 'dotenv/config';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { HttpExceptionFilter } from '../../src/common/filters/http-exception.filter';
import { PrismaModule } from '../../src/prisma/prisma.module';
import { PrismaService } from '../../src/prisma/prisma.service';
import { BookingsModule } from './bookings.module';

// Pastikan E2E selalu memakai basis data uji (TEST_DATABASE_URL)
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}

describe('Bookings API (E2E Supertest + PostgreSQL Uji)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let slotIds: number[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, BookingsModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();

    prisma = app.get(PrismaService);
    await prisma.booking.deleteMany();
    await prisma.slot.deleteMany();

    const s1 = await prisma.slot.create({
      data: { label: 'Slot Uji 1', startsAt: new Date('2026-11-05T09:00:00.000Z') },
    });
    const s2 = await prisma.slot.create({
      data: { label: 'Slot Uji 2', startsAt: new Date('2026-11-05T11:00:00.000Z') },
    });
    const s3 = await prisma.slot.create({
      data: { label: 'Slot Uji 3', startsAt: new Date('2026-11-05T14:00:00.000Z') },
    });
    slotIds = [s1.id, s2.id, s3.id];
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.booking.deleteMany();
      await prisma.slot.deleteMany();
    }
    if (app) {
      await app.close();
    }
  });

  it('alur pesan lalu baca: POST /bookings (201) -> GET /bookings/:id (200)', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/bookings')
      .send({ slotId: slotIds[0], studentEmail: 'aiko.e2e@campus.ac.id' })
      .expect(201);

    expect(createRes.body.id).toBeDefined();
    expect(createRes.body.slotId).toBe(slotIds[0]);
    expect(createRes.body.studentEmail).toBe('aiko.e2e@campus.ac.id');

    const getRes = await request(app.getHttpServer())
      .get(`/bookings/${createRes.body.id}`)
      .expect(200);

    expect(getRes.body.id).toBe(createRes.body.id);
    expect(getRes.body.slot.label).toBe('Slot Uji 1');
  });

  it('pemesanan ulang pada slot yang sama ditolak dengan 409 Conflict', async () => {
    const res = await request(app.getHttpServer())
      .post('/bookings')
      .send({ slotId: slotIds[0], studentEmail: 'lain.e2e@campus.ac.id' })
      .expect(409);

    expect(res.body.statusCode).toBe(409);
  });

  it('input email tidak valid ditolak oleh ValidationPipe dengan 400 Bad Request', async () => {
    const res = await request(app.getHttpServer())
      .post('/bookings')
      .send({ slotId: slotIds[1], studentEmail: 'bukan-format-email' })
      .expect(400);

    expect(res.body.statusCode).toBe(400);
  });

  it('slot tidak ada dan booking tidak ada mengembalikan 404 Not Found', async () => {
    await request(app.getHttpServer())
      .post('/bookings')
      .send({ slotId: 999999, studentEmail: 'valid@campus.ac.id' })
      .expect(404);

    await request(app.getHttpServer()).get('/bookings/999999').expect(404);
  });
});
