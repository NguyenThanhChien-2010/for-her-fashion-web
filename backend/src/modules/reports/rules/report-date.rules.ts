import { BadRequestException } from '@nestjs/common';
import {
  apiErrorPayload,
  ErrorCode,
  ErrorMessage,
} from '../../../common/errors/api-error';
import {
  REPORT_DAY_MS,
  REPORT_VIETNAM_OFFSET_MS,
  ReportGroupBy,
} from '../constants/report.constants';

export interface CalendarDateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export interface ResolvedReportDateRange {
  readonly from: string;
  readonly to: string;
  readonly startUtc: Date;
  readonly endExclusiveUtc: Date;
  readonly dayCount: number;
}

export interface PeriodBucketDescriptor {
  readonly period: string;
  readonly periodStart: string;
  readonly periodEnd: string;
}

const STRICT_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function pad4(value: number): string {
  return String(value).padStart(4, '0');
}

function formatCalendarDate(parts: CalendarDateParts): string {
  return `${pad4(parts.year)}-${pad2(parts.month)}-${pad2(parts.day)}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function parseVietnamCalendarDate(
  value: string,
  field: 'from' | 'to',
): CalendarDateParts {
  const match = STRICT_DATE_REGEX.exec(value);
  if (!match) {
    throw new BadRequestException(
      apiErrorPayload(ErrorCode.VALIDATION_ERROR, ErrorMessage.VALIDATION_ERROR, [
        { field, message: 'Ngày phải có định dạng YYYY-MM-DD.' },
      ]),
    );
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    year < 1970 ||
    year > 9999 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    throw new BadRequestException(
      apiErrorPayload(ErrorCode.VALIDATION_ERROR, ErrorMessage.VALIDATION_ERROR, [
        { field, message: 'Ngày không hợp lệ theo lịch dương.' },
      ]),
    );
  }

  return { year, month, day };
}

export function resolveReportDateRange(
  from: string,
  to: string,
  maxDays: number,
): ResolvedReportDateRange {
  parseVietnamCalendarDate(from, 'from');
  parseVietnamCalendarDate(to, 'to');

  const startUtc = new Date(`${from}T00:00:00.000+07:00`);
  const toStartUtc = new Date(`${to}T00:00:00.000+07:00`);

  if (startUtc.getTime() > toStartUtc.getTime()) {
    throw new BadRequestException(
      apiErrorPayload(ErrorCode.VALIDATION_ERROR, ErrorMessage.VALIDATION_ERROR, [
        {
          field: 'to',
          message: 'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.',
        },
      ]),
    );
  }

  const endExclusiveUtc = new Date(toStartUtc.getTime() + REPORT_DAY_MS);
  const dayCount = Math.round(
    (endExclusiveUtc.getTime() - startUtc.getTime()) / REPORT_DAY_MS,
  );

  if (dayCount > maxDays) {
    throw new BadRequestException(
      apiErrorPayload(ErrorCode.VALIDATION_ERROR, ErrorMessage.VALIDATION_ERROR, [
        {
          field: 'to',
          message: `Khoảng thời gian báo cáo không được vượt quá ${maxDays} ngày.`,
        },
      ]),
    );
  }

  return {
    from,
    to,
    startUtc,
    endExclusiveUtc,
    dayCount,
  };
}

export function formatVietnamDate(date: Date): string {
  const shifted = new Date(date.getTime() + REPORT_VIETNAM_OFFSET_MS);
  return `${pad4(shifted.getUTCFullYear())}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`;
}

export function formatVietnamPeriod(
  date: Date,
  groupBy: ReportGroupBy,
): string {
  const localDate = formatVietnamDate(date);
  return groupBy === ReportGroupBy.MONTH ? localDate.slice(0, 7) : localDate;
}

export function buildPeriodBuckets(
  from: string,
  to: string,
  groupBy: ReportGroupBy,
): PeriodBucketDescriptor[] {
  const fromParts = parseVietnamCalendarDate(from, 'from');
  const toParts = parseVietnamCalendarDate(to, 'to');

  if (groupBy === ReportGroupBy.DAY) {
    const buckets: PeriodBucketDescriptor[] = [];
    let cursorMs = Date.UTC(fromParts.year, fromParts.month - 1, fromParts.day);
    const endMs = Date.UTC(toParts.year, toParts.month - 1, toParts.day);

    while (cursorMs <= endMs) {
      const current = new Date(cursorMs);
      const day = formatCalendarDate({
        year: current.getUTCFullYear(),
        month: current.getUTCMonth() + 1,
        day: current.getUTCDate(),
      });
      buckets.push({
        period: day,
        periodStart: day,
        periodEnd: day,
      });
      cursorMs += REPORT_DAY_MS;
    }
    return buckets;
  }

  const buckets: PeriodBucketDescriptor[] = [];
  let year = fromParts.year;
  let month = fromParts.month;

  while (
    year < toParts.year ||
    (year === toParts.year && month <= toParts.month)
  ) {
    const period = `${pad4(year)}-${pad2(month)}`;
    const monthStart = `${period}-01`;
    const monthEnd = `${period}-${pad2(daysInMonth(year, month))}`;

    buckets.push({
      period,
      periodStart: monthStart < from ? from : monthStart,
      periodEnd: monthEnd > to ? to : monthEnd,
    });

    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  return buckets;
}
