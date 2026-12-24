import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../src/prisma/prisma.service';

@Injectable()
export class WorkshopsService {
  constructor(private readonly prisma: PrismaService) {}

  async register(workshopId: number, participantEmail: string) {
    const workshop = await this.prisma.workshop.findUnique({ where: { id: workshopId } });
    if (!workshop) {
      throw new NotFoundException(`Lokakarya dengan id ${workshopId} tidak ditemukan`);
    }

    try {
      return await this.prisma.registration.create({
        data: {
          workshopId,
          participantEmail,
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException(
          `Peserta "${participantEmail}" sudah terdaftar pada lokakarya ini`,
        );
      }
      throw err;
    }
  }

  async updateAttendance(id: number, attendance: 'hadir' | 'absen') {
    try {
      return await this.prisma.registration.update({
        where: { id },
        data: { attendance },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
        throw new NotFoundException(`Pendaftaran dengan id ${id} tidak ditemukan`);
      }
      throw err;
    }
  }

  async removeRegistration(id: number) {
    try {
      await this.prisma.registration.delete({ where: { id } });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
        throw new NotFoundException(`Pendaftaran dengan id ${id} tidak ditemukan`);
      }
      throw err;
    }
  }
}
