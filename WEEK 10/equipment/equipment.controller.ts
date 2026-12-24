import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { CreateEquipmentDto } from './create-equipment.dto';
import { EquipmentService } from './equipment.service';
import { QueryEquipmentDto } from './query-equipment.dto';

@Controller('equipment')
export class EquipmentController {
  constructor(private readonly equipmentService: EquipmentService) {}

  @Post()
  create(@Body() dto: CreateEquipmentDto) {
    return this.equipmentService.create(dto);
  }

  @Get()
  findAll(@Query() query: QueryEquipmentDto) {
    return this.equipmentService.findAll(query.category);
  }
}
