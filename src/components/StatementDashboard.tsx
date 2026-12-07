"use client";

import React, { useCallback, useMemo, useState } from "react";
import {
  AlertTriangle,
  Download,
  Filter,
  FolderOpen,
  Info,
  Landmark,
  Layers,
  List,
  PieChart,
  Search,
  Share,
  SlidersHorizontal,
  Smartphone,
  WifiOff,
  X,
} from "lucide-react";
import { parseHdfcStatement } from "@/lib/hdfcParser";
import {
  buildStatementAnalytics,
  dailySummaryToCsv,
  formatINR,
} from "@/lib/statementAnalytics";
import type { ParsedStatement, TransactionCategory } from "@/lib/types";
import { usePwaState } from "./PwaManager";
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
  const [showMobileFilterSheet, setShowMobileFilterSheet] = useState(false);

  const handleLoadText = useCallback((rawText: string, fileLabel: string) => {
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
      const dates = parsed.transactions.map((t) => t.dateISO).sort();
      const latest = dates[dates.length - 1];
      setExpandedDates(latest ? new Set([latest]) : new Set());
    } catch (err) {
      setParseError(err instanceof Error ? err.message : "Failed to parse HDFC statement file.");
    }
  }, []);

  const pwa = usePwaState(handleLoadText);

  const handleResetStatement = () => {
    setStatement(null);
    setFilename("");
    setParseError(null);
    setExpandedDates(new Set());
    setSelectedDateISO(null);
    setShowMobileFilterSheet(false);
  };

  const availableCategories = useMemo(() => {
    if (!statement) return [];
    const set = new Set<TransactionCategory>();
    for (const t of statement.transactions) set.add(t.category);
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

  const advancedFilterCount =
    (categoryFilter !== "all" ? 1 : 0) +
    (dateFrom !== "" ? 1 : 0) +
    (dateTo !== "" ? 1 : 0) +
    (includeEmptyDays ? 1 : 0);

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
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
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

  const totalVolume = analytics.totalDebit + analytics.totalCredit;
  const debitSharePct = totalVolume > 0 ? Math.round((analytics.totalDebit / totalVolume) * 100) : 50;

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f7f9]">
      {/* Slim Native-Style Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2.5 sm:py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0b192c] text-white">
              <Landmark className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold tracking-tight text-slate-900 truncate">
                  HDFC Preview
                </span>
                {pwa.isOffline && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200">
                    <WifiOff className="h-2.5 w-2.5" />
                    Offline
                  </span>
                )}
              </div>
              {statement && (
                <p className="text-[11px] text-slate-500 truncate max-w-[165px] sm:max-w-sm">
                  {statement.metadata.accountNumber ? `A/C ${statement.metadata.accountNumber}` : filename} ·{" "}
                  {statement.transactions.length} txns
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {pwa.canPromptInstall && (
              <button
                type="button"
                onClick={() => void pwa.triggerInstall()}
                className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 ring-1 ring-blue-200/80 hover:bg-blue-100 cursor-pointer"
                title="Install PWA App"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Install App</span>
                <span className="sm:hidden">Install</span>
              </button>
            )}

            {statement && (
              <>
                <button
                  type="button"
                  onClick={() => setShowParseDetails((v) => !v)}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                  title="Parser Diagnostics"
                >
                  <Info className="h-3.5 w-3.5" />
                  Details
                </button>
                <button
                  type="button"
                  onClick={handleExportDailyCsv}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                  title="Export Day-wise CSV"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Export CSV</span>
                  <span className="sm:hidden">CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetStatement}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0b192c] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#152c4e] cursor-pointer"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">New File</span>
                  <span className="sm:hidden">New</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className={`flex-1 ${statement ? "pb-24 md:pb-10" : "pb-8"}`}>
        {!statement ? (
          <StatementDropzone
            onLoadText={handleLoadText}
            error={parseError}
            canInstall={pwa.canPromptInstall}
            onInstallClick={() => void pwa.triggerInstall()}
          />
        ) : (
          <div className="mx-auto max-w-5xl px-4 py-4 sm:py-6 space-y-4 sm:space-y-5">
            {/* Diagnostics Banner (only when open or warnings present) */}
            {(showParseDetails || statement.warnings.length > 0) && (
              <div className="rounded-2xl bg-amber-50/90 p-3.5 text-xs text-amber-900 ring-1 ring-amber-200/80 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                    <span>Parsed as {statement.metadata.detectedFormat}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowParseDetails((v) => !v)}
                    className="font-semibold underline cursor-pointer"
                  >
                    {showParseDetails ? "Hide" : "Inspect"}
                  </button>
                </div>
                {showParseDetails && (
                  <div className="space-y-1.5 pt-1">
                    {statement.columnMapping && (
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(statement.columnMapping).map(([key, colName]) => (
                          <span
                            key={key}
                            className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] ring-1 ring-amber-200"
                          >
                            {key} → {colName}
                          </span>
                        ))}
                      </div>
                    )}
                    {statement.warnings.slice(0, 4).map((w, idx) => (
                      <p key={idx} className="font-mono text-[11px] text-amber-800">
                        • {w}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Hero Banking Summary Card */}
            <section className="rounded-3xl bg-gradient-to-br from-[#0b192c] via-[#10243e] to-[#163254] p-5 sm:p-6 text-white ring-1 ring-white/10 shadow-md">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Closing Balance
                  </p>
                  <p className="mt-1 text-2xl sm:text-4xl font-bold tracking-tight tabular-nums">
                    {analytics.closingBalance !== null ? formatINR(analytics.closingBalance) : "—"}
                  </p>
                </div>

                <div className="rounded-2xl bg-white/10 px-3 py-1.5 backdrop-blur-xs text-right tabular-nums shrink-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                    Net Flow
                  </p>
                  <p
                    className={`text-sm sm:text-base font-bold ${
                      analytics.netFlow >= 0 ? "text-emerald-300" : "text-rose-300"
                    }`}
                  >
                    {analytics.netFlow > 0 ? "+" : ""}
                    {formatINR(analytics.netFlow)}
                  </p>
                </div>
              </div>

              <p className="mt-1.5 text-xs text-slate-300 tabular-nums">
                Opening:{" "}
                <span className="font-medium text-white">
                  {analytics.openingBalance !== null ? formatINR(analytics.openingBalance) : "—"}
                </span>
                {analytics.dateRangeStart && analytics.dateRangeEnd && (
                  <span className="text-slate-400">
                    {" "}
                    · {analytics.dateRangeStart} → {analytics.dateRangeEnd}
                  </span>
                )}
              </p>

              {/* Ratio Bar */}
              <div className="mt-5 space-y-2">
                <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden flex">
                  <div
                    className="h-full bg-rose-400 transition-all"
                    style={{ width: `${debitSharePct}%` }}
                  />
                  <div
                    className="h-full bg-emerald-400 transition-all"
                    style={{ width: `${100 - debitSharePct}%` }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
                      <span className="h-2 w-2 rounded-full bg-rose-400" />
                      Spent ({analytics.debitCount})
                    </div>
                    <p className="text-base sm:text-lg font-bold text-white tabular-nums mt-0.5">
                      {formatINR(analytics.totalDebit)}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-300">
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                      Credited ({analytics.creditCount})
                    </div>
                    <p className="text-base sm:text-lg font-bold text-white tabular-nums mt-0.5">
                      {formatINR(analytics.totalCredit)}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Compact 2-Metric Strip */}
            <section className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-900/5">
                <p className="text-[11px] font-medium text-slate-500">Avg / Active Day</p>
                <p className="mt-0.5 text-base sm:text-lg font-bold text-slate-900 tabular-nums">
                  {formatINR(analytics.avgActiveDaySpend, false)}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {analytics.activeDaysCount} active of {analytics.calendarDaysCount} days
                </p>
              </div>
              <div className="rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-900/5">
                <p className="text-[11px] font-medium text-slate-500">Peak Spend Day</p>
                <p className="mt-0.5 text-base sm:text-lg font-bold text-rose-600 tabular-nums">
                  {analytics.highestSpendDay ? formatINR(analytics.highestSpendDay.debitTotal, false) : "—"}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                  {analytics.highestSpendDay ? analytics.highestSpendDay.displayDate : "No debits"}
                </p>
              </div>
            </section>

            {/* Search + Quick Type Strip (Compact on Mobile, Full on Desktop) */}
            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search merchant, UPI, narration..."
                    className="w-full rounded-xl bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 ring-1 ring-slate-900/10 placeholder:text-slate-400 focus:ring-2 focus:ring-[#0b192c] focus:outline-none"
                  />
                </div>

                {/* Mobile Filter Sheet Trigger */}
                <button
                  type="button"
                  onClick={() => setShowMobileFilterSheet(true)}
                  className="md:hidden relative inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-900/10 cursor-pointer shrink-0"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  Filters
                  {advancedFilterCount > 0 && (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#0b192c] text-[10px] font-bold text-white">
                      {advancedFilterCount}
                    </span>
                  )}
                </button>
              </div>

              {/* Type Pills + Desktop Advanced Filters */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl bg-slate-200/70 p-0.5 text-xs font-semibold">
                  {(["all", "debit", "credit"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTypeFilter(t)}
                      className={`rounded-lg px-3 py-1.5 transition cursor-pointer ${
                        typeFilter === t ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                      }`}
                    >
                      {t === "all" ? "All" : t === "debit" ? "Spent" : "Credited"}
                    </button>
                  ))}
                </div>

                <div className="hidden md:flex items-center gap-2 flex-1 flex-wrap">
                  <div className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs ring-1 ring-slate-900/10">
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

                  <input
                    type="date"
                    aria-label="From date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="rounded-xl bg-white px-2.5 py-1.5 text-xs text-slate-700 ring-1 ring-slate-900/10 focus:outline-none"
                  />
                  <span className="text-xs text-slate-400">to</span>
                  <input
                    type="date"
                    aria-label="To date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="rounded-xl bg-white px-2.5 py-1.5 text-xs text-slate-700 ring-1 ring-slate-900/10 focus:outline-none"
                  />
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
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

            {/* Desktop Tab Bar (Mobile uses Fixed Bottom Navigation) */}
            <div className="hidden md:flex items-center gap-2 border-b border-slate-200">
              <button
                type="button"
                onClick={() => setActiveTab("daily")}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
                  activeTab === "daily"
                    ? "border-[#0b192c] text-[#0b192c]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Layers className="h-4 w-4" />
                Day-wise Summary ({analytics.dailySummaries.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("transactions")}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
                  activeTab === "transactions"
                    ? "border-[#0b192c] text-[#0b192c]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <List className="h-4 w-4" />
                Ledger ({filteredTransactions.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("insights")}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
                  activeTab === "insights"
                    ? "border-[#0b192c] text-[#0b192c]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <PieChart className="h-4 w-4" />
                Insights
              </button>
            </div>

            {/* Active View */}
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

      {/* Fixed Mobile Bottom Tab Bar (when statement is loaded) */}
      {statement && (
        <nav
          aria-label="Primary mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-4 h-14 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab("daily")}
              className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                activeTab === "daily" ? "text-[#0b192c]" : "text-slate-400"
              }`}
            >
              <Layers className="h-4 w-4" />
              <span>Days</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("transactions")}
              className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                activeTab === "transactions" ? "text-[#0b192c]" : "text-slate-400"
              }`}
            >
              <List className="h-4 w-4" />
              <span>Ledger</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("insights")}
              className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                activeTab === "insights" ? "text-[#0b192c]" : "text-slate-400"
              }`}
            >
              <PieChart className="h-4 w-4" />
              <span>Insights</span>
            </button>
            <button
              type="button"
              onClick={() => setShowMobileFilterSheet(true)}
              className={`relative flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                advancedFilterCount > 0 ? "text-blue-600" : "text-slate-400"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Filters</span>
            </button>
          </div>
        </nav>
      )}

      {/* Mobile Slide-Up Filter & Diagnostics Sheet */}
      {showMobileFilterSheet && statement && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-end"
          onClick={() => setShowMobileFilterSheet(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-white p-5 pb-8 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-slate-200" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Filters & Options</h3>
              <button
                type="button"
                onClick={() => setShowMobileFilterSheet(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-800 ring-1 ring-slate-200"
                >
                  <option value="all">All Categories</option>
                  {availableCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">From</label>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-800 ring-1 ring-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">To</label>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-800 ring-1 ring-slate-200"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-3 text-sm font-medium text-slate-700 ring-1 ring-slate-200/80">
                <span>Include zero-activity days</span>
                <input
                  type="checkbox"
                  checked={includeEmptyDays}
                  onChange={(e) => setIncludeEmptyDays(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#0b192c]"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  setShowParseDetails((v) => !v);
                  setShowMobileFilterSheet(false);
                }}
                className="flex w-full items-center justify-between rounded-xl bg-slate-50 px-3.5 py-3 text-sm font-medium text-slate-700 ring-1 ring-slate-200/80"
              >
                <span>Parser Column Details</span>
                <Info className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            <div className="flex gap-2.5 pt-2">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    clearFilters();
                    setIncludeEmptyDays(false);
                  }}
                  className="flex-1 rounded-xl bg-slate-100 py-3 text-sm font-semibold text-slate-700"
                >
                  Reset All
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowMobileFilterSheet(false)}
                className="flex-1 rounded-xl bg-[#0b192c] py-3 text-sm font-semibold text-white"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* iOS Add-to-Home-Screen Guide Modal */}
      {pwa.showIosGuide && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          onClick={() => pwa.setShowIosGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-5 space-y-3 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Install on iPhone / iPad</h3>
              <button
                type="button"
                onClick={() => pwa.setShowIosGuide(false)}
                className="rounded-full p-1 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              1. Tap the <Share className="inline h-3.5 w-3.5 text-blue-600" /> <strong>Share</strong> icon in Safari.
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              2. Scroll down and tap <strong>Add to Home Screen</strong> for an offline standalone app.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
