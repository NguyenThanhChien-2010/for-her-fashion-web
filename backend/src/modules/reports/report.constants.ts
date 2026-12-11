export const REPORT_TIMEZONE = 'Asia/Ho_Chi_Minh' as const;
export const REPORT_VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;
export const REPORT_DAY_MS = 24 * 60 * 60 * 1000;
export const REPORT_TOP_PRODUCTS_LIMIT = 5;
export const REPORT_MAX_DAY_RANGE_DAYS = 366;
export const REPORT_MAX_MONTH_RANGE_DAYS = 1827;

export enum ReportGroupBy {
  DAY = 'DAY',
  MONTH = 'MONTH',
}

export enum ReportDataStatus {
  CONFIRMED = 'CONFIRMED',
  PENDING_RECONCILIATION = 'PENDING_RECONCILIATION',
}
