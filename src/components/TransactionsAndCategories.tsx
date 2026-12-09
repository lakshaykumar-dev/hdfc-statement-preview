"use client";

import React, { useMemo, useState } from "react";
import type {
  CategoryBreakdown,
  ChannelBreakdown,
  ParsedTransaction,
  RecurringMerchant,
  TransactionCategory,
  WeekdayStat,
} from "@/lib/types";
import { formatCompactINR, formatINR } from "@/lib/statementAnalytics";
import { getAvatarClasses, getMerchantInitials } from "@/lib/merchantAvatar";
import { SpotlightCard } from "./reactbits/SpotlightCard";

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
    <div className="rounded-2xl bg-white border border-zinc-200/80 overflow-hidden">
      <div className="flex items-center justify-between border-b border-zinc-100 px-4 sm:px-5 py-3.5">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-zinc-950">Ledger ({rows.length})</h3>
          <p className="text-[11px] sm:text-xs text-zinc-500">Tap any row to inspect or change category</p>
        </div>
        <button
          type="button"
          onClick={() => setSortAsc((v) => !v)}
          className="rounded-lg bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 border border-zinc-200/80 hover:bg-zinc-100 cursor-pointer"
        >
          {sortAsc ? "Oldest First" : "Newest First"}
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="px-6 py-12 text-center text-sm text-zinc-500">
          No transactions match your current filters.
        </div>
      ) : (
        <>
          {/* Mobile Transaction Feed */}
          <div className="md:hidden divide-y divide-zinc-100">
            {rows.map((txn) => (
              <button
                key={txn.id}
                type="button"
                onClick={() => onSelectTransaction(txn)}
                className="w-full text-left p-4 flex items-start gap-3 active:bg-zinc-50 cursor-pointer"
              >
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${getAvatarClasses(
                    txn.type
                  )}`}
                >
                  {getMerchantInitials(txn.merchant)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-950 truncate">{txn.merchant}</p>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        {txn.displayDate} · {txn.channel} · {txn.category}
                      </p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      {txn.debit > 0 && (
                        <div className="text-sm font-bold text-rose-600">-{formatINR(txn.debit)}</div>
                      )}
                      {txn.credit > 0 && (
                        <div className="text-sm font-bold text-emerald-600">+{formatINR(txn.credit)}</div>
                      )}
                      {txn.closingBalance !== null && (
                        <div className="text-[10px] text-zinc-400 mt-0.5">
                          Bal {formatINR(txn.closingBalance)}
                        </div>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-zinc-400 truncate">{txn.narration}</p>
                </div>
              </button>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block">
            <table className="w-full table-fixed text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50/70 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <th className="w-[108px] py-3 pl-5 pr-2">Date</th>
                  <th className="py-3 px-2">Merchant / Narration</th>
                  <th className="w-[74px] py-3 px-2">Mode</th>
                  <th className="hidden lg:table-cell w-[130px] py-3 px-2">Ref No</th>
                  <th className="w-[112px] py-3 px-2 text-right">Debit</th>
                  <th className="w-[112px] py-3 px-2 text-right">Credit</th>
                  <th className="w-[122px] py-3 pl-2 pr-5 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-xs sm:text-sm">
                {rows.map((txn) => (
                  <tr
                    key={txn.id}
                    onClick={() => onSelectTransaction(txn)}
                    className="hover:bg-zinc-50/80 cursor-pointer"
                  >
                    <td className="py-3 pl-5 pr-2 whitespace-nowrap font-medium text-zinc-700 tabular-nums">
                      {txn.displayDate}
                    </td>
                    <td className="py-3 px-2 max-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-zinc-950 truncate">{txn.merchant}</span>
                        <span className="text-[11px] text-zinc-400 shrink-0">· {txn.category}</span>
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-zinc-500 truncate" title={txn.narration}>
                        {txn.narration}
                      </div>
                    </td>
                    <td className="py-3 px-2 whitespace-nowrap text-xs font-medium text-zinc-600 truncate">
                      {txn.channel}
                    </td>
                    <td className="py-3 px-2 hidden lg:table-cell whitespace-nowrap font-mono text-xs text-zinc-400 truncate">
                      {txn.refNo || "—"}
                    </td>
                    <td className="py-3 px-2 text-right whitespace-nowrap font-semibold tabular-nums">
                      {txn.debit > 0 ? (
                        <span className="text-rose-600">-{formatINR(txn.debit)}</span>
                      ) : (
                        <span className="text-zinc-300 font-normal">—</span>
                      )}
                    </td>
                    <td className="py-3 px-2 text-right whitespace-nowrap font-semibold tabular-nums">
                      {txn.credit > 0 ? (
                        <span className="text-emerald-600">+{formatINR(txn.credit)}</span>
                      ) : (
                        <span className="text-zinc-300 font-normal">—</span>
                      )}
                    </td>
                    <td className="py-3 pl-2 pr-5 text-right whitespace-nowrap font-medium text-zinc-900 tabular-nums">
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

export function CategoryInsights({
  categories,
  channels,
  weekdayStats,
  recurringMerchants,
  topMerchants,
  onFilterCategory,
  onFilterChannel,
}: {
  categories: CategoryBreakdown[];
  channels: ChannelBreakdown[];
  weekdayStats: WeekdayStat[];
  recurringMerchants: RecurringMerchant[];
  topMerchants: Array<{ merchant: string; totalDebit: number; totalCredit: number; count: number }>;
  onFilterCategory: (cat: TransactionCategory) => void;
  onFilterChannel: (channel: string) => void;
}) {
  const maxWeekdayAvg = Math.max(1, ...weekdayStats.map((w) => w.avgDebit));

  return (
    <div className="space-y-4">
      {/* Row 1: Payment Mode Split & Weekday Spending Rhythm */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SpotlightCard
          spotlightColor="rgba(24, 24, 27, 0.035)"
          className="rounded-2xl bg-white p-4 sm:p-5 border border-zinc-200/80"
        >
          <h3 className="text-sm sm:text-base font-semibold text-zinc-950">Payment Mode Split</h3>
          <p className="text-xs text-zinc-500 mt-0.5 mb-3.5">Tap a mode to filter transactions</p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {channels.map((ch) => (
              <button
                key={ch.channel}
                type="button"
                onClick={() => onFilterChannel(ch.channel)}
                className="rounded-xl bg-zinc-50/90 p-3 text-left border border-zinc-200/70 hover:bg-zinc-100/80 hover:border-zinc-300 transition cursor-pointer"
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-500">
                  <span>{ch.channel}</span>
                  <span className="tabular-nums">{ch.count}</span>
                </div>
                <p className="mt-1 text-sm font-bold text-zinc-950 tabular-nums">
                  {ch.debitTotal > 0 ? formatCompactINR(ch.debitTotal) : formatCompactINR(ch.creditTotal)}
                </p>
                <p className="text-[10px] text-zinc-400 tabular-nums mt-0.5">
                  {ch.debitTotal > 0 ? `${ch.percentageOfSpend}% of spend` : "Credits"}
                </p>
              </button>
            ))}
          </div>
        </SpotlightCard>

        <SpotlightCard
          spotlightColor="rgba(24, 24, 27, 0.035)"
          className="rounded-2xl bg-white p-4 sm:p-5 border border-zinc-200/80"
        >
          <h3 className="text-sm sm:text-base font-semibold text-zinc-950">Weekday Spending Rhythm</h3>
          <p className="text-xs text-zinc-500 mt-0.5 mb-3.5">Average spend per active day by weekday</p>

          <div className="grid grid-cols-7 gap-2 items-end h-32 pt-2">
            {weekdayStats.map((w) => {
              const barPct = w.avgDebit > 0 ? Math.max(8, Math.round((w.avgDebit / maxWeekdayAvg) * 100)) : 0;
              return (
                <div key={w.weekday} className="flex flex-col items-center justify-end h-full">
                  <span className="text-[10px] font-medium text-zinc-500 tabular-nums mb-1">
                    {w.avgDebit > 0 ? formatCompactINR(w.avgDebit) : ""}
                  </span>
                  <div className="w-full max-w-[26px] h-20 flex items-end justify-center">
                    <div
                      className="w-full rounded-t-md bg-zinc-900"
                      style={{ height: `${barPct}%` }}
                      title={`${w.weekday}: Avg ${formatINR(w.avgDebit)} across ${w.dayCount} day(s)`}
                    />
                  </div>
                  <span className="mt-1.5 text-[11px] font-semibold text-zinc-600">{w.weekday}</span>
                </div>
              );
            })}
          </div>
        </SpotlightCard>
      </div>

      {/* Row 2: Categories & Top Counterparties */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white p-4 sm:p-5 border border-zinc-200/80">
          <h3 className="text-sm sm:text-base font-semibold text-zinc-950">Spending by Category</h3>
          <p className="text-xs text-zinc-500 mt-0.5 mb-4">Tap a category to filter ledger</p>

          <div className="space-y-3">
            {categories.map((cat) => (
              <button
                key={cat.category}
                type="button"
                onClick={() => onFilterCategory(cat.category)}
                className="w-full text-left group cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-zinc-800 group-hover:text-zinc-950">
                    {cat.category}
                    <span className="font-normal text-zinc-400 ml-1.5">{cat.count}</span>
                  </span>
                  <div className="flex items-center gap-2.5 tabular-nums">
                    {cat.creditTotal > 0 && (
                      <span className="text-emerald-600 font-medium">+{formatINR(cat.creditTotal)}</span>
                    )}
                    <span className="font-semibold text-zinc-950">{formatINR(cat.debitTotal)}</span>
                    <span className="w-10 text-right text-zinc-400">{cat.percentageOfSpend}%</span>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-zinc-950 group-hover:bg-zinc-700 transition-colors"
                    style={{ width: `${Math.min(100, Math.max(cat.debitTotal > 0 ? 3 : 0, cat.percentageOfSpend))}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 sm:p-5 border border-zinc-200/80">
          <h3 className="text-sm sm:text-base font-semibold text-zinc-950">Top Counterparties</h3>
          <p className="text-xs text-zinc-500 mt-0.5 mb-3">Highest volume payees & senders</p>

          <div className="divide-y divide-zinc-100">
            {topMerchants.map((m) => (
              <div key={m.merchant} className="flex items-center justify-between py-2.5 text-xs gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[10px] font-bold text-zinc-700">
                    {getMerchantInitials(m.merchant)}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-zinc-950 truncate">{m.merchant}</p>
                    <p className="text-[11px] text-zinc-400">
                      {m.count} txn{m.count === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums space-y-0.5">
                  {m.totalDebit > 0 && (
                    <p className="font-semibold text-rose-600">-{formatINR(m.totalDebit)}</p>
                  )}
                  {m.totalCredit > 0 && (
                    <p className="font-semibold text-emerald-600">+{formatINR(m.totalCredit)}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Repeated / Frequent Payees */}
      {recurringMerchants.length > 0 && (
        <div className="rounded-2xl bg-white p-4 sm:p-5 border border-zinc-200/80">
          <h3 className="text-sm sm:text-base font-semibold text-zinc-950">Frequent & Recurring</h3>
          <p className="text-xs text-zinc-500 mt-0.5 mb-3">Counterparties with 2+ transactions in this period</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {recurringMerchants.map((r) => (
              <div
                key={r.merchant}
                className="rounded-xl bg-zinc-50/90 p-3 border border-zinc-200/70 flex flex-col justify-between gap-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-950 truncate">{r.merchant}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-zinc-600 border border-zinc-200">
                    {r.count}x
                  </span>
                </div>
                <div className="text-[11px] text-zinc-500 truncate">{r.category}</div>
                <div className="text-xs font-bold tabular-nums text-zinc-900">
                  {r.totalDebit > 0 ? `-${formatINR(r.totalDebit)}` : `+${formatINR(r.totalCredit)}`}
                  <span className="font-normal text-zinc-400"> · avg {formatCompactINR(r.avgAmount)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
