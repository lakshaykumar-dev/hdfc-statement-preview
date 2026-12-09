"use client";

import React, { useMemo } from "react";
import { ArrowUpRight } from "lucide-react";
import type { DaySummary } from "@/lib/types";
import { formatINR } from "@/lib/statementAnalytics";

interface SpendingCalendarCardProps {
  dailySummaries: DaySummary[];
  dateRangeStart: string | null;
  dateRangeEnd: string | null;
  selectedDateISO: string | null;
  onSelectDate: (dateISO: string) => void;
  onOpenHistory: () => void;
}

const WEEKDAY_HEADERS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function getHeatColor(debit: number, maxDebit: number): { bg: string; text: string } {
  if (debit <= 0 || maxDebit <= 0) {
    return { bg: "var(--inset)", text: "var(--ink-3)" };
  }
  const ratio = debit / maxDebit;
  if (ratio >= 0.75) return { bg: "#0a7a55", text: "#ffffff" };
  if (ratio >= 0.5) return { bg: "#2f9a72", text: "#ffffff" };
  if (ratio >= 0.25) return { bg: "#7cc0a0", text: "#092519" };
  if (ratio >= 0.08) return { bg: "#b9dccb", text: "#111c17" };
  return { bg: "#e2f2ea", text: "#111c17" };
}

export function SpendingCalendarCard({
  dailySummaries,
  dateRangeStart,
  dateRangeEnd,
  selectedDateISO,
  onSelectDate,
  onOpenHistory,
}: SpendingCalendarCardProps) {
  const calendarModel = useMemo(() => {
    const anchorISO = dateRangeEnd || dateRangeStart;
    if (!anchorISO) return null;
    const [year, month] = anchorISO.split("-").map(Number);
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    // Convert JS Sunday=0..Saturday=6 into Monday=0..Sunday=6
    const firstJsDay = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const leadingBlanks = (firstJsDay + 6) % 7;

    const dayMap = new Map<string, DaySummary>();
    let maxDebit = 0;
    for (const d of dailySummaries) {
      dayMap.set(d.dateISO, d);
      if (d.debitTotal > maxDebit) maxDebit = d.debitTotal;
    }

    const cells: Array<{
      key: string;
      dayNum: number | null;
      dateISO: string | null;
      summary: DaySummary | null;
    }> = [];

    for (let b = 0; b < leadingBlanks; b++) {
      cells.push({ key: `blank-${b}`, dayNum: null, dateISO: null, summary: null });
    }

    let zeroSpendDays = 0;
    for (let day = 1; day <= daysInMonth; day++) {
      const mStr = month < 10 ? `0${month}` : `${month}`;
      const dStr = day < 10 ? `0${day}` : `${day}`;
      const iso = `${year}-${mStr}-${dStr}`;
      const summary = dayMap.get(iso) ?? null;
      if (!summary || summary.debitTotal === 0) zeroSpendDays++;
      cells.push({ key: iso, dayNum: day, dateISO: iso, summary });
    }

    return {
      monthLabel: `${MONTH_NAMES[month - 1]} ${year}`,
      cells,
      maxDebit,
      zeroSpendDays,
    };
  }, [dailySummaries, dateRangeStart, dateRangeEnd]);

  if (!calendarModel) return null;

  return (
    <section className="book-card p-6 flex flex-col justify-between h-full">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-[17px] font-semibold tracking-tight text-[var(--ink)]">
              Spending calendar
            </h3>
            <p className="text-[13px] text-[var(--ink-3)] mt-0.5">{calendarModel.monthLabel}</p>
          </div>
          <button
            type="button"
            onClick={onOpenHistory}
            aria-label="Open day-wise history"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--inset)] text-[var(--ink)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] transition cursor-pointer"
          >
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex items-baseline gap-2.5">
          <span className="text-[32px] font-light leading-none tracking-tight text-[var(--ink)] tabular-nums">
            {calendarModel.zeroSpendDays} d
          </span>
          <span className="text-[13px] leading-tight text-[var(--ink-3)]">
            no-spend days
            <br />
            this month
          </span>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1.5 text-center">
          {WEEKDAY_HEADERS.map((w) => (
            <span key={w} className="text-[11px] font-medium text-[var(--ink-3)] pb-1">
              {w}
            </span>
          ))}

          {calendarModel.cells.map((cell) => {
            if (cell.dayNum === null || cell.dateISO === null) {
              return <div key={cell.key} className="h-9" />;
            }
            const debit = cell.summary?.debitTotal ?? 0;
            const credit = cell.summary?.creditTotal ?? 0;
            const hasActivity = Boolean(cell.summary && cell.summary.transactionCount > 0);
            const heat = getHeatColor(debit, calendarModel.maxDebit);
            const isSelected = selectedDateISO === cell.dateISO;

            return (
              <button
                key={cell.key}
                type="button"
                disabled={!hasActivity}
                onClick={() => hasActivity && onSelectDate(cell.dateISO!)}
                title={
                  hasActivity
                    ? `${cell.summary!.displayDate}: Spent ${formatINR(debit)} | Credit ${formatINR(credit)}`
                    : `${cell.dateISO}: No spend`
                }
                style={
                  hasActivity
                    ? { backgroundColor: heat.bg, color: heat.text }
                    : undefined
                }
                className={`relative h-9 rounded-[10px] flex flex-col items-center justify-center text-[12px] font-medium tabular-nums transition ${
                  hasActivity
                    ? "cursor-pointer hover:scale-105"
                    : "text-[var(--ink-4)] bg-transparent cursor-default"
                } ${isSelected ? "ring-2 ring-[var(--ink)] ring-offset-1" : ""}`}
              >
                <span>{cell.dayNum}</span>
                {credit > 0 && (
                  <span
                    className="absolute bottom-1 h-1 w-1 rounded-full bg-current opacity-75"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-[var(--line)] flex items-center justify-between text-[12px] text-[var(--ink-3)]">
        <span>Less</span>
        <div className="flex items-center gap-1">
          {["#e2f2ea", "#b9dccb", "#7cc0a0", "#2f9a72", "#0a7a55"].map((c) => (
            <span
              key={c}
              className="h-3 w-3 rounded-[4px]"
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
        <span>More</span>
      </div>
    </section>
  );
}
