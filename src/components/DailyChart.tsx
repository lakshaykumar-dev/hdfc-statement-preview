"use client";

import React, { useMemo, useState } from "react";
import type { DaySummary } from "@/lib/types";
import { formatCompactINR, formatINR } from "@/lib/statementAnalytics";
import {
  CATEGORY_GROUP_META,
  type CategoryColorGroup,
  getCategoryGroup,
  splitINRParts,
} from "@/lib/categoryTheme";

interface DailyChartProps {
  dailySummaries: DaySummary[];
  selectedDateISO: string | null;
  onSelectDate: (dateISO: string) => void;
  dailyBudget: number | null;
}

const GROUP_ORDER: CategoryColorGroup[] = ["bills", "food", "travel", "shopping", "other"];

export function DailyChart({
  dailySummaries,
  selectedDateISO,
  onSelectDate,
  dailyBudget,
}: DailyChartProps) {
  const [mode, setMode] = useState<"flow" | "balance">("flow");
  const [windowRange, setWindowRange] = useState<"all" | "14d" | "7d">("all");
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const allSortedDays = useMemo(
    () => [...dailySummaries].sort((a, b) => (a.dateISO < b.dateISO ? -1 : 1)),
    [dailySummaries]
  );

  const chartDays = useMemo(() => {
    if (windowRange === "7d" && allSortedDays.length > 7) return allSortedDays.slice(-7);
    if (windowRange === "14d" && allSortedDays.length > 14) return allSortedDays.slice(-14);
    return allSortedDays;
  }, [allSortedDays, windowRange]);

  const enrichedDays = useMemo(() => {
    return chartDays.map((day) => {
      const groups: Record<CategoryColorGroup, number> = {
        bills: 0,
        food: 0,
        travel: 0,
        shopping: 0,
        other: 0,
      };
      for (const txn of day.transactions) {
        if (txn.debit > 0) {
          groups[getCategoryGroup(txn.category)] += txn.debit;
        }
      }
      return { day, groups };
    });
  }, [chartDays]);

  const totals = useMemo(() => {
    let totalSpent = 0;
    let txCount = 0;
    let peak = 0;
    const groupTotals: Record<CategoryColorGroup, number> = {
      bills: 0,
      food: 0,
      travel: 0,
      shopping: 0,
      other: 0,
    };
    let overLimitCount = 0;

    for (const item of enrichedDays) {
      totalSpent += item.day.debitTotal;
      txCount += item.day.transactionCount;
      if (item.day.debitTotal > peak) peak = item.day.debitTotal;
      if (dailyBudget && dailyBudget > 0 && item.day.debitTotal > dailyBudget) {
        overLimitCount++;
      }
      for (const g of GROUP_ORDER) {
        groupTotals[g] += item.groups[g];
      }
    }

    const avg = enrichedDays.length > 0 ? totalSpent / enrichedDays.length : 0;
    return { totalSpent, txCount, peak, avg, groupTotals, overLimitCount };
  }, [enrichedDays, dailyBudget]);

  const maxFlow = useMemo(() => {
    let m = dailyBudget && dailyBudget > 0 ? dailyBudget * 1.1 : 1;
    for (const item of enrichedDays) {
      if (item.day.debitTotal > m) m = item.day.debitTotal;
    }
    return m;
  }, [enrichedDays, dailyBudget]);

  const balanceRange = useMemo(() => {
    const vals = chartDays
      .map((d) => d.closingBalance)
      .filter((v): v is number => v !== null);
    if (vals.length === 0) return { min: 0, max: 1, hasBalance: false };
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const pad = Math.max((max - min) * 0.14, 100);
    return {
      min: Math.max(0, min - pad),
      max: max + pad,
      hasBalance: true,
    };
  }, [chartDays]);

  const focusedDay = useMemo(() => {
    if (activeIdx !== null && chartDays[activeIdx]) return chartDays[activeIdx];
    if (selectedDateISO) return chartDays.find((d) => d.dateISO === selectedDateISO) ?? null;
    return null;
  }, [activeIdx, chartDays, selectedDateISO]);

  if (chartDays.length === 0) return null;

  const spentParts = splitINRParts(totals.totalSpent);

  return (
    <section className="book-card p-6 flex flex-col justify-between h-full">
      {/* Top Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[14px] text-[var(--ink-2)]">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />
          <span className="font-semibold text-[var(--ink)]">
            {mode === "flow" ? "Daily spending" : "Closing balance"}
          </span>
          {focusedDay && (
            <span className="text-[12px] text-[var(--ink-3)] tabular-nums">
              · {focusedDay.displayDate.slice(0, 6)}:{" "}
              <span className="text-[var(--neg)] font-medium">
                -{formatCompactINR(focusedDay.debitTotal)}
              </span>
              {focusedDay.creditTotal > 0 && (
                <span className="ml-1.5 text-[var(--pos)] font-medium">
                  +{formatCompactINR(focusedDay.creditTotal)}
                </span>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {allSortedDays.length > 7 && (
            <div className="inline-flex rounded-full bg-[var(--inset)] p-0.5 text-[12px] font-medium">
              {(["7d", "14d", "all"] as const).map((win) => (
                <button
                  key={win}
                  type="button"
                  onClick={() => {
                    setActiveIdx(null);
                    setWindowRange(win);
                  }}
                  className={`rounded-full px-2.5 py-1 uppercase transition cursor-pointer ${
                    windowRange === win
                      ? "bg-[var(--card)] text-[var(--ink)] shadow-xs"
                      : "text-[var(--ink-3)]"
                  }`}
                >
                  {win}
                </button>
              ))}
            </div>
          )}

          <div className="inline-flex rounded-full bg-[var(--inset)] p-0.5 text-[12px] font-medium">
            <button
              type="button"
              onClick={() => setMode("flow")}
              className={`rounded-full px-3 py-1 transition cursor-pointer ${
                mode === "flow"
                  ? "bg-[var(--card)] text-[var(--ink)] shadow-xs"
                  : "text-[var(--ink-3)]"
              }`}
            >
              Spend
            </button>
            <button
              type="button"
              onClick={() => setMode("balance")}
              disabled={!balanceRange.hasBalance}
              className={`rounded-full px-3 py-1 transition cursor-pointer disabled:opacity-40 ${
                mode === "balance"
                  ? "bg-[var(--card)] text-[var(--ink)] shadow-xs"
                  : "text-[var(--ink-3)]"
              }`}
            >
              Balance
            </button>
          </div>
        </div>
      </div>

      {/* Lead Figure + 3 Inline Stats */}
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] text-[var(--ink-3)]">Spent across {chartDays.length} days</p>
          <p className="text-[36px] sm:text-[42px] font-light leading-none tracking-[-0.02em] text-[var(--neg)] tabular-nums mt-1">
            -₹{spentParts.major}
            <span className="text-[20px] text-[var(--neg)]/65">{spentParts.minor}</span>
          </p>
        </div>

        <div className="flex items-center gap-5 text-[13px] tabular-nums">
          <div>
            <span className="text-[var(--ink-3)] block text-[12px]">Entries</span>
            <strong className="text-[18px] font-normal text-[var(--ink)]">{totals.txCount}</strong>
          </div>
          <div>
            <span className="text-[var(--ink-3)] block text-[12px]">Daily avg</span>
            <strong className="text-[18px] font-normal text-[var(--neg)]">
              -{formatCompactINR(totals.avg)}
            </strong>
          </div>
          <div>
            <span className="text-[var(--ink-3)] block text-[12px]">Peak day</span>
            <strong className="text-[18px] font-normal text-[var(--neg)]">
              -{formatCompactINR(totals.peak)}
            </strong>
          </div>
        </div>
      </div>

      {mode === "flow" ? (
        <div className="mt-5">
          <div className="overflow-x-auto no-scrollbar pb-1">
            <div
              className="relative flex items-end gap-1.5 h-44 pt-4"
              style={{ minWidth: enrichedDays.length > 14 ? `${enrichedDays.length * 36}px` : "100%" }}
            >
              {enrichedDays.map(({ day, groups }, idx) => {
                const totalPct = day.debitTotal > 0 ? Math.max(4, Math.round((day.debitTotal / maxFlow) * 100)) : 0;
                const overLimit = Boolean(dailyBudget && dailyBudget > 0 && day.debitTotal > dailyBudget);
                const isSelected = selectedDateISO === day.dateISO || activeIdx === idx;
                const shortLabel = day.displayDate.slice(0, 6);

                return (
                  <button
                    key={day.dateISO}
                    type="button"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onMouseLeave={() => setActiveIdx(null)}
                    onClick={() => {
                      setActiveIdx(idx);
                      onSelectDate(day.dateISO);
                    }}
                    className={`flex-1 min-w-[28px] h-full flex flex-col items-center justify-end rounded-xl px-0.5 pt-2 pb-1 transition cursor-pointer ${
                      isSelected ? "bg-[var(--inset)]" : "hover:bg-[var(--inset)]/60"
                    }`}
                    title={`${day.displayDate}: Spent ${formatINR(day.debitTotal)} | Credit ${formatINR(day.creditTotal)}`}
                  >
                    <div className="w-full max-w-[20px] h-32 flex flex-col justify-end items-center gap-0.5">
                      {overLimit && (
                        <span
                          className="w-full h-[3px] rounded-full bg-[var(--warm)] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      {totalPct > 0 && (
                        <div
                          className="w-full rounded-t-[5px] overflow-hidden flex flex-col-reverse"
                          style={{ height: `${totalPct}%` }}
                        >
                          {GROUP_ORDER.map((g) => {
                            const amt = groups[g];
                            if (amt <= 0 || day.debitTotal <= 0) return null;
                            const segPct = (amt / day.debitTotal) * 100;
                            return (
                              <div
                                key={g}
                                style={{
                                  height: `${segPct}%`,
                                  backgroundColor: CATEGORY_GROUP_META[g].color,
                                }}
                              />
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <span className="mt-1.5 text-[10px] text-[var(--ink-3)] whitespace-nowrap tabular-nums">
                      {shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Group Proportion Bar */}
          <div className="mt-3 h-2 w-full rounded-full bg-[var(--inset)] overflow-hidden flex gap-0.5">
            {GROUP_ORDER.map((g) => {
              const pct = totals.totalSpent > 0 ? (totals.groupTotals[g] / totals.totalSpent) * 100 : 0;
              if (pct <= 0) return null;
              return (
                <div
                  key={g}
                  className="h-full rounded-full"
                  style={{ width: `${pct}%`, backgroundColor: CATEGORY_GROUP_META[g].color }}
                />
              );
            })}
          </div>

          {/* 5-Dot Category Legend */}
          <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-[12px]">
            {GROUP_ORDER.map((g) => {
              const amt = totals.groupTotals[g];
              const pct = totals.totalSpent > 0 ? Math.round((amt / totals.totalSpent) * 100) : 0;
              return (
                <div key={g} className="flex items-center justify-between gap-2 tabular-nums">
                  <span className="inline-flex items-center gap-1.5 text-[var(--ink-2)] truncate">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: CATEGORY_GROUP_META[g].color }}
                    />
                    {CATEGORY_GROUP_META[g].label}
                  </span>
                  <span className="text-[var(--ink)] font-medium shrink-0">
                    {formatCompactINR(amt)}{" "}
                    <span className="text-[var(--ink-3)] font-normal">{pct}%</span>
                  </span>
                </div>
              );
            })}
            {dailyBudget && dailyBudget > 0 && (
              <div className="flex items-center justify-between gap-2 tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-[var(--ink-2)]">
                  <span className="h-1 w-3 rounded-full bg-[var(--warm)]" />
                  Over limit
                </span>
                <span className="text-[var(--ink)] font-medium">{totals.overLimitCount} days</span>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-5 w-full overflow-x-auto no-scrollbar pb-1">
          <BalanceSparkline
            days={chartDays}
            min={balanceRange.min}
            max={balanceRange.max}
            hoveredIdx={activeIdx}
            onHover={setActiveIdx}
            onSelectDate={onSelectDate}
          />
        </div>
      )}
    </section>
  );
}

function BalanceSparkline({
  days,
  min,
  max,
  hoveredIdx,
  onHover,
  onSelectDate,
}: {
  days: DaySummary[];
  min: number;
  max: number;
  hoveredIdx: number | null;
  onHover: (idx: number | null) => void;
  onSelectDate: (dateISO: string) => void;
}) {
  const width = Math.max(540, days.length * 44);
  const height = 170;
  const padX = 24;
  const padY = 18;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const span = Math.max(1, max - min);

  const points = days.map((d, i) => {
    const val = d.closingBalance ?? min;
    const x = days.length === 1 ? width / 2 : padX + (i / (days.length - 1)) * innerW;
    const y = padY + innerH - ((val - min) / span) * innerH;
    return { x, y, day: d };
  });

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 min-w-[460px]">
        <defs>
          <linearGradient id="emeraldBalGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0a7a55" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0a7a55" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        <line x1={padX} y1={padY} x2={width - padX} y2={padY} stroke="var(--line)" />
        <line x1={padX} y1={padY + innerH / 2} x2={width - padX} y2={padY + innerH / 2} stroke="var(--line)" />
        <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="var(--line)" />

        <path d={areaPath} fill="url(#emeraldBalGrad)" />
        <path d={linePath} fill="none" stroke="#0a7a55" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />

        {points.map((p, idx) => {
          const isHovered = hoveredIdx === idx;
          const isLast = idx === points.length - 1;
          return (
            <g
              key={p.day.dateISO}
              className="cursor-pointer"
              onMouseEnter={() => onHover(idx)}
              onMouseLeave={() => onHover(null)}
              onClick={() => {
                onHover(idx);
                onSelectDate(p.day.dateISO);
              }}
            >
              <circle cx={p.x} cy={p.y} r={14} fill="transparent" />
              <circle
                cx={p.x}
                cy={p.y}
                r={isHovered || isLast ? 5 : 3}
                fill="#0a7a55"
                stroke="var(--card)"
                strokeWidth="2"
              />
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex items-center justify-between text-[12px] text-[var(--ink-3)] border-t border-[var(--line)] pt-2 tabular-nums">
        <span>{days[0]?.displayDate.slice(0, 6)} · Low {formatCompactINR(min)}</span>
        <span>High {formatCompactINR(max)} · {days[days.length - 1]?.displayDate.slice(0, 6)}</span>
      </div>
    </div>
  );
}
