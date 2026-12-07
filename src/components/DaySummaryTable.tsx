"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  ArrowDownUp,
  ChevronsUpDown,
} from "lucide-react";
import type { DaySummary } from "@/lib/types";
import { formatINR } from "@/lib/statementAnalytics";

type DaySortKey = "date-desc" | "date-asc" | "debit-desc" | "credit-desc";

interface DaySummaryTableProps {
  dailySummaries: DaySummary[];
  expandedDates: Set<string>;
  onToggleDate: (dateISO: string) => void;
  onExpandAll: (dates: string[]) => void;
  onCollapseAll: () => void;
  selectedDateISO: string | null;
  includeEmptyDays: boolean;
  onToggleEmptyDays: (val: boolean) => void;
}

export function DaySummaryTable({
  dailySummaries,
  expandedDates,
  onToggleDate,
  onExpandAll,
  onCollapseAll,
  selectedDateISO,
  includeEmptyDays,
  onToggleEmptyDays,
}: DaySummaryTableProps) {
  const [sortBy, setSortBy] = useState<DaySortKey>("date-desc");

  const sortedDays = useMemo(() => {
    const copy = [...dailySummaries];
    copy.sort((a, b) => {
      switch (sortBy) {
        case "date-asc":
          return a.dateISO < b.dateISO ? -1 : 1;
        case "date-desc":
          return a.dateISO > b.dateISO ? -1 : 1;
        case "debit-desc":
          return b.debitTotal - a.debitTotal || (a.dateISO > b.dateISO ? -1 : 1);
        case "credit-desc":
          return b.creditTotal - a.creditTotal || (a.dateISO > b.dateISO ? -1 : 1);
      }
    });
    return copy;
  }, [dailySummaries, sortBy]);

  const maxDailyVolume = useMemo(() => {
    let m = 1;
    for (const d of dailySummaries) {
      m = Math.max(m, d.debitTotal, d.creditTotal);
    }
    return m;
  }, [dailySummaries]);

  const allExpanded =
    sortedDays.filter((d) => d.transactionCount > 0).length > 0 &&
    sortedDays.filter((d) => d.transactionCount > 0).every((d) => expandedDates.has(d.dateISO));

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 bg-slate-50/70">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Day-Wise Summary</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Click any date row to expand its debit & credit transactions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={includeEmptyDays}
              onChange={(e) => onToggleEmptyDays(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            Show zero-activity days
          </label>

          <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700">
            <ArrowDownUp className="h-3.5 w-3.5 text-slate-400" />
            <select
              aria-label="Sort days by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as DaySortKey)}
              className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none cursor-pointer"
            >
              <option value="date-desc">Newest Date First</option>
              <option value="date-asc">Oldest Date First</option>
              <option value="debit-desc">Highest Spent (Debit)</option>
              <option value="credit-desc">Highest Credited</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() =>
              allExpanded
                ? onCollapseAll()
                : onExpandAll(sortedDays.filter((d) => d.transactionCount > 0).map((d) => d.dateISO))
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ChevronsUpDown className="h-3.5 w-3.5 text-slate-400" />
            {allExpanded ? "Collapse All" : "Expand All"}
          </button>
        </div>
      </div>

      {sortedDays.length === 0 ? (
        <div className="px-6 py-12 text-center text-sm text-slate-500">
          No days match the current filters.
        </div>
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-slate-200">
            {sortedDays.map((day) => {
              const isExpanded = expandedDates.has(day.dateISO);
              const isSelected = selectedDateISO === day.dateISO;
              const hasTxns = day.transactionCount > 0;

              return (
                <div
                  key={day.dateISO}
                  id={`day-card-${day.dateISO}`}
                  className={`p-4 transition-colors ${
                    isSelected ? "bg-blue-50/70" : isExpanded ? "bg-slate-50/70" : "bg-white"
                  } ${!hasTxns ? "opacity-60" : ""}`}
                >
                  <button
                    type="button"
                    disabled={!hasTxns}
                    onClick={() => hasTxns && onToggleDate(day.dateISO)}
                    className="w-full text-left cursor-pointer disabled:cursor-default"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {hasTxns &&
                          (isExpanded ? (
                            <ChevronDown className="h-4 w-4 text-slate-500 shrink-0" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                          ))}
                        <div>
                          <span className="font-semibold text-sm text-slate-900 tabular-nums">
                            {day.displayDate}
                          </span>
                          <span className="ml-1.5 text-xs text-slate-500">({day.weekday})</span>
                        </div>
                      </div>
                      {hasTxns ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 tabular-nums">
                          {day.transactionCount} txn{day.transactionCount === 1 ? "" : "s"}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">No activity</span>
                      )}
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-rose-50/70 px-2.5 py-1.5">
                        <div className="text-[10px] font-semibold uppercase text-rose-500">Spent (Debit)</div>
                        <div className="font-bold text-rose-600 tabular-nums mt-0.5">
                          {day.debitTotal > 0 ? `-${formatINR(day.debitTotal)}` : "₹0.00"}
                        </div>
                      </div>
                      <div className="rounded-lg bg-emerald-50/70 px-2.5 py-1.5">
                        <div className="text-[10px] font-semibold uppercase text-emerald-600">Credited</div>
                        <div className="font-bold text-emerald-600 tabular-nums mt-0.5">
                          {day.creditTotal > 0 ? `+${formatINR(day.creditTotal)}` : "₹0.00"}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between text-xs text-slate-600 tabular-nums">
                      <span>
                        Net:{" "}
                        <strong
                          className={
                            day.netChange > 0
                              ? "text-emerald-700"
                              : day.netChange < 0
                                ? "text-rose-700"
                                : "text-slate-600"
                          }
                        >
                          {day.netChange > 0 ? "+" : ""}
                          {formatINR(day.netChange)}
                        </strong>
                      </span>
                      <span>
                        Bal:{" "}
                        <strong className="text-slate-900">
                          {day.closingBalance !== null ? formatINR(day.closingBalance) : "—"}
                        </strong>
                      </span>
                    </div>
                  </button>

                  {isExpanded && hasTxns && (
                    <div className="mt-3 rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden">
                      {day.transactions.map((txn) => (
                        <div key={txn.id} className="p-3 text-xs space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1">
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-700">
                                  {txn.channel}
                                </span>
                                <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                                  {txn.category}
                                </span>
                              </div>
                              <p className="mt-1 font-semibold text-slate-900 break-words">{txn.merchant}</p>
                            </div>
                            <div className="text-right shrink-0 tabular-nums">
                              {txn.debit > 0 && (
                                <div className="font-bold text-rose-600">-{formatINR(txn.debit)}</div>
                              )}
                              {txn.credit > 0 && (
                                <div className="font-bold text-emerald-600">+{formatINR(txn.credit)}</div>
                              )}
                              {txn.closingBalance !== null && (
                                <div className="text-[10px] text-slate-500">Bal {formatINR(txn.closingBalance)}</div>
                              )}
                            </div>
                          </div>
                          <p className="font-mono text-[11px] text-slate-500 break-all">{txn.narration}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-5 pr-3">Date</th>
                  <th className="py-3 px-3 text-center">Txns</th>
                  <th className="py-3 px-3 text-right">Debit (Spent)</th>
                  <th className="py-3 px-3 text-right">Credit (In)</th>
                  <th className="py-3 px-3 text-right">Net Flow</th>
                  <th className="py-3 px-3 hidden lg:table-cell w-36">Activity Split</th>
                  <th className="py-3 pl-3 pr-5 text-right">Closing Bal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {sortedDays.map((day) => {
                  const isExpanded = expandedDates.has(day.dateISO);
                  const isSelected = selectedDateISO === day.dateISO;
                  const hasTxns = day.transactionCount > 0;
                  const debitBarW = Math.round((day.debitTotal / maxDailyVolume) * 100);
                  const creditBarW = Math.round((day.creditTotal / maxDailyVolume) * 100);

                  return (
                    <React.Fragment key={day.dateISO}>
                      <tr
                        id={`day-row-${day.dateISO}`}
                        onClick={() => hasTxns && onToggleDate(day.dateISO)}
                        className={`transition-colors ${
                          hasTxns ? "cursor-pointer hover:bg-slate-50/90" : "opacity-60"
                        } ${isSelected ? "bg-blue-50/70" : isExpanded ? "bg-slate-50/60" : ""}`}
                      >
                        <td className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            {hasTxns ? (
                              isExpanded ? (
                                <ChevronDown className="h-4 w-4 text-slate-500 shrink-0" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                              )
                            ) : (
                              <span className="w-4 shrink-0" />
                            )}
                            <div>
                              <div className="font-semibold text-slate-900 tabular-nums">
                                {day.displayDate}
                              </div>
                              <div className="text-[11px] text-slate-500">{day.weekday}</div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-center whitespace-nowrap">
                          {hasTxns ? (
                            <div className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 tabular-nums">
                              <span>{day.transactionCount}</span>
                              <span className="text-[10px] text-slate-400">
                                ({day.debitCount}D/{day.creditCount}C)
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>

                        <td className="py-3.5 px-3 text-right whitespace-nowrap font-semibold tabular-nums">
                          {day.debitTotal > 0 ? (
                            <span className="text-rose-600">-{formatINR(day.debitTotal)}</span>
                          ) : (
                            <span className="text-slate-300 font-normal">₹0.00</span>
                          )}
                        </td>

                        <td className="py-3.5 px-3 text-right whitespace-nowrap font-semibold tabular-nums">
                          {day.creditTotal > 0 ? (
                            <span className="text-emerald-600">+{formatINR(day.creditTotal)}</span>
                          ) : (
                            <span className="text-slate-300 font-normal">₹0.00</span>
                          )}
                        </td>

                        <td className="py-3.5 px-3 text-right whitespace-nowrap font-semibold tabular-nums">
                          <span
                            className={
                              day.netChange > 0
                                ? "text-emerald-700"
                                : day.netChange < 0
                                  ? "text-rose-700"
                                  : "text-slate-500"
                            }
                          >
                            {day.netChange > 0 ? "+" : ""}
                            {formatINR(day.netChange)}
                          </span>
                        </td>

                        <td className="py-3.5 px-3 hidden lg:table-cell">
                          <div className="space-y-1">
                            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-rose-500"
                                style={{ width: `${debitBarW}%` }}
                              />
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-emerald-500"
                                style={{ width: `${creditBarW}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap font-medium text-slate-800 tabular-nums">
                          {day.closingBalance !== null ? formatINR(day.closingBalance) : "—"}
                        </td>
                      </tr>

                      {isExpanded && hasTxns && (
                        <tr className="bg-slate-50/80">
                          <td colSpan={7} className="px-4 sm:px-8 py-3 border-t border-slate-100">
                            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                              <div className="divide-y divide-slate-100">
                                {day.transactions.map((txn) => (
                                  <div
                                    key={txn.id}
                                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 text-xs hover:bg-slate-50/70"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700">
                                          {txn.channel}
                                        </span>
                                        <span className="inline-flex items-center rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                                          {txn.category}
                                        </span>
                                        <span className="font-semibold text-slate-900 truncate">
                                          {txn.merchant}
                                        </span>
                                        {txn.refNo && (
                                          <span className="font-mono text-[10px] text-slate-400">
                                            Ref: {txn.refNo}
                                          </span>
                                        )}
                                      </div>
                                      <p className="mt-1 font-mono text-[11px] text-slate-500 break-all">
                                        {txn.narration}
                                      </p>
                                    </div>

                                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 tabular-nums">
                                      {txn.debit > 0 && (
                                        <span className="font-semibold text-rose-600">
                                          -{formatINR(txn.debit)}
                                        </span>
                                      )}
                                      {txn.credit > 0 && (
                                        <span className="font-semibold text-emerald-600">
                                          +{formatINR(txn.credit)}
                                        </span>
                                      )}
                                      {txn.closingBalance !== null && (
                                        <span className="text-[11px] text-slate-500 w-24 text-right">
                                          Bal {formatINR(txn.closingBalance)}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
