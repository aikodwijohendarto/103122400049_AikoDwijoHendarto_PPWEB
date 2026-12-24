import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { BookingsService } from './bookings.service';
import { PrismaService } from '../../src/prisma/prisma.service';

describe('BookingsService (Unit Test — Arrange-Act-Assert)', () => {
  let service: BookingsService;
  let prismaMock: {
    slot: { findUnique: jest.Mock };
    booking: { create: jest.Mock; findUnique: jest.Mock };
  };

  beforeEach(() => {
    prismaMock = {
      slot: { findUnique: jest.fn() },
      booking: { create: jest.fn(), findUnique: jest.fn() },
    };
    service = new BookingsService(prismaMock as unknown as PrismaService);
  });

  it('berhasil membuat booking baru ketika slot tersedia', async () => {
    // Arrange
    const dto = { slotId: 1, studentEmail: 'mahasiswa1@campus.ac.id' };
    const createdBooking = { id: 10, slotId: 1, studentEmail: dto.studentEmail, createdAt: new Date() };
    prismaMock.slot.findUnique.mockResolvedValue({ id: 1, label: 'Sesi Pagi 09:00' });
    prismaMock.booking.create.mockResolvedValue(createdBooking);

    // Act
    const result = await service.create(dto);

    // Assert
    expect(result).toEqual(createdBooking);
    expect(prismaMock.slot.findUnique).toHaveBeenCalledWith({ where: { id: 1 } });
    expect(prismaMock.booking.create).toHaveBeenCalledWith({
      data: { slotId: 1, studentEmail: 'mahasiswa1@campus.ac.id' },
    });
  });

  it('melempar NotFoundException (404) ketika slot tidak ditemukan tanpa memanggil booking.create', async () => {
    // Arrange
    prismaMock.slot.findUnique.mockResolvedValue(null);

    // Act & Assert
    await expect(
      service.create({ slotId: 99, studentEmail: 'mahasiswa1@campus.ac.id' }),
    ).rejects.toThrow(NotFoundException);
    expect(prismaMock.booking.create).not.toHaveBeenCalled();
  });

  it('melempar ConflictException (409) saat terjadi benturan pemesanan slot (Prisma P2002)', async () => {
    // Arrange
    prismaMock.slot.findUnique.mockResolvedValue({ id: 1, label: 'Sesi Pagi 09:00' });
    const p2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: '6.19.0',
    });
    prismaMock.booking.create.mockRejectedValue(p2002);

    // Act & Assert
    await expect(
      service.create({ slotId: 1, studentEmail: 'mahasiswa2@campus.ac.id' }),
    ).rejects.toThrow(ConflictException);
  });

  it('meneruskan galat tak terduga selain P2002', async () => {
    // Arrange
    prismaMock.slot.findUnique.mockResolvedValue({ id: 1, label: 'Sesi Pagi 09:00' });
    prismaMock.booking.create.mockRejectedValue(new Error('Database connection lost'));

    // Act & Assert
    await expect(
      service.create({ slotId: 1, studentEmail: 'mahasiswa2@campus.ac.id' }),
    ).rejects.toThrow('Database connection lost');
  });

  it('mengembalikan detail booking saat id ditemukan dan melempar 404 saat id tidak ada', async () => {
    // Arrange
    const sample = { id: 10, slotId: 1, studentEmail: 'mahasiswa1@campus.ac.id' };
    prismaMock.booking.findUnique.mockResolvedValueOnce(sample).mockResolvedValueOnce(null);

    // Act & Assert
    await expect(service.findOne(10)).resolves.toEqual(sample);
    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
  });
});
