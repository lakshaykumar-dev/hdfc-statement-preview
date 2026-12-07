"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  Download,
  FileSpreadsheet,
  Filter,
  FolderOpen,
  Info,
  Landmark,
  Layers,
  List,
  PieChart,
  Search,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import { parseHdfcStatement } from "@/lib/hdfcParser";
import {
  buildStatementAnalytics,
  dailySummaryToCsv,
  formatINR,
} from "@/lib/statementAnalytics";
import type { ParsedStatement, TransactionCategory } from "@/lib/types";
import { StatementDropzone } from "./StatementDropzone";
import { DailyChart } from "./DailyChart";
import { DaySummaryTable } from "./DaySummaryTable";
import { AllTransactionsTable, CategoryInsights } from "./TransactionsAndCategories";

type ActiveTab = "daily" | "transactions" | "insights";

export function StatementDashboard() {
  const [statement, setStatement] = useState<ParsedStatement | null>(null);
  const [filename, setFilename] = useState<string>("");
  const [parseError, setParseError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "debit" | "credit">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // UI state
  const [activeTab, setActiveTab] = useState<ActiveTab>("daily");
  const [includeEmptyDays, setIncludeEmptyDays] = useState(false);
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());
  const [selectedDateISO, setSelectedDateISO] = useState<string | null>(null);
  const [showParseDetails, setShowParseDetails] = useState(false);

  const handleLoadText = (rawText: string, fileLabel: string) => {
    try {
      const parsed = parseHdfcStatement(rawText);
      setStatement(parsed);
      setFilename(fileLabel);
      setParseError(null);
      setSearchQuery("");
      setTypeFilter("all");
      setCategoryFilter("all");
      setDateFrom("");
      setDateTo("");
      setActiveTab("daily");
      setSelectedDateISO(null);
      // Expand the most recent day automatically so the user sees how drill-down works
      const dates = parsed.transactions.map((t) => t.dateISO).sort();
      const latest = dates[dates.length - 1];
      setExpandedDates(latest ? new Set([latest]) : new Set());
    } catch (err) {
      setParseError(err instanceof Error ? err.message : "Failed to parse HDFC statement file.");
    }
  };

  const handleResetStatement = () => {
    setStatement(null);
    setFilename("");
    setParseError(null);
    setExpandedDates(new Set());
    setSelectedDateISO(null);
  };

  const availableCategories = useMemo(() => {
    if (!statement) return [];
    const set = new Set<TransactionCategory>();
    for (const t of statement.transactions) {
      set.add(t.category);
    }
    return Array.from(set).sort();
  }, [statement]);

  const filteredTransactions = useMemo(() => {
    if (!statement) return [];
    const q = searchQuery.trim().toLowerCase();
    return statement.transactions.filter((t) => {
      if (typeFilter === "debit" && t.debit <= 0) return false;
      if (typeFilter === "credit" && t.credit <= 0) return false;
      if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
      if (dateFrom && t.dateISO < dateFrom) return false;
      if (dateTo && t.dateISO > dateTo) return false;
      if (q) {
        const hay = `${t.narration} ${t.merchant} ${t.refNo} ${t.channel} ${t.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [statement, searchQuery, typeFilter, categoryFilter, dateFrom, dateTo]);

  const analytics = useMemo(
    () => buildStatementAnalytics(filteredTransactions, { includeEmptyDays }),
    [filteredTransactions, includeEmptyDays]
  );

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    typeFilter !== "all" ||
    categoryFilter !== "all" ||
    dateFrom !== "" ||
    dateTo !== "";

  const clearFilters = () => {
    setSearchQuery("");
    setTypeFilter("all");
    setCategoryFilter("all");
    setDateFrom("");
    setDateTo("");
  };

  const handleToggleDate = (dateISO: string) => {
    setExpandedDates((prev) => {
      const next = new Set(prev);
      if (next.has(dateISO)) next.delete(dateISO);
      else next.add(dateISO);
      return next;
    });
  };

  const handleSelectChartDate = (dateISO: string) => {
    setSelectedDateISO(dateISO);
    setActiveTab("daily");
    setExpandedDates((prev) => {
      const next = new Set(prev);
      next.add(dateISO);
      return next;
    });
    const el =
      document.getElementById(`day-row-${dateISO}`) ||
      document.getElementById(`day-card-${dateISO}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const handleExportDailyCsv = () => {
    if (analytics.dailySummaries.length === 0) return;
    const csv = dailySummaryToCsv(analytics.dailySummaries);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const baseName = filename.replace(/\.[^.]+$/, "") || "hdfc-statement";
    a.download = `${baseName}-day-wise-summary.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0f294d] text-white shadow-xs">
              <Landmark className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm sm:text-base font-bold tracking-tight text-slate-900">
                  HDFC Statement Preview
                </span>
                <span className="hidden md:inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                  <ShieldCheck className="h-3 w-3" />
                  Client-Side Only
                </span>
              </div>
              {statement && (
                <p className="text-xs text-slate-500 truncate max-w-[260px] sm:max-w-md">
                  {filename} · {statement.metadata.detectedFormat} · {statement.transactions.length} txns
                </p>
              )}
            </div>
          </div>

          {statement && (
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={() => setShowParseDetails((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 sm:px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Info className="h-3.5 w-3.5 text-slate-500" />
                <span className="hidden sm:inline">Parse Details</span>
                <span className="sm:hidden">Details</span>
              </button>
              <button
                type="button"
                onClick={handleExportDailyCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 sm:px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Export Day-wise CSV</span>
                <span className="sm:hidden">CSV</span>
              </button>
              <button
                type="button"
                onClick={handleResetStatement}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f294d] px-3 sm:px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#173b6e] cursor-pointer"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Open Another File</span>
                <span className="sm:hidden">New File</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1">
        {!statement ? (
          <StatementDropzone onLoadText={handleLoadText} error={parseError} />
        ) : (
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
            {/* Parse Warnings / Diagnostics */}
            {(showParseDetails || statement.warnings.length > 0 || (statement.skippedRows && statement.skippedRows.length > 0)) && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold text-amber-900">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    Parser Mapping & Diagnostics ({statement.metadata.detectedFormat})
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowParseDetails((v) => !v)}
                    className="text-xs font-medium text-amber-800 underline cursor-pointer"
                  >
                    {showParseDetails ? "Hide details" : "Show details"}
                  </button>
                </div>

                {showParseDetails && (
                  <div className="space-y-2 pt-1">
                    {statement.columnMapping && (
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(statement.columnMapping).map(([key, colName]) => (
                          <span
                            key={key}
                            className="rounded-md border border-amber-200 bg-white px-2 py-1 font-mono text-[11px]"
                          >
                            <span className="font-semibold text-slate-800">{key}</span> → {colName}
                          </span>
                        ))}
                      </div>
                    )}
                    {statement.warnings.length > 0 && (
                      <div>
                        <p className="font-semibold text-amber-900">Warnings ({statement.warnings.length}):</p>
                        <ul className="list-disc pl-5 font-mono text-[11px] text-amber-800">
                          {statement.warnings.slice(0, 5).map((w, idx) => (
                            <li key={idx}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {statement.skippedRows && statement.skippedRows.length > 0 && (
                      <div>
                        <p className="font-semibold text-amber-900">
                          Skipped non-date lines ({statement.skippedRows.length}):
                        </p>
                        <ul className="list-disc pl-5 font-mono text-[11px] text-amber-800">
                          {statement.skippedRows.slice(0, 5).map((r) => (
                            <li key={r.lineNumber}>
                              Line {r.lineNumber}: {r.text}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Account Metadata Strip */}
            {(statement.metadata.accountNumber ||
              statement.metadata.accountHolder ||
              analytics.dateRangeStart) && (
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                {statement.metadata.accountHolder && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-800">
                    Holder: <span className="font-semibold">{statement.metadata.accountHolder}</span>
                  </span>
                )}
                {statement.metadata.accountNumber && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-800">
                    A/C: <span className="font-mono font-semibold">{statement.metadata.accountNumber}</span>
                  </span>
                )}
                {statement.metadata.ifsc && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700">
                    IFSC: <span className="font-mono">{statement.metadata.ifsc}</span>
                  </span>
                )}
                {analytics.dateRangeStart && analytics.dateRangeEnd && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 font-medium text-blue-800">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {analytics.dateRangeStart} to {analytics.dateRangeEnd} ({analytics.activeDaysCount} active days)
                  </span>
                )}
              </div>
            )}

            {/* KPI Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Total Spent (Debit)
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2.5 text-2xl font-bold text-rose-600 tabular-nums">
                  {formatINR(analytics.totalDebit)}
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-xs text-slate-500">
                  <span>{analytics.debitCount} debit txns</span>
                  <span>Avg {formatINR(analytics.avgActiveDaySpend, false)}/active day</span>
                </div>
                {analytics.highestSpendDay && (
                  <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                    Peak day:{" "}
                    <span className="font-semibold text-slate-700">
                      {analytics.highestSpendDay.displayDate}
                    </span>{" "}
                    ({formatINR(analytics.highestSpendDay.debitTotal)})
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Total Credited
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <ArrowDownLeft className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2.5 text-2xl font-bold text-emerald-600 tabular-nums">
                  {formatINR(analytics.totalCredit)}
                </p>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                  <span>{analytics.creditCount} credit txns</span>
                </div>
                {analytics.highestCreditDay && (
                  <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                    Peak credit:{" "}
                    <span className="font-semibold text-slate-700">
                      {analytics.highestCreditDay.displayDate}
                    </span>{" "}
                    ({formatINR(analytics.highestCreditDay.creditTotal)})
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Net Cash Flow
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                    <FileSpreadsheet className="h-4 w-4" />
                  </span>
                </div>
                <p
                  className={`mt-2.5 text-2xl font-bold tabular-nums ${
                    analytics.netFlow >= 0 ? "text-emerald-700" : "text-rose-700"
                  }`}
                >
                  {analytics.netFlow > 0 ? "+" : ""}
                  {formatINR(analytics.netFlow)}
                </p>
                <div className="mt-2 text-xs text-slate-500">
                  Across {analytics.activeDaysCount} active of {analytics.calendarDaysCount} calendar days
                </div>
                <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                  Total entries: <span className="font-semibold text-slate-700">{analytics.totalTransactions}</span>
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Closing Balance
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-[#0f294d]">
                    <Wallet className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2.5 text-2xl font-bold text-slate-900 tabular-nums">
                  {analytics.closingBalance !== null ? formatINR(analytics.closingBalance) : "—"}
                </p>
                <div className="mt-2 text-xs text-slate-500">
                  Opening:{" "}
                  <span className="font-medium text-slate-700 tabular-nums">
                    {analytics.openingBalance !== null ? formatINR(analytics.openingBalance) : "—"}
                  </span>
                </div>
                <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                  Avg daily spend:{" "}
                  <span className="font-semibold text-slate-700">
                    {formatINR(analytics.avgDailySpend, false)}/day
                  </span>
                </p>
              </div>
            </section>

            {/* Filter Bar */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search narration, UPI ID, merchant, ref no..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
                  {(["all", "debit", "credit"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTypeFilter(t)}
                      className={`rounded-lg px-3 py-1.5 capitalize transition cursor-pointer ${
                        typeFilter === t ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {t === "all" ? "All" : t === "debit" ? "Debit (Spent)" : "Credit"}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                  <Filter className="h-3.5 w-3.5 text-slate-400" />
                  <select
                    aria-label="Filter by category"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer"
                  >
                    <option value="all">All Categories</option>
                    {availableCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 sm:flex items-center gap-1.5 text-xs text-slate-600 w-full sm:w-auto">
                  <input
                    type="date"
                    aria-label="From date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="w-full sm:w-auto rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
                  />
                  <span className="hidden sm:inline text-slate-400">to</span>
                  <input
                    type="date"
                    aria-label="To date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="w-full sm:w-auto rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reset
                  </button>
                )}
              </div>
            </section>

            {/* Daily Chart */}
            <DailyChart
              dailySummaries={analytics.dailySummaries}
              selectedDateISO={selectedDateISO}
              onSelectDate={handleSelectChartDate}
            />

            {/* View Switcher Tabs */}
            <div className="flex items-center gap-1 sm:gap-2 border-b border-slate-200 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab("daily")}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                  activeTab === "daily"
                    ? "border-[#0f294d] text-[#0f294d]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Layers className="h-4 w-4" />
                Day-wise Summary ({analytics.dailySummaries.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("transactions")}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                  activeTab === "transactions"
                    ? "border-[#0f294d] text-[#0f294d]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <List className="h-4 w-4" />
                All Transactions ({filteredTransactions.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("insights")}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                  activeTab === "insights"
                    ? "border-[#0f294d] text-[#0f294d]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <PieChart className="h-4 w-4" />
                Categories & Merchants
              </button>
            </div>

            {/* Active View Content */}
            {activeTab === "daily" && (
              <DaySummaryTable
                dailySummaries={analytics.dailySummaries}
                expandedDates={expandedDates}
                onToggleDate={handleToggleDate}
                onExpandAll={(dates) => setExpandedDates(new Set(dates))}
                onCollapseAll={() => setExpandedDates(new Set())}
                selectedDateISO={selectedDateISO}
                includeEmptyDays={includeEmptyDays}
                onToggleEmptyDays={setIncludeEmptyDays}
              />
            )}

            {activeTab === "transactions" && (
              <AllTransactionsTable transactions={filteredTransactions} />
            )}

            {activeTab === "insights" && (
              <CategoryInsights
                categories={analytics.categoryBreakdown}
                topMerchants={analytics.topMerchants}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
