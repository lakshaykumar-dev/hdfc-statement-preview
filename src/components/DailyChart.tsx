"use client";

import React, { useMemo, useState } from "react";
import { BarChart3, TrendingUp } from "lucide-react";
import type { DaySummary } from "@/lib/types";
import { formatCompactINR, formatINR } from "@/lib/statementAnalytics";

interface DailyChartProps {
  dailySummaries: DaySummary[];
  selectedDateISO: string | null;
  onSelectDate: (dateISO: string) => void;
}

export function DailyChart({ dailySummaries, selectedDateISO, onSelectDate }: DailyChartProps) {
  const [mode, setMode] = useState<"flow" | "balance">("flow");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const chartDays = useMemo(() => {
    // Keep chart readable: if > 45 days, show all in scrollable area or compact bars
    return [...dailySummaries].sort((a, b) => (a.dateISO < b.dateISO ? -1 : 1));
  }, [dailySummaries]);

  const maxFlow = useMemo(() => {
    let m = 1;
    for (const d of chartDays) {
      if (d.debitTotal > m) m = d.debitTotal;
      if (d.creditTotal > m) m = d.creditTotal;
    }
    return m;
  }, [chartDays]);

  const balanceRange = useMemo(() => {
    const vals = chartDays
      .map((d) => d.closingBalance)
      .filter((v): v is number => v !== null);
    if (vals.length === 0) return { min: 0, max: 1, hasBalance: false };
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const pad = Math.max((max - min) * 0.12, 100);
    return {
      min: Math.max(0, min - pad),
      max: max + pad,
      hasBalance: true,
    };
  }, [chartDays]);

  const activeHovered = hoveredIdx !== null ? chartDays[hoveredIdx] : null;

  if (chartDays.length === 0) return null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {mode === "flow" ? "Day-wise Spent (Debit) vs Credit" : "End-of-Day Closing Balance Trend"}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {activeHovered ? (
              <span className="font-medium text-slate-700">
                {activeHovered.displayDate} ({activeHovered.weekday}):{" "}
                <span className="text-rose-600">Spent {formatINR(activeHovered.debitTotal)}</span>
                {" · "}
                <span className="text-emerald-600">Credit {formatINR(activeHovered.creditTotal)}</span>
                {activeHovered.closingBalance !== null && (
                  <>
                    {" · "}
                    <span className="text-slate-700">Bal {formatINR(activeHovered.closingBalance)}</span>
                  </>
                )}
              </span>
            ) : mode === "flow" ? (
              "Hover any bar for exact figures, or click a day to jump to its transactions"
            ) : (
              "Hover any point for exact balance, or click a day to jump to its transactions"
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {mode === "flow" && (
            <div className="hidden sm:flex items-center gap-3 mr-2 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" />
                Debit (Spent)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                Credit
              </span>
            </div>
          )}

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setMode("flow")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
                mode === "flow" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Credit / Debit
            </button>
            <button
              type="button"
              onClick={() => setMode("balance")}
              disabled={!balanceRange.hasBalance}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition cursor-pointer disabled:opacity-40 ${
                mode === "balance" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Balance
            </button>
          </div>
        </div>
      </div>

      {mode === "flow" ? (
        <div className="overflow-x-auto pb-1">
          <div
            className="flex items-end gap-1.5 sm:gap-2 h-52 pt-4 px-1"
            style={{ minWidth: chartDays.length > 18 ? `${chartDays.length * 42}px` : "100%" }}
          >
            {chartDays.map((day, idx) => {
              const debitPct = day.debitTotal > 0 ? Math.max(4, Math.round((day.debitTotal / maxFlow) * 100)) : 0;
              const creditPct = day.creditTotal > 0 ? Math.max(4, Math.round((day.creditTotal / maxFlow) * 100)) : 0;
              const isSelected = selectedDateISO === day.dateISO;
              const shortLabel = day.displayDate.slice(0, 6); // e.g., "01 Nov"

              return (
                <button
                  key={day.dateISO}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => {
                    setHoveredIdx(idx);
                    onSelectDate(day.dateISO);
                  }}
                  className={`group flex-1 min-w-[34px] h-full flex flex-col items-center justify-end rounded-lg px-1 pt-2 pb-1 transition cursor-pointer ${
                    isSelected ? "bg-blue-50 ring-1 ring-blue-300" : "hover:bg-slate-50"
                  }`}
                  title={`${day.displayDate}: Debit ${formatINR(day.debitTotal)} | Credit ${formatINR(day.creditTotal)}`}
                >
                  <div className="flex items-end justify-center gap-1 w-full h-36">
                    <div
                      className="w-2.5 sm:w-3.5 rounded-t-sm bg-rose-500/90 group-hover:bg-rose-600 transition-all"
                      style={{ height: `${debitPct}%` }}
                    />
                    <div
                      className="w-2.5 sm:w-3.5 rounded-t-sm bg-emerald-500/90 group-hover:bg-emerald-600 transition-all"
                      style={{ height: `${creditPct}%` }}
                    />
                  </div>
                  <span className="mt-2 text-[10px] font-medium text-slate-500 whitespace-nowrap tabular-nums">
                    {shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-100 pt-2">
            <span>Peak daily amount: {formatCompactINR(maxFlow)}</span>
            <span>{chartDays.length} days plotted</span>
          </div>
        </div>
      ) : (
        <div className="w-full overflow-x-auto pb-1">
          <BalanceSparkline
            days={chartDays}
            min={balanceRange.min}
            max={balanceRange.max}
            hoveredIdx={hoveredIdx}
            onHover={setHoveredIdx}
            onSelectDate={onSelectDate}
          />
        </div>
      )}
    </div>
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
  const width = Math.max(640, days.length * 46);
  const height = 200;
  const padX = 28;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const span = Math.max(1, max - min);

  const points = days.map((d, i) => {
    const val = d.closingBalance ?? min;
    const x = days.length === 1 ? width / 2 : padX + (i / (days.length - 1)) * innerW;
    const y = padY + innerH - ((val - min) / span) * innerH;
    return { x, y, day: d, val };
  });

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-52 min-w-[540px]">
        <defs>
          <linearGradient id="balAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        <line x1={padX} y1={padY} x2={width - padX} y2={padY} stroke="#e2e8f0" strokeDasharray="3 3" />
        <line x1={padX} y1={padY + innerH / 2} x2={width - padX} y2={padY + innerH / 2} stroke="#e2e8f0" strokeDasharray="3 3" />
        <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="#cbd5e1" />

        <path d={areaPath} fill="url(#balAreaGrad)" />
        <path d={linePath} fill="none" stroke="#1d4ed8" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />

        {points.map((p, idx) => {
          const isHovered = hoveredIdx === idx;
          return (
            <g
              key={p.day.dateISO}
              className="cursor-pointer"
              onMouseEnter={() => onHover(idx)}
              onMouseLeave={() => onHover(null)}
              onClick={() => onSelectDate(p.day.dateISO)}
            >
              <circle cx={p.x} cy={p.y} r={14} fill="transparent" />
              <circle
                cx={p.x}
                cy={p.y}
                r={isHovered ? 5.5 : 3.5}
                fill={isHovered ? "#0f294d" : "#1d4ed8"}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-100 pt-2">
        <span>Low: {formatCompactINR(min)}</span>
        <span>High: {formatCompactINR(max)}</span>
      </div>
    </div>
  );
}
