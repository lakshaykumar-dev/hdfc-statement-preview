"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownUp,
  Car,
  CreditCard,
  Landmark,
  Receipt,
  Repeat,
  ShoppingBag,
  Sparkles,
  Utensils,
  Wallet,
} from "lucide-react";
import type {
  CategoryBreakdown,
  ChannelBreakdown,
  ParsedTransaction,
  RecurringMerchant,
  TransactionCategory,
  WeekdayStat,
} from "@/lib/types";
import { formatCompactINR, formatINR } from "@/lib/statementAnalytics";
import { getCategoryColor } from "@/lib/categoryTheme";
import { getMerchantInitials } from "@/lib/merchantAvatar";

function CategoryTileIcon({ category }: { category: TransactionCategory }) {
  const cls = "h-4 w-4 text-white";
  switch (category) {
    case "Food & Dining":
      return <Utensils className={cls} />;
    case "Shopping":
      return <ShoppingBag className={cls} />;
    case "Bills & Utilities":
      return <Receipt className={cls} />;
    case "Travel & Fuel":
      return <Car className={cls} />;
    case "ATM & Cash":
      return <Wallet className={cls} />;
    case "Salary & Income":
      return <Landmark className={cls} />;
    case "Investments & EMI":
      return <Repeat className={cls} />;
    case "Bank & Interest":
      return <Sparkles className={cls} />;
    default:
      return <CreditCard className={cls} />;
  }
}

export function CategoryLimitsCard({
  categories,
  totalDebit,
  onFilterCategory,
}: {
  categories: CategoryBreakdown[];
  totalDebit: number;
  onFilterCategory: (cat: TransactionCategory) => void;
}) {
  const [sortKey, setSortKey] = useState<"spend" | "count" | "alpha">("spend");
  const [showAll, setShowAll] = useState(false);

  const sorted = useMemo(() => {
    const copy = [...categories];
    copy.sort((a, b) => {
      if (sortKey === "count") return b.count - a.count || b.debitTotal - a.debitTotal;
      if (sortKey === "alpha") return a.category.localeCompare(b.category);
      return b.debitTotal - a.debitTotal || b.count - a.count;
    });
    return copy;
  }, [categories, sortKey]);

  const visible = showAll ? sorted : sorted.slice(0, 5);
  const remaining = sorted.slice(5);
  const remainingSum = remaining.reduce((acc, c) => acc + c.debitTotal, 0);

  return (
    <section className="book-card p-6 flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between gap-2 mb-5">
          <h3 className="text-[18px] font-semibold tracking-tight text-[var(--ink)]">
            Spending by category
          </h3>
          <div className="inline-flex items-center gap-1 rounded-full bg-[var(--inset)] px-3 py-1.5 text-[12px] font-medium text-[var(--ink-2)]">
            <ArrowDownUp className="h-3 w-3" />
            <select
              aria-label="Sort categories"
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as "spend" | "count" | "alpha")}
              className="bg-transparent focus:outline-none cursor-pointer"
            >
              <option value="spend">Biggest spend</option>
              <option value="count">Most used</option>
              <option value="alpha">A to Z</option>
            </select>
          </div>
        </div>

        <div className="space-y-4">
          {visible.map((cat, idx) => {
            const pct = totalDebit > 0 ? Math.round((cat.debitTotal / totalDebit) * 100) : 0;
            const isTop = idx === 0 && cat.debitTotal > 0;
            return (
              <button
                key={cat.category}
                type="button"
                onClick={() => onFilterCategory(cat.category)}
                className="w-full text-left flex items-center gap-3.5 group cursor-pointer"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--tile)] transition-transform group-hover:scale-105">
                  <CategoryTileIcon category={cat.category} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2 text-[14px]">
                    <span className="font-medium text-[var(--ink)] truncate group-hover:text-[var(--accent)] transition-colors">
                      {cat.category}
                      <span className="ml-1.5 text-[12px] font-normal text-[var(--ink-3)]">
                        {cat.count}
                      </span>
                    </span>
                    <span className="text-[13px] text-[var(--ink-3)] tabular-nums shrink-0">
                      <strong className="font-medium text-[var(--neg)]">
                        {formatCompactINR(cat.debitTotal)}
                      </strong>{" "}
                      of {formatCompactINR(totalDebit)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-[7px] w-full rounded-full bg-[var(--inset)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(cat.debitTotal > 0 ? 4 : 0, pct)}%`,
                        backgroundColor: isTop ? "var(--accent)" : "var(--ink-4)",
                      }}
                    />
                  </div>
                </div>

                <span className="w-10 text-right text-[14px] font-normal text-[var(--ink-2)] tabular-nums shrink-0">
                  {pct}%
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 pt-3.5 border-t border-[var(--line)] flex items-center justify-between gap-2 text-[13px]">
        <span className="text-[var(--ink-3)] truncate">
          {remaining.length > 0
            ? `${remaining.length} more categories · ${formatINR(remainingSum, false)}`
            : `${sorted.length} active categories`}
        </span>
        {sorted.length > 5 && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="rounded-full bg-[var(--inset)] px-3 py-1 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] transition cursor-pointer shrink-0"
          >
            {showAll ? "Show top 5" : `Show all ${sorted.length}`}
          </button>
        )}
      </div>
    </section>
  );
}

export function ChannelsCard({
  channels,
  totalDebit,
  onFilterChannel,
}: {
  channels: ChannelBreakdown[];
  totalDebit: number;
  onFilterChannel: (channel: string) => void;
}) {
  return (
    <section className="book-card p-6 flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[17px] font-semibold text-[var(--ink)]">Payment modes</h3>
          <span className="text-[13px] text-[var(--ink-3)]">{channels.length} active</span>
        </div>

        <p className="mt-3 text-[28px] font-light leading-tight text-[var(--neg)] tabular-nums">
          -{formatINR(totalDebit, false)}
          <span className="block text-[13px] font-normal text-[var(--ink-3)] mt-0.5">
            spent across UPI, NEFT, POS & ATM
          </span>
        </p>

        <div className="mt-5 space-y-3.5">
          {channels.slice(0, 4).map((ch) => {
            const pct = ch.percentageOfSpend;
            return (
              <button
                key={ch.channel}
                type="button"
                onClick={() => onFilterChannel(ch.channel)}
                className="w-full text-left group cursor-pointer"
              >
                <div className="flex items-baseline justify-between text-[13px] mb-1.5">
                  <span className="font-medium text-[var(--ink)] group-hover:text-[var(--accent)]">
                    {ch.channel}{" "}
                    <span className="font-normal text-[var(--ink-3)]">({ch.count})</span>
                  </span>
                  <span className="tabular-nums font-medium">
                    <span className={ch.debitTotal > 0 ? "text-[var(--neg)]" : "text-[var(--pos)]"}>
                      {ch.debitTotal > 0
                        ? `-${formatCompactINR(ch.debitTotal)}`
                        : `+${formatCompactINR(ch.creditTotal)}`}
                    </span>
                    <span className="ml-2 font-normal text-[var(--ink-3)]">{pct}%</span>
                  </span>
                </div>
                <div className="h-[7px] w-full rounded-full bg-[var(--accent-wash)]/55 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--accent)]"
                    style={{ width: `${Math.max(ch.debitTotal > 0 ? 5 : 2, pct)}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <p className="mt-4 pt-3 border-t border-[var(--line)] text-[12px] text-[var(--ink-3)]">
        Tap any mode to filter ledger entries
      </p>
    </section>
  );
}

export function WeekdayAndRecurringCard({
  weekdayStats,
  recurringMerchants,
}: {
  weekdayStats: WeekdayStat[];
  recurringMerchants: RecurringMerchant[];
}) {
  const maxAvg = Math.max(1, ...weekdayStats.map((w) => w.avgDebit));

  return (
    <section className="book-card p-6 flex flex-col justify-between h-full space-y-5">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-[17px] font-semibold text-[var(--ink)]">Weekday rhythm</h3>
          <span className="text-[12px] text-[var(--ink-3)]">Avg spend</span>
        </div>

        <div className="grid grid-cols-7 gap-2 items-end h-28 pt-1">
          {weekdayStats.map((w) => {
            const hPct = w.avgDebit > 0 ? Math.max(8, Math.round((w.avgDebit / maxAvg) * 100)) : 0;
            return (
              <div key={w.weekday} className="flex flex-col items-center justify-end h-full">
                <span className="text-[10px] text-[var(--ink-3)] tabular-nums mb-1">
                  {w.avgDebit > 0 ? formatCompactINR(w.avgDebit) : ""}
                </span>
                <div className="w-full max-w-[22px] h-16 flex items-end justify-center">
                  <div
                    className="w-full rounded-t-[6px] bg-[var(--accent)]"
                    style={{ height: `${hPct}%` }}
                    title={`${w.weekday}: Avg ${formatINR(w.avgDebit)}`}
                  />
                </div>
                <span className="mt-1.5 text-[11px] font-medium text-[var(--ink-2)]">{w.weekday}</span>
              </div>
            );
          })}
        </div>
      </div>

      {recurringMerchants.length > 0 && (
        <div className="pt-3 border-t border-[var(--line)] space-y-2">
          <p className="text-[12px] font-semibold text-[var(--ink-2)]">Frequent counterparties</p>
          <div className="space-y-1.5">
            {recurringMerchants.slice(0, 3).map((r) => (
              <div key={r.merchant} className="flex items-center justify-between gap-2 text-[13px]">
                <span className="text-[var(--ink)] truncate">
                  {r.merchant}{" "}
                  <span className="text-[11px] text-[var(--ink-3)]">({r.count}x)</span>
                </span>
                <span
                  className={`tabular-nums font-medium shrink-0 ${
                    r.totalDebit > 0 ? "text-[var(--neg)]" : "text-[var(--pos)]"
                  }`}
                >
                  {r.totalDebit > 0
                    ? `-${formatCompactINR(r.totalDebit)}`
                    : `+${formatCompactINR(r.totalCredit)}`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function AllTransactionsTable({
  transactions,
  onSelectTransaction,
}: {
  transactions: ParsedTransaction[];
  onSelectTransaction: (txn: ParsedTransaction) => void;
}) {
  const [sortAsc, setSortAsc] = useState(false);

  const rows = useMemo(() => {
    const copy = [...transactions];
    copy.sort((a, b) => {
      if (a.dateISO === b.dateISO) {
        return sortAsc ? a.rowIndex - b.rowIndex : b.rowIndex - a.rowIndex;
      }
      return sortAsc ? (a.dateISO < b.dateISO ? -1 : 1) : a.dateISO > b.dateISO ? -1 : 1;
    });
    return copy;
  }, [transactions, sortAsc]);

  return (
    <div className="book-card overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--line)] px-5 sm:px-6 py-4">
        <div>
          <h3 className="text-[18px] font-semibold text-[var(--ink)]">Ledger ({rows.length})</h3>
          <p className="text-[12px] text-[var(--ink-3)]">Tap any entry to inspect or re-tag</p>
        </div>
        <button
          type="button"
          onClick={() => setSortAsc((v) => !v)}
          className="rounded-full bg-[var(--inset)] px-3.5 py-1.5 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
        >
          {sortAsc ? "Oldest first" : "Newest first"}
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="px-6 py-12 text-center text-[14px] text-[var(--ink-3)]">
          No transactions match your current filters.
        </div>
      ) : (
        <>
          <div className="md:hidden divide-y divide-[var(--line)]">
            {rows.map((txn) => (
              <button
                key={txn.id}
                type="button"
                onClick={() => onSelectTransaction(txn)}
                className="w-full text-left p-4 flex items-start gap-3 active:bg-[var(--inset)] cursor-pointer"
              >
                <div
                  className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--inset)] text-[11px] font-semibold text-[var(--ink)]"
                  style={{ borderLeft: `3px solid ${getCategoryColor(txn.category)}` }}
                >
                  {getMerchantInitials(txn.merchant)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-[var(--ink)] truncate">{txn.merchant}</p>
                      <p className="text-[12px] text-[var(--ink-3)] mt-0.5">
                        {txn.displayDate} · {txn.channel} · {txn.category}
                      </p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      {txn.debit > 0 && (
                        <div className="text-[14px] font-medium text-[var(--neg)]">
                          -{formatINR(txn.debit)}
                        </div>
                      )}
                      {txn.credit > 0 && (
                        <div className="text-[14px] font-medium text-[var(--pos)]">
                          +{formatINR(txn.credit)}
                        </div>
                      )}
                      {txn.closingBalance !== null && (
                        <div className="text-[11px] text-[var(--ink-3)] mt-0.5">
                          Bal {formatINR(txn.closingBalance)}
                        </div>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-[var(--ink-4)] truncate">{txn.narration}</p>
                </div>
              </button>
            ))}
          </div>

          <div className="hidden md:block">
            <table className="w-full table-fixed text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--line)] bg-[var(--inset)]/45 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-3)]">
                  <th className="w-[104px] py-3 pl-6 pr-2">Date</th>
                  <th className="py-3 px-2">Merchant / Narration</th>
                  <th className="w-[96px] py-3 px-2">Mode</th>
                  <th className="hidden lg:table-cell w-[120px] py-3 px-2">Ref No</th>
                  <th className="w-[116px] py-3 px-2 text-right">Debit</th>
                  <th className="w-[116px] py-3 px-2 text-right">Credit</th>
                  <th className="w-[126px] py-3 pl-2 pr-6 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)] text-[14px]">
                {rows.map((txn) => (
                  <tr
                    key={txn.id}
                    onClick={() => onSelectTransaction(txn)}
                    className="hover:bg-[var(--inset)]/60 cursor-pointer"
                  >
                    <td className="py-3 pl-6 pr-2 whitespace-nowrap text-[13px] text-[var(--ink-2)] tabular-nums">
                      {txn.displayDate}
                    </td>
                    <td className="py-3 px-2 max-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium text-[var(--ink)] truncate">{txn.merchant}</span>
                        <span className="text-[12px] text-[var(--ink-3)] shrink-0">· {txn.category}</span>
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[var(--ink-3)] truncate" title={txn.narration}>
                        {txn.narration}
                      </div>
                    </td>
                    <td className="py-3 px-2 whitespace-nowrap text-[12px] text-[var(--ink-2)] truncate">
                      {txn.channel}
                    </td>
                    <td className="py-3 px-2 hidden lg:table-cell whitespace-nowrap font-mono text-[12px] text-[var(--ink-3)] truncate">
                      {txn.refNo || "—"}
                    </td>
                    <td className="py-3 px-2 text-right whitespace-nowrap tabular-nums">
                      {txn.debit > 0 ? (
                        <span className="font-medium text-[var(--neg)]">-{formatINR(txn.debit)}</span>
                      ) : (
                        <span className="text-[var(--ink-4)]">—</span>
                      )}
                    </td>
                    <td className="py-3 px-2 text-right whitespace-nowrap tabular-nums">
                      {txn.credit > 0 ? (
                        <span className="font-medium text-[var(--pos)]">+{formatINR(txn.credit)}</span>
                      ) : (
                        <span className="text-[var(--ink-4)]">—</span>
                      )}
                    </td>
                    <td className="py-3 pl-2 pr-6 text-right whitespace-nowrap text-[var(--ink-2)] tabular-nums">
                      {txn.closingBalance !== null ? formatINR(txn.closingBalance) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
