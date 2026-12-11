import { Module } from '@nestjs/common';
import { AdminReportsController } from './admin/admin-reports.controller';
import { AdminReportsService } from './services/admin-reports.service';

@Module({
  controllers: [AdminReportsController],
  providers: [AdminReportsService],
})
export class ReportsModule {}
