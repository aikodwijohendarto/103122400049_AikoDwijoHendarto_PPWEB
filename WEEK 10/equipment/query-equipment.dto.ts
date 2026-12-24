import { EquipmentCategory } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';

export class QueryEquipmentDto {
  @IsOptional()
  @IsEnum(EquipmentCategory, { message: 'Filter kategori harus audio, video, atau lighting' })
  category?: EquipmentCategory;
}
