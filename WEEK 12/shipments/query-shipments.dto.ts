import { ShipmentStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';

export class QueryShipmentsDto {
  @IsOptional()
  @IsEnum(ShipmentStatus, { message: 'status harus pending, in_transit, atau delivered' })
  status?: ShipmentStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'skip harus berupa bilangan bulat' })
  @Min(0, { message: 'skip minimal 0' })
  skip: number = 0;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'take harus berupa bilangan bulat' })
  @Min(1, { message: 'take minimal 1' })
  @Max(100, { message: 'take maksimal 100' })
  take: number = 20;
}
