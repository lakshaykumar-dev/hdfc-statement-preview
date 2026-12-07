"use client";

import React, { useMemo, useState } from "react";
import type { DaySummary } from "@/lib/types";
import { formatCompactINR, formatINR } from "@/lib/statementAnalytics";

interface DailyChartProps {
  dailySummaries: DaySummary[];
  selectedDateISO: string | null;
  onSelectDate: (dateISO: string) => void;
  dailyBudget: number | null;
}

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

  const maxFlow = useMemo(() => {
    let m = dailyBudget && dailyBudget > 0 ? dailyBudget * 1.1 : 1;
    for (const d of chartDays) {
      if (d.debitTotal > m) m = d.debitTotal;
      if (d.creditTotal > m) m = d.creditTotal;
    }
    return m;
  }, [chartDays, dailyBudget]);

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
    return chartDays[chartDays.length - 1] ?? null;
  }, [activeIdx, chartDays, selectedDateISO]);

  const budgetLineBottomPct = useMemo(() => {
    if (!dailyBudget || dailyBudget <= 0 || maxFlow <= 0) return null;
    return Math.min(96, Math.max(4, Math.round((dailyBudget / maxFlow) * 100)));
  }, [dailyBudget, maxFlow]);

  const daysWithinBudget = useMemo(() => {
    if (!dailyBudget || dailyBudget <= 0) return null;
    const active = chartDays.filter((d) => d.debitTotal > 0);
    if (active.length === 0) return null;
    const under = active.filter((d) => d.debitTotal <= dailyBudget).length;
    return { under, total: active.length };
  }, [chartDays, dailyBudget]);

  if (chartDays.length === 0) return null;

  return (
    <section className="rounded-2xl bg-white p-4 sm:p-5 ring-1 ring-slate-900/5">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            {mode === "flow" ? "Daily Cash Flow" : "Closing Balance"}
          </h3>
          {focusedDay && (
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              <span className="font-semibold text-slate-700">
                {focusedDay.displayDate.slice(0, 6)} ({focusedDay.weekday})
              </span>
              {" · "}
              {mode === "flow" ? (
                <>
                  <span className="text-rose-600 font-medium">-{formatCompactINR(focusedDay.debitTotal)}</span>
                  {" / "}
                  <span className="text-emerald-600 font-medium">+{formatCompactINR(focusedDay.creditTotal)}</span>
                </>
              ) : (
                <span className="font-medium text-slate-800">
                  {focusedDay.closingBalance !== null ? formatINR(focusedDay.closingBalance) : "—"}
                </span>
              )}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {allSortedDays.length > 7 && (
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
              {(["7d", "14d", "all"] as const).map((win) => (
                <button
                  key={win}
                  type="button"
                  onClick={() => {
                    setActiveIdx(null);
                    setWindowRange(win);
                  }}
                  className={`rounded-md px-2 py-1 uppercase transition cursor-pointer ${
                    windowRange === win ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
                  }`}
                >
                  {win}
                </button>
              ))}
            </div>
          )}

          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setMode("flow")}
              className={`rounded-md px-2.5 py-1 transition cursor-pointer ${
                mode === "flow" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
              }`}
            >
              Flow
            </button>
            <button
              type="button"
              onClick={() => setMode("balance")}
              disabled={!balanceRange.hasBalance}
              className={`rounded-md px-2.5 py-1 transition cursor-pointer disabled:opacity-40 ${
                mode === "balance" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
              }`}
            >
              Balance
            </button>
          </div>
        </div>
      </div>

      {mode === "flow" ? (
        <div>
          <div className="overflow-x-auto no-scrollbar pb-1">
            <div
              className="relative flex items-end gap-1.5 h-40 pt-2"
              style={{ minWidth: chartDays.length > 12 ? `${chartDays.length * 40}px` : "100%" }}
            >
              {/* Daily Spend Budget Line */}
              {budgetLineBottomPct !== null && (
                <div
                  className="pointer-events-none absolute inset-x-0 border-t border-dashed border-amber-500/80 z-10"
                  style={{ bottom: `calc(${Math.round(budgetLineBottomPct * 1.12)}px + 24px)` }}
                >
                  <span className="absolute right-1 -top-4 rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700 ring-1 ring-amber-200/80">
                    Limit {formatCompactINR(dailyBudget!)}
                  </span>
                </div>
              )}

              {chartDays.map((day, idx) => {
                const debitPct = day.debitTotal > 0 ? Math.max(5, Math.round((day.debitTotal / maxFlow) * 100)) : 0;
                const creditPct = day.creditTotal > 0 ? Math.max(5, Math.round((day.creditTotal / maxFlow) * 100)) : 0;
                const isSelected = selectedDateISO === day.dateISO || activeIdx === idx;
                const overBudget = Boolean(dailyBudget && dailyBudget > 0 && day.debitTotal > dailyBudget);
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
                    className={`flex-1 min-w-[34px] h-full flex flex-col items-center justify-end rounded-xl px-1 pt-1.5 pb-1 transition cursor-pointer ${
                      isSelected ? "bg-slate-100" : "hover:bg-slate-50"
                    }`}
                    title={`${day.displayDate}: Debit ${formatINR(day.debitTotal)} | Credit ${formatINR(day.creditTotal)}`}
                  >
                    <div className="flex items-end justify-center gap-1 w-full h-28">
                      <div
                        className={`w-2.5 sm:w-3 rounded-t-sm transition-all ${
                          overBudget ? "bg-rose-600 ring-1 ring-amber-400" : "bg-rose-500"
                        }`}
                        style={{ height: `${debitPct}%` }}
                      />
                      <div
                        className="w-2.5 sm:w-3 rounded-t-sm bg-emerald-500 transition-all"
                        style={{ height: `${creditPct}%` }}
                      />
                    </div>
                    <span className="mt-1.5 text-[10px] font-medium text-slate-400 whitespace-nowrap tabular-nums">
                      {shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                Spent
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Credited
              </span>
              {daysWithinBudget && (
                <span className="text-amber-700 font-medium">
                  {daysWithinBudget.under}/{daysWithinBudget.total} days within limit
                </span>
              )}
            </div>
            <span className="tabular-nums">Peak {formatCompactINR(maxFlow)}</span>
          </div>
        </div>
      ) : (
        <div className="w-full overflow-x-auto no-scrollbar pb-1">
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
  const height = 165;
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
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-40 min-w-[460px]">
        <defs>
          <linearGradient id="balAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0b192c" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#0b192c" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        <line x1={padX} y1={padY} x2={width - padX} y2={padY} stroke="#f1f5f9" />
        <line x1={padX} y1={padY + innerH / 2} x2={width - padX} y2={padY + innerH / 2} stroke="#f1f5f9" />
        <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="#e2e8f0" />

        <path d={areaPath} fill="url(#balAreaGrad)" />
        <path d={linePath} fill="none" stroke="#0b192c" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />

        {hoveredIdx !== null && points[hoveredIdx] && (
          <line
            x1={points[hoveredIdx].x}
            y1={padY}
            x2={points[hoveredIdx].x}
            y2={height - padY}
            stroke="#94a3b8"
            strokeDasharray="3 3"
          />
        )}

        {points.map((p, idx) => {
          const isHovered = hoveredIdx === idx;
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
                r={isHovered ? 5.5 : 3.2}
                fill={isHovered ? "#2563eb" : "#0b192c"}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-100 pt-2 tabular-nums">
        <span>{days[0]?.displayDate.slice(0, 6)} · Low {formatCompactINR(min)}</span>
        <span>High {formatCompactINR(max)} · {days[days.length - 1]?.displayDate.slice(0, 6)}</span>
      </div>
    </div>
  );
}
