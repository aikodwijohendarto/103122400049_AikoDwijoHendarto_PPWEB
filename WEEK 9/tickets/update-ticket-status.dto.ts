import { IsIn } from 'class-validator';
import { TicketStatus } from './ticket.entity';

export class UpdateTicketStatusDto {
  @IsIn(['menunggu', 'dikerjakan', 'selesai'], {
    message: 'Status harus salah satu dari: menunggu, dikerjakan, selesai',
  })
  status: TicketStatus;
}
