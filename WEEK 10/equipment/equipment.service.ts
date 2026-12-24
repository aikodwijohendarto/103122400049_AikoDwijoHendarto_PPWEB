import { ConflictException, Injectable } from '@nestjs/common';
import { EquipmentCategory, Prisma } from '@prisma/client';
import { PrismaService } from '../../src/prisma/prisma.service';
import { CreateEquipmentDto } from './create-equipment.dto';

@Injectable()
export class EquipmentService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateEquipmentDto) {
    try {
      return await this.prisma.equipment.create({
        data: {
          code: dto.code,
          name: dto.name,
          category: dto.category,
          ...(dto.stock !== undefined ? { stock: dto.stock } : {}),
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException(`Kode peralatan "${dto.code}" sudah digunakan`);
      }
      throw err;
    }
  }

  findAll(category?: EquipmentCategory) {
    return this.prisma.equipment.findMany({
      where: category ? { category } : undefined,
      orderBy: { createdAt: 'asc' },
    });
  }
}
