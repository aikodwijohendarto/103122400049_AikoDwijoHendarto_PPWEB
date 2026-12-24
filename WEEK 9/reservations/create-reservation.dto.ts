import { IsIn, IsISO8601 } from 'class-validator';

export type RoomName = 'R1' | 'R2';

export class CreateReservationDto {
  @IsIn(['R1', 'R2'], { message: 'Ruang diskusi hanya tersedia R1 atau R2' })
  room: RoomName;

  @IsISO8601({}, { message: 'startAt harus menggunakan format tanggal ISO 8601' })
  startAt: string;

  @IsISO8601({}, { message: 'endAt harus menggunakan format tanggal ISO 8601' })
  endAt: string;
}
