"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Bookmark,
  BookmarkCheck,
  Calendar,
  Camera,
  Check,
  Clock,
  Copy,
  Download,
  FilePlus2,
  FileSpreadsheet,
  FolderOpen,
  History,
  Home,
  LayoutGrid,
  Moon,
  PiggyBank,
  Plus,
  Printer,
  Search,
  Settings,
  Share,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Trash2,
  WifiOff,
  X,
} from "lucide-react";
import { parseHdfcStatement } from "@/lib/hdfcParser";
import {
  buildStatementAnalytics,
  buildTextSummary,
  dailySummaryToCsv,
  formatCompactINR,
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
import { getCategoryColor, splitINRParts } from "@/lib/categoryTheme";
import { getMerchantInitials } from "@/lib/merchantAvatar";
import type { ParsedStatement, ParsedTransaction, TransactionCategory } from "@/lib/types";
import { usePwaState } from "./PwaManager";
import { StatementDropzone } from "./StatementDropzone";
import { DailyChart } from "./DailyChart";
import { SpendingCalendarCard } from "./SpendingCalendarCard";
import { DaySummaryTable } from "./DaySummaryTable";
import {
  AllTransactionsTable,
  CategoryLimitsCard,
  ChannelsCard,
  WeekdayAndRecurringCard,
} from "./TransactionsAndCategories";
import { TransactionDetailSheet } from "./TransactionDetailSheet";

type ActiveTab = "overview" | "days" | "ledger" | "settings";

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
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // UI & Preferences
  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");
  const [includeEmptyDays, setIncludeEmptyDays] = useState(false);
  const [selectedDateISO, setSelectedDateISO] = useState<string | null>(null);
  const [selectedTxn, setSelectedTxn] = useState<ParsedTransaction | null>(null);
  const [showExportSheet, setShowExportSheet] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  const savedStatements = useSyncExternalStore(
    subscribeLocalPrefs,
    getSavedStatementsSnapshot,
    getSavedStatementsServerSnapshot
  );
  const dailyBudget = useSyncExternalStore(subscribeLocalPrefs, loadDailyBudget, () => null);
  const [isSavedOffline, setIsSavedOffline] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState("");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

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
        setActiveTab("overview");
        setSelectedDateISO(null);
        setSelectedTxn(null);
      } catch (err) {
        setParseError(err instanceof Error ? err.message : "Failed to parse HDFC statement file.");
      }
    },
    [resetFiltersOnly]
  );

  const pwa = usePwaState(handleLoadText);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedTxn(null);
        setShowExportSheet(false);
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
      showToast(`Merged ${addedCount} new entries (${duplicateCount} duplicates skipped)`);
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
    setActiveTab("overview");
    setSelectedDateISO(null);
  };

  const handleSaveOffline = () => {
    if (!statement) return;
    saveStatementLocally(filename, statement);
    setIsSavedOffline(true);
    showToast("Book saved on this device");
  };

  const handleResetStatement = () => {
    setStatement(null);
    setFilename("");
    setParseError(null);
    setSelectedDateISO(null);
    setSelectedTxn(null);
    setShowExportSheet(false);
    setIsSavedOffline(false);
    setActiveTab("overview");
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
      if (dateFrom && t.dateISO < dateFrom) return false;
      if (dateTo && t.dateISO > dateTo) return false;
      if (q) {
        const hay = `${t.narration} ${t.merchant} ${t.refNo} ${t.channel} ${t.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [statement, searchQuery, typeFilter, categoryFilter, channelFilter, dateFrom, dateTo]);

  const analytics = useMemo(
    () => buildStatementAnalytics(filteredTransactions, { includeEmptyDays }),
    [filteredTransactions, includeEmptyDays]
  );

  const recentTransactions = useMemo(
    () => [...filteredTransactions].reverse().slice(0, 5),
    [filteredTransactions]
  );

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    typeFilter !== "all" ||
    categoryFilter !== "all" ||
    channelFilter !== "all" ||
    dateFrom !== "" ||
    dateTo !== "";

  const handleSelectDateJump = (dateISO: string) => {
    setSelectedDateISO(dateISO);
    setActiveTab("days");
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
      showToast(`Daily limit set to ${formatINR(num, false)}`);
    }
  };

  const heroBal = analytics.closingBalance ?? analytics.netFlow;
  const netParts = splitINRParts(analytics.netFlow);
  const latestTxn = filteredTransactions[filteredTransactions.length - 1];
  const savingsRatePct =
    analytics.totalCredit > 0
      ? Math.round((analytics.netFlow / analytics.totalCredit) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-[var(--page)] p-0 sm:p-4 flex justify-center overflow-x-hidden">
      <input
        ref={mergeFileInputRef}
        type="file"
        accept=".txt,.csv,.tsv,text/plain,text/csv"
        onChange={handleMergeFileChange}
        className="hidden"
        aria-label="Merge another HDFC statement file"
      />

      {/* Rounded App Frame (#f6f7f7) */}
      <div className="w-full max-w-[1520px] min-h-screen sm:min-h-[calc(100vh-2rem)] bg-[var(--frame)] sm:rounded-[32px] flex flex-col md:grid md:grid-cols-[84px_minmax(0,1fr)] shadow-[0_24px_60px_-28px_rgba(17,28,23,0.18)] overflow-x-hidden">
        {/* Desktop Left Icon Rail */}
        <aside className="hidden md:flex flex-col items-center py-6 px-3 sticky top-0 h-screen no-print">
          {/* Top Squircle Folder Logo */}
          <button
            type="button"
            onClick={handleResetStatement}
            title="HDFC Book Home"
            className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-gradient-to-br from-[#072e1f] to-[#0a7a55] text-white shadow-md cursor-pointer hover:scale-105 transition"
          >
            <FolderOpen className="h-5 w-5" />
          </button>

          {/* Nav Rail Icons */}
          <div className="mt-10 flex flex-col gap-3">
            {(
              [
                { id: "overview", label: "Overview", icon: LayoutGrid },
                { id: "days", label: "Day-wise History", icon: Calendar },
                { id: "ledger", label: "All Entries", icon: Home },
                { id: "settings", label: "Settings & Export", icon: Settings },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!statement && item.id !== "overview" && item.id !== "settings"}
                  onClick={() => setActiveTab(item.id)}
                  title={item.label}
                  className={`flex h-12 w-12 items-center justify-center rounded-full transition cursor-pointer disabled:opacity-35 disabled:cursor-default ${
                    active
                      ? "bg-[var(--accent)] text-white shadow-md"
                      : "text-[var(--ink-3)] hover:bg-[var(--card)] hover:text-[var(--ink)]"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </button>
              );
            })}
          </div>

          {/* Bottom User/Account Avatar */}
          <div className="mt-auto flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
              title="Toggle Light / Dark theme"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--card)] text-[var(--ink-2)] shadow-xs cursor-pointer hover:scale-105 transition"
            >
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("settings")}
              title="Book settings"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent-deep)] text-white text-[13px] font-semibold ring-[3px] ring-[var(--card)] shadow-sm cursor-pointer"
            >
              {statement?.metadata.accountHolder
                ? getMerchantInitials(statement.metadata.accountHolder)
                : "HB"}
            </button>
          </div>
        </aside>

        {/* Main Content Canvas */}
        <main className="min-w-0 px-4 pt-4 pb-28 sm:px-6 md:py-7 md:pr-8 md:pl-2">
          {/* Mobile Top Bar */}
          <div className="md:hidden flex items-center justify-between mb-4 no-print">
            <button
              type="button"
              onClick={handleResetStatement}
              className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-gradient-to-br from-[#072e1f] to-[#0a7a55] text-white shadow-sm"
              aria-label="HDFC Book Home"
            >
              <FolderOpen className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2">
              {pwa.isOffline && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--warm-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--warm)]">
                  <WifiOff className="h-3 w-3" />
                  Offline
                </span>
              )}
              {statement && (
                <button
                  type="button"
                  onClick={() => setShowExportSheet(true)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--card)] text-[var(--ink)] shadow-xs"
                  aria-label="Export statement"
                >
                  <Download className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTab("settings")}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent-deep)] text-white text-[12px] font-semibold ring-2 ring-[var(--card)]"
                aria-label="Open settings"
              >
                {statement?.metadata.accountHolder
                  ? getMerchantInitials(statement.metadata.accountHolder)
                  : "HB"}
              </button>
            </div>
          </div>

          {!statement && activeTab !== "settings" ? (
            <StatementDropzone
              onLoadText={handleLoadText}
              error={parseError}
              canInstall={pwa.canPromptInstall}
              onInstallClick={() => void pwa.triggerInstall()}
              savedStatements={savedStatements}
              onOpenSaved={handleOpenSaved}
              onDeleteSaved={(id) => deleteSavedStatement(id)}
              onClearAllSaved={() => clearAllSavedStatements()}
            />
          ) : (
            <div className="space-y-6">
              {/* Top Segmented Pill Bar + Period / New Book Pill */}
              <div className="flex flex-wrap items-center justify-between gap-3 no-print">
                <div
                  className={`book-pill no-scrollbar items-center p-1 gap-0.5 overflow-x-auto max-w-full ${
                    statement ? "hidden md:inline-flex" : "inline-flex"
                  }`}
                >
                  {(
                    [
                      { id: "overview", label: "Overview" },
                      { id: "days", label: "History" },
                      { id: "ledger", label: "Ledger" },
                      { id: "settings", label: "Settings" },
                    ] as const
                  ).map((t) => {
                    const active = activeTab === t.id;
                    const disabled = !statement && t.id !== "overview" && t.id !== "settings";
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => setActiveTab(t.id)}
                        className={`rounded-full px-4 py-1.5 text-[14px] font-medium transition whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                          active
                            ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>

                {statement && (
                  <div className="flex items-center gap-2 flex-wrap">
                    {pwa.canPromptInstall && (
                      <button
                        type="button"
                        onClick={() => void pwa.triggerInstall()}
                        className="book-pill inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-[var(--accent)] cursor-pointer"
                      >
                        <Smartphone className="h-3.5 w-3.5" />
                        Install
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveOffline}
                      className={`book-pill inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium cursor-pointer ${
                        isSavedOffline ? "text-[var(--accent)]" : "text-[var(--ink-2)]"
                      }`}
                    >
                      {isSavedOffline ? (
                        <BookmarkCheck className="h-3.5 w-3.5" />
                      ) : (
                        <Bookmark className="h-3.5 w-3.5" />
                      )}
                      {isSavedOffline ? "Saved" : "Save"}
                    </button>
                    <button
                      type="button"
                      onClick={() => mergeFileInputRef.current?.click()}
                      className="book-pill inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-[var(--ink-2)] cursor-pointer"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Merge .txt
                    </button>
                    <button
                      type="button"
                      onClick={handleResetStatement}
                      className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-press)] px-4 py-2 text-[13px] font-medium text-white transition cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      New .txt
                    </button>
                  </div>
                )}
              </div>

              {/* Editorial Fraunces Headline + Search & Filter Pills */}
              {statement && activeTab !== "settings" && (
                <div className="space-y-4">
                  <h1 className="text-[32px] sm:text-[48px] font-light tracking-[-0.02em] leading-[1.08] text-[var(--ink)]">
                    Day-wise HDFC bookkeeping.
                  </h1>

                  {/* Quick Search + Filter Bar (mirrors coffee 4 + This month + + Add) */}
                  <div className="flex flex-wrap items-center gap-2.5 no-print">
                    <div className="book-pill flex items-center gap-2 px-4 py-2.5 w-full sm:w-72">
                      <Search className="h-4 w-4 text-[var(--ink-3)] shrink-0" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search merchant, UPI, ref"
                        className="w-full bg-transparent text-[14px] text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
                      />
                    </div>

                    <div className="book-pill inline-flex items-center p-1 text-[13px] font-medium">
                      {(["all", "debit", "credit"] as const).map((t) => {
                        const active = typeFilter === t;
                        const activeCls =
                          t === "debit"
                            ? "bg-[var(--neg-soft)] text-[var(--neg)]"
                            : t === "credit"
                            ? "bg-[var(--pos-soft)] text-[var(--pos)]"
                            : "bg-[var(--accent-soft)] text-[var(--accent)]";
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setTypeFilter(t)}
                            className={`rounded-full px-3.5 py-1.5 transition cursor-pointer ${
                              active ? activeCls : "text-[var(--ink-2)]"
                            }`}
                          >
                            {t === "all" ? "All" : t === "debit" ? "Spent" : "Credited"}
                          </button>
                        );
                      })}
                    </div>

                    <select
                      aria-label="Filter by category"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="book-pill px-4 py-2.5 text-[13px] font-medium text-[var(--ink)] focus:outline-none cursor-pointer"
                    >
                      <option value="all">All categories</option>
                      {availableCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter by payment mode"
                      value={channelFilter}
                      onChange={(e) => setChannelFilter(e.target.value)}
                      className="book-pill px-4 py-2.5 text-[13px] font-medium text-[var(--ink)] focus:outline-none cursor-pointer"
                    >
                      <option value="all">All modes</option>
                      {availableChannels.map((ch) => (
                        <option key={ch} value={ch}>
                          {ch}
                        </option>
                      ))}
                    </select>

                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetFiltersOnly}
                        className="rounded-full bg-[var(--neg-soft)] px-3.5 py-2 text-[13px] font-medium text-[var(--neg)] cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* ==================== OVERVIEW TAB (12-COL BENTO) ==================== */}
              {statement && activeTab === "overview" && (
                <div className="space-y-5">
                  {/* Row 1: Deep Forest Hero Folder Card (5 cols) + Spending by Category (7 cols) */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                    {/* Deep Forest Hero Card */}
                    <section className="lg:col-span-5 rounded-[26px] bg-gradient-to-br from-[#06281b] via-[#083e2a] to-[#0a6345] p-6 text-white shadow-[0_18px_44px_-18px_rgba(7,46,31,0.55)] flex flex-col justify-between relative overflow-hidden">
                      {/* Top Bar */}
                      <div className="flex items-start justify-between gap-2 relative z-10">
                        <div>
                          <p className="text-[14px] font-medium text-white/95">
                            ✦ {statement.metadata.accountHolder || "HDFC Statement"}
                          </p>
                          <div className="mt-2.5 rounded-2xl bg-[var(--glass-tint)] backdrop-blur-md px-3.5 py-2 text-[12px] text-white/90 border border-white/10">
                            {statement.metadata.accountNumber
                              ? `A/C ${statement.metadata.accountNumber} · ${statement.transactions.length} lines`
                              : `${filename} · ${statement.transactions.length} lines`}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowExportSheet(true)}
                          aria-label="Export or snapshot summary"
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#072e1f] shadow-md hover:scale-105 transition cursor-pointer"
                        >
                          <Camera className="h-4 w-4" />
                        </button>
                      </div>

                      {/* Illustrated Emerald Ledger Folder */}
                      <div className="my-6 relative mx-auto w-full max-w-[300px]">
                        {/* Receipt Slip Peeking Out */}
                        {latestTxn && (
                          <div className="mx-auto w-[62%] -mb-3 rounded-t-xl bg-[#f7f4eb] px-3 py-2 text-[#111c17] shadow-sm text-[11px] rotate-[-1.5deg]">
                            <p className="font-semibold truncate tabular-nums">
                              <span className={latestTxn.debit > 0 ? "text-[#d92d3a]" : "text-[#0a7d46]"}>
                                {latestTxn.debit > 0
                                  ? `-${formatINR(latestTxn.debit)}`
                                  : `+${formatINR(latestTxn.credit)}`}
                              </span>{" "}
                              {latestTxn.merchant}
                            </p>
                            <p className="text-[10px] text-[#5b6560] truncate">
                              {latestTxn.displayDate} · {latestTxn.channel}
                            </p>
                          </div>
                        )}

                        {/* Folder Tab + Body */}
                        <div className="flex justify-end pr-3">
                          <div className="rounded-t-xl bg-[#20a770] px-4 py-1 text-[12px] font-medium text-white/95">
                            {analytics.dateRangeEnd ? analytics.dateRangeEnd.slice(0, 4) : "2026"}
                          </div>
                        </div>
                        <div className="rounded-[22px] bg-gradient-to-br from-[#89e0ab] via-[#3fc286] to-[#139962] p-5 text-[#082c1d] shadow-[0_18px_36px_-12px_rgba(0,0,0,0.45)] border border-white/25">
                          <div className="flex items-start justify-between text-[11px] font-medium text-[#082c1d]/80">
                            <div>
                              <span className="block font-semibold text-[#082c1d]">My Finances</span>
                              <span>closing balance</span>
                            </div>
                            <span className="tabular-nums">{analytics.totalTransactions} lines</span>
                          </div>
                          <div className="mt-3 mb-2 text-center text-[38px] sm:text-[44px] font-semibold tracking-tight leading-none text-[#062317] tabular-nums">
                            {formatINR(heroBal, false)}
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-[#082c1d]/75">
                            <span>{analytics.activeDaysCount} active days</span>
                            <span>{statement.metadata.ifsc || "INR"}</span>
                          </div>
                        </div>
                      </div>

                      {/* Bottom Frosted 3-Stat Strip */}
                      <div className="rounded-[20px] bg-[var(--glass-tint)] backdrop-blur-md border border-white/10 px-4 py-3.5 grid grid-cols-3 gap-2 tabular-nums relative z-10">
                        <div>
                          <span className="text-[11px] text-white/70 block">Net flow</span>
                          <strong
                            className={`text-[15px] sm:text-[17px] font-medium ${
                              analytics.netFlow >= 0 ? "text-[#7ee2b8]" : "text-[#ff8f96]"
                            }`}
                          >
                            {analytics.netFlow > 0 ? "+" : ""}
                            {formatCompactINR(analytics.netFlow)}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[11px] text-white/70 block">Credited</span>
                          <strong className="text-[15px] sm:text-[17px] font-medium text-[#7ee2b8]">
                            +{formatCompactINR(analytics.totalCredit)}
                          </strong>
                        </div>
                        <div className="text-right">
                          <span className="text-[11px] text-white/70 block">Spent</span>
                          <strong className="text-[15px] sm:text-[17px] font-medium text-[#ff8f96]">
                            -{formatCompactINR(analytics.totalDebit)}
                          </strong>
                        </div>
                      </div>
                    </section>

                    {/* Spending by Category (7 cols) */}
                    <div className="lg:col-span-7">
                      <CategoryLimitsCard
                        categories={analytics.categoryBreakdown}
                        totalDebit={analytics.totalDebit}
                        onFilterCategory={(cat) => {
                          setCategoryFilter(cat);
                          setActiveTab("ledger");
                        }}
                      />
                    </div>
                  </div>

                  {/* Row 2: Daily Spending Chart (8 cols) + Spending Calendar (4 cols) */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                    <div className="lg:col-span-8">
                      <DailyChart
                        dailySummaries={analytics.dailySummaries}
                        selectedDateISO={selectedDateISO}
                        onSelectDate={handleSelectDateJump}
                        dailyBudget={dailyBudget}
                      />
                    </div>
                    <div className="lg:col-span-4">
                      <SpendingCalendarCard
                        dailySummaries={analytics.dailySummaries}
                        dateRangeStart={analytics.dateRangeStart}
                        dateRangeEnd={analytics.dateRangeEnd}
                        selectedDateISO={selectedDateISO}
                        onSelectDate={handleSelectDateJump}
                        onOpenHistory={() => setActiveTab("days")}
                      />
                    </div>
                  </div>

                  {/* Row 3: Net & Savings (4 cols) + Recent Entries (4 cols) + Payment Modes (4 cols) */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 items-stretch">
                    {/* Net Cashflow / Savings Card */}
                    <section className="lg:col-span-4 book-card p-6 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--inset)] text-[var(--ink)]">
                              <PiggyBank className="h-4 w-4" />
                            </span>
                            <h3 className="text-[17px] font-semibold text-[var(--ink)]">Net retained</h3>
                          </div>
                          <span
                            className={`text-[12px] font-medium text-right ${
                              analytics.netFlow >= 0 ? "text-[var(--pos)]" : "text-[var(--neg)]"
                            }`}
                          >
                            {analytics.totalCredit > 0
                              ? `${savingsRatePct}% of credits`
                              : `${analytics.debitCount} debits`}
                          </span>
                        </div>

                        <p
                          className={`mt-4 text-[34px] font-light leading-none tracking-tight tabular-nums ${
                            analytics.netFlow >= 0 ? "text-[var(--pos)]" : "text-[var(--neg)]"
                          }`}
                        >
                          {netParts.sign}₹{netParts.major}
                          <span className="text-[18px] opacity-65">{netParts.minor}</span>
                          <span className="block text-[13px] font-normal text-[var(--ink-3)] mt-1">
                            net across {analytics.activeDaysCount} active days
                          </span>
                        </p>
                      </div>

                      <div className="mt-6 pt-3 border-t border-[var(--line)] grid grid-cols-3 gap-2 text-[12px] tabular-nums">
                        <div>
                          <strong className="block text-[15px] font-medium text-[var(--ink)]">
                            {analytics.openingBalance !== null
                              ? formatCompactINR(analytics.openingBalance)
                              : "—"}
                          </strong>
                          <span className="text-[var(--ink-3)]">Opening</span>
                        </div>
                        <div>
                          <strong className="block text-[15px] font-medium text-[var(--neg)]">
                            -{formatCompactINR(analytics.avgActiveDaySpend)}
                          </strong>
                          <span className="text-[var(--ink-3)]">Avg / day</span>
                        </div>
                        <div className="text-right">
                          <strong className="block text-[15px] font-medium text-[var(--pos)]">
                            {analytics.highestCreditDay
                              ? formatCompactINR(analytics.highestCreditDay.creditTotal)
                              : "—"}
                          </strong>
                          <span className="text-[var(--ink-3)]">Peak credit</span>
                        </div>
                      </div>
                    </section>

                    {/* Recent Card */}
                    <section className="lg:col-span-4 book-card p-6 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-4">
                          <div className="flex items-center gap-2">
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--inset)] text-[var(--ink)]">
                              <Clock className="h-4 w-4" />
                            </span>
                            <h3 className="text-[17px] font-semibold text-[var(--ink)]">Recent</h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => mergeFileInputRef.current?.click()}
                            title="Merge another .txt statement"
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--inset)] text-[var(--ink)] hover:bg-[var(--accent-soft)] cursor-pointer"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="space-y-3">
                          {recentTransactions.map((txn) => (
                            <button
                              key={txn.id}
                              type="button"
                              onClick={() => setSelectedTxn(txn)}
                              className="w-full flex items-center justify-between gap-2.5 text-left hover:bg-[var(--inset)]/60 rounded-xl p-1 -mx-1 transition cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="text-[11px] text-[var(--ink-3)] w-11 shrink-0 tabular-nums">
                                  {txn.displayDate.slice(0, 5)}
                                </span>
                                <div
                                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--inset)] text-[10px] font-semibold text-[var(--ink)]"
                                  style={{ borderLeft: `3px solid ${getCategoryColor(txn.category)}` }}
                                >
                                  {getMerchantInitials(txn.merchant)}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-[13px] font-medium text-[var(--ink)] truncate">
                                    {txn.merchant}
                                  </p>
                                  <p className="text-[11px] text-[var(--ink-3)] truncate">{txn.category}</p>
                                </div>
                              </div>
                              <span
                                className={`text-[13px] font-medium tabular-nums shrink-0 ${
                                  txn.credit > 0 ? "text-[var(--pos)]" : "text-[var(--neg)]"
                                }`}
                              >
                                {txn.credit > 0
                                  ? `+${formatINR(txn.credit)}`
                                  : `-${formatINR(txn.debit)}`}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveTab("ledger")}
                        className="mt-4 w-full rounded-full bg-[var(--inset)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] py-2.5 text-[13px] font-medium text-[var(--ink)] transition cursor-pointer"
                      >
                        View all entries
                      </button>
                    </section>

                    {/* Payment Modes Card (Goals style) */}
                    <div className="md:col-span-2 lg:col-span-4">
                      <ChannelsCard
                        channels={analytics.channelBreakdown}
                        totalDebit={analytics.totalDebit}
                        onFilterChannel={(ch) => {
                          setChannelFilter(ch);
                          setActiveTab("ledger");
                        }}
                      />
                    </div>
                  </div>

                  {/* Row 4: Weekday Rhythm + Quick Export */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-7">
                      <WeekdayAndRecurringCard
                        weekdayStats={analytics.weekdayStats}
                        recurringMerchants={analytics.recurringMerchants}
                      />
                    </div>
                    <section className="lg:col-span-5 book-card p-6 flex flex-col justify-between space-y-4">
                      <div>
                        <h3 className="text-[17px] font-semibold text-[var(--ink)]">Export & limits</h3>
                        <p className="text-[13px] text-[var(--ink-3)] mt-0.5">
                          Download CSV reports or set your daily spend limit
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            downloadCsv(dailySummaryToCsv(analytics.dailySummaries), "day-wise-summary")
                          }
                          className="rounded-2xl bg-[var(--inset)] hover:bg-[var(--accent-soft)] p-3.5 text-left transition cursor-pointer"
                        >
                          <FileSpreadsheet className="h-4 w-4 text-[var(--accent)] mb-1.5" />
                          <span className="block text-[13px] font-medium text-[var(--ink)]">
                            Day-wise CSV
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadCsv(transactionsToCsv(filteredTransactions), "categorized-ledger")
                          }
                          className="rounded-2xl bg-[var(--inset)] hover:bg-[var(--accent-soft)] p-3.5 text-left transition cursor-pointer"
                        >
                          <Download className="h-4 w-4 text-[var(--accent)] mb-1.5" />
                          <span className="block text-[13px] font-medium text-[var(--ink)]">
                            Ledger CSV
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopySummaryText()}
                          className="rounded-2xl bg-[var(--inset)] hover:bg-[var(--accent-soft)] p-3.5 text-left transition cursor-pointer"
                        >
                          <Copy className="h-4 w-4 text-[var(--accent)] mb-1.5" />
                          <span className="block text-[13px] font-medium text-[var(--ink)]">
                            Copy recap
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="rounded-2xl bg-[var(--inset)] hover:bg-[var(--accent-soft)] p-3.5 text-left transition cursor-pointer"
                        >
                          <Printer className="h-4 w-4 text-[var(--accent)] mb-1.5" />
                          <span className="block text-[13px] font-medium text-[var(--ink)]">
                            Print / PDF
                          </span>
                        </button>
                      </div>
                    </section>
                  </div>
                </div>
              )}

              {/* ==================== HISTORY / DAYS TAB ==================== */}
              {statement && activeTab === "days" && (
                <DaySummaryTable
                  dailySummaries={analytics.dailySummaries}
                  selectedDateISO={selectedDateISO}
                  onSelectDate={setSelectedDateISO}
                  includeEmptyDays={includeEmptyDays}
                  onToggleEmptyDays={setIncludeEmptyDays}
                  dailyBudget={dailyBudget}
                  onSelectTransaction={setSelectedTxn}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                />
              )}

              {/* ==================== LEDGER TAB ==================== */}
              {statement && activeTab === "ledger" && (
                <AllTransactionsTable
                  transactions={filteredTransactions}
                  onSelectTransaction={setSelectedTxn}
                />
              )}

              {/* ==================== SETTINGS TAB ==================== */}
              {activeTab === "settings" && (
                <div className="space-y-5">
                  <h1 className="text-[32px] sm:text-[44px] font-light tracking-[-0.02em] text-[var(--ink)]">
                    Settings & Book
                  </h1>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Look (Light / Dark) */}
                    <section className="book-card p-6 space-y-3">
                      <h3 className="text-[17px] font-semibold text-[var(--ink)]">Look</h3>
                      <p className="text-[13px] text-[var(--ink-3)]">
                        Switch between calm daylight paper and low-glare forest dark
                      </p>
                      <div className="inline-grid grid-cols-2 rounded-full bg-[var(--inset)] p-1 text-[13px] font-medium w-full">
                        <button
                          type="button"
                          onClick={() => setTheme("light")}
                          className={`rounded-full py-2 transition cursor-pointer ${
                            theme === "light"
                              ? "bg-[var(--card)] text-[var(--ink)] shadow-xs"
                              : "text-[var(--ink-3)]"
                          }`}
                        >
                          Light
                        </button>
                        <button
                          type="button"
                          onClick={() => setTheme("dark")}
                          className={`rounded-full py-2 transition cursor-pointer ${
                            theme === "dark"
                              ? "bg-[var(--card)] text-[var(--ink)] shadow-xs"
                              : "text-[var(--ink-3)]"
                          }`}
                        >
                          Dark
                        </button>
                      </div>
                    </section>

                    {/* Daily Spend Limit */}
                    <section className="book-card p-6 space-y-3">
                      <h3 className="text-[17px] font-semibold text-[var(--ink)]">Daily spend plan</h3>
                      <p className="text-[13px] text-[var(--ink-3)]">
                        Highlights days on the spending chart that exceed your daily limit
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min="0"
                          step="100"
                          value={budgetDraft}
                          onChange={(e) => setBudgetDraft(e.target.value)}
                          placeholder={dailyBudget ? String(dailyBudget) : "e.g. 3000"}
                          className="flex-1 rounded-full bg-[var(--inset)] px-4 py-2 text-[14px] text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                        />
                        <button
                          type="button"
                          onClick={handleSaveBudget}
                          className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-press)] px-5 py-2 text-[13px] font-medium text-white cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </section>

                    {/* Date Range Filter */}
                    {statement && (
                      <section className="book-card p-6 space-y-3">
                        <h3 className="text-[17px] font-semibold text-[var(--ink)]">Date range</h3>
                        <p className="text-[13px] text-[var(--ink-3)]">
                          Filter transactions between specific dates
                        </p>
                        <div className="grid grid-cols-2 gap-2.5">
                          <input
                            type="date"
                            value={dateFrom}
                            onChange={(e) => setDateFrom(e.target.value)}
                            className="rounded-2xl bg-[var(--inset)] px-3 py-2 text-[13px] text-[var(--ink)]"
                          />
                          <input
                            type="date"
                            value={dateTo}
                            onChange={(e) => setDateTo(e.target.value)}
                            className="rounded-2xl bg-[var(--inset)] px-3 py-2 text-[13px] text-[var(--ink)]"
                          />
                        </div>
                      </section>
                    )}

                    {/* Parser Mapping & Diagnostics */}
                    {statement && (
                      <section className="book-card p-6 space-y-3">
                        <h3 className="text-[17px] font-semibold text-[var(--ink)]">
                          Parser mapping ({statement.metadata.detectedFormat})
                        </h3>
                        {statement.columnMapping && (
                          <div className="flex flex-wrap gap-1.5">
                            {Object.entries(statement.columnMapping).map(([key, colName]) => (
                              <span
                                key={key}
                                className="rounded-full bg-[var(--inset)] px-3 py-1 font-mono text-[11px] text-[var(--ink-2)]"
                              >
                                {key} → {colName}
                              </span>
                            ))}
                          </div>
                        )}
                        {statement.warnings.length > 0 && (
                          <p className="text-[12px] text-[var(--warm)]">
                            {statement.warnings.length} warning(s) recorded during parse.
                          </p>
                        )}
                      </section>
                    )}

                    {/* Saved Local Books */}
                    <section className="book-card p-6 space-y-3 md:col-span-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-[17px] font-semibold text-[var(--ink)]">
                            Local saved books ({savedStatements.length})
                          </h3>
                          <p className="text-[13px] text-[var(--ink-3)]">
                            Stored only in your browser localStorage for offline PWA access
                          </p>
                        </div>
                        {savedStatements.length > 0 && (
                          <button
                            type="button"
                            onClick={() => clearAllSavedStatements()}
                            className="rounded-full bg-[var(--neg-soft)] px-4 py-1.5 text-[12px] font-medium text-[var(--neg)] cursor-pointer"
                          >
                            Delete local data
                          </button>
                        )}
                      </div>
                      {savedStatements.length > 0 && (
                        <div className="divide-y divide-[var(--line)]">
                          {savedStatements.map((entry) => (
                            <div key={entry.id} className="flex items-center justify-between py-2.5">
                              <button
                                type="button"
                                onClick={() => handleOpenSaved(entry)}
                                className="text-left text-[14px] font-medium text-[var(--ink)] hover:text-[var(--accent)] cursor-pointer"
                              >
                                {entry.filename} ({entry.transactionCount} entries)
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteSavedStatement(entry.id)}
                                className="p-1.5 text-[var(--ink-3)] hover:text-[var(--neg)] cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            className="fixed top-5 right-5 z-50 rounded-full bg-[var(--accent-deep)] px-4 py-2 text-[13px] font-medium text-white shadow-lg flex items-center gap-2 no-print"
          >
            <Check className="h-3.5 w-3.5 text-[#5ad19c]" />
            <span>{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Floating Liquid-Glass Bottom Dock (matches mobile reference) */}
      {statement && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-4 inset-x-4 z-40 mx-auto max-w-sm book-glass rounded-full p-1.5 no-print"
        >
          <div className="grid grid-cols-4 gap-1 text-[11px] font-medium">
            {(
              [
                { id: "overview", label: "Overview", icon: LayoutGrid },
                { id: "days", label: "History", icon: History },
                { id: "ledger", label: "Ledger", icon: Home },
                { id: "settings", label: "Settings", icon: SlidersHorizontal },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 py-2 rounded-full transition cursor-pointer ${
                    active
                      ? "bg-[var(--card)] text-[var(--accent)] shadow-sm"
                      : "text-[var(--ink-2)]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Export & Share Modal */}
      <AnimatePresence>
        {showExportSheet && statement && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 no-print"
            onClick={() => setShowExportSheet(false)}
          >
            <motion.div
              initial={{ y: 28, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 20, opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="w-full sm:max-w-sm rounded-t-[26px] sm:rounded-[26px] bg-[var(--card)] p-6 space-y-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[18px] font-semibold text-[var(--ink)]">Export & Share</h3>
                <button
                  type="button"
                  onClick={() => setShowExportSheet(false)}
                  className="rounded-full p-1 text-[var(--ink-3)] hover:bg-[var(--inset)] cursor-pointer"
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
                  className="flex w-full items-center gap-3 rounded-2xl bg-[var(--inset)] px-4 py-3 text-left hover:bg-[var(--accent-soft)] transition cursor-pointer"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[var(--accent)]" />
                  <div>
                    <p className="text-[14px] font-medium text-[var(--ink)]">Day-wise summary CSV</p>
                    <p className="text-[12px] text-[var(--ink-3)]">Daily debit, credit, net & balance</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(transactionsToCsv(filteredTransactions), "categorized-ledger")
                  }
                  className="flex w-full items-center gap-3 rounded-2xl bg-[var(--inset)] px-4 py-3 text-left hover:bg-[var(--accent-soft)] transition cursor-pointer"
                >
                  <Download className="h-4 w-4 text-[var(--accent)]" />
                  <div>
                    <p className="text-[14px] font-medium text-[var(--ink)]">Categorized ledger CSV</p>
                    <p className="text-[12px] text-[var(--ink-3)]">
                      All {filteredTransactions.length} entries with categories
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopySummaryText()}
                  className="flex w-full items-center gap-3 rounded-2xl bg-[var(--inset)] px-4 py-3 text-left hover:bg-[var(--accent-soft)] transition cursor-pointer"
                >
                  <Copy className="h-4 w-4 text-[var(--accent)]" />
                  <div>
                    <p className="text-[14px] font-medium text-[var(--ink)]">Copy text recap</p>
                    <p className="text-[12px] text-[var(--ink-3)]">Ready for Notes or WhatsApp</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowExportSheet(false);
                    setTimeout(() => window.print(), 100);
                  }}
                  className="flex w-full items-center gap-3 rounded-2xl bg-[var(--inset)] px-4 py-3 text-left hover:bg-[var(--accent-soft)] transition cursor-pointer"
                >
                  <Printer className="h-4 w-4 text-[var(--accent)]" />
                  <div>
                    <p className="text-[14px] font-medium text-[var(--ink)]">Print / Save as PDF</p>
                    <p className="text-[12px] text-[var(--ink-3)]">Clean statement report</p>
                  </div>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Transaction Detail & Re-categorize Modal */}
      <AnimatePresence>
        {selectedTxn && (
          <TransactionDetailSheet
            transaction={selectedTxn}
            onClose={() => setSelectedTxn(null)}
            onUpdateCategory={handleUpdateCategory}
          />
        )}
      </AnimatePresence>

      {/* iOS Add-to-Home-Screen Guide */}
      <AnimatePresence>
        {pwa.showIosGuide && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
            onClick={() => pwa.setShowIosGuide(false)}
          >
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              className="w-full max-w-sm rounded-[26px] bg-[var(--card)] p-6 space-y-3 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[17px] font-semibold text-[var(--ink)]">Install on iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => pwa.setShowIosGuide(false)}
                  className="rounded-full p-1 text-[var(--ink-3)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-[13px] text-[var(--ink-2)] leading-relaxed">
                1. Tap the <Share className="inline h-3.5 w-3.5 text-[var(--accent)]" />{" "}
                <strong>Share</strong> icon in Safari.
              </p>
              <p className="text-[13px] text-[var(--ink-2)] leading-relaxed">
                2. Tap <strong>Add to Home Screen</strong> for an offline standalone app.
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
