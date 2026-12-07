"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  ChevronRight,
  Download,
  FileText,
  History,
  Lock,
  Trash2,
  Upload,
} from "lucide-react";
import { SAMPLE_STATEMENTS, type SampleStatementPreset } from "@/lib/sampleStatements";
import type { SavedStatementEntry } from "@/lib/savedStatements";

interface StatementDropzoneProps {
  onLoadText: (rawText: string, filename: string) => void;
  error: string | null;
  canInstall?: boolean;
  onInstallClick?: () => void;
  savedStatements?: SavedStatementEntry[];
  onOpenSaved?: (entry: SavedStatementEntry) => void;
  onDeleteSaved?: (id: string) => void;
  onClearAllSaved?: () => void;
}

export function StatementDropzone({
  onLoadText,
  error,
  canInstall,
  onInstallClick,
  savedStatements = [],
  onOpenSaved,
  onDeleteSaved,
  onClearAllSaved,
}: StatementDropzoneProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [inputMode, setInputMode] = useState<"file" | "paste">("file");
  const [pastedText, setPastedText] = useState("");
  const [showHowTo, setShowHowTo] = useState(false);

  const handleFile = async (file: File) => {
    const text = await file.text();
    onLoadText(text, file.name);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
    e.target.value = "";
  };

  const handleLoadSample = (preset: SampleStatementPreset) => {
    onLoadText(preset.content, preset.filename);
  };

  const handleParsePaste = () => {
    if (!pastedText.trim()) return;
    onLoadText(pastedText, "pasted-hdfc-statement.txt");
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-5 pb-12 sm:py-12 space-y-5">
      {/* Compact Hero */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <Lock className="h-3.5 w-3.5" />
            On-device processing · Works offline
          </span>
          {canInstall && onInstallClick && (
            <button
              type="button"
              onClick={onInstallClick}
              className="inline-flex items-center gap-1 rounded-full bg-[#0b192c] px-3 py-1 text-[11px] font-semibold text-white cursor-pointer"
            >
              <Download className="h-3 w-3" />
              Install App
            </button>
          )}
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Day-wise HDFC Statement Summary
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Open the <span className="font-mono font-medium text-slate-800">.txt</span> statement from HDFC NetBanking to
          see daily spent, credit, debit, payment modes, and running balances.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl bg-rose-50 px-4 py-3.5 text-xs sm:text-sm text-rose-800 ring-1 ring-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
          <div>
            <p className="font-semibold">Could not read that file</p>
            <p className="mt-0.5 text-rose-700">{error}</p>
          </div>
        </div>
      )}

      {/* Main Action Card */}
      <div className="rounded-3xl bg-white p-4 sm:p-6 ring-1 ring-slate-900/5 shadow-sm space-y-4">
        <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setInputMode("file")}
            className={`rounded-lg py-2 transition cursor-pointer ${
              inputMode === "file" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Open .txt File
          </button>
          <button
            type="button"
            onClick={() => setInputMode("paste")}
            className={`rounded-lg py-2 transition cursor-pointer ${
              inputMode === "paste" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Paste Text
          </button>
        </div>

        {inputMode === "file" ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`group rounded-2xl border border-dashed px-5 py-8 sm:py-10 text-center transition cursor-pointer ${
              isDragging
                ? "border-blue-600 bg-blue-50/70"
                : "border-slate-300 bg-slate-50/60 active:bg-slate-100 sm:hover:border-slate-400 sm:hover:bg-slate-50"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.csv,.tsv,text/plain,text/csv"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Upload HDFC bank statement text file"
            />
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0b192c] text-white">
              <Upload className="h-5 w-5" />
            </div>
            <p className="text-sm sm:text-base font-semibold text-slate-900">
              Tap to select HDFC <span className="font-mono">.txt</span> file
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Supports fixed-width, comma, tab & pipe-delimited exports
            </p>
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#0b192c] px-4 py-2.5 text-xs font-semibold text-white">
              <FileText className="h-3.5 w-3.5" />
              Browse Files
            </span>
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              id="raw-statement-textarea"
              rows={7}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Paste your HDFC statement rows here..."
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={handleParsePaste}
              disabled={!pastedText.trim()}
              className="w-full rounded-xl bg-[#0b192c] py-3 text-sm font-semibold text-white disabled:opacity-40 cursor-pointer"
            >
              Analyze Statement
            </button>
          </div>
        )}
      </div>

      {/* Saved On This Device (Opt-in) */}
      {savedStatements.length > 0 && onOpenSaved && (
        <div className="rounded-2xl bg-white ring-1 ring-slate-900/5 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <History className="h-3.5 w-3.5" />
              Saved On Device ({savedStatements.length})
            </span>
            {onClearAllSaved && (
              <button
                type="button"
                onClick={onClearAllSaved}
                className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
              >
                Clear All
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {savedStatements.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-2 px-4 py-3">
                <button
                  type="button"
                  onClick={() => onOpenSaved(entry)}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <p className="text-sm font-semibold text-slate-900 truncate">{entry.filename}</p>
                  <p className="text-[11px] text-slate-500">
                    {entry.transactionCount} transactions · Saved {entry.savedAt.slice(0, 10)}
                  </p>
                </button>
                {onDeleteSaved && (
                  <button
                    type="button"
                    onClick={() => onDeleteSaved(entry.id)}
                    aria-label={`Delete ${entry.filename}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sample Statements */}
      <div className="rounded-2xl bg-white ring-1 ring-slate-900/5 overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Try a Sample Statement
        </div>
        <div className="divide-y divide-slate-100">
          {SAMPLE_STATEMENTS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleLoadSample(preset)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition active:bg-slate-50 sm:hover:bg-slate-50 cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">{preset.label}</p>
                <p className="text-xs text-slate-500 truncate">{preset.description}</p>
              </div>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>
          ))}
        </div>
      </div>

      {/* Collapsible How-to Guide */}
      <div className="rounded-2xl bg-white ring-1 ring-slate-900/5 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowHowTo((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-slate-600 cursor-pointer"
        >
          <span>How to download .txt from HDFC NetBanking</span>
          <ChevronRight
            className={`h-4 w-4 text-slate-400 transition-transform ${showHowTo ? "rotate-90" : ""}`}
          />
        </button>
        {showHowTo && (
          <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-600 space-y-1.5 leading-relaxed">
            <p>1. Open HDFC NetBanking → Accounts → Enquire → A/c Statement.</p>
            <p>2. Pick your account and date range.</p>
            <p>3. Choose format: Text or Delimited (.txt), download, and open here.</p>
          </div>
        )}
      </div>
    </div>
  );
}
