"use client";

import React, { useMemo, useState } from "react";
import type { CategoryBreakdown, ParsedTransaction } from "@/lib/types";
import { formatINR } from "@/lib/statementAnalytics";
import { getAvatarClasses, getMerchantInitials } from "@/lib/merchantAvatar";

export function AllTransactionsTable({ transactions }: { transactions: ParsedTransaction[] }) {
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
    <div className="rounded-2xl bg-white ring-1 ring-slate-900/5 overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 sm:px-5 py-3.5">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-slate-900">Ledger ({rows.length})</h3>
          <p className="text-[11px] sm:text-xs text-slate-500">All matching entries</p>
        </div>
        <button
          type="button"
          onClick={() => setSortAsc((v) => !v)}
          className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200/80 hover:bg-slate-100 cursor-pointer"
        >
          {sortAsc ? "Oldest First" : "Newest First"}
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="px-6 py-12 text-center text-sm text-slate-500">
          No transactions match your current filters.
        </div>
      ) : (
        <>
          {/* Mobile Transaction Feed */}
          <div className="md:hidden divide-y divide-slate-100">
            {rows.map((txn) => (
              <div key={txn.id} className="p-4 flex items-start gap-3">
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
                      <p className="text-sm font-semibold text-slate-900 truncate">{txn.merchant}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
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
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Bal {formatINR(txn.closingBalance)}
                        </div>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 font-mono text-[10px] text-slate-400 break-all">{txn.narration}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3 pl-5 pr-3">Date</th>
                  <th className="py-3 px-3">Merchant / Narration</th>
                  <th className="py-3 px-3">Mode</th>
                  <th className="py-3 px-3 hidden lg:table-cell">Ref No</th>
                  <th className="py-3 px-3 text-right">Debit</th>
                  <th className="py-3 px-3 text-right">Credit</th>
                  <th className="py-3 pl-3 pr-5 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {rows.map((txn) => (
                  <tr key={txn.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pl-5 pr-3 whitespace-nowrap font-medium text-slate-700 tabular-nums">
                      {txn.displayDate}
                    </td>
                    <td className="py-3 px-3 max-w-md">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 truncate">{txn.merchant}</span>
                        <span className="text-[11px] text-slate-400 shrink-0">· {txn.category}</span>
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500 truncate" title={txn.narration}>
                        {txn.narration}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs font-medium text-slate-600">
                      {txn.channel}
                    </td>
                    <td className="py-3 px-3 hidden lg:table-cell whitespace-nowrap font-mono text-xs text-slate-400">
                      {txn.refNo || "—"}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap font-semibold tabular-nums">
                      {txn.debit > 0 ? (
                        <span className="text-rose-600">-{formatINR(txn.debit)}</span>
                      ) : (
                        <span className="text-slate-300 font-normal">—</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap font-semibold tabular-nums">
                      {txn.credit > 0 ? (
                        <span className="text-emerald-600">+{formatINR(txn.credit)}</span>
                      ) : (
                        <span className="text-slate-300 font-normal">—</span>
                      )}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap font-medium text-slate-800 tabular-nums">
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
  topMerchants,
}: {
  categories: CategoryBreakdown[];
  topMerchants: Array<{ merchant: string; totalDebit: number; totalCredit: number; count: number }>;
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="rounded-2xl bg-white p-4 sm:p-5 ring-1 ring-slate-900/5">
        <h3 className="text-sm sm:text-base font-semibold text-slate-900">Spending by Category</h3>
        <p className="text-xs text-slate-500 mt-0.5 mb-4">Share of total debits</p>

        <div className="space-y-3.5">
          {categories.map((cat) => (
            <div key={cat.category}>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-slate-800">
                  {cat.category}
                  <span className="font-normal text-slate-400 ml-1.5">{cat.count}</span>
                </span>
                <div className="flex items-center gap-2.5 tabular-nums">
                  {cat.creditTotal > 0 && (
                    <span className="text-emerald-600 font-medium">+{formatINR(cat.creditTotal)}</span>
                  )}
                  <span className="font-semibold text-slate-900">{formatINR(cat.debitTotal)}</span>
                  <span className="w-10 text-right text-slate-400">{cat.percentageOfSpend}%</span>
                </div>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0b192c]"
                  style={{ width: `${Math.min(100, Math.max(cat.debitTotal > 0 ? 3 : 0, cat.percentageOfSpend))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-white p-4 sm:p-5 ring-1 ring-slate-900/5">
        <h3 className="text-sm sm:text-base font-semibold text-slate-900">Top Counterparties</h3>
        <p className="text-xs text-slate-500 mt-0.5 mb-3">Highest volume payees & senders</p>

        <div className="divide-y divide-slate-100">
          {topMerchants.map((m) => (
            <div key={m.merchant} className="flex items-center justify-between py-2.5 text-xs gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-700">
                  {getMerchantInitials(m.merchant)}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{m.merchant}</p>
                  <p className="text-[11px] text-slate-400">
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
  );
}
