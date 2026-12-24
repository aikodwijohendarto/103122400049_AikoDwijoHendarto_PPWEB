import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CreateBookingDto } from './create-booking.dto';

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateBookingDto) {
    const slot = await this.prisma.slot.findUnique({ where: { id: dto.slotId } });
    if (!slot) {
      throw new NotFoundException(`Slot konsultasi dengan id ${dto.slotId} tidak ditemukan`);
    }

    try {
      return await this.prisma.booking.create({
        data: {
          slotId: dto.slotId,
          studentEmail: dto.studentEmail,
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException(`Slot konsultasi ${dto.slotId} sudah dipesan oleh mahasiswa lain`);
      }
      throw err;
    }
  }

  async findOne(id: number) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: { slot: true },
    });
    if (!booking) {
      throw new NotFoundException(`Booking dengan id ${id} tidak ditemukan`);
    }
    return booking;
  }
}
