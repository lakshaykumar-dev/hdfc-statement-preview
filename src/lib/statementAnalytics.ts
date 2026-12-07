import type {
  CategoryBreakdown,
  ChannelBreakdown,
  DaySummary,
  ParsedTransaction,
  RecurringMerchant,
  StatementAnalytics,
  TransactionCategory,
  WeekdayStat,
} from "./types";

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON_TO_SUN_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function formatINR(amount: number, showDecimals = true): string {
  const absVal = Math.abs(amount);
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(absVal);
  return `${amount < 0 ? "-" : ""}₹${formatted}`;
}

export function formatCompactINR(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_00_00_000) return `${sign}₹${(abs / 1_00_00_000).toFixed(2)}Cr`;
  if (abs >= 1_00_000) return `${sign}₹${(abs / 1_00_000).toFixed(2)}L`;
  if (abs >= 1_000) return `${sign}₹${(abs / 1_000).toFixed(1)}k`;
  return `${sign}₹${abs.toFixed(0)}`;
}

export function formatDisplayDateFromISO(dateISO: string): { displayDate: string; weekday: string } {
  const [y, m, d] = dateISO.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = d < 10 ? `0${d}` : `${d}`;
  const mon = MONTH_SHORT[dt.getUTCMonth()] || "";
  const weekday = WEEKDAYS[dt.getUTCDay()] || "";
  return {
    displayDate: `${day} ${mon} ${y}`,
    weekday,
  };
}

function getWeekdayIndexFromISO(dateISO: string): number {
  const [y, m, d] = dateISO.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function normalizeChronologicalOrder(transactions: ParsedTransaction[]): ParsedTransaction[] {
  if (transactions.length <= 1) return [...transactions];
  const firstDate = transactions[0].dateISO;
  const lastDate = transactions[transactions.length - 1].dateISO;
  const isDescending = firstDate > lastDate;

  const indexed = transactions.map((t, i) => ({ t, i }));
  indexed.sort((a, b) => {
    if (a.t.dateISO !== b.t.dateISO) {
      return a.t.dateISO < b.t.dateISO ? -1 : 1;
    }
    return isDescending ? b.i - a.i : a.i - b.i;
  });
  return indexed.map((item) => item.t);
}

function diffCalendarDays(startISO: string, endISO: string): number {
  const [sy, sm, sd] = startISO.split("-").map(Number);
  const [ey, em, ed] = endISO.split("-").map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  return Math.max(1, Math.round((endMs - startMs) / 86_400_000) + 1);
}

export function mergeUniqueTransactions(
  existing: ParsedTransaction[],
  incoming: ParsedTransaction[]
): { merged: ParsedTransaction[]; addedCount: number; duplicateCount: number } {
  const makeSig = (t: ParsedTransaction) =>
    `${t.dateISO}|${t.narration.toUpperCase()}|${t.debit.toFixed(2)}|${t.credit.toFixed(2)}|${
      t.closingBalance !== null ? t.closingBalance.toFixed(2) : "null"
    }`;

  const seen = new Set(existing.map(makeSig));
  const additions: ParsedTransaction[] = [];
  let duplicateCount = 0;

  for (const txn of incoming) {
    const sig = makeSig(txn);
    if (seen.has(sig)) {
      duplicateCount++;
    } else {
      seen.add(sig);
      additions.push({
        ...txn,
        id: `${txn.id}-m${existing.length + additions.length}`,
      });
    }
  }

  return {
    merged: normalizeChronologicalOrder([...existing, ...additions]),
    addedCount: additions.length,
    duplicateCount,
  };
}

export function buildStatementAnalytics(
  rawTransactions: ParsedTransaction[],
  options?: { includeEmptyDays?: boolean }
): StatementAnalytics {
  if (rawTransactions.length === 0) {
    return {
      totalDebit: 0,
      totalCredit: 0,
      netFlow: 0,
      debitCount: 0,
      creditCount: 0,
      totalTransactions: 0,
      openingBalance: null,
      closingBalance: null,
      activeDaysCount: 0,
      calendarDaysCount: 0,
      avgDailySpend: 0,
      avgActiveDaySpend: 0,
      highestSpendDay: null,
      highestCreditDay: null,
      dateRangeStart: null,
      dateRangeEnd: null,
      dailySummaries: [],
      categoryBreakdown: [],
      channelBreakdown: [],
      weekdayStats: [],
      recurringMerchants: [],
      topMerchants: [],
    };
  }

  const ordered = normalizeChronologicalOrder(rawTransactions);
  const dayMap = new Map<string, ParsedTransaction[]>();

  let totalDebit = 0;
  let totalCredit = 0;
  let debitCount = 0;
  let creditCount = 0;

  const categoryMap = new Map<
    TransactionCategory,
    { debitTotal: number; creditTotal: number; count: number }
  >();
  const channelMap = new Map<string, { debitTotal: number; creditTotal: number; count: number }>();
  const merchantMap = new Map<
    string,
    { totalDebit: number; totalCredit: number; count: number; category: TransactionCategory }
  >();

  for (const txn of ordered) {
    totalDebit += txn.debit;
    totalCredit += txn.credit;
    if (txn.debit > 0) debitCount++;
    if (txn.credit > 0) creditCount++;

    const list = dayMap.get(txn.dateISO);
    if (list) list.push(txn);
    else dayMap.set(txn.dateISO, [txn]);

    const catEntry = categoryMap.get(txn.category) || { debitTotal: 0, creditTotal: 0, count: 0 };
    catEntry.debitTotal += txn.debit;
    catEntry.creditTotal += txn.credit;
    catEntry.count += 1;
    categoryMap.set(txn.category, catEntry);

    const chKey = txn.channel || "OTHER";
    const chEntry = channelMap.get(chKey) || { debitTotal: 0, creditTotal: 0, count: 0 };
    chEntry.debitTotal += txn.debit;
    chEntry.creditTotal += txn.credit;
    chEntry.count += 1;
    channelMap.set(chKey, chEntry);

    const merchKey = txn.merchant || "Unknown";
    const merchEntry = merchantMap.get(merchKey) || {
      totalDebit: 0,
      totalCredit: 0,
      count: 0,
      category: txn.category,
    };
    merchEntry.totalDebit += txn.debit;
    merchEntry.totalCredit += txn.credit;
    merchEntry.count += 1;
    merchantMap.set(merchKey, merchEntry);
  }

  const dateKeys = Array.from(dayMap.keys()).sort();
  const dateRangeStart = dateKeys[0];
  const dateRangeEnd = dateKeys[dateKeys.length - 1];
  const calendarDaysCount = diffCalendarDays(dateRangeStart, dateRangeEnd);

  const firstTxn = ordered[0];
  const overallOpeningBalance =
    firstTxn.closingBalance !== null
      ? Number((firstTxn.closingBalance - firstTxn.credit + firstTxn.debit).toFixed(2))
      : null;

  let lastKnownTxnClosing = overallOpeningBalance;

  const weekdayAccum = new Map<number, { totalDebit: number; totalCredit: number; dayCount: number }>();
  for (const idx of MON_TO_SUN_ORDER) {
    weekdayAccum.set(idx, { totalDebit: 0, totalCredit: 0, dayCount: 0 });
  }

  const activeDaySummaries = new Map<string, DaySummary>();
  for (const dateISO of dateKeys) {
    const txns = dayMap.get(dateISO)!;
    const dayOpening =
      txns[0].closingBalance !== null
        ? Number((txns[0].closingBalance - txns[0].credit + txns[0].debit).toFixed(2))
        : lastKnownTxnClosing;

    let dayDebit = 0;
    let dayCredit = 0;
    let dCount = 0;
    let cCount = 0;
    let dayClosing: number | null = dayOpening;

    for (const t of txns) {
      dayDebit += t.debit;
      dayCredit += t.credit;
      if (t.debit > 0) dCount++;
      if (t.credit > 0) cCount++;
      if (t.closingBalance !== null) {
        dayClosing = t.closingBalance;
      } else if (dayClosing !== null) {
        dayClosing = Number((dayClosing + t.credit - t.debit).toFixed(2));
      }
    }

    lastKnownTxnClosing = dayClosing;
    const { displayDate, weekday } = formatDisplayDateFromISO(dateISO);

    const wIdx = getWeekdayIndexFromISO(dateISO);
    const wEntry = weekdayAccum.get(wIdx)!;
    wEntry.totalDebit += dayDebit;
    wEntry.totalCredit += dayCredit;
    wEntry.dayCount += 1;

    activeDaySummaries.set(dateISO, {
      dateISO,
      displayDate,
      weekday,
      debitTotal: Number(dayDebit.toFixed(2)),
      creditTotal: Number(dayCredit.toFixed(2)),
      netChange: Number((dayCredit - dayDebit).toFixed(2)),
      debitCount: dCount,
      creditCount: cCount,
      transactionCount: txns.length,
      openingBalance: dayOpening,
      closingBalance: dayClosing,
      transactions: txns,
    });
  }

  let dailySummaries: DaySummary[] = [];
  if (options?.includeEmptyDays && calendarDaysCount <= 366) {
    const [sy, sm, sd] = dateRangeStart.split("-").map(Number);
    let cursorMs = Date.UTC(sy, sm - 1, sd);
    const [ey, em, ed] = dateRangeEnd.split("-").map(Number);
    const endMs = Date.UTC(ey, em - 1, ed);
    let runningBalance = overallOpeningBalance;

    while (cursorMs <= endMs) {
      const dt = new Date(cursorMs);
      const y = dt.getUTCFullYear();
      const m = dt.getUTCMonth() + 1;
      const d = dt.getUTCDate();
      const iso = `${y}-${m < 10 ? "0" + m : m}-${d < 10 ? "0" + d : d}`;
      const existing = activeDaySummaries.get(iso);
      if (existing) {
        dailySummaries.push(existing);
        if (existing.closingBalance !== null) runningBalance = existing.closingBalance;
      } else {
        const { displayDate, weekday } = formatDisplayDateFromISO(iso);
        dailySummaries.push({
          dateISO: iso,
          displayDate,
          weekday,
          debitTotal: 0,
          creditTotal: 0,
          netChange: 0,
          debitCount: 0,
          creditCount: 0,
          transactionCount: 0,
          openingBalance: runningBalance,
          closingBalance: runningBalance,
          transactions: [],
        });
      }
      cursorMs += 86_400_000;
    }
  } else {
    dailySummaries = dateKeys.map((k) => activeDaySummaries.get(k)!);
  }

  let highestSpendDay: DaySummary | null = null;
  let highestCreditDay: DaySummary | null = null;
  for (const day of activeDaySummaries.values()) {
    if (day.debitTotal > 0 && (!highestSpendDay || day.debitTotal > highestSpendDay.debitTotal)) {
      highestSpendDay = day;
    }
    if (day.creditTotal > 0 && (!highestCreditDay || day.creditTotal > highestCreditDay.creditTotal)) {
      highestCreditDay = day;
    }
  }

  const categoryBreakdown: CategoryBreakdown[] = Array.from(categoryMap.entries())
    .map(([category, vals]) => ({
      category,
      debitTotal: Number(vals.debitTotal.toFixed(2)),
      creditTotal: Number(vals.creditTotal.toFixed(2)),
      count: vals.count,
      percentageOfSpend: totalDebit > 0 ? Number(((vals.debitTotal / totalDebit) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.debitTotal - a.debitTotal || b.creditTotal - a.creditTotal);

  const channelBreakdown: ChannelBreakdown[] = Array.from(channelMap.entries())
    .map(([channel, vals]) => ({
      channel,
      debitTotal: Number(vals.debitTotal.toFixed(2)),
      creditTotal: Number(vals.creditTotal.toFixed(2)),
      count: vals.count,
      percentageOfSpend: totalDebit > 0 ? Number(((vals.debitTotal / totalDebit) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.debitTotal - a.debitTotal || b.count - a.count);

  const weekdayStats: WeekdayStat[] = MON_TO_SUN_ORDER.map((wIdx) => {
    const entry = weekdayAccum.get(wIdx)!;
    return {
      weekdayIndex: wIdx,
      weekday: WEEKDAYS[wIdx],
      totalDebit: Number(entry.totalDebit.toFixed(2)),
      totalCredit: Number(entry.totalCredit.toFixed(2)),
      dayCount: entry.dayCount,
      avgDebit: entry.dayCount > 0 ? Number((entry.totalDebit / entry.dayCount).toFixed(2)) : 0,
    };
  });

  const recurringMerchants: RecurringMerchant[] = Array.from(merchantMap.entries())
    .filter(([, vals]) => vals.count >= 2)
    .map(([merchant, vals]) => ({
      merchant,
      category: vals.category,
      count: vals.count,
      totalDebit: Number(vals.totalDebit.toFixed(2)),
      totalCredit: Number(vals.totalCredit.toFixed(2)),
      avgAmount: Number(((vals.totalDebit + vals.totalCredit) / vals.count).toFixed(2)),
    }))
    .sort((a, b) => b.count - a.count || b.totalDebit - a.totalDebit)
    .slice(0, 8);

  const topMerchants = Array.from(merchantMap.entries())
    .map(([merchant, vals]) => ({
      merchant,
      totalDebit: Number(vals.totalDebit.toFixed(2)),
      totalCredit: Number(vals.totalCredit.toFixed(2)),
      count: vals.count,
    }))
    .sort((a, b) => b.totalDebit - a.totalDebit || b.totalCredit - a.totalCredit)
    .slice(0, 12);

  const lastTxn = ordered[ordered.length - 1];
  const overallClosingBalance =
    lastTxn.closingBalance !== null
      ? lastTxn.closingBalance
      : overallOpeningBalance !== null
        ? Number((overallOpeningBalance + totalCredit - totalDebit).toFixed(2))
        : null;

  return {
    totalDebit: Number(totalDebit.toFixed(2)),
    totalCredit: Number(totalCredit.toFixed(2)),
    netFlow: Number((totalCredit - totalDebit).toFixed(2)),
    debitCount,
    creditCount,
    totalTransactions: ordered.length,
    openingBalance: overallOpeningBalance,
    closingBalance: overallClosingBalance,
    activeDaysCount: activeDaySummaries.size,
    calendarDaysCount,
    avgDailySpend: Number((totalDebit / calendarDaysCount).toFixed(2)),
    avgActiveDaySpend: Number((totalDebit / activeDaySummaries.size).toFixed(2)),
    highestSpendDay,
    highestCreditDay,
    dateRangeStart,
    dateRangeEnd,
    dailySummaries,
    categoryBreakdown,
    channelBreakdown,
    weekdayStats,
    recurringMerchants,
    topMerchants,
  };
}

export function dailySummaryToCsv(dailySummaries: DaySummary[]): string {
  const header = [
    "Date",
    "Weekday",
    "Transactions",
    "Debit Count",
    "Credit Count",
    "Debit (Spent)",
    "Credit (Received)",
    "Net Change",
    "Opening Balance",
    "Closing Balance",
  ].join(",");

  const rows = dailySummaries.map((d) =>
    [
      d.dateISO,
      d.weekday,
      d.transactionCount,
      d.debitCount,
      d.creditCount,
      d.debitTotal.toFixed(2),
      d.creditTotal.toFixed(2),
      d.netChange.toFixed(2),
      d.openingBalance !== null ? d.openingBalance.toFixed(2) : "",
      d.closingBalance !== null ? d.closingBalance.toFixed(2) : "",
    ].join(",")
  );

  return [header, ...rows].join("\n");
}

function csvEscape(val: string): string {
  if (val.includes(",") || val.includes('"') || val.includes("\n")) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function transactionsToCsv(transactions: ParsedTransaction[]): string {
  const header = [
    "Date",
    "Value Date",
    "Merchant",
    "Channel",
    "Category",
    "Ref No",
    "Debit",
    "Credit",
    "Closing Balance",
    "Narration",
  ].join(",");

  const ordered = normalizeChronologicalOrder(transactions);
  const rows = ordered.map((t) =>
    [
      t.dateISO,
      csvEscape(t.valueDate),
      csvEscape(t.merchant),
      csvEscape(t.channel),
      csvEscape(t.category),
      csvEscape(t.refNo),
      t.debit.toFixed(2),
      t.credit.toFixed(2),
      t.closingBalance !== null ? t.closingBalance.toFixed(2) : "",
      csvEscape(t.narration),
    ].join(",")
  );

  return [header, ...rows].join("\n");
}

export function buildTextSummary(analytics: StatementAnalytics, label: string): string {
  const lines = [
    `HDFC Statement Summary (${label})`,
    analytics.dateRangeStart && analytics.dateRangeEnd
      ? `Period: ${analytics.dateRangeStart} to ${analytics.dateRangeEnd} (${analytics.activeDaysCount} active days)`
      : "",
    `Closing Balance: ${analytics.closingBalance !== null ? formatINR(analytics.closingBalance) : "N/A"}`,
    `Opening Balance: ${analytics.openingBalance !== null ? formatINR(analytics.openingBalance) : "N/A"}`,
    `Total Spent (Debit): ${formatINR(analytics.totalDebit)} (${analytics.debitCount} txns)`,
    `Total Credited: ${formatINR(analytics.totalCredit)} (${analytics.creditCount} txns)`,
    `Net Cash Flow: ${analytics.netFlow > 0 ? "+" : ""}${formatINR(analytics.netFlow)}`,
    analytics.highestSpendDay
      ? `Peak Spend Day: ${analytics.highestSpendDay.displayDate} (${formatINR(analytics.highestSpendDay.debitTotal)})`
      : "",
  ].filter(Boolean);

  const topDays = [...analytics.dailySummaries]
    .filter((d) => d.debitTotal > 0)
    .sort((a, b) => b.debitTotal - a.debitTotal)
    .slice(0, 3);

  if (topDays.length > 0) {
    lines.push("", "Top Spend Days:");
    for (const d of topDays) {
      lines.push(`- ${d.displayDate} (${d.weekday}): -${formatINR(d.debitTotal)}`);
    }
  }

  return lines.join("\n");
}
