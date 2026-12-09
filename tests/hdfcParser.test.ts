import test from "node:test";
import assert from "node:assert/strict";
import { parseHdfcStatement, parseStatementDate } from "../src/lib/hdfcParser";
import {
  buildStatementAnalytics,
  buildTextSummary,
  dailySummaryToCsv,
  mergeUniqueTransactions,
  transactionsToCsv,
} from "../src/lib/statementAnalytics";
import { SAMPLE_STATEMENTS } from "../src/lib/sampleStatements";

test("parseStatementDate normalizes DD/MM/YY, DD/MM/YYYY, and DD-MMM-YYYY", () => {
  assert.deepEqual(parseStatementDate("01/11/26"), {
    dateISO: "2026-11-01",
    displayDate: "01/11/2026",
  });
  assert.deepEqual(parseStatementDate("05/02/2026"), {
    dateISO: "2026-02-05",
    displayDate: "05/02/2026",
  });
  assert.deepEqual(parseStatementDate("14-Nov-2026"), {
    dateISO: "2026-11-14",
    displayDate: "14/11/2026",
  });
});

test("parses HDFC NetBanking padded comma-delimited .txt with metadata and footer", () => {
  const parsed = parseHdfcStatement(SAMPLE_STATEMENTS[0].content);

  assert.equal(parsed.metadata.detectedFormat, "csv-delimited");
  assert.equal(parsed.metadata.accountNumber, "50100000000001");
  assert.equal(parsed.metadata.accountHolder, "SAMPLE ACCOUNT HOLDER");
  assert.equal(parsed.metadata.ifsc, "HDFC0000001");
  assert.equal(parsed.transactions.length, 19);

  const analytics = buildStatementAnalytics(parsed.transactions);
  assert.equal(analytics.totalDebit, 93186.5);
  assert.equal(analytics.totalCredit, 146492.5);
  assert.equal(analytics.openingBalance, 43420.5);
  assert.equal(analytics.closingBalance, 96726.5);
  assert.equal(analytics.activeDaysCount, 11);
  assert.equal(analytics.highestSpendDay?.dateISO, "2026-11-16");
  assert.equal(analytics.highestSpendDay?.debitTotal, 28000);
});

test("parses tab-delimited HDFC .txt statement", () => {
  const parsed = parseHdfcStatement(SAMPLE_STATEMENTS[1].content);

  assert.equal(parsed.metadata.detectedFormat, "tab-delimited");
  assert.equal(parsed.transactions.length, 7);

  const analytics = buildStatementAnalytics(parsed.transactions);
  assert.equal(analytics.totalCredit, 99200);
  assert.equal(analytics.totalDebit, 17209);
  assert.equal(analytics.closingBalance, 115441);
  assert.equal(analytics.dailySummaries.length, 6);
});

test("parses pipe-delimited .txt with wrapped multi-line narration and reverse chronological order", () => {
  const raw = `
Date | Narration | Chq/Ref No | Value Dt | Withdrawal Amt | Deposit Amt | Closing Balance
10/11/2026 | UPI-ZOMATO-ORDER | REF003 | 10/11/2026 | 450.00 | 0.00 | 14550.00
           | DINNER WITH TEAM |        |            |        |      |
08/11/2026 | NEFT CR-COMPANY SALARY | REF002 | 08/11/2026 | 0.00 | 10000.00 | 15000.00
08/11/2026 | UPI-UBER-RIDE | REF001 | 08/11/2026 | 250.00 | 0.00 | 5000.00
`;
  const parsed = parseHdfcStatement(raw);
  assert.equal(parsed.metadata.detectedFormat, "pipe-delimited");
  assert.equal(parsed.transactions.length, 3);
  assert.match(parsed.transactions[0].narration, /DINNER WITH TEAM/);

  const analytics = buildStatementAnalytics(parsed.transactions, { includeEmptyDays: true });
  // 08 Nov, 09 Nov (empty), 10 Nov => 3 calendar days
  assert.equal(analytics.dailySummaries.length, 3);
  assert.equal(analytics.dailySummaries[0].dateISO, "2026-11-08");
  assert.equal(analytics.dailySummaries[0].debitTotal, 250);
  assert.equal(analytics.dailySummaries[0].creditTotal, 10000);
  assert.equal(analytics.dailySummaries[1].transactionCount, 0);
  assert.equal(analytics.dailySummaries[2].debitTotal, 450);

  const csv = dailySummaryToCsv(analytics.dailySummaries);
  assert.match(csv, /^Date,Weekday,Transactions,/);
  assert.match(csv, /2026-11-08,Sun,2,1,1,250\.00,10000\.00,9750\.00/);
});

test("parses fixed-width space-aligned .txt statement", () => {
  const raw = `
Date        Narration                          Value Dt    Withdrawal Amt   Deposit Amt   Closing Balance
----------------------------------------------------------------------------------------------------------
01/09/2026  UPI-SWIGGY-BANGALORE               01/09/2026         350.00                       19650.00
02/09/2026  IMPS-CLIENT PAYMENT                02/09/2026                         5000.00      24650.00
`;
  const parsed = parseHdfcStatement(raw);
  assert.equal(parsed.metadata.detectedFormat, "fixed-width");
  assert.equal(parsed.transactions.length, 2);
  assert.equal(parsed.transactions[0].debit, 350);
  assert.equal(parsed.transactions[1].credit, 5000);
  assert.equal(parsed.transactions[1].closingBalance, 24650);
});

test("merges unquoted commas inside Narration without shifting numeric columns", () => {
  const raw = `
Date,Narration,Value Dat,Debit Amount,Credit Amount,Chq/Ref Number,Closing Balance
05/11/26,UPI-CAFE COFFEE DAY, INDIRANAGAR, BLR,05/11/26,320.00,0.00,000011223344,49680.00
06/11/26,NEFT CR-ACME, INC-PAYROLL,06/11/26,0.00,50000.00,N99887766,99680.00
`;
  const parsed = parseHdfcStatement(raw);
  assert.equal(parsed.transactions.length, 2);
  assert.equal(parsed.transactions[0].debit, 320);
  assert.equal(parsed.transactions[0].credit, 0);
  assert.equal(parsed.transactions[0].closingBalance, 49680);
  assert.match(parsed.transactions[0].narration, /INDIRANAGAR, BLR/);
  assert.equal(parsed.transactions[1].credit, 50000);
  assert.equal(parsed.transactions[1].closingBalance, 99680);
});

test("handles combined Debit / Credit indicator column with separate Amount column", () => {
  const raw = `
Date,Narration,Ref No,Debit / Credit,Amount,Closing Balance
01/11/2026,UPI-SWIGGY,REF1,DR,450.00,19550.00
02/11/2026,NEFT-SALARY,REF2,CR,25000.00,44550.00
`;
  const parsed = parseHdfcStatement(raw);
  assert.equal(parsed.transactions.length, 2);
  assert.equal(parsed.transactions[0].debit, 450);
  assert.equal(parsed.transactions[0].credit, 0);
  assert.equal(parsed.transactions[1].credit, 25000);
  assert.equal(parsed.transactions[1].debit, 0);
});

test("parses HDFC compact-header wide fixed-width .txt with wrapped narrations and blank Debit/Credit", () => {
  const raw = `
Account No : 50100000001234
IFSC       : HDFC0000001

Date        Narration                     Chq./Ref.No.   Value Dt   Withdrawal Amt.  Deposit Amt.  Closing Balance
--------------------------------------------------------------------------------------------------------------------
05/12/2026  UPI-SWIGGY INDIA-SWIGGY8@YBL-UTIB0000100-DINNER  00004340112233  05/12/2026  645.00                   49,355.00
            ORDER 9912
05/12/2026  UPI-SAMPLE FRIEND-FRIEND@OKHDFC-SPLIT           00004340998877  05/12/2026            1,500.00       50,855.00
06/12/2026  UPI-UBER INDIA-UBER@AXISBANK-CAB RIDE           00004341556677  06/12/2026  355.00                   50,500.00
            KORAMANGALA TO AIRPORT
`;
  const parsed = parseHdfcStatement(raw);
  assert.equal(parsed.metadata.detectedFormat, "fixed-width");
  assert.equal(parsed.transactions.length, 3);
  assert.equal(parsed.transactions[0].debit, 645);
  assert.equal(parsed.transactions[0].credit, 0);
  assert.equal(parsed.transactions[0].closingBalance, 49355);
  assert.match(parsed.transactions[0].narration, /ORDER 9912/);

  assert.equal(parsed.transactions[1].debit, 0);
  assert.equal(parsed.transactions[1].credit, 1500);
  assert.equal(parsed.transactions[1].closingBalance, 50855);

  assert.equal(parsed.transactions[2].debit, 355);
  assert.equal(parsed.transactions[2].closingBalance, 50500);
  assert.match(parsed.transactions[2].narration, /KORAMANGALA TO AIRPORT/);

  const analytics = buildStatementAnalytics(parsed.transactions);
  assert.equal(analytics.totalDebit, 1000);
  assert.equal(analytics.totalCredit, 1500);
  assert.equal(analytics.openingBalance, 50000);
  assert.equal(analytics.closingBalance, 50500);
});

test("computes channelBreakdown, weekdayStats, recurringMerchants, mergeUniqueTransactions, and exports", () => {
  const parsedA = parseHdfcStatement(SAMPLE_STATEMENTS[0].content);
  const parsedB = parseHdfcStatement(SAMPLE_STATEMENTS[1].content);

  const analytics = buildStatementAnalytics(parsedA.transactions);
  assert.ok(analytics.channelBreakdown.some((c) => c.channel === "UPI" && c.count > 0));
  assert.equal(analytics.weekdayStats.length, 7);

  // Merge same statement with itself -> 0 new, 19 duplicates
  const selfMerge = mergeUniqueTransactions(parsedA.transactions, parsedA.transactions);
  assert.equal(selfMerge.addedCount, 0);
  assert.equal(selfMerge.duplicateCount, 19);

  // Merge Oct + Nov statements -> 26 combined transactions
  const crossMerge = mergeUniqueTransactions(parsedA.transactions, parsedB.transactions);
  assert.equal(crossMerge.addedCount, 7);
  assert.equal(crossMerge.merged.length, 26);

  const ledgerCsv = transactionsToCsv(parsedA.transactions);
  assert.match(ledgerCsv, /^Date,Value Date,Merchant,Channel,Category,Ref No,Debit,Credit,Closing Balance,Narration/);

  const summaryTxt = buildTextSummary(analytics, "Nov 2026");
  assert.match(summaryTxt, /Closing Balance: ₹96,726\.50/);
  assert.match(summaryTxt, /Total Spent \(Debit\): ₹93,186\.50/);
});

test("ignores repeated multi-page headers and bank metadata lines between transaction rows", () => {
  const raw = `
HDFC BANK LIMITED
Account No : 50100000000001
IFSC : HDFC0000001 MICR : 110240001 Branch Code : 0001 Product Code : 100

Date        Narration                     Chq./Ref.No.   Value Dt   Withdrawal Amt.  Deposit Amt.  Closing Balance
--------------------------------------------------------------------------------------------------------------------
05/12/2026  UPI-MERCHANT ONE-9876@INDUS   00004340112233  05/12/2026  110.00                   63,558.03
            262-UPI
Page No : 2
HDFC BANK LIMITED
Account No : 50100000000001
: HDFC0000001 MICR : 110240001 Branch Code : 0001 Product Code : 100
Date        Narration                     Chq./Ref.No.   Value Dt   Withdrawal Amt.  Deposit Amt.  Closing Balance
--------------------------------------------------------------------------------------------------------------------
06/12/2026  UPI-MERCHANT TWO-1234@OKAXIS  00004340998877  06/12/2026  40.00                    63,518.03
`;
  const parsed = parseHdfcStatement(raw);
  assert.equal(parsed.transactions.length, 2);
  assert.doesNotMatch(parsed.transactions[0].narration, /MICR|Branch Code|Product Code|HDFC0000001/i);
  assert.match(parsed.transactions[0].narration, /262-UPI/);
  assert.equal(parsed.transactions[1].debit, 40);
  assert.equal(parsed.transactions[1].closingBalance, 63518.03);
});
