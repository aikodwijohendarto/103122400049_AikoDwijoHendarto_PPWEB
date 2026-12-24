import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service';
import { QueryShipmentsDto } from './query-shipments.dto';

@Injectable()
export class ShipmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: QueryShipmentsDto) {
    const where = query.status ? { status: query.status } : undefined;

    const items = await this.prisma.shipment.findMany({
      where,
      skip: query.skip,
      take: query.take,
      select: {
        id: true,
        trackingCode: true,
        status: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    return {
      status: query.status ?? 'all',
      skip: query.skip,
      take: query.take,
      count: items.length,
      items,
    };
  }
}
