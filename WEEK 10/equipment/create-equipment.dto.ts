import { EquipmentCategory } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';

export class CreateEquipmentDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Kode peralatan wajib diisi' })
  code: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Nama peralatan wajib diisi' })
  name: string;

  @IsEnum(EquipmentCategory, { message: 'Kategori harus salah satu dari: audio, video, lighting' })
  category: EquipmentCategory;

  @IsOptional()
  @IsInt({ message: 'Stok harus berupa bilangan bulat' })
  @Min(0, { message: 'Stok tidak boleh bernilai negatif' })
  stock?: number;
}
