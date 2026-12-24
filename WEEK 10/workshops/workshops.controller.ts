import { Body, Controller, Delete, HttpCode, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { CreateRegistrationDto } from './create-registration.dto';
import { UpdateAttendanceDto } from './update-attendance.dto';
import { WorkshopsService } from './workshops.service';

@Controller()
export class WorkshopsController {
  constructor(private readonly workshopsService: WorkshopsService) {}

  @Post('workshops/:workshopId/registrations')
  register(
    @Param('workshopId', ParseIntPipe) workshopId: number,
    @Body() dto: CreateRegistrationDto,
  ) {
    return this.workshopsService.register(workshopId, dto.participantEmail);
  }

  @Patch('registrations/:id')
  updateAttendance(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAttendanceDto,
  ) {
    return this.workshopsService.updateAttendance(id, dto.attendance);
  }

  @Delete('registrations/:id')
  @HttpCode(204)
  async removeRegistration(@Param('id', ParseIntPipe) id: number) {
    await this.workshopsService.removeRegistration(id);
  }
}
