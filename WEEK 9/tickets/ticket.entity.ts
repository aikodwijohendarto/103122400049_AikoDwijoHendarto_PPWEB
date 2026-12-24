export type TicketStatus = 'menunggu' | 'dikerjakan' | 'selesai';

export class Ticket {
  id: string;
  owner: string;
  bike: string;
  complaint: string;
  status: TicketStatus;
  createdAt: string;
}
