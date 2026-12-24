import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './config/validate-env';
import { PrismaModule } from './prisma/prisma.module';
import { PrismaService } from './prisma/prisma.service';
import { TicketsModule } from '../WEEK 9/tickets/tickets.module';
import { ReservationsModule } from '../WEEK 9/reservations/reservations.module';
import { EquipmentModule } from '../WEEK 10/equipment/equipment.module';
import { WorkshopsModule } from '../WEEK 10/workshops/workshops.module';
import { AuthModule } from '../WEEK 11/auth/auth.module';
import { ReportsModule } from '../WEEK 11/reports/reports.module';
import { BookingsModule } from '../WEEK 12/bookings/bookings.module';
import { ShipmentsModule } from '../WEEK 12/shipments/shipments.module';
import { AiModule } from '../WEEK 13/ai/ai.module';

@Controller()
class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('health')
  async check() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok', database: 'connected', pid: process.pid };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 8 }]),
    PrismaModule,
    TicketsModule,
    ReservationsModule,
    EquipmentModule,
    WorkshopsModule,
    AuthModule,
    ReportsModule,
    BookingsModule,
    ShipmentsModule,
    AiModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
