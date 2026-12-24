import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser } from '../auth/jwt.strategy';
import { ReportsService } from './reports.service';

@Controller('reports')
@UseGuards(ThrottlerGuard, JwtAuthGuard)
@Throttle({ default: { limit: 8, ttl: 60_000 } })
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: Request & { user: AuthUser }) {
    return this.reportsService.findOneForOwner(id, req.user.userId);
  }
}
