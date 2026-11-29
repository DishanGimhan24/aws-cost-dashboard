export type PaymentStatus = "PAID" | "UNPAID" | "FAILED";

export interface BillingRecord {
  AccountId: string;
  PaymentStatus: PaymentStatus;
  AccountName: string;
  /** Numeric string returned by the API, e.g. "16.82" */
  CostUSD: string;
  /** Format YYYY-MM */
  Month: string;
}

export interface CostSummary {
  total_usd: number;
  paid_usd: number;
  unpaid_usd: number;
}

export interface AwsNotification {
  NotificationId: string;
  AccountId: string;
  AccountName: string;
  Source: string;
  Service: string;
  Title: string;
  Message: string;
  Severity: "CRITICAL" | "WARNING" | "INFO" | string;
  /** ISO 8601 timestamp */
  EventTime: string;
  IsRead: boolean;
}

export interface CostApiResponse {
  count: number;
  summary: CostSummary;
  records: BillingRecord[];
  aws_notifications?: AwsNotification[];
}
