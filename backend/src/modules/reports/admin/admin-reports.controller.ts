import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Roles } from '../../../common/decorators/roles.decorator';
import {
  ApiErrorResponses,
  ApiSuccessResponse,
} from '../../../common/swagger/api-contract.docs';
import { AdminReportsService } from '../services/admin-reports.service';
import {
  ReportDateRangeQueryDto,
  ReportActivityResponseDto,
  ReportSummaryQueryDto,
  ReportSummaryResponseDto,
  RevenueBreakdownResponseDto,
  TopProductsResponseDto,
} from '../dto/report-query.dto';

@ApiTags('M14')
@ApiBearerAuth('BearerAuth')
@Controller('admin/reports')
@Roles(UserRole.ADMIN)
export class AdminReportsController {
  constructor(private readonly reports: AdminReportsService) {}

  @Get('activity')
  @ApiOperation({ summary: 'Khách hàng mới và trạng thái các đơn tạo trong kỳ' })
  @ApiSuccessResponse(200, ReportActivityResponseDto)
  @ApiErrorResponses(400, 401, 403, 429, 500)
  getActivity(@Query() query: ReportDateRangeQueryDto) {
    return this.reports.getActivity(query);
  }

  // API: GET /admin/reports/summary
  @Get('summary')
  @ApiOperation({
    summary: 'Doanh thu ròng và số đơn theo kỳ',
    description:
      'Theo thời điểm giao/nhận hoàn, không chỉ trạng thái hiện tại. Doanh thu không gồm phí vận chuyển. Không trừ hoàn tiền lần nữa. Kỳ chỉ có nhận hoàn vẫn tính và có thể âm.',
  })
  @ApiSuccessResponse(200, ReportSummaryResponseDto)
  @ApiErrorResponses(400, 401, 403, 429, 500)
  getSummary(
    @Query() query: ReportSummaryQueryDto,
  ): Promise<ReportSummaryResponseDto> {
    return this.reports.getSummary(query);
  }

  // API: GET /admin/reports/revenue-breakdown
  @Get('revenue-breakdown')
  @ApiOperation({
    summary: 'Chi tiết doanh thu theo ngày hoặc tháng',
    description:
      'Phục vụ đồng thời biểu đồ và bảng chi tiết; ghi nhận theo thời điểm giao thành công và nhận hàng hoàn, không gồm phí vận chuyển.',
  })
  @ApiSuccessResponse(200, RevenueBreakdownResponseDto)
  @ApiErrorResponses(400, 401, 403, 429, 500)
  getRevenueBreakdown(
    @Query() query: ReportSummaryQueryDto,
  ): Promise<RevenueBreakdownResponseDto> {
    return this.reports.getRevenueBreakdown(query);
  }

  // API: GET /admin/reports/top-products
  @Get('top-products')
  @ApiOperation({
    summary: 'Top 5 lượng bán ròng dương',
    description:
      'Top 5 theo lượng giao trừ nhận hoàn trong kỳ, chỉ số dương; bằng nhau thì xếp ổn định theo ID sản phẩm.',
  })
  @ApiSuccessResponse(200, TopProductsResponseDto)
  @ApiErrorResponses(400, 401, 403, 429, 500)
  getTopProducts(
    @Query() query: ReportDateRangeQueryDto,
  ): Promise<TopProductsResponseDto> {
    return this.reports.getTopProducts(query);
  }
}
