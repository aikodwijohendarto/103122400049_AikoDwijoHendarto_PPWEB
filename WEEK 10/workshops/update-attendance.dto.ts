import { IsIn } from 'class-validator';

export class UpdateAttendanceDto {
  @IsIn(['hadir', 'absen'], {
    message: 'attendance hanya boleh diubah menjadi "hadir" atau "absen"',
  })
  attendance: 'hadir' | 'absen';
}
