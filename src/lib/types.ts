export type TransactionType = "debit" | "credit";

export type TransactionCategory =
  | "Food & Dining"
  | "Shopping"
  | "Bills & Utilities"
  | "Travel & Fuel"
  | "ATM & Cash"
  | "Salary & Income"
  | "Investments & EMI"
  | "Bank & Interest"
  | "UPI & Transfers"
  | "Other";

export interface ParsedTransaction {
  id: string;
  rowIndex: number;
  dateISO: string; // YYYY-MM-DD
  displayDate: string; // DD/MM/YYYY
  valueDate: string;
  narration: string;
  merchant: string;
  channel: string; // UPI, NEFT, IMPS, ATM, POS, ACH, FT, CHQ, etc.
  category: TransactionCategory;
  refNo: string;
  debit: number;
  credit: number;
  closingBalance: number | null;
  type: TransactionType;
}

export interface StatementMetadata {
  accountNumber?: string;
  accountHolder?: string;
  customerId?: string;
  branch?: string;
  ifsc?: string;
  currency: string;
  periodFrom?: string;
  periodTo?: string;
  detectedFormat: "csv-delimited" | "tab-delimited" | "pipe-delimited" | "semicolon-delimited" | "fixed-width";
}

export interface ParsedStatement {
  metadata: StatementMetadata;
  transactions: ParsedTransaction[];
  warnings: string[];
  rawLineCount: number;
  expectedColumnCount?: number;
  columnMapping?: Record<string, string>;
  skippedRows?: Array<{ lineNumber: number; text: string }>;
}

export interface DaySummary {
  dateISO: string; // YYYY-MM-DD
  displayDate: string; // e.g., 04 Nov 2026
  weekday: string; // e.g., Wed
  debitTotal: number;
  creditTotal: number;
  netChange: number;
  debitCount: number;
  creditCount: number;
  transactionCount: number;
  openingBalance: number | null;
  closingBalance: number | null;
  transactions: ParsedTransaction[];
}

export interface CategoryBreakdown {
  category: TransactionCategory;
  debitTotal: number;
  creditTotal: number;
  count: number;
  percentageOfSpend: number;
}

export interface ChannelBreakdown {
  channel: string;
  debitTotal: number;
  creditTotal: number;
  count: number;
  percentageOfSpend: number;
}

export interface WeekdayStat {
  weekdayIndex: number; // 0=Sun..6=Sat
  weekday: string;
  totalDebit: number;
  totalCredit: number;
  dayCount: number;
  avgDebit: number;
}

export interface RecurringMerchant {
  merchant: string;
  category: TransactionCategory;
  count: number;
  totalDebit: number;
  totalCredit: number;
  avgAmount: number;
}

export interface StatementAnalytics {
  totalDebit: number;
  totalCredit: number;
  netFlow: number;
  debitCount: number;
  creditCount: number;
  totalTransactions: number;
  openingBalance: number | null;
  closingBalance: number | null;
  activeDaysCount: number;
  calendarDaysCount: number;
  avgDailySpend: number;
  avgActiveDaySpend: number;
  highestSpendDay: DaySummary | null;
  highestCreditDay: DaySummary | null;
  dateRangeStart: string | null;
  dateRangeEnd: string | null;
  dailySummaries: DaySummary[];
  categoryBreakdown: CategoryBreakdown[];
  channelBreakdown: ChannelBreakdown[];
  weekdayStats: WeekdayStat[];
  recurringMerchants: RecurringMerchant[];
  topMerchants: Array<{ merchant: string; totalDebit: number; totalCredit: number; count: number }>;
}
