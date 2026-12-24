import { Controller, Get, Query } from '@nestjs/common';
import { QueryShipmentsDto } from './query-shipments.dto';
import { ShipmentsService } from './shipments.service';

@Controller('shipments')
export class ShipmentsController {
  constructor(private readonly shipmentsService: ShipmentsService) {}

  @Get()
  findAll(@Query() query: QueryShipmentsDto) {
    return this.shipmentsService.findAll(query);
  }
}
