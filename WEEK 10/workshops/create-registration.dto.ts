import { Transform } from 'class-transformer';
import { IsEmail } from 'class-validator';

export class CreateRegistrationDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'participantEmail harus berupa alamat email yang valid' })
  participantEmail: string;
}
