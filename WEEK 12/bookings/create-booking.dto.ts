import { Transform } from 'class-transformer';
import { IsEmail, IsInt, Min } from 'class-validator';

export class CreateBookingDto {
  @IsInt({ message: 'slotId harus berupa bilangan bulat' })
  @Min(1, { message: 'slotId minimal 1' })
  slotId: number;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'studentEmail harus berupa alamat email yang valid' })
  studentEmail: string;
}
