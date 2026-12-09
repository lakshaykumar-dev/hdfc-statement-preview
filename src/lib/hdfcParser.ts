import type {
  ParsedStatement,
  ParsedTransaction,
  StatementMetadata,
  TransactionCategory,
} from "./types";

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

const DATE_TOKEN_REGEX =
  /^(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}|\d{1,2}[\s\-][A-Za-z]{3,4}[\s\-]\d{2,4})$/;

const FOOTER_MARKERS = [
  "statement summary",
  "generated on",
  "end of statement",
  "this is a computer generated",
  "opening balance",
  "dr count",
  "cr count",
];

const IGNORE_CONTINUATION_MARKERS = [
  "hdfc bank",
  "page no",
  "page ",
  "account statement",
  "statement of account",
  "statement from",
  "account no",
  "account number",
  "account branch",
  "account holder",
  "account status",
  "account type",
  "a/c open",
  "cust id",
  "customer id",
  "customer name",
  "joint holder",
  "nomination",
  "rtgs/neft",
  "ifsc",
  "micr",
  "branch code",
  "product code",
  "currency :",
  "regd. office",
  "registered office",
  "drawing power",
  "od limit",
  "sanctioned limit",
  "ckyc",
  "email :",
  "phone",
  "city :",
  "state :",
  "pin :",
  "country :",
  "date ",
  "tran date",
  "txn date",
  "narration",
];

function isPageHeaderOrNoiseLine(rawLine: string, delimiter: string | null): boolean {
  const trimmed = rawLine.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();

  if (IGNORE_CONTINUATION_MARKERS.some((m) => lower.startsWith(m))) {
    return true;
  }

  if (
    /\b(ifsc|micr|branch\s*code|product\s*code|cust(?:omer)?\s*id|page\s*no)\s*:/i.test(trimmed) ||
    /^page\s+\d+(?:\s+of\s+\d+)?$/i.test(trimmed) ||
    /^:\s*(?:HDFC\d|[A-Z]{4}0[A-Z0-9]{6})/i.test(trimmed)
  ) {
    return true;
  }

  // Repeated column header row on subsequent pages
  const parts = delimiter !== null ? splitDelimitedLine(rawLine, delimiter) : trimmed.split(/\s{2,}/);
  if (parts.length >= 4 && mapColumns(parts) !== null) {
    return true;
  }

  return false;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function parseStatementDate(raw: string): { dateISO: string; displayDate: string } | null {
  const cleaned = raw.trim().replace(/^"+|"+$/g, "").trim();
  if (!cleaned) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  let match = cleaned.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (isValidDateParts(year, month, day)) {
      return {
        dateISO: `${year}-${pad2(month)}-${pad2(day)}`,
        displayDate: `${pad2(day)}/${pad2(month)}/${year}`,
      };
    }
  }

  // DD/MM/YY or DD/MM/YYYY or DD-MM-YY or DD-MM-YYYY
  match = cleaned.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (match) {
    const day = Number(match[1]);
    const month = Number(match[2]);
    let year = Number(match[3]);
    if (match[3].length === 2) {
      year = year >= 70 ? 1900 + year : 2000 + year;
    }
    if (isValidDateParts(year, month, day)) {
      return {
        dateISO: `${year}-${pad2(month)}-${pad2(day)}`,
        displayDate: `${pad2(day)}/${pad2(month)}/${year}`,
      };
    }
  }

  // DD MMM YYYY or DD-MMM-YY
  match = cleaned.match(/^(\d{1,2})[\s\-]([A-Za-z]{3,4})[\s\-](\d{2,4})$/);
  if (match) {
    const day = Number(match[1]);
    const month = MONTH_MAP[match[2].toLowerCase()];
    let year = Number(match[3]);
    if (match[3].length === 2) {
      year = year >= 70 ? 1900 + year : 2000 + year;
    }
    if (month && isValidDateParts(year, month, day)) {
      return {
        dateISO: `${year}-${pad2(month)}-${pad2(day)}`,
        displayDate: `${pad2(day)}/${pad2(month)}/${year}`,
      };
    }
  }

  return null;
}

function isValidDateParts(year: number, month: number, day: number): boolean {
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function parseAmount(raw: string | undefined): number {
  if (!raw) return 0;
  let cleaned = raw
    .trim()
    .replace(/^"+|"+$/g, "")
    .replace(/[₹$€£,]/g, "")
    .replace(/\b(INR|Rs\.?|CR|DR)\b/gi, "")
    .trim();

  if (!cleaned || cleaned === "-" || cleaned === "--" || cleaned === ".") {
    return 0;
  }

  let negative = false;
  if (cleaned.startsWith("(") && cleaned.endsWith(")")) {
    negative = true;
    cleaned = cleaned.slice(1, -1).trim();
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num)) return 0;
  return negative ? -num : num;
}

function parseNullableAmount(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .replace(/^"+|"+$/g, "")
    .replace(/[₹$€£,]/g, "")
    .replace(/\b(INR|Rs\.?|CR|DR)\b/gi, "")
    .trim();
  if (!cleaned || cleaned === "-" || cleaned === "--") return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  if (delimiter === "\t" || delimiter === "|") {
    // Handle optional quotes even in tab/pipe files, plus trim padding
    return parseQuotedLine(line, delimiter);
  }
  return parseQuotedLine(line, delimiter);
}

function parseQuotedLine(line: string, delimiter: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function isSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  return /^[\-=*_+\s|]+$/.test(trimmed);
}

interface ColumnMap {
  dateIdx: number;
  valueDateIdx: number;
  narrationIdx: number;
  refIdx: number;
  debitIdx: number;
  creditIdx: number;
  amountIdx: number;
  drCrIdx: number;
  balanceIdx: number;
}

function mapColumns(headers: string[]): ColumnMap | null {
  const normalized = headers.map((h) =>
    h
      .toLowerCase()
      .replace(/^"+|"+$/g, "")
      .replace(/[._:]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  );

  let dateIdx = -1;
  let valueDateIdx = -1;
  let narrationIdx = -1;
  let refIdx = -1;
  let debitIdx = -1;
  let creditIdx = -1;
  let amountIdx = -1;
  let drCrIdx = -1;
  let balanceIdx = -1;

  normalized.forEach((h, idx) => {
    if (!h) return;
    const hasDebitWord = h.includes("debit") || h.includes("withdrawal") || /\bdr\b/.test(h);
    const hasCreditWord = h.includes("credit") || h.includes("deposit") || /\bcr\b/.test(h);

    if (
      valueDateIdx === -1 &&
      (h.includes("value dt") || h.includes("value dat") || h.includes("value date") || h.includes("val dt"))
    ) {
      valueDateIdx = idx;
    } else if (
      dateIdx === -1 &&
      (h === "date" ||
        h === "dt" ||
        h.includes("txn date") ||
        h.includes("txn dt") ||
        h.includes("tran date") ||
        h.includes("trans date") ||
        h.includes("transaction date") ||
        h.includes("post date") ||
        h.includes("posting date") ||
        h.startsWith("date"))
    ) {
      dateIdx = idx;
    } else if (
      narrationIdx === -1 &&
      (h.includes("narration") ||
        h.includes("particular") ||
        h.includes("description") ||
        h.includes("remark") ||
        h.includes("detail"))
    ) {
      narrationIdx = idx;
    } else if (
      refIdx === -1 &&
      (h.includes("chq") || h.includes("ref") || h.includes("utr") || h.includes("cheque"))
    ) {
      refIdx = idx;
    } else if (
      drCrIdx === -1 &&
      ((hasDebitWord && hasCreditWord) ||
        h === "type" ||
        h.includes("txn type") ||
        h.includes("dr/cr") ||
        h.includes("dr cr") ||
        h.includes("cr dr") ||
        h.includes("indicator"))
    ) {
      drCrIdx = idx;
    } else if (debitIdx === -1 && hasDebitWord && !hasCreditWord) {
      debitIdx = idx;
    } else if (creditIdx === -1 && hasCreditWord && !hasDebitWord) {
      creditIdx = idx;
    } else if (balanceIdx === -1 && (h.includes("closing") || h.includes("balance") || h === "bal")) {
      balanceIdx = idx;
    } else if (amountIdx === -1 && (h.includes("amount") || h === "amt" || h.endsWith(" amt"))) {
      amountIdx = idx;
    }
  });

  const hasDate = dateIdx !== -1;
  const hasMoney = debitIdx !== -1 || creditIdx !== -1 || amountIdx !== -1;
  const hasContext = narrationIdx !== -1 || balanceIdx !== -1;

  if (!hasDate || !hasMoney || !hasContext) {
    return null;
  }

  return {
    dateIdx,
    valueDateIdx,
    narrationIdx,
    refIdx,
    debitIdx,
    creditIdx,
    amountIdx,
    drCrIdx,
    balanceIdx,
  };
}

interface FixedWidthColumn {
  index: number;
  start: number;
  end: number;
  isNumeric: boolean;
}

interface DetectedLayout {
  headerLineIndex: number;
  delimiter: string | null; // null means fixed-width / space-aligned
  format: StatementMetadata["detectedFormat"];
  headers: string[];
  columns: ColumnMap;
  fixedColumns?: FixedWidthColumn[];
}

function detectHeaderAndFormat(lines: string[]): DetectedLayout | null {
  const candidates: Array<{
    delimiter: string;
    format: StatementMetadata["detectedFormat"];
  }> = [
    { delimiter: "\t", format: "tab-delimited" },
    { delimiter: "|", format: "pipe-delimited" },
    { delimiter: ",", format: "csv-delimited" },
    { delimiter: ";", format: "semicolon-delimited" },
  ];

  const scanLimit = Math.min(lines.length, 250);

  for (let i = 0; i < scanLimit; i++) {
    const line = lines[i];
    if (!line || isSeparatorLine(line)) continue;

    for (const cand of candidates) {
      if (!line.includes(cand.delimiter)) continue;
      const parts = splitDelimitedLine(line, cand.delimiter);
      while (parts.length > 0 && parts[parts.length - 1] === "") {
        parts.pop();
      }
      if (parts.length < 4) continue;
      const cols = mapColumns(parts);
      if (cols) {
        return {
          headerLineIndex: i,
          delimiter: cand.delimiter,
          format: cand.format,
          headers: parts,
          columns: cols,
        };
      }
    }

    // Try fixed-width (multi-space separated header)
    const spaceParts = line.trim().split(/\s{2,}/);
    if (spaceParts.length >= 4) {
      const cols = mapColumns(spaceParts);
      if (cols) {
        const fixedColumns = computeFixedWidthColumns(line, spaceParts, cols);
        return {
          headerLineIndex: i,
          delimiter: null,
          format: "fixed-width",
          headers: spaceParts,
          columns: cols,
          fixedColumns,
        };
      }
    }
  }

  return null;
}

function computeFixedWidthColumns(
  headerLine: string,
  headers: string[],
  cols: ColumnMap
): FixedWidthColumn[] {
  const result: FixedWidthColumn[] = [];
  let cursor = 0;
  for (let idx = 0; idx < headers.length; idx++) {
    const h = headers[idx];
    const start = headerLine.indexOf(h, cursor);
    const actualStart = start >= 0 ? start : cursor;
    const actualEnd = actualStart + h.length;
    cursor = actualEnd;
    const isNumeric =
      idx === cols.debitIdx ||
      idx === cols.creditIdx ||
      idx === cols.amountIdx ||
      idx === cols.balanceIdx;
    result.push({
      index: idx,
      start: actualStart,
      end: actualEnd,
      isNumeric,
    });
  }
  return result;
}

function extractMetadata(lines: string[], headerIndex: number, format: StatementMetadata["detectedFormat"]): StatementMetadata {
  const meta: StatementMetadata = {
    currency: "INR",
    detectedFormat: format,
  };

  const preamble = lines.slice(0, Math.max(0, headerIndex)).join("\n");

  const accMatch = preamble.match(/(?:Account\s*(?:No|Number|#)|A\/C\s*No)\s*[:\-]?\s*([0-9X*]{6,20})/i);
  if (accMatch) meta.accountNumber = accMatch[1].trim();

  const custMatch = preamble.match(/(?:Cust(?:omer)?\s*ID)\s*[:\-]?\s*([A-Za-z0-9]+)/i);
  if (custMatch) meta.customerId = custMatch[1].trim();

  const holderMatch = preamble.match(/(?:Account\s*Holder|Customer\s*Name|Name)\s*[:\-]\s*([^\n,|]+)/i);
  if (holderMatch) meta.accountHolder = holderMatch[1].trim();

  const branchMatch = preamble.match(/(?:Account\s*Branch|Branch)\s*[:\-]\s*([^\n,|]+)/i);
  if (branchMatch) meta.branch = branchMatch[1].trim();

  const ifscMatch = preamble.match(/(?:IFSC|RTGS\/NEFT\s*IFSC)\s*[:\-]?\s*(HDFC[0-9A-Z]{7})/i);
  if (ifscMatch) meta.ifsc = ifscMatch[1].trim().toUpperCase();

  const currMatch = preamble.match(/Currency\s*[:\-]\s*([A-Z]{3})/i);
  if (currMatch) meta.currency = currMatch[1].trim();

  const periodMatch = preamble.match(
    /(?:Statement\s*From|Period|From)\s*[:\-]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{1,2}[\s\-][A-Za-z]{3}[\s\-]\d{2,4})\s*(?:To|-|–)\s*[:\-]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{1,2}[\s\-][A-Za-z]{3}[\s\-]\d{2,4})/i
  );
  if (periodMatch) {
    meta.periodFrom = periodMatch[1].trim();
    meta.periodTo = periodMatch[2].trim();
  }

  return meta;
}

export function extractChannelAndMerchant(narration: string): {
  channel: string;
  merchant: string;
  category: TransactionCategory;
} {
  const clean = narration.replace(/\s+/g, " ").trim();
  const upper = clean.toUpperCase();

  let channel = "OTHER";
  let merchant = clean;

  if (upper.startsWith("UPI-") || upper.startsWith("UPI/") || upper.includes("UPI-")) {
    channel = "UPI";
    const parts = clean.split(/[-/]/).map((p) => p.trim()).filter(Boolean);
    // Typical HDFC UPI: UPI-MERCHANT NAME-HANDLE@BANK-IFSC-REF-REMARK
    if (parts.length >= 2) {
      const candidate = parts[1];
      if (candidate && !/^\d{6,}$/.test(candidate)) {
        merchant = candidate;
      } else if (parts[2]) {
        merchant = parts[2].split("@")[0];
      }
    }
  } else if (upper.startsWith("NEFT") || upper.includes("NEFT CR") || upper.includes("NEFT DR")) {
    channel = "NEFT";
    const parts = clean.split(/[-/]/).map((p) => p.trim()).filter(Boolean);
    merchant = parts.find((p, i) => i > 0 && !/^(CR|DR|[A-Z]{4}0[A-Z0-9]{6}|N\d+)$/i.test(p)) || parts[1] || clean;
  } else if (upper.startsWith("IMPS")) {
    channel = "IMPS";
    const parts = clean.split(/[-/]/).map((p) => p.trim()).filter(Boolean);
    merchant = parts.find((p, i) => i > 0 && !/^\d{6,}$/.test(p) && !/^(CR|DR)$/i.test(p)) || clean;
  } else if (upper.startsWith("RTGS")) {
    channel = "RTGS";
    const parts = clean.split(/[-/]/).map((p) => p.trim()).filter(Boolean);
    merchant = parts[2] || parts[1] || clean;
  } else if (upper.includes("ATM") || upper.startsWith("ATW") || upper.startsWith("NWD")) {
    channel = "ATM";
    merchant = clean.replace(/^(ATW|NWD|ATM[\s\-]*(CASH\s*)?(WDL|CWD)?[\s\-]*)/i, "").trim() || "ATM Cash Withdrawal";
  } else if (upper.startsWith("POS") || upper.includes("POS ")) {
    channel = "POS";
    const cleanedPos = clean.replace(/^POS[\s\-]*(\d+X+\d+[\s\-]*)?/i, "").trim();
    merchant = cleanedPos.split(/[-/]/)[0]?.trim() || cleanedPos || "POS Purchase";
  } else if (upper.startsWith("ACH") || upper.startsWith("NACH")) {
    channel = "ACH";
    const parts = clean.split(/[-/]/).map((p) => p.trim()).filter(Boolean);
    merchant = parts[1] || clean;
  } else if (upper.startsWith("FT-") || upper.startsWith("FT ") || upper.includes("FUNDS TRANSFER")) {
    channel = "FT";
    const parts = clean.split(/[-/]/).map((p) => p.trim()).filter(Boolean);
    merchant = parts[parts.length - 1] || clean;
  } else if (upper.startsWith("CHQ") || upper.includes("CHEQUE")) {
    channel = "CHQ";
    merchant = clean;
  } else if (upper.includes("INT.COLL") || upper.includes("INTEREST")) {
    channel = "INTEREST";
    merchant = "HDFC Bank Interest";
  }

  merchant = merchant.replace(/\s+/g, " ").trim().slice(0, 48);
  if (!merchant) merchant = clean.slice(0, 48);

  const category = categorizeTransaction(upper, channel);
  return { channel, merchant, category };
}

function categorizeTransaction(upperNarration: string, channel: string): TransactionCategory {
  if (
    upperNarration.includes("SALARY") ||
    upperNarration.includes("PAYROLL") ||
    upperNarration.includes("STIPEND") ||
    upperNarration.includes("BONUS") ||
    upperNarration.includes("DIVIDEND") ||
    upperNarration.includes("REFUND")
  ) {
    return "Salary & Income";
  }

  if (
    channel === "INTEREST" ||
    upperNarration.includes("INT.COLL") ||
    upperNarration.includes("SMS CHARGE") ||
    upperNarration.includes("ANNUAL FEE") ||
    upperNarration.includes("SERVICE CHARGE") ||
    upperNarration.includes("GST") ||
    upperNarration.includes("AMB NON MAINT")
  ) {
    return "Bank & Interest";
  }

  if (channel === "ATM" || upperNarration.includes("CASH WDL") || upperNarration.includes("ATM CWD")) {
    return "ATM & Cash";
  }

  if (
    upperNarration.includes("SWIGGY") ||
    upperNarration.includes("ZOMATO") ||
    upperNarration.includes("BLINKIT") ||
    upperNarration.includes("ZEPTO") ||
    upperNarration.includes("INSTAMART") ||
    upperNarration.includes("BIGBASKET") ||
    upperNarration.includes("STARBUCKS") ||
    upperNarration.includes("DOMINOS") ||
    upperNarration.includes("MCDONALD") ||
    upperNarration.includes("KFC") ||
    upperNarration.includes("CAFE") ||
    upperNarration.includes("RESTAURANT") ||
    upperNarration.includes("BAKERY") ||
    upperNarration.includes("FOOD")
  ) {
    return "Food & Dining";
  }

  if (
    upperNarration.includes("AMAZON") ||
    upperNarration.includes("FLIPKART") ||
    upperNarration.includes("MYNTRA") ||
    upperNarration.includes("AJIO") ||
    upperNarration.includes("NYKAA") ||
    upperNarration.includes("DMART") ||
    upperNarration.includes("RELIANCE RETAIL") ||
    upperNarration.includes("CROMA") ||
    upperNarration.includes("DECATHLON") ||
    upperNarration.includes("MALL") ||
    upperNarration.includes("STORE")
  ) {
    return "Shopping";
  }

  if (
    upperNarration.includes("ELECTRICITY") ||
    upperNarration.includes("BESCOM") ||
    upperNarration.includes("TATA POWER") ||
    upperNarration.includes("ADANI") ||
    upperNarration.includes("AIRTEL") ||
    upperNarration.includes("JIO") ||
    upperNarration.includes("VODAFONE") ||
    upperNarration.includes("BROADBAND") ||
    upperNarration.includes("RECHARGE") ||
    upperNarration.includes("BBPS") ||
    upperNarration.includes("BILLPAY") ||
    upperNarration.includes("NETFLIX") ||
    upperNarration.includes("SPOTIFY") ||
    upperNarration.includes("GAS") ||
    upperNarration.includes("WATER") ||
    upperNarration.includes("RENT")
  ) {
    return "Bills & Utilities";
  }

  if (
    upperNarration.includes("UBER") ||
    upperNarration.includes("OLA") ||
    upperNarration.includes("RAPIDO") ||
    upperNarration.includes("METRO") ||
    upperNarration.includes("IRCTC") ||
    upperNarration.includes("MAKEMYTRIP") ||
    upperNarration.includes("INDIGO") ||
    upperNarration.includes("PETROL") ||
    upperNarration.includes("FUEL") ||
    upperNarration.includes("BPCL") ||
    upperNarration.includes("HPCL") ||
    upperNarration.includes("IOCL") ||
    upperNarration.includes("SHELL") ||
    upperNarration.includes("FASTAG") ||
    upperNarration.includes("TOLL")
  ) {
    return "Travel & Fuel";
  }

  if (
    channel === "ACH" ||
    upperNarration.includes("SIP") ||
    upperNarration.includes("MUTUAL FUND") ||
    upperNarration.includes("ZERODHA") ||
    upperNarration.includes("GROWW") ||
    upperNarration.includes("UPSTOX") ||
    upperNarration.includes("EMI") ||
    upperNarration.includes("LOAN") ||
    upperNarration.includes("INSURANCE") ||
    upperNarration.includes("LIC")
  ) {
    return "Investments & EMI";
  }

  if (channel === "UPI" || channel === "NEFT" || channel === "IMPS" || channel === "RTGS" || channel === "FT") {
    return "UPI & Transfers";
  }

  return "Other";
}

interface MoneyToken {
  raw: string;
  value: number;
  suffix: string;
  start: number;
  end: number;
}

function findMoneyTokens(line: string): MoneyToken[] {
  const tokens: MoneyToken[] = [];
  const regex = /(?:^|\s)(-?(?:\d{1,3}(?:,\d{2,3})*|\d+)\.\d{2})(?:\s*(Cr|Dr))?(?=\s|$)/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    const numStr = match[1];
    const suffix = (match[2] || "").toUpperCase();
    const numVal = Number(numStr.replace(/,/g, ""));
    if (!Number.isFinite(numVal)) continue;
    const offsetInMatch = match[0].indexOf(numStr);
    const start = match.index + offsetInMatch;
    const end = match.index + match[0].length;
    tokens.push({
      raw: match[0].trim(),
      value: numVal,
      suffix,
      start,
      end,
    });
  }
  return tokens;
}

function findLastDateTokenBefore(
  line: string,
  maxEnd: number
): { date: { dateISO: string; displayDate: string }; start: number; end: number } | null {
  const slice = line.slice(0, maxEnd);
  const dateRegex =
    /(?:^|\s)(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}|\d{1,2}[\s\-][A-Za-z]{3,4}[\s\-]\d{2,4})(?=\s|$)/g;
  let last: { date: { dateISO: string; displayDate: string }; start: number; end: number } | null = null;
  let match: RegExpExecArray | null;
  while ((match = dateRegex.exec(slice)) !== null) {
    const parsed = parseStatementDate(match[1]);
    if (parsed) {
      const start = match.index + match[0].indexOf(match[1]);
      const end = start + match[1].length;
      last = { date: parsed, start, end };
    }
  }
  return last;
}

interface ExtractedFixedRow {
  date: { dateISO: string; displayDate: string };
  valueDate: string;
  narration: string;
  refNo: string;
  debit: number;
  credit: number;
  closingBalance: number | null;
  pendingSingleAmount?: {
    amount: number;
    suffix: string;
    tokenCenter: number;
  };
}

function extractFixedWidthBlock(
  blockLines: string[],
  columns: ColumnMap,
  fixedColumns: FixedWidthColumn[]
): ExtractedFixedRow | null {
  const firstLine = blockLines[0];
  const leadingDateMatch = firstLine.match(
    /^\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}|\d{1,2}[\s\-][A-Za-z]{3,4}[\s\-]\d{2,4})(?=\s|$)/
  );
  if (!leadingDateMatch) return null;

  const parsedDate = parseStatementDate(leadingDateMatch[1]);
  if (!parsedDate) return null;

  const dateEndIdx = (leadingDateMatch.index ?? 0) + leadingDateMatch[0].length;

  // Locate which line in the transaction block holds the trailing money columns
  let moneyLineIdx = -1;
  let moneyTokens: MoneyToken[] = [];
  for (let idx = 0; idx < blockLines.length; idx++) {
    const searchStart = idx === 0 ? dateEndIdx : 0;
    const found = findMoneyTokens(blockLines[idx].slice(searchStart)).map((t) => ({
      ...t,
      start: t.start + searchStart,
      end: t.end + searchStart,
    }));
    if (found.length >= 1) {
      // Prefer the line that has balance + amount (2+ money tokens) or line 0 if it has >=1
      if (idx === 0 || found.length >= 2 || moneyLineIdx === -1) {
        moneyLineIdx = idx;
        moneyTokens = found;
        if (found.length >= 2) break;
      }
    }
  }

  // If still no money tokens found anywhere, fall back to positional fixed-width splitting
  if (moneyLineIdx === -1 || moneyTokens.length === 0) {
    const fields = splitFixedWidthLine(firstLine, fixedColumns);
    const extraLines = blockLines
      .slice(1)
      .map((l) => l.trim())
      .filter(Boolean);
    const narration = [fields[columns.narrationIdx] || "", ...extraLines]
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    return {
      date: parsedDate,
      valueDate: parsedDate.displayDate,
      narration: narration || "Bank Transaction",
      refNo: columns.refIdx >= 0 ? (fields[columns.refIdx] || "").trim() : "",
      debit: columns.debitIdx >= 0 ? Math.abs(parseAmount(fields[columns.debitIdx])) : 0,
      credit: columns.creditIdx >= 0 ? Math.abs(parseAmount(fields[columns.creditIdx])) : 0,
      closingBalance: columns.balanceIdx >= 0 ? parseNullableAmount(fields[columns.balanceIdx]) : null,
    };
  }

  const targetLine = blockLines[moneyLineIdx];
  const minPrefixEnd = moneyLineIdx === 0 ? dateEndIdx : 0;

  // Check if Value Date sits immediately before the money tokens
  const firstMoneyStart = moneyTokens[0].start;
  // Take at most 3 trailing money tokens (Debit, Credit, Closing Balance)
  const trailingCount = Math.min(moneyTokens.length, columns.balanceIdx >= 0 ? 3 : 2);
  const trailingTokens = moneyTokens.slice(moneyTokens.length - trailingCount);

  // Look for Value Date right before the trailing money tokens (or anywhere after dateEndIdx)
  let valueDateInfo = findLastDateTokenBefore(targetLine, trailingTokens[0].start);
  if (valueDateInfo && valueDateInfo.start < minPrefixEnd) {
    valueDateInfo = null;
  }

  // Re-filter money tokens to only those AFTER Value Date (if Value Date was found)
  const rowMoneyTokens = valueDateInfo
    ? moneyTokens.filter((t) => t.start >= valueDateInfo!.end)
    : trailingTokens;
  const activeMoneyTokens = rowMoneyTokens.length > 0 ? rowMoneyTokens : trailingTokens;

  const moneyBlockStart = activeMoneyTokens[0].start;
  const structuredBoundaryStart = valueDateInfo ? valueDateInfo.start : moneyBlockStart;

  // Extract optional Chq./Ref.No. immediately before Value Date (or before money block)
  let refNo = "";
  let narrationEndOnTarget = structuredBoundaryStart;
  if (columns.refIdx >= 0 && columns.refIdx < (columns.valueDateIdx >= 0 ? columns.valueDateIdx : columns.balanceIdx)) {
    const beforeStructured = targetLine.slice(minPrefixEnd, structuredBoundaryStart);
    const refMatch = beforeStructured.match(/\s+([A-Za-z0-9\/\-]{4,})\s*$/);
    if (refMatch && !/^[A-Za-z]+$/.test(refMatch[1])) {
      refNo = refMatch[1].trim();
      narrationEndOnTarget = minPrefixEnd + (refMatch.index ?? beforeStructured.length);
    }
  } else if (firstMoneyStart < structuredBoundaryStart) {
    narrationEndOnTarget = structuredBoundaryStart;
  }

  // Build narration across all lines in the block
  const narrationParts: string[] = [];
  for (let idx = 0; idx < blockLines.length; idx++) {
    if (idx === 0 && idx === moneyLineIdx) {
      narrationParts.push(blockLines[0].slice(dateEndIdx, narrationEndOnTarget).trim());
    } else if (idx === 0) {
      narrationParts.push(blockLines[0].slice(dateEndIdx).trim());
    } else if (idx === moneyLineIdx) {
      narrationParts.push(blockLines[idx].slice(0, narrationEndOnTarget).trim());
    } else {
      narrationParts.push(blockLines[idx].trim());
    }
  }
  const narration = narrationParts.filter(Boolean).join(" ").replace(/\s+/g, " ").trim() || "Bank Transaction";

  let closingBalance: number | null = null;
  let amountTokens = activeMoneyTokens;

  if (columns.balanceIdx >= 0 && activeMoneyTokens.length >= 1) {
    closingBalance = activeMoneyTokens[activeMoneyTokens.length - 1].value;
    amountTokens = activeMoneyTokens.slice(0, activeMoneyTokens.length - 1);
  }

  let debit = 0;
  let credit = 0;
  let pendingSingleAmount: ExtractedFixedRow["pendingSingleAmount"];

  if (amountTokens.length >= 2) {
    const firstAmt = Math.abs(amountTokens[amountTokens.length - 2].value);
    const secondAmt = Math.abs(amountTokens[amountTokens.length - 1].value);
    if (columns.creditIdx >= 0 && columns.debitIdx >= 0 && columns.creditIdx < columns.debitIdx) {
      credit = firstAmt;
      debit = secondAmt;
    } else {
      debit = firstAmt;
      credit = secondAmt;
    }
  } else if (amountTokens.length === 1) {
    const tok = amountTokens[0];
    if (tok.suffix === "DR" || tok.value < 0) {
      debit = Math.abs(tok.value);
    } else if (tok.suffix === "CR") {
      credit = Math.abs(tok.value);
    } else if (columns.debitIdx >= 0 && columns.creditIdx === -1) {
      debit = Math.abs(tok.value);
    } else if (columns.creditIdx >= 0 && columns.debitIdx === -1) {
      credit = Math.abs(tok.value);
    } else {
      pendingSingleAmount = {
        amount: Math.abs(tok.value),
        suffix: tok.suffix,
        tokenCenter: (tok.start + tok.end) / 2,
      };
    }
  }

  return {
    date: parsedDate,
    valueDate: valueDateInfo ? valueDateInfo.date.displayDate : parsedDate.displayDate,
    narration,
    refNo,
    debit,
    credit,
    closingBalance,
    pendingSingleAmount,
  };
}

function splitFixedWidthLine(line: string, fixedColumns: FixedWidthColumn[]): string[] {
  const fields = new Array<string>(fixedColumns.length).fill("");
  if (fixedColumns.length === 0) return fields;

  // Match spans separated by 2 or more spaces so multi-word narrations stay intact
  const tokenRegex = /\S+(?:\s\S+)*/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(line)) !== null) {
    const text = match[0].trim();
    const tStart = match.index;
    const tEnd = tStart + match[0].length;
    const tCenter = (tStart + tEnd) / 2;

    let bestColIdx = 0;
    let bestScore = Number.POSITIVE_INFINITY;

    for (const col of fixedColumns) {
      const overlap = Math.min(tEnd, col.end) - Math.max(tStart, col.start);
      if (overlap > 0) {
        // Strong preference for overlapping header span
        const score = -overlap;
        if (score < bestScore) {
          bestScore = score;
          bestColIdx = col.index;
        }
      } else {
        const anchor = col.isNumeric ? col.end : col.start;
        const dist = Math.min(
          Math.abs(tStart - col.start),
          Math.abs(tEnd - col.end),
          Math.abs(tCenter - anchor)
        );
        if (dist < bestScore) {
          bestScore = dist;
          bestColIdx = col.index;
        }
      }
    }

    fields[bestColIdx] = fields[bestColIdx] ? `${fields[bestColIdx]} ${text}` : text;
  }

  return fields;
}

function fallbackParseUnstructuredLine(line: string): ParsedTransaction | null {
  const trimmed = line.trim();
  const leadingDateMatch = trimmed.match(
    /^(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{1,2}[\s\-][A-Za-z]{3}[\s\-]\d{2,4})\s+(.+)$/
  );
  if (!leadingDateMatch) return null;

  const parsedDate = parseStatementDate(leadingDateMatch[1]);
  if (!parsedDate) return null;

  const rest = leadingDateMatch[2];
  // Check trailing numbers: e.g. ... 1,200.00  45,000.00
  const moneyMatches = [...rest.matchAll(/(?:^|\s)([0-9,]+\.\d{2})(?=\s|$)/g)];
  if (moneyMatches.length < 2) return null;

  const closingBalance = parseNullableAmount(moneyMatches[moneyMatches.length - 1][1]);
  const amount = parseAmount(moneyMatches[moneyMatches.length - 2][1]);
  const firstMoneyIdx = moneyMatches[0].index ?? rest.length;
  const narration = rest.slice(0, firstMoneyIdx).trim() || "Transaction";
  const { channel, merchant, category } = extractChannelAndMerchant(narration);

  return {
    id: `fallback-${parsedDate.dateISO}`,
    rowIndex: 0,
    dateISO: parsedDate.dateISO,
    displayDate: parsedDate.displayDate,
    valueDate: parsedDate.displayDate,
    narration,
    merchant,
    channel,
    category,
    refNo: "",
    debit: amount,
    credit: 0,
    closingBalance,
    type: "debit",
  };
}

function normalizeFieldCount(
  rawFields: string[],
  expectedCount: number,
  narrationIdx: number
): string[] {
  const fields = [...rawFields];
  while (fields.length > expectedCount && fields[fields.length - 1] === "") {
    fields.pop();
  }
  if (fields.length > expectedCount && narrationIdx >= 0 && narrationIdx < expectedCount) {
    const extra = fields.length - expectedCount;
    const mergedNarration = fields
      .slice(narrationIdx, narrationIdx + 1 + extra)
      .filter((s) => s.length > 0)
      .join(", ");
    fields.splice(narrationIdx, 1 + extra, mergedNarration);
  }
  return fields;
}

export function parseHdfcStatement(rawText: string): ParsedStatement {
  const cleanText = rawText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = cleanText.split("\n");
  const warnings: string[] = [];
  const skippedRows: Array<{ lineNumber: number; text: string }> = [];

  const layout = detectHeaderAndFormat(lines);
  if (!layout) {
    throw new Error(
      "Could not detect an HDFC statement header row. Expected columns like Date, Narration, Debit/Withdrawal, Credit/Deposit, and Closing Balance."
    );
  }

  const metadata = extractMetadata(lines, layout.headerLineIndex, layout.format);
  const transactions: ParsedTransaction[] = [];
  const { columns, delimiter, fixedColumns, headers } = layout;

  const columnMapping: Record<string, string> = {};
  if (columns.dateIdx >= 0) columnMapping.date = headers[columns.dateIdx] || `col ${columns.dateIdx + 1}`;
  if (columns.narrationIdx >= 0) columnMapping.narration = headers[columns.narrationIdx] || `col ${columns.narrationIdx + 1}`;
  if (columns.debitIdx >= 0) columnMapping.debit = headers[columns.debitIdx] || `col ${columns.debitIdx + 1}`;
  if (columns.creditIdx >= 0) columnMapping.credit = headers[columns.creditIdx] || `col ${columns.creditIdx + 1}`;
  if (columns.amountIdx >= 0) columnMapping.amount = headers[columns.amountIdx] || `col ${columns.amountIdx + 1}`;
  if (columns.drCrIdx >= 0) columnMapping.drCr = headers[columns.drCrIdx] || `col ${columns.drCrIdx + 1}`;
  if (columns.balanceIdx >= 0) columnMapping.balance = headers[columns.balanceIdx] || `col ${columns.balanceIdx + 1}`;

  if (delimiter === null && fixedColumns) {
    // Fixed-width / multi-line block parsing
    const blocks: Array<{ startLine: number; lines: string[] }> = [];
    let currentBlock: { startLine: number; lines: string[] } | null = null;
    let footerOpeningBalance: number | null = null;

    for (let i = layout.headerLineIndex + 1; i < lines.length; i++) {
      const rawLine = lines[i];
      const trimmed = rawLine.trim();
      if (!trimmed || isSeparatorLine(trimmed)) continue;

      const lowerTrimmed = trimmed.toLowerCase();
      const leadingDateToken = trimmed.split(/\s+/)[0] || "";
      const startsWithDate = Boolean(parseStatementDate(leadingDateToken));

      if (
        !startsWithDate &&
        FOOTER_MARKERS.some((marker) => lowerTrimmed.startsWith(marker) || lowerTrimmed.includes("statement summary"))
      ) {
        const footerText = lines.slice(i).join("\n");
        const openMatch = footerText.match(/Opening\s*Balance\s*[:\-]?\s*([0-9,]+\.\d{2})/i);
        if (openMatch) {
          footerOpeningBalance = parseAmount(openMatch[1]);
        }
        break;
      }

      if (startsWithDate) {
        if (currentBlock) blocks.push(currentBlock);
        currentBlock = { startLine: i + 1, lines: [rawLine] };
      } else {
        const isNoise = isPageHeaderOrNoiseLine(rawLine, null);
        if (isNoise) {
          if (currentBlock) {
            blocks.push(currentBlock);
            currentBlock = null;
          }
        } else if (currentBlock) {
          currentBlock.lines.push(rawLine);
        } else {
          skippedRows.push({ lineNumber: i + 1, text: trimmed.slice(0, 120) });
        }
      }
    }
    if (currentBlock) blocks.push(currentBlock);

    const extractedRows: Array<{ startLine: number; row: ExtractedFixedRow }> = [];
    for (const blk of blocks) {
      const extracted = extractFixedWidthBlock(blk.lines, columns, fixedColumns);
      if (extracted) {
        extractedRows.push({ startLine: blk.startLine, row: extracted });
      }
    }

    // Determine chronological direction so balance delta works for ascending or descending statements
    const isDescending =
      extractedRows.length > 1 &&
      extractedRows[0].row.date.dateISO > extractedRows[extractedRows.length - 1].row.date.dateISO;

    const chronoIndices = extractedRows.map((_, idx) => idx);
    if (isDescending) chronoIndices.reverse();

    // Resolve any pendingSingleAmount using balance delta against previous chronological balance
    let runningPrevBal: number | null = footerOpeningBalance;
    const resolvedDebitCenters: number[] = [];
    const resolvedCreditCenters: number[] = [];

    for (const idx of chronoIndices) {
      const r = extractedRows[idx].row;
      if (r.pendingSingleAmount) {
        const amt = r.pendingSingleAmount.amount;
        const center = r.pendingSingleAmount.tokenCenter;
        if (runningPrevBal !== null && r.closingBalance !== null) {
          const diffDebit = Math.abs(runningPrevBal - amt - r.closingBalance);
          const diffCredit = Math.abs(runningPrevBal + amt - r.closingBalance);
          if (diffCredit < 0.05 && diffDebit >= 0.05) {
            r.credit = amt;
            r.pendingSingleAmount = undefined;
            resolvedCreditCenters.push(center);
          } else if (diffDebit < 0.05 && diffCredit >= 0.05) {
            r.debit = amt;
            r.pendingSingleAmount = undefined;
            resolvedDebitCenters.push(center);
          } else if (r.closingBalance > runningPrevBal) {
            r.credit = amt;
            r.pendingSingleAmount = undefined;
            resolvedCreditCenters.push(center);
          } else {
            r.debit = amt;
            r.pendingSingleAmount = undefined;
            resolvedDebitCenters.push(center);
          }
        }
      }
      if (r.closingBalance !== null) {
        runningPrevBal = r.closingBalance;
      }
    }

    const avg = (nums: number[]): number | null =>
      nums.length > 0 ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
    const avgDebitCenter = avg(resolvedDebitCenters);
    const avgCreditCenter = avg(resolvedCreditCenters);

    // Fallback for any remaining unresolved row (typically only the very first chronological row if no footer opening balance)
    const debitCol = columns.debitIdx >= 0 ? fixedColumns[columns.debitIdx] : undefined;
    const creditCol = columns.creditIdx >= 0 ? fixedColumns[columns.creditIdx] : undefined;
    for (const { row: r } of extractedRows) {
      if (!r.pendingSingleAmount) continue;
      const amt = r.pendingSingleAmount.amount;
      const center = r.pendingSingleAmount.tokenCenter;
      const upperNarr = r.narration.toUpperCase();
      const looksCredit =
        upperNarr.includes("NEFT CR") ||
        upperNarr.includes("RTGS CR") ||
        upperNarr.includes("FT - CR") ||
        upperNarr.includes("SALARY") ||
        upperNarr.includes("INT.COLL") ||
        upperNarr.includes("INTEREST") ||
        upperNarr.includes("REFUND") ||
        upperNarr.includes("DIVIDEND");

      if (looksCredit) {
        r.credit = amt;
      } else if (avgDebitCenter !== null && avgCreditCenter !== null) {
        if (Math.abs(center - avgCreditCenter) < Math.abs(center - avgDebitCenter)) {
          r.credit = amt;
        } else {
          r.debit = amt;
        }
      } else if (avgDebitCenter !== null) {
        if (center > avgDebitCenter + 10) r.credit = amt;
        else r.debit = amt;
      } else if (avgCreditCenter !== null) {
        if (center < avgCreditCenter - 10) r.debit = amt;
        else r.credit = amt;
      } else if (debitCol && creditCol) {
        const distDebit = Math.abs(center - (debitCol.start + debitCol.end) / 2);
        const distCredit = Math.abs(center - (creditCol.start + creditCol.end) / 2);
        if (distCredit < distDebit) r.credit = amt;
        else r.debit = amt;
      } else {
        r.debit = amt;
      }
      r.pendingSingleAmount = undefined;
    }

    for (const { startLine, row: r } of extractedRows) {
      if (r.debit === 0 && r.credit === 0) {
        warnings.push(`Row ${startLine} (${r.date.displayDate}) had 0.00 for both debit and credit.`);
      }
      const { channel, merchant, category } = extractChannelAndMerchant(r.narration);
      transactions.push({
        id: `txn-${startLine}-${r.date.dateISO}`,
        rowIndex: startLine,
        dateISO: r.date.dateISO,
        displayDate: r.date.displayDate,
        valueDate: r.valueDate,
        narration: r.narration,
        merchant,
        channel,
        category,
        refNo: r.refNo,
        debit: r.debit,
        credit: r.credit,
        closingBalance: r.closingBalance,
        type: r.credit > r.debit ? "credit" : "debit",
      });
    }
  } else {
    for (let i = layout.headerLineIndex + 1; i < lines.length; i++) {
      const rawLine = lines[i];
      const trimmed = rawLine.trim();
      if (!trimmed || isSeparatorLine(trimmed)) continue;

      const rawFields = splitDelimitedLine(rawLine, delimiter || ",");
      const fields = normalizeFieldCount(rawFields, headers.length, columns.narrationIdx);

      const rawDateCandidate = (fields[columns.dateIdx] || "").trim();
      const parsedDate = parseStatementDate(rawDateCandidate);

      const lowerTrimmed = trimmed.toLowerCase();
      if (
        !parsedDate &&
        FOOTER_MARKERS.some((marker) => lowerTrimmed.startsWith(marker) || lowerTrimmed.includes("statement summary"))
      ) {
        break;
      }

      if (!parsedDate) {
        const isNoise = isPageHeaderOrNoiseLine(rawLine, delimiter);
        const startsWithDateToken = DATE_TOKEN_REGEX.test(trimmed.split(/\s+/)[0] || "");
        if (!isNoise && !startsWithDateToken && transactions.length > 0) {
          const extraNarration =
            fields[columns.narrationIdx] ||
            fields.filter((f) => f.length > 0).join(" ").trim();
          if (extraNarration && !/^\d[\d,.\s]+$/.test(extraNarration)) {
            const prev = transactions[transactions.length - 1];
            prev.narration = `${prev.narration} ${extraNarration}`.replace(/\s+/g, " ").trim();
            const refreshed = extractChannelAndMerchant(prev.narration);
            prev.channel = refreshed.channel;
            prev.merchant = refreshed.merchant;
            prev.category = refreshed.category;
            continue;
          }
        }

        const fallback = fallbackParseUnstructuredLine(rawLine);
        if (fallback) {
          fallback.rowIndex = i + 1;
          fallback.id = `txn-${i + 1}-${fallback.dateISO}`;
          transactions.push(fallback);
        } else if (!isNoise) {
          skippedRows.push({ lineNumber: i + 1, text: trimmed.slice(0, 120) });
        }
        continue;
      }

      const narration = (fields[columns.narrationIdx] || "").replace(/\s+/g, " ").trim() || "Bank Transaction";
      const valueDateRaw = columns.valueDateIdx >= 0 ? fields[columns.valueDateIdx] || "" : "";
      const parsedValDate = valueDateRaw ? parseStatementDate(valueDateRaw) : null;
      const refNo = columns.refIdx >= 0 ? (fields[columns.refIdx] || "").trim() : "";

      let debit = columns.debitIdx >= 0 ? Math.abs(parseAmount(fields[columns.debitIdx])) : 0;
      let credit = columns.creditIdx >= 0 ? Math.abs(parseAmount(fields[columns.creditIdx])) : 0;

      const closingBalance =
        columns.balanceIdx >= 0 ? parseNullableAmount(fields[columns.balanceIdx]) : null;

      if (columns.debitIdx === -1 && columns.creditIdx === -1 && columns.amountIdx >= 0) {
        const rawAmt = fields[columns.amountIdx] || "";
        const amt = parseAmount(rawAmt);
        const drCrRaw = (columns.drCrIdx >= 0 ? fields[columns.drCrIdx] : rawAmt).trim().toUpperCase();
        const isDebitFlag =
          amt < 0 ||
          /\b(DR|DEBIT|WDL|WITHDRAWAL)\b/.test(drCrRaw) ||
          drCrRaw === "D";
        const isCreditFlag =
          /\b(CR|CREDIT|DEP|DEPOSIT)\b/.test(drCrRaw) ||
          drCrRaw === "C";

        if (isDebitFlag && !isCreditFlag) {
          debit = Math.abs(amt);
        } else if (isCreditFlag && !isDebitFlag) {
          credit = Math.abs(amt);
        } else {
          const prevBal = transactions.length > 0 ? transactions[transactions.length - 1].closingBalance : null;
          if (prevBal !== null && closingBalance !== null) {
            if (closingBalance < prevBal) debit = Math.abs(amt);
            else credit = Math.abs(amt);
          } else {
            debit = Math.abs(amt);
          }
        }
      }

      if (debit === 0 && credit === 0) {
        warnings.push(`Row ${i + 1} (${parsedDate.displayDate}) had 0.00 for both debit and credit.`);
      }

      const { channel, merchant, category } = extractChannelAndMerchant(narration);
      const type = credit > debit ? "credit" : "debit";

      transactions.push({
        id: `txn-${i + 1}-${parsedDate.dateISO}`,
        rowIndex: i + 1,
        dateISO: parsedDate.dateISO,
        displayDate: parsedDate.displayDate,
        valueDate: parsedValDate ? parsedValDate.displayDate : parsedDate.displayDate,
        narration,
        merchant,
        channel,
        category,
        refNo,
        debit,
        credit,
        closingBalance,
        type,
      });
    }
  }

  if (transactions.length === 0) {
    throw new Error(
      "Found statement headers, but no valid transaction rows could be parsed. Please check the file formatting."
    );
  }

  return {
    metadata,
    transactions,
    warnings,
    rawLineCount: lines.length,
    expectedColumnCount: headers.length,
    columnMapping,
    skippedRows,
  };
}
