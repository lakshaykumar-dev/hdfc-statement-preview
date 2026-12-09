"use client";

import React, { useMemo, useState } from "react";
import { ArrowDownUp, ChevronDown, ChevronRight, ChevronsUpDown } from "lucide-react";
import type { DaySummary, ParsedTransaction } from "@/lib/types";
import { formatINR } from "@/lib/statementAnalytics";
import { getAvatarClasses, getMerchantInitials } from "@/lib/merchantAvatar";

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
  dailyBudget: number | null;
  onSelectTransaction: (txn: ParsedTransaction) => void;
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
  dailyBudget,
  onSelectTransaction,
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
    <div className="rounded-2xl bg-white border border-zinc-200/80 overflow-hidden">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-zinc-100 px-4 sm:px-5 py-3.5">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-zinc-950">Day-Wise Activity</h3>
          <p className="text-[11px] sm:text-xs text-zinc-500">
            Tap a day to expand, tap any transaction to inspect or re-tag
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <label className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-600 border border-zinc-200/80 cursor-pointer">
            <input
              type="checkbox"
              checked={includeEmptyDays}
              onChange={(e) => onToggleEmptyDays(e.target.checked)}
              className="rounded border-zinc-300 text-zinc-950 focus:ring-0"
            />
            Zero-activity days
          </label>

          <div className="inline-flex items-center gap-1 rounded-lg bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-700 border border-zinc-200/80">
            <ArrowDownUp className="h-3 w-3 text-zinc-400" />
            <select
              aria-label="Sort days by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as DaySortKey)}
              className="bg-transparent text-xs font-medium text-zinc-700 focus:outline-none cursor-pointer"
            >
              <option value="date-desc">Newest</option>
              <option value="date-asc">Oldest</option>
              <option value="debit-desc">Top Spend</option>
              <option value="credit-desc">Top Credit</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() =>
              allExpanded
                ? onCollapseAll()
                : onExpandAll(sortedDays.filter((d) => d.transactionCount > 0).map((d) => d.dateISO))
            }
            className="inline-flex items-center gap-1 rounded-lg bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-700 border border-zinc-200/80 hover:bg-zinc-100 cursor-pointer"
          >
            <ChevronsUpDown className="h-3 w-3 text-zinc-400" />
            <span>{allExpanded ? "Collapse" : "Expand"}</span>
          </button>
        </div>
      </div>

      {sortedDays.length === 0 ? (
        <div className="px-6 py-12 text-center text-sm text-zinc-500">
          No days match the current filters.
        </div>
      ) : (
        <>
          {/* Mobile Grouped Banking Feed */}
          <div className="md:hidden divide-y divide-zinc-100">
            {sortedDays.map((day) => {
              const isExpanded = expandedDates.has(day.dateISO);
              const isSelected = selectedDateISO === day.dateISO;
              const hasTxns = day.transactionCount > 0;
              const overBudget = Boolean(dailyBudget && dailyBudget > 0 && day.debitTotal > dailyBudget);

              return (
                <div
                  key={day.dateISO}
                  id={`day-card-${day.dateISO}`}
                  className={`${isSelected ? "bg-zinc-50" : ""} ${!hasTxns ? "opacity-55" : ""}`}
                >
                  <button
                    type="button"
                    disabled={!hasTxns}
                    onClick={() => hasTxns && onToggleDate(day.dateISO)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-zinc-50 cursor-pointer disabled:cursor-default"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {hasTxns ? (
                        isExpanded ? (
                          <ChevronDown className="h-4 w-4 text-zinc-500 shrink-0" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-zinc-300 shrink-0" />
                        )
                      ) : (
                        <span className="w-4 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-zinc-950 tabular-nums">
                            {day.displayDate}
                          </span>
                          {overBudget && (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0"
                              title="Exceeded daily spend limit"
                            />
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-500 mt-0.5">
                          {day.weekday}
                          {hasTxns
                            ? ` · ${day.transactionCount} txn${day.transactionCount === 1 ? "" : "s"}`
                            : " · No activity"}
                          {day.closingBalance !== null && hasTxns && (
                            <span className="tabular-nums"> · Bal {formatINR(day.closingBalance, false)}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums space-y-0.5">
                      {day.debitTotal > 0 && (
                        <div className="text-sm font-semibold text-rose-600">
                          -{formatINR(day.debitTotal)}
                        </div>
                      )}
                      {day.creditTotal > 0 && (
                        <div className="text-sm font-semibold text-emerald-600">
                          +{formatINR(day.creditTotal)}
                        </div>
                      )}
                      {day.debitTotal === 0 && day.creditTotal === 0 && (
                        <div className="text-xs text-zinc-400">₹0.00</div>
                      )}
                    </div>
                  </button>

                  {isExpanded && hasTxns && (
                    <div className="bg-zinc-50/70 border-t border-zinc-100 divide-y divide-zinc-100/90">
                      {day.transactions.map((txn) => (
                        <button
                          key={txn.id}
                          type="button"
                          onClick={() => onSelectTransaction(txn)}
                          className="w-full text-left px-4 py-3 flex items-start gap-3 cursor-pointer active:bg-zinc-100/70"
                        >
                          <div
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${getAvatarClasses(
                              txn.type
                            )}`}
                          >
                            {getMerchantInitials(txn.merchant)}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-zinc-950 truncate">
                                  {txn.merchant}
                                </p>
                                <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                                  {txn.channel} · {txn.category}
                                </p>
                              </div>
                              <div className="text-right shrink-0 tabular-nums">
                                {txn.debit > 0 && (
                                  <div className="text-xs font-bold text-rose-600">
                                    -{formatINR(txn.debit)}
                                  </div>
                                )}
                                {txn.credit > 0 && (
                                  <div className="text-xs font-bold text-emerald-600">
                                    +{formatINR(txn.credit)}
                                  </div>
                                )}
                                {txn.closingBalance !== null && (
                                  <div className="text-[10px] text-zinc-400 mt-0.5">
                                    {formatINR(txn.closingBalance)}
                                  </div>
                                )}
                              </div>
                            </div>

                            <p className="mt-1 font-mono text-[10px] text-zinc-400 truncate">
                              {txn.narration}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block">
            <table className="w-full table-fixed text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50/70 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <th className="w-[18%] py-3 pl-5 pr-2">Date</th>
                  <th className="w-[12%] py-3 px-2 text-center">Txns</th>
                  <th className="w-[15%] py-3 px-2 text-right">Spent (Debit)</th>
                  <th className="w-[15%] py-3 px-2 text-right">Credited</th>
                  <th className="w-[14%] py-3 px-2 text-right">Net Flow</th>
                  <th className="hidden lg:table-cell w-[11%] py-3 px-2">Split</th>
                  <th className="w-[15%] py-3 pl-2 pr-5 text-right">Closing Bal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-sm">
                {sortedDays.map((day) => {
                  const isExpanded = expandedDates.has(day.dateISO);
                  const isSelected = selectedDateISO === day.dateISO;
                  const hasTxns = day.transactionCount > 0;
                  const overBudget = Boolean(dailyBudget && dailyBudget > 0 && day.debitTotal > dailyBudget);
                  const debitBarW = Math.round((day.debitTotal / maxDailyVolume) * 100);
                  const creditBarW = Math.round((day.creditTotal / maxDailyVolume) * 100);

                  return (
                    <React.Fragment key={day.dateISO}>
                      <tr
                        id={`day-row-${day.dateISO}`}
                        onClick={() => hasTxns && onToggleDate(day.dateISO)}
                        className={`transition-colors ${
                          hasTxns ? "cursor-pointer hover:bg-zinc-50/80" : "opacity-55"
                        } ${isSelected ? "bg-zinc-100/70" : isExpanded ? "bg-zinc-50/60" : ""}`}
                      >
                        <td className="py-3.5 pl-5 pr-2 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            {hasTxns ? (
                              isExpanded ? (
                                <ChevronDown className="h-4 w-4 text-zinc-500 shrink-0" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-zinc-400 shrink-0" />
                              )
                            ) : (
                              <span className="w-4 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 font-semibold text-zinc-950 tabular-nums">
                                <span className="truncate">{day.displayDate}</span>
                                {overBudget && (
                                  <span
                                    className="h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0"
                                    title="Exceeded daily spend limit"
                                  />
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                                <span>{day.weekday}</span>
                                {overBudget && (
                                  <span className="text-[10px] font-semibold text-amber-700">· Over limit</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-2 text-center whitespace-nowrap text-xs text-zinc-600 tabular-nums">
                          {hasTxns ? `${day.transactionCount} (${day.debitCount}D/${day.creditCount}C)` : "—"}
                        </td>

                        <td className="py-3.5 px-2 text-right whitespace-nowrap font-semibold tabular-nums">
                          {day.debitTotal > 0 ? (
                            <span className="text-rose-600">-{formatINR(day.debitTotal)}</span>
                          ) : (
                            <span className="text-zinc-300 font-normal">₹0.00</span>
                          )}
                        </td>

                        <td className="py-3.5 px-2 text-right whitespace-nowrap font-semibold tabular-nums">
                          {day.creditTotal > 0 ? (
                            <span className="text-emerald-600">+{formatINR(day.creditTotal)}</span>
                          ) : (
                            <span className="text-zinc-300 font-normal">₹0.00</span>
                          )}
                        </td>

                        <td className="py-3.5 px-2 text-right whitespace-nowrap font-semibold tabular-nums">
                          <span
                            className={
                              day.netChange > 0
                                ? "text-emerald-700"
                                : day.netChange < 0
                                  ? "text-rose-700"
                                  : "text-zinc-400"
                            }
                          >
                            {day.netChange > 0 ? "+" : ""}
                            {formatINR(day.netChange)}
                          </span>
                        </td>

                        <td className="py-3.5 px-2 hidden lg:table-cell">
                          <div className="space-y-1">
                            <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                              <div className="h-full rounded-full bg-rose-500" style={{ width: `${debitBarW}%` }} />
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${creditBarW}%` }} />
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 pl-2 pr-5 text-right whitespace-nowrap font-medium text-zinc-900 tabular-nums">
                          {day.closingBalance !== null ? formatINR(day.closingBalance) : "—"}
                        </td>
                      </tr>

                      {isExpanded && hasTxns && (
                        <tr className="bg-zinc-50/70">
                          <td colSpan={7} className="px-4 lg:px-6 py-3 border-t border-zinc-100 max-w-0">
                            <div className="w-full rounded-xl bg-white border border-zinc-200/80 divide-y divide-zinc-100 overflow-hidden">
                              {day.transactions.map((txn) => (
                                <button
                                  key={txn.id}
                                  type="button"
                                  onClick={() => onSelectTransaction(txn)}
                                  className="w-full text-left flex items-center justify-between gap-4 px-4 py-2.5 text-xs hover:bg-zinc-50/80 cursor-pointer overflow-hidden"
                                >
                                  <div className="flex items-center gap-3 min-w-0 flex-1 w-0">
                                    <div
                                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${getAvatarClasses(
                                        txn.type
                                      )}`}
                                    >
                                      {getMerchantInitials(txn.merchant)}
                                    </div>
                                    <div className="min-w-0 flex-1 w-0">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <span className="font-semibold text-zinc-950 truncate">{txn.merchant}</span>
                                        <span className="text-[11px] text-zinc-400 shrink-0">
                                          {txn.channel} · {txn.category}
                                        </span>
                                      </div>
                                      <p className="mt-0.5 font-mono text-[11px] text-zinc-500 truncate">
                                        {txn.narration}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-4 shrink-0 tabular-nums">
                                    {txn.debit > 0 && (
                                      <span className="font-semibold text-rose-600">-{formatINR(txn.debit)}</span>
                                    )}
                                    {txn.credit > 0 && (
                                      <span className="font-semibold text-emerald-600">+{formatINR(txn.credit)}</span>
                                    )}
                                    {txn.closingBalance !== null && (
                                      <span className="text-[11px] text-zinc-500 w-24 text-right">
                                        Bal {formatINR(txn.closingBalance)}
                                      </span>
                                    )}
                                  </div>
                                </button>
                              ))}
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
