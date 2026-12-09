"use client";

import React, { useMemo, useState } from "react";
import { ArrowDownUp, Search } from "lucide-react";
import type { DaySummary, ParsedTransaction } from "@/lib/types";
import { formatCompactINR, formatINR } from "@/lib/statementAnalytics";
import { getCategoryColor } from "@/lib/categoryTheme";
import { getMerchantInitials } from "@/lib/merchantAvatar";

type DaySortKey = "date-desc" | "date-asc" | "debit-desc" | "credit-desc";

interface DaySummaryTableProps {
  dailySummaries: DaySummary[];
  selectedDateISO: string | null;
  onSelectDate: (dateISO: string | null) => void;
  includeEmptyDays: boolean;
  onToggleEmptyDays: (val: boolean) => void;
  dailyBudget: number | null;
  onSelectTransaction: (txn: ParsedTransaction) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

export function DaySummaryTable({
  dailySummaries,
  selectedDateISO,
  onSelectDate,
  includeEmptyDays,
  onToggleEmptyDays,
  dailyBudget,
  onSelectTransaction,
  searchQuery,
  onSearchChange,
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

  const maxSpend = useMemo(() => {
    let m = 1;
    for (const d of dailySummaries) {
      if (d.debitTotal > m) m = d.debitTotal;
    }
    return m;
  }, [dailySummaries]);

  const visibleDays = useMemo(() => {
    if (!selectedDateISO) return sortedDays;
    return sortedDays.filter((d) => d.dateISO === selectedDateISO);
  }, [sortedDays, selectedDateISO]);

  const activeSummary = useMemo(() => {
    let spent = 0;
    let credited = 0;
    let closing: number | null = null;
    for (const d of visibleDays) {
      spent += d.debitTotal;
      credited += d.creditTotal;
    }
    if (visibleDays.length > 0) {
      const sortedChrono = [...visibleDays].sort((a, b) => (a.dateISO < b.dateISO ? -1 : 1));
      closing = sortedChrono[sortedChrono.length - 1].closingBalance;
    }
    return { spent, credited, net: credited - spent, closing };
  }, [visibleDays]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Card: Days List (Reference History Sidebar) */}
      <section className="lg:col-span-4 book-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-[17px] font-semibold text-[var(--ink)]">Days</h3>
            <p className="text-[12px] text-[var(--ink-3)]">{sortedDays.length} days</p>
          </div>
          <div className="inline-flex items-center gap-1 rounded-full bg-[var(--inset)] px-2.5 py-1 text-[12px] font-medium text-[var(--ink-2)]">
            <ArrowDownUp className="h-3 w-3" />
            <select
              aria-label="Sort days by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as DaySortKey)}
              className="bg-transparent focus:outline-none cursor-pointer"
            >
              <option value="date-desc">Newest</option>
              <option value="date-asc">Oldest</option>
              <option value="debit-desc">Top spend</option>
              <option value="credit-desc">Top credit</option>
            </select>
          </div>
        </div>

        <label className="flex items-center justify-between rounded-2xl bg-[var(--inset)] px-3.5 py-2 text-[12px] text-[var(--ink-2)] cursor-pointer">
          <span>Show zero-activity days</span>
          <input
            type="checkbox"
            checked={includeEmptyDays}
            onChange={(e) => onToggleEmptyDays(e.target.checked)}
            className="accent-[var(--accent)]"
          />
        </label>

        <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-0.5">
          <button
            type="button"
            onClick={() => onSelectDate(null)}
            className={`w-full rounded-2xl px-3.5 py-2.5 text-left transition cursor-pointer flex items-center justify-between ${
              selectedDateISO === null
                ? "bg-[var(--accent-soft)] text-[var(--ink)]"
                : "hover:bg-[var(--inset)] text-[var(--ink-2)]"
            }`}
          >
            <span className="text-[14px] font-medium">All days</span>
            <span className="text-[13px] tabular-nums text-[var(--ink-3)]">
              {sortedDays.length} days
            </span>
          </button>

          {sortedDays.map((day) => {
            const isSelected = selectedDateISO === day.dateISO;
            const barPct = day.debitTotal > 0 ? Math.max(5, Math.round((day.debitTotal / maxSpend) * 100)) : 0;
            const overBudget = Boolean(dailyBudget && dailyBudget > 0 && day.debitTotal > dailyBudget);

            return (
              <button
                key={day.dateISO}
                type="button"
                onClick={() => onSelectDate(isSelected ? null : day.dateISO)}
                className={`w-full rounded-2xl px-3.5 py-2.5 text-left transition cursor-pointer ${
                  isSelected
                    ? "bg-[var(--accent-soft)]"
                    : "hover:bg-[var(--inset)]"
                } ${day.transactionCount === 0 ? "opacity-55" : ""}`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[14px] font-medium text-[var(--ink)] tabular-nums">
                    {day.displayDate}
                    <span className="ml-1.5 text-[12px] font-normal text-[var(--ink-3)]">
                      {day.weekday}
                    </span>
                  </span>
                  <span
                    className={`text-[14px] font-medium tabular-nums ${
                      day.debitTotal > 0 ? "text-[var(--neg)]" : "text-[var(--ink-3)]"
                    }`}
                  >
                    {day.debitTotal > 0 ? `-${formatCompactINR(day.debitTotal)}` : "₹0"}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <div className="h-1.5 flex-1 rounded-full bg-[var(--accent-wash)]/55 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${barPct}%`,
                        backgroundColor: overBudget ? "var(--warm)" : "var(--accent)",
                      }}
                    />
                  </div>
                  {day.creditTotal > 0 && (
                    <span className="text-[11px] font-medium text-[var(--pos)] tabular-nums shrink-0">
                      +{formatCompactINR(day.creditTotal)}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Right Card: Day-Grouped Ledger (Reference December 2026 Panel) */}
      <section className="lg:col-span-8 book-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[20px] font-medium text-[var(--ink)]">
              {selectedDateISO && visibleDays[0]
                ? `${visibleDays[0].displayDate} (${visibleDays[0].weekday})`
                : "All Statement Days"}
            </h3>
            {selectedDateISO && (
              <button
                type="button"
                onClick={() => onSelectDate(null)}
                className="text-[12px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                Show all days
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-3)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search UPI, merchant, ref..."
              className="w-full rounded-full bg-[var(--inset)] py-2 pl-9 pr-4 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>
        </div>

        {/* 4 Summary Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-4 border-b border-[var(--line)] tabular-nums">
          <div>
            <span className="text-[12px] text-[var(--ink-3)] block">Spent</span>
            <strong className="text-[19px] font-normal text-[var(--neg)]">
              -{formatINR(activeSummary.spent)}
            </strong>
          </div>
          <div>
            <span className="text-[12px] text-[var(--ink-3)] block">Credited</span>
            <strong className="text-[19px] font-normal text-[var(--pos)]">
              +{formatINR(activeSummary.credited)}
            </strong>
          </div>
          <div>
            <span className="text-[12px] text-[var(--ink-3)] block">Net</span>
            <strong
              className={`text-[19px] font-normal ${
                activeSummary.net >= 0 ? "text-[var(--pos)]" : "text-[var(--neg)]"
              }`}
            >
              {activeSummary.net > 0 ? "+" : ""}
              {formatINR(activeSummary.net)}
            </strong>
          </div>
          <div>
            <span className="text-[12px] text-[var(--ink-3)] block">Closing Bal</span>
            <strong className="text-[19px] font-normal text-[var(--ink)]">
              {activeSummary.closing !== null ? formatINR(activeSummary.closing) : "—"}
            </strong>
          </div>
        </div>

        {/* Day-grouped entries */}
        {visibleDays.length === 0 ? (
          <div className="py-10 text-center text-[14px] text-[var(--ink-3)]">
            No transactions match your filters.
          </div>
        ) : (
          <div className="space-y-5">
            {visibleDays.map((day) => (
              <div key={day.dateISO} id={`day-row-${day.dateISO}`} className="space-y-1.5">
                <div className="flex items-center justify-between text-[12px] text-[var(--ink-3)] px-1">
                  <span className="font-medium">
                    {day.displayDate} · {day.weekday}
                  </span>
                  <span className="tabular-nums font-medium">
                    {day.debitTotal > 0 && (
                      <span className="mr-3 text-[var(--neg)]">-{formatINR(day.debitTotal)}</span>
                    )}
                    {day.creditTotal > 0 && (
                      <span className="text-[var(--pos)]">+{formatINR(day.creditTotal)}</span>
                    )}
                  </span>
                </div>

                {day.transactions.length === 0 ? (
                  <p className="px-2 py-2 text-[13px] text-[var(--ink-4)]">No transactions on this day.</p>
                ) : (
                  <div className="divide-y divide-[var(--line)]">
                    {day.transactions.map((txn) => (
                      <button
                        key={txn.id}
                        type="button"
                        onClick={() => onSelectTransaction(txn)}
                        className="w-full py-2.5 px-2 -mx-2 rounded-2xl hover:bg-[var(--inset)]/70 transition flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <span className="hidden sm:block text-[12px] text-[var(--ink-3)] w-14 shrink-0 tabular-nums">
                            {txn.channel}
                          </span>
                          <div
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--inset)] text-[11px] font-semibold text-[var(--ink)]"
                            style={{ borderLeft: `3px solid ${getCategoryColor(txn.category)}` }}
                          >
                            {getMerchantInitials(txn.merchant)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[14px] font-medium text-[var(--ink)] truncate">
                              {txn.merchant}
                            </p>
                            <p className="text-[12px] text-[var(--ink-3)] truncate">
                              {txn.category} · {txn.channel}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0 tabular-nums">
                          {txn.debit > 0 && (
                            <span className="text-[15px] font-medium text-[var(--neg)] block">
                              -{formatINR(txn.debit)}
                            </span>
                          )}
                          {txn.credit > 0 && (
                            <span className="text-[15px] font-medium text-[var(--pos)] block">
                              +{formatINR(txn.credit)}
                            </span>
                          )}
                          {txn.closingBalance !== null && (
                            <span className="text-[11px] text-[var(--ink-3)] block">
                              Bal {formatINR(txn.closingBalance)}
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
