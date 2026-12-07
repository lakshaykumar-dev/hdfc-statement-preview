"use client";

import React, { useMemo, useState } from "react";
import type { CategoryBreakdown, ParsedTransaction } from "@/lib/types";
import { formatINR } from "@/lib/statementAnalytics";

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
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50/70">
        <div>
          <h3 className="text-base font-semibold text-slate-900">All Transactions ({rows.length})</h3>
          <p className="text-xs text-slate-500">Full line-by-line HDFC ledger</p>
        </div>
        <button
          type="button"
          onClick={() => setSortAsc((v) => !v)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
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
          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-slate-100">
            {rows.map((txn) => (
              <div key={txn.id} className="p-4 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-500 tabular-nums">
                      {txn.displayDate}
                    </div>
                    <p className="font-semibold text-sm text-slate-900 break-words mt-0.5">
                      {txn.merchant}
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
                      <div className="text-[11px] text-slate-500">Bal {formatINR(txn.closingBalance)}</div>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                    {txn.channel}
                  </span>
                  <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                    {txn.category}
                  </span>
                  {txn.refNo && (
                    <span className="font-mono text-[10px] text-slate-400">Ref: {txn.refNo}</span>
                  )}
                </div>
                <p className="font-mono text-[11px] text-slate-500 break-all">{txn.narration}</p>
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-5 pr-3">Date</th>
                  <th className="py-3 px-3">Narration / Merchant</th>
                  <th className="py-3 px-3">Channel</th>
                  <th className="py-3 px-3 hidden lg:table-cell">Ref No</th>
                  <th className="py-3 px-3 text-right">Debit</th>
                  <th className="py-3 px-3 text-right">Credit</th>
                  <th className="py-3 pl-3 pr-5 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {rows.map((txn) => (
                  <tr key={txn.id} className="hover:bg-slate-50/80">
                    <td className="py-3 pl-5 pr-3 whitespace-nowrap font-medium text-slate-800 tabular-nums">
                      {txn.displayDate}
                    </td>
                    <td className="py-3 px-3 max-w-md">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 truncate">{txn.merchant}</span>
                        <span className="inline-flex shrink-0 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                          {txn.category}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500 truncate" title={txn.narration}>
                        {txn.narration}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="inline-flex rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {txn.channel}
                      </span>
                    </td>
                    <td className="py-3 px-3 hidden lg:table-cell whitespace-nowrap font-mono text-xs text-slate-500">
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
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="text-base font-semibold text-slate-900">Spending by Category</h3>
        <p className="text-xs text-slate-500 mt-0.5 mb-4">
          Auto-classified from HDFC UPI, NEFT, POS, ACH, and ATM narrations
        </p>

        <div className="space-y-3.5">
          {categories.map((cat) => (
            <div key={cat.category}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-semibold text-slate-800">
                  {cat.category}{" "}
                  <span className="font-normal text-slate-400">({cat.count} txns)</span>
                </span>
                <div className="flex items-center gap-3 tabular-nums">
                  {cat.creditTotal > 0 && (
                    <span className="text-emerald-600 font-medium">+{formatINR(cat.creditTotal)}</span>
                  )}
                  <span className="font-semibold text-slate-900">{formatINR(cat.debitTotal)}</span>
                  <span className="w-11 text-right text-slate-500">{cat.percentageOfSpend}%</span>
                </div>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0f294d]"
                  style={{ width: `${Math.min(100, Math.max(cat.debitTotal > 0 ? 3 : 0, cat.percentageOfSpend))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="text-base font-semibold text-slate-900">Top Counterparties & Merchants</h3>
        <p className="text-xs text-slate-500 mt-0.5 mb-4">
          Highest volume payees and senders in this statement
        </p>

        <div className="divide-y divide-slate-100">
          {topMerchants.map((m) => (
            <div key={m.merchant} className="flex items-center justify-between py-2.5 text-xs">
              <div className="min-w-0 pr-3">
                <p className="font-semibold text-slate-900 truncate">{m.merchant}</p>
                <p className="text-[11px] text-slate-500">{m.count} transaction{m.count === 1 ? "" : "s"}</p>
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
