import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipRateLimit } from './common/guards/rate-limit.guard.js';
import { PrismaService } from './prisma/prisma.service.js';

@SkipRateLimit()
@Controller()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  root() {
    return {
      service: 'inventaris-be',
      status: 'ok',
      endpoints: ['/health', '/auth/register', '/auth/login', '/categories', '/products'],
    };
  }

  @Get('health')
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        status: 'ok',
        service: 'inventaris-be',
        database: 'connected',
        timestamp: new Date().toISOString(),
      };
    } catch {
      throw new ServiceUnavailableException('Database tidak terjangkau');
    }
  }
}
