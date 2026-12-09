"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Download,
  FilePlus2,
  FileSpreadsheet,
  Filter,
  FolderOpen,
  Info,
  Landmark,
  Layers,
  List,
  PieChart,
  Printer,
  Search,
  Share,
  SlidersHorizontal,
  Smartphone,
  Target,
  WifiOff,
  X,
} from "lucide-react";
import { parseHdfcStatement } from "@/lib/hdfcParser";
import {
  buildStatementAnalytics,
  buildTextSummary,
  dailySummaryToCsv,
  formatINR,
  mergeUniqueTransactions,
  transactionsToCsv,
} from "@/lib/statementAnalytics";
import {
  clearAllSavedStatements,
  deleteSavedStatement,
  getSavedStatementsServerSnapshot,
  getSavedStatementsSnapshot,
  loadDailyBudget,
  saveDailyBudget,
  saveStatementLocally,
  subscribeLocalPrefs,
  type SavedStatementEntry,
} from "@/lib/savedStatements";
import type { ParsedStatement, ParsedTransaction, TransactionCategory } from "@/lib/types";
import { usePwaState } from "./PwaManager";
import { StatementDropzone } from "./StatementDropzone";
import { DailyChart } from "./DailyChart";
import { DaySummaryTable } from "./DaySummaryTable";
import { AllTransactionsTable, CategoryInsights } from "./TransactionsAndCategories";
import { TransactionDetailSheet } from "./TransactionDetailSheet";

type ActiveTab = "daily" | "transactions" | "insights";

export function StatementDashboard() {
  const mergeFileInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [statement, setStatement] = useState<ParsedStatement | null>(null);
  const [filename, setFilename] = useState<string>("");
  const [parseError, setParseError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "debit" | "credit">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [channelFilter, setChannelFilter] = useState<string>("all");
  const [minAmountFilter, setMinAmountFilter] = useState<number>(0);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // UI & Preferences
  const [activeTab, setActiveTab] = useState<ActiveTab>("daily");
  const [includeEmptyDays, setIncludeEmptyDays] = useState(false);
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());
  const [selectedDateISO, setSelectedDateISO] = useState<string | null>(null);
  const [selectedTxn, setSelectedTxn] = useState<ParsedTransaction | null>(null);
  const [showParseDetails, setShowParseDetails] = useState(false);
  const [showMobileFilterSheet, setShowMobileFilterSheet] = useState(false);
  const [showExportSheet, setShowExportSheet] = useState(false);

  // Opt-in local persistence & daily spend limit
  const savedStatements = useSyncExternalStore(
    subscribeLocalPrefs,
    getSavedStatementsSnapshot,
    getSavedStatementsServerSnapshot
  );
  const dailyBudget = useSyncExternalStore(
    subscribeLocalPrefs,
    loadDailyBudget,
    () => null
  );
  const [isSavedOffline, setIsSavedOffline] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState("");
  const [showBudgetModal, setShowBudgetModal] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2800);
  }, []);

  const resetFiltersOnly = useCallback(() => {
    setSearchQuery("");
    setTypeFilter("all");
    setCategoryFilter("all");
    setChannelFilter("all");
    setMinAmountFilter(0);
    setDateFrom("");
    setDateTo("");
  }, []);

  const handleLoadText = useCallback(
    (rawText: string, fileLabel: string) => {
      try {
        const parsed = parseHdfcStatement(rawText);
        setStatement(parsed);
        setFilename(fileLabel);
        setParseError(null);
        setIsSavedOffline(false);
        resetFiltersOnly();
        setActiveTab("daily");
        setSelectedDateISO(null);
        setSelectedTxn(null);
        const dates = parsed.transactions.map((t) => t.dateISO).sort();
        const latest = dates[dates.length - 1];
        setExpandedDates(latest ? new Set([latest]) : new Set());
      } catch (err) {
        setParseError(err instanceof Error ? err.message : "Failed to parse HDFC statement file.");
      }
    },
    [resetFiltersOnly]
  );

  const pwa = usePwaState(handleLoadText);

  // Keyboard shortcuts: '/' focuses search, 'Escape' closes sheets
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedTxn(null);
        setShowMobileFilterSheet(false);
        setShowExportSheet(false);
        setShowBudgetModal(false);
        return;
      }
      if (
        e.key === "/" &&
        statement &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        document.activeElement?.tagName !== "SELECT"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [statement]);

  const handleMergeFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !statement) return;
    try {
      const text = await file.text();
      const incoming = parseHdfcStatement(text);
      const { merged, addedCount, duplicateCount } = mergeUniqueTransactions(
        statement.transactions,
        incoming.transactions
      );
      setStatement({
        ...statement,
        transactions: merged,
        rawLineCount: statement.rawLineCount + incoming.rawLineCount,
      });
      setFilename((prev) => (prev.includes(" + ") ? prev : `${prev} + ${file.name}`));
      setIsSavedOffline(false);
      showToast(`Merged ${addedCount} new txns (${duplicateCount} duplicates skipped)`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not merge file");
    }
  };

  const handleOpenSaved = (entry: SavedStatementEntry) => {
    setStatement(entry.statement);
    setFilename(entry.filename);
    setParseError(null);
    setIsSavedOffline(true);
    resetFiltersOnly();
    setActiveTab("daily");
    const dates = entry.statement.transactions.map((t) => t.dateISO).sort();
    const latest = dates[dates.length - 1];
    setExpandedDates(latest ? new Set([latest]) : new Set());
  };

  const handleSaveOffline = () => {
    if (!statement) return;
    saveStatementLocally(filename, statement);
    setIsSavedOffline(true);
    showToast("Saved on this device for offline access");
  };

  const handleDeleteSaved = (id: string) => {
    deleteSavedStatement(id);
  };

  const handleClearAllSaved = () => {
    clearAllSavedStatements();
  };

  const handleResetStatement = () => {
    setStatement(null);
    setFilename("");
    setParseError(null);
    setExpandedDates(new Set());
    setSelectedDateISO(null);
    setSelectedTxn(null);
    setShowMobileFilterSheet(false);
    setShowExportSheet(false);
    setIsSavedOffline(false);
  };

  const handleUpdateCategory = (
    txnId: string,
    newCategory: TransactionCategory,
    applyToMerchant: boolean
  ) => {
    if (!statement) return;
    const targetTxn = statement.transactions.find((t) => t.id === txnId);
    if (!targetTxn) return;

    const updatedTxns = statement.transactions.map((t) => {
      if (t.id === txnId || (applyToMerchant && t.merchant === targetTxn.merchant)) {
        return { ...t, category: newCategory };
      }
      return t;
    });
    setStatement({ ...statement, transactions: updatedTxns });
    setSelectedTxn((cur) => (cur && cur.id === txnId ? { ...cur, category: newCategory } : cur));
    setIsSavedOffline(false);
    showToast(
      applyToMerchant
        ? `Updated all "${targetTxn.merchant}" to ${newCategory}`
        : `Updated category to ${newCategory}`
    );
  };

  const availableCategories = useMemo(() => {
    if (!statement) return [];
    const set = new Set<TransactionCategory>();
    for (const t of statement.transactions) set.add(t.category);
    return Array.from(set).sort();
  }, [statement]);

  const availableChannels = useMemo(() => {
    if (!statement) return [];
    const set = new Set<string>();
    for (const t of statement.transactions) set.add(t.channel);
    return Array.from(set).sort();
  }, [statement]);

  const filteredTransactions = useMemo(() => {
    if (!statement) return [];
    const q = searchQuery.trim().toLowerCase();
    return statement.transactions.filter((t) => {
      if (typeFilter === "debit" && t.debit <= 0) return false;
      if (typeFilter === "credit" && t.credit <= 0) return false;
      if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
      if (channelFilter !== "all" && t.channel !== channelFilter) return false;
      if (minAmountFilter > 0 && Math.max(t.debit, t.credit) < minAmountFilter) return false;
      if (dateFrom && t.dateISO < dateFrom) return false;
      if (dateTo && t.dateISO > dateTo) return false;
      if (q) {
        const hay = `${t.narration} ${t.merchant} ${t.refNo} ${t.channel} ${t.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    statement,
    searchQuery,
    typeFilter,
    categoryFilter,
    channelFilter,
    minAmountFilter,
    dateFrom,
    dateTo,
  ]);

  const analytics = useMemo(
    () => buildStatementAnalytics(filteredTransactions, { includeEmptyDays }),
    [filteredTransactions, includeEmptyDays]
  );

  const advancedFilterCount =
    (categoryFilter !== "all" ? 1 : 0) +
    (channelFilter !== "all" ? 1 : 0) +
    (minAmountFilter > 0 ? 1 : 0) +
    (dateFrom !== "" ? 1 : 0) +
    (dateTo !== "" ? 1 : 0) +
    (includeEmptyDays ? 1 : 0);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    typeFilter !== "all" ||
    categoryFilter !== "all" ||
    channelFilter !== "all" ||
    minAmountFilter > 0 ||
    dateFrom !== "" ||
    dateTo !== "";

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

  const downloadCsv = (content: string, suffix: string) => {
    const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const baseName = filename.replace(/\.[^.]+$/, "") || "hdfc-statement";
    a.download = `${baseName}-${suffix}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setShowExportSheet(false);
    showToast(`Exported ${suffix}.csv`);
  };

  const handleCopySummaryText = async () => {
    const text = buildTextSummary(analytics, filename || "HDFC Statement");
    try {
      await navigator.clipboard.writeText(text);
      setShowExportSheet(false);
      showToast("Summary copied to clipboard");
    } catch {
      showToast("Clipboard unavailable");
    }
  };

  const handleSaveBudget = () => {
    const num = Number(budgetDraft);
    if (!budgetDraft.trim() || !Number.isFinite(num) || num <= 0) {
      saveDailyBudget(null);
      showToast("Daily spend limit cleared");
    } else {
      saveDailyBudget(num);
      showToast(`Daily spend limit set to ${formatINR(num, false)}`);
    }
    setShowBudgetModal(false);
  };

  const totalVolume = analytics.totalDebit + analytics.totalCredit;
  const debitSharePct = totalVolume > 0 ? Math.round((analytics.totalDebit / totalVolume) * 100) : 50;

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f7f9] overflow-x-hidden">
      {/* Hidden input for merging another .txt statement */}
      <input
        ref={mergeFileInputRef}
        type="file"
        accept=".txt,.csv,.tsv,text/plain,text/csv"
        onChange={handleMergeFileChange}
        className="hidden"
        aria-label="Merge another HDFC statement file"
      />

      {/* Top App Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md no-print">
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
                <p className="text-[11px] text-slate-500 truncate max-w-[160px] sm:max-w-sm">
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
                <span className="hidden sm:inline">Install</span>
              </button>
            )}

            {statement && (
              <>
                <button
                  type="button"
                  onClick={() => mergeFileInputRef.current?.click()}
                  className="hidden sm:inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                  title="Append another HDFC .txt statement"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  Merge
                </button>
                <button
                  type="button"
                  onClick={handleSaveOffline}
                  className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                    isSavedOffline
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
                  }`}
                  title="Save statement locally on this device"
                >
                  {isSavedOffline ? (
                    <BookmarkCheck className="h-3.5 w-3.5" />
                  ) : (
                    <Bookmark className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden md:inline">{isSavedOffline ? "Saved" : "Save"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowExportSheet(true)}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                  title="Export & Print Options"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Export</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetStatement}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0b192c] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#152c4e] cursor-pointer"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">New</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-16 right-4 z-50 rounded-xl bg-[#0b192c] px-3.5 py-2 text-xs font-semibold text-white shadow-lg flex items-center gap-2 no-print">
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      <main className={`flex-1 ${statement ? "pb-24 md:pb-10" : "pb-8"}`}>
        {!statement ? (
          <StatementDropzone
            onLoadText={handleLoadText}
            error={parseError}
            canInstall={pwa.canPromptInstall}
            onInstallClick={() => void pwa.triggerInstall()}
            savedStatements={savedStatements}
            onOpenSaved={handleOpenSaved}
            onDeleteSaved={handleDeleteSaved}
            onClearAllSaved={handleClearAllSaved}
          />
        ) : (
          <div className="mx-auto max-w-5xl px-4 py-4 sm:py-6 space-y-4 sm:space-y-5">
            {/* Print-Only Statement Header */}
            <div className="hidden print:block border-b border-slate-200 pb-3 mb-2">
              <h1 className="text-lg font-bold text-slate-900">HDFC Bank Statement Summary</h1>
              <p className="text-xs text-slate-600">
                File: {filename} · Period: {analytics.dateRangeStart} to {analytics.dateRangeEnd}
              </p>
            </div>

            {/* Diagnostics Banner (only when open or warnings present) */}
            {(showParseDetails || statement.warnings.length > 0) && (
              <div className="rounded-2xl bg-amber-50/90 p-3.5 text-xs text-amber-900 ring-1 ring-amber-200/80 space-y-2 no-print">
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

            {/* Compact 2-Metric Strip + Daily Limit Pill */}
            <section className="grid grid-cols-2 sm:grid-cols-3 gap-3">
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
              <button
                type="button"
                onClick={() => {
                  setBudgetDraft(dailyBudget ? String(dailyBudget) : "");
                  setShowBudgetModal(true);
                }}
                className="col-span-2 sm:col-span-1 rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-900/5 text-left hover:bg-slate-50 transition cursor-pointer no-print"
              >
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
                  <span>Daily Spend Limit</span>
                  <Target className="h-3.5 w-3.5 text-amber-600" />
                </div>
                <p className="mt-0.5 text-base sm:text-lg font-bold text-slate-900 tabular-nums">
                  {dailyBudget ? formatINR(dailyBudget, false) : "Set Target"}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {dailyBudget ? "Tap to adjust chart threshold" : "Highlight high-spend days"}
                </p>
              </button>
            </section>

            {/* Search + Quick Filters */}
            <section className="space-y-2.5 no-print">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search merchant, UPI, ref... (press /)"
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

              {/* Type Pills + Quick Chips + Desktop Filters */}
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

                <button
                  type="button"
                  onClick={() => setChannelFilter((c) => (c === "UPI" ? "all" : "UPI"))}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    channelFilter === "UPI"
                      ? "bg-[#0b192c] text-white"
                      : "bg-white text-slate-600 ring-1 ring-slate-900/10 hover:bg-slate-50"
                  }`}
                >
                  UPI Only
                </button>

                <button
                  type="button"
                  onClick={() => setMinAmountFilter((m) => (m === 5000 ? 0 : 5000))}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    minAmountFilter === 5000
                      ? "bg-[#0b192c] text-white"
                      : "bg-white text-slate-600 ring-1 ring-slate-900/10 hover:bg-slate-50"
                  }`}
                >
                  ≥ ₹5,000
                </button>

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

                  <select
                    aria-label="Filter by mode"
                    value={channelFilter}
                    onChange={(e) => setChannelFilter(e.target.value)}
                    className="rounded-xl bg-white px-3 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-slate-900/10 focus:outline-none cursor-pointer"
                  >
                    <option value="all">All Modes</option>
                    {availableChannels.map((ch) => (
                      <option key={ch} value={ch}>
                        {ch}
                      </option>
                    ))}
                  </select>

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
                    onClick={resetFiltersOnly}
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
              dailyBudget={dailyBudget}
            />

            {/* Desktop Tab Bar */}
            <div className="hidden md:flex items-center gap-2 border-b border-slate-200 no-print">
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
                dailyBudget={dailyBudget}
                onSelectTransaction={setSelectedTxn}
              />
            )}

            {activeTab === "transactions" && (
              <AllTransactionsTable
                transactions={filteredTransactions}
                onSelectTransaction={setSelectedTxn}
              />
            )}

            {activeTab === "insights" && (
              <CategoryInsights
                categories={analytics.categoryBreakdown}
                channels={analytics.channelBreakdown}
                weekdayStats={analytics.weekdayStats}
                recurringMerchants={analytics.recurringMerchants}
                topMerchants={analytics.topMerchants}
                onFilterCategory={(cat) => {
                  setCategoryFilter(cat);
                  setActiveTab("transactions");
                }}
                onFilterChannel={(ch) => {
                  setChannelFilter(ch);
                  setActiveTab("transactions");
                }}
              />
            )}
          </div>
        )}
      </main>

      {/* Fixed Mobile Bottom Tab Bar */}
      {statement && (
        <nav
          aria-label="Primary mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] no-print"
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

      {/* Mobile Slide-Up Filter & Tools Sheet */}
      {showMobileFilterSheet && statement && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-end"
          onClick={() => setShowMobileFilterSheet(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-white p-5 pb-8 space-y-4 shadow-xl max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-slate-200" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Filters & Tools</h3>
              <button
                type="button"
                onClick={() => setShowMobileFilterSheet(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-800 ring-1 ring-slate-200"
                  >
                    <option value="all">All Categories</option>
                    {availableCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Mode</label>
                  <select
                    value={channelFilter}
                    onChange={(e) => setChannelFilter(e.target.value)}
                    className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-800 ring-1 ring-slate-200"
                  >
                    <option value="all">All Modes</option>
                    {availableChannels.map((ch) => (
                      <option key={ch} value={ch}>
                        {ch}
                      </option>
                    ))}
                  </select>
                </div>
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
                  setShowMobileFilterSheet(false);
                  mergeFileInputRef.current?.click();
                }}
                className="flex w-full items-center justify-between rounded-xl bg-slate-50 px-3.5 py-3 text-sm font-medium text-slate-700 ring-1 ring-slate-200/80"
              >
                <span>Merge another .txt statement</span>
                <FilePlus2 className="h-4 w-4 text-slate-400" />
              </button>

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
                    resetFiltersOnly();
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

      {/* Export & Share Sheet */}
      {showExportSheet && statement && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 no-print"
          onClick={() => setShowExportSheet(false)}
        >
          <div
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-white p-5 pb-7 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-slate-200 sm:hidden" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Export & Share</h3>
              <button
                type="button"
                onClick={() => setShowExportSheet(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() =>
                  downloadCsv(dailySummaryToCsv(analytics.dailySummaries), "day-wise-summary")
                }
                className="flex w-full items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-left ring-1 ring-slate-200/70 hover:bg-slate-100 cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4 text-slate-700" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">Day-Wise Summary CSV</p>
                  <p className="text-[11px] text-slate-500">Daily debit, credit, net & balance</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  downloadCsv(transactionsToCsv(filteredTransactions), "categorized-ledger")
                }
                className="flex w-full items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-left ring-1 ring-slate-200/70 hover:bg-slate-100 cursor-pointer"
              >
                <Download className="h-4 w-4 text-slate-700" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">Categorized Ledger CSV</p>
                  <p className="text-[11px] text-slate-500">
                    All {filteredTransactions.length} rows with merchant & category
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void handleCopySummaryText()}
                className="flex w-full items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-left ring-1 ring-slate-200/70 hover:bg-slate-100 cursor-pointer"
              >
                <Copy className="h-4 w-4 text-slate-700" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">Copy Text Recap</p>
                  <p className="text-[11px] text-slate-500">Ready to paste in Notes or WhatsApp</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowExportSheet(false);
                  setTimeout(() => window.print(), 100);
                }}
                className="flex w-full items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-left ring-1 ring-slate-200/70 hover:bg-slate-100 cursor-pointer"
              >
                <Printer className="h-4 w-4 text-slate-700" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">Print / Save as PDF</p>
                  <p className="text-[11px] text-slate-500">Clean statement summary layout</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Daily Spend Limit Modal */}
      {showBudgetModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 no-print"
          onClick={() => setShowBudgetModal(false)}
        >
          <div
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-white p-5 pb-7 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Daily Spend Limit</h3>
              <button
                type="button"
                onClick={() => setShowBudgetModal(false)}
                className="rounded-full p-1 text-slate-400 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Adds a dashed threshold line to your Daily Cash Flow chart and flags days that exceed it.
            </p>
            <input
              type="number"
              min="0"
              step="100"
              value={budgetDraft}
              onChange={(e) => setBudgetDraft(e.target.value)}
              placeholder="e.g. 3000"
              className="w-full rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0b192c]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setBudgetDraft("");
                  saveDailyBudget(null);
                  setShowBudgetModal(false);
                }}
                className="flex-1 rounded-xl bg-slate-100 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Clear Limit
              </button>
              <button
                type="button"
                onClick={handleSaveBudget}
                className="flex-1 rounded-xl bg-[#0b192c] py-2.5 text-xs font-semibold text-white cursor-pointer"
              >
                Save Limit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transaction Detail & Re-categorize Sheet */}
      <TransactionDetailSheet
        transaction={selectedTxn}
        onClose={() => setSelectedTxn(null)}
        onUpdateCategory={handleUpdateCategory}
      />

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
