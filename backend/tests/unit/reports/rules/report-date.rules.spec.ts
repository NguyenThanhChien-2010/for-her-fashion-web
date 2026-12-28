import { BadRequestException } from '@nestjs/common';
import { ReportGroupBy } from '../../../../src/modules/reports/constants/report.constants';
import {
  buildPeriodBuckets,
  formatVietnamDate,
  formatVietnamPeriod,
  parseVietnamCalendarDate,
  resolveReportDateRange,
} from '../../../../src/modules/reports/rules/report-date.rules';

describe('report-date.rules', () => {
  describe('parseVietnamCalendarDate', () => {
    it('parses valid calendar dates including leap day', () => {
      expect(parseVietnamCalendarDate('2026-11-17', 'from')).toEqual({
        year: 2026,
        month: 11,
        day: 17,
      });
      expect(parseVietnamCalendarDate('2024-02-29', 'from')).toEqual({
        year: 2024,
        month: 2,
        day: 29,
      });
    });

    it.each([
      '2026-02-29',
      '2026-02-30',
      '2026-04-31',
      '2026-13-01',
      '2026-00-10',
      '2026-11-17T00:00:00Z',
      '17-11-2026',
      'not-a-date',
    ])('rejects invalid calendar date %s with VALIDATION_ERROR', (value) => {
      expect(() => parseVietnamCalendarDate(value, 'from')).toThrow(
        BadRequestException,
      );
    });
  });

  describe('resolveReportDateRange', () => {
    it('converts inclusive [from, to] to half-open UTC interval in Asia/Ho_Chi_Minh', () => {
      const range = resolveReportDateRange('2026-11-17', '2026-11-17', 366);
      expect(range.from).toBe('2026-11-17');
      expect(range.to).toBe('2026-11-17');
      expect(range.dayCount).toBe(1);
      expect(range.startUtc.toISOString()).toBe('2026-11-16T17:00:00.000Z');
      expect(range.endExclusiveUtc.toISOString()).toBe(
        '2026-11-17T17:00:00.000Z',
      );
    });

    it('rejects when from is after to', () => {
      expect(() =>
        resolveReportDateRange('2026-11-25', '2026-11-17', 366),
      ).toThrow(BadRequestException);
    });

    it('rejects when range exceeds maxDays', () => {
      expect(() =>
        resolveReportDateRange('2026-01-01', '2027-01-02', 366),
      ).toThrow(BadRequestException);
    });
  });

  describe('formatVietnamDate & formatVietnamPeriod', () => {
    it('respects UTC+7 midnight boundary', () => {
      const beforeMidnightVn = new Date('2026-11-17T16:59:59.999Z');
      const atMidnightVn = new Date('2026-11-17T17:00:00.000Z');
      const nextMonthVn = new Date('2026-11-30T17:00:00.000Z');

      expect(formatVietnamDate(beforeMidnightVn)).toBe('2026-11-17');
      expect(formatVietnamDate(atMidnightVn)).toBe('2026-11-18');
      expect(formatVietnamPeriod(atMidnightVn, ReportGroupBy.DAY)).toBe(
        '2026-11-18',
      );
      expect(formatVietnamPeriod(nextMonthVn, ReportGroupBy.MONTH)).toBe(
        '2026-12',
      );
    });
  });

  describe('buildPeriodBuckets', () => {
    it('builds continuous daily buckets including zero-activity days', () => {
      expect(
        buildPeriodBuckets('2026-11-29', '2026-12-02', ReportGroupBy.DAY),
      ).toEqual([
        {
          period: '2026-11-29',
          periodStart: '2026-11-29',
          periodEnd: '2026-11-29',
        },
        {
          period: '2026-11-30',
          periodStart: '2026-11-30',
          periodEnd: '2026-11-30',
        },
        {
          period: '2026-12-01',
          periodStart: '2026-12-01',
          periodEnd: '2026-12-01',
        },
        {
          period: '2026-12-02',
          periodStart: '2026-12-02',
          periodEnd: '2026-12-02',
        },
      ]);
    });

    it('builds continuous monthly buckets clamped to [from, to] across year boundary', () => {
      expect(
        buildPeriodBuckets('2026-11-17', '2027-02-10', ReportGroupBy.MONTH),
      ).toEqual([
        {
          period: '2026-11',
          periodStart: '2026-11-17',
          periodEnd: '2026-11-30',
        },
        {
          period: '2026-12',
          periodStart: '2026-12-01',
          periodEnd: '2026-12-31',
        },
        {
          period: '2027-01',
          periodStart: '2027-01-01',
          periodEnd: '2027-01-31',
        },
        {
          period: '2027-02',
          periodStart: '2027-02-01',
          periodEnd: '2027-02-10',
        },
      ]);
    });
  });
});
