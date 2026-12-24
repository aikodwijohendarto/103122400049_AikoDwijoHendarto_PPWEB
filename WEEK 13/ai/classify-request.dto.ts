import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class ClassifyRequestDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'message harus berupa teks' })
  @Length(3, 500, { message: 'Panjang message setelah trim harus antara 3 sampai 500 karakter' })
  message: string;
}
