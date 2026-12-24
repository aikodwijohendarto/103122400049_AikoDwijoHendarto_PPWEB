import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../WEEK 11/auth/jwt-auth.guard';
import { AiService } from './ai.service';
import { ClassifyRequestDto } from './classify-request.dto';

@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('classify-request')
  @HttpCode(HttpStatus.OK)
  classifyRequest(@Body() dto: ClassifyRequestDto) {
    return this.aiService.classifyMessage(dto.message);
  }
}
