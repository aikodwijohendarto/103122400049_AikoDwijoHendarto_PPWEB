import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { CreateTicketDto } from './create-ticket.dto';
import { Ticket, TicketStatus } from './ticket.entity';

const NEXT_STATUS: Record<TicketStatus, TicketStatus | null> = {
  menunggu: 'dikerjakan',
  dikerjakan: 'selesai',
  selesai: null,
};

@Injectable()
export class TicketsService {
  private readonly tickets: Ticket[] = [];

  findAll(): Ticket[] {
    return [...this.tickets].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
  }

  findOne(id: string): Ticket {
    const ticket = this.tickets.find((item) => item.id === id);
    if (!ticket) {
      throw new NotFoundException(`Tiket servis dengan id "${id}" tidak ditemukan`);
    }
    return ticket;
  }

  create(dto: CreateTicketDto): Ticket {
    const ticket: Ticket = {
      id: randomUUID(),
      owner: dto.owner,
      bike: dto.bike,
      complaint: dto.complaint,
      status: 'menunggu',
      createdAt: new Date().toISOString(),
    };
    this.tickets.push(ticket);
    return ticket;
  }

  updateStatus(id: string, targetStatus: TicketStatus): Ticket {
    const ticket = this.findOne(id);
    const allowedNext = NEXT_STATUS[ticket.status];

    if (allowedNext !== targetStatus) {
      throw new ConflictException(
        `Transisi status tidak valid dari "${ticket.status}" ke "${targetStatus}". Urutan sah: menunggu -> dikerjakan -> selesai.`,
      );
    }

    ticket.status = targetStatus;
    return ticket;
  }

  remove(id: string): void {
    const index = this.tickets.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new NotFoundException(`Tiket servis dengan id "${id}" tidak ditemukan`);
    }
    this.tickets.splice(index, 1);
  }
}
