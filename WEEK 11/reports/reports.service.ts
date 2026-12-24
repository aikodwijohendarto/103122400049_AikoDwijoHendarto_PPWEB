import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';

export interface MaintenanceReport {
  id: string;
  ownerId: string;
  summary: string;
}

export const TEST_REPORT_ACCOUNTS = [
  { id: 'mentor-1', email: 'mentor1.uji@campus.local' },
  { id: 'mentor-2', email: 'mentor2.uji@campus.local' },
];

@Injectable()
export class ReportsService {
  private readonly reports: MaintenanceReport[] = [
    {
      id: '1',
      ownerId: 'mentor-1',
      summary: 'Pengecekan panel listrik Gedung IoT lantai 2 selesai; MCB koridor timur diganti.',
    },
    {
      id: '2',
      ownerId: 'mentor-2',
      summary: 'Perbaikan saluran pembuangan AC ruang laboratorium RPL telah diuji tanpa kebocoran.',
    },
  ];

  findOneForOwner(reportId: string, requesterId: string): MaintenanceReport {
    const report = this.reports.find((item) => item.id === reportId);
    if (!report) {
      throw new NotFoundException(`Laporan perawatan dengan id "${reportId}" tidak ditemukan`);
    }
    if (report.ownerId !== requesterId) {
      throw new ForbiddenException('Anda tidak memiliki izin mengakses laporan milik akun lain');
    }
    return report;
  }
}
