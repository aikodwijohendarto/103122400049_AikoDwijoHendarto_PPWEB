import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { CreateReservationDto, RoomName } from './create-reservation.dto';

export interface Reservation {
  id: string;
  room: RoomName;
  startAt: string;
  endAt: string;
}

@Injectable()
export class ReservationsService {
  private readonly reservations: Reservation[] = [];

  create(dto: CreateReservationDto): Reservation {
    const startMs = Date.parse(dto.startAt);
    const endMs = Date.parse(dto.endAt);

    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      throw new BadRequestException('Waktu selesai (endAt) harus lebih akhir daripada waktu mulai (startAt)');
    }

    // Izinkan slot bersebelahan (startMs === existingEndMs), tolak jika bertumpang tindih
    const conflict = this.reservations.find((existing) => {
      if (existing.room !== dto.room) return false;
      const existingStart = Date.parse(existing.startAt);
      const existingEnd = Date.parse(existing.endAt);
      return startMs < existingEnd && endMs > existingStart;
    });

    if (conflict) {
      throw new ConflictException(
        `Ruang ${dto.room} sudah dipesan pada rentang ${conflict.startAt} hingga ${conflict.endAt}`,
      );
    }

    const reservation: Reservation = {
      id: randomUUID(),
      room: dto.room,
      startAt: dto.startAt,
      endAt: dto.endAt,
    };
    this.reservations.push(reservation);
    return reservation;
  }

  findOne(id: string): Reservation {
    const found = this.reservations.find((item) => item.id === id);
    if (!found) {
      throw new NotFoundException(`Reservasi dengan id "${id}" tidak ditemukan`);
    }
    return found;
  }
}
