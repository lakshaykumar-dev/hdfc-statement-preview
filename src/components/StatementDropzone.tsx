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
    <div className="mx-auto w-full max-w-2xl px-2 sm:px-4 pt-4 pb-12 sm:py-10 space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3.5 py-1 text-[12px] font-medium text-[var(--accent)]">
            <Lock className="h-3.5 w-3.5" />
            100% private · parsed locally in browser
          </span>
          {canInstall && onInstallClick && (
            <button
              type="button"
              onClick={onInstallClick}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[var(--accent-press)] transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Install app
            </button>
          )}
        </div>

        <h1 className="text-[36px] sm:text-[50px] font-light tracking-[-0.025em] leading-[1.08] text-[var(--ink)]">
          Entire HDFC statement, day by day.
        </h1>

        <p className="text-[15px] sm:text-[16px] text-[var(--ink-3)] leading-relaxed max-w-xl">
          Open the <span className="font-mono text-[13px] text-[var(--ink)]">.txt</span> export from HDFC NetBanking
          to see daily spent, credit, debit, spending calendar heatmaps, and closing balances.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[20px] bg-[var(--neg-soft)] px-4 py-3.5 text-[13px] text-[var(--neg)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Could not read that file</p>
            <p className="mt-0.5 opacity-90">{error}</p>
          </div>
        </div>
      )}

      {/* Main Book Card */}
      <div className="book-card p-5 sm:p-6 space-y-4">
        <div className="inline-grid grid-cols-2 rounded-full bg-[var(--inset)] p-1 text-[13px] font-medium w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setInputMode("file")}
            className={`rounded-full px-5 py-2 transition cursor-pointer ${
              inputMode === "file"
                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                : "text-[var(--ink-3)] hover:text-[var(--ink)]"
            }`}
          >
            Open .txt file
          </button>
          <button
            type="button"
            onClick={() => setInputMode("paste")}
            className={`rounded-full px-5 py-2 transition cursor-pointer ${
              inputMode === "paste"
                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                : "text-[var(--ink-3)] hover:text-[var(--ink)]"
            }`}
          >
            Paste text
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
            className={`rounded-[20px] border border-dashed px-5 py-9 sm:py-11 text-center transition cursor-pointer ${
              isDragging
                ? "border-[var(--accent)] bg-[var(--accent-soft)]/50"
                : "border-[var(--line)] bg-[var(--inset)]/60 hover:bg-[var(--inset)]"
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
            <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-[14px] bg-[var(--accent)] text-white">
              <Upload className="h-5 w-5" />
            </div>
            <p className="text-[16px] font-medium text-[var(--ink)]">
              Drop your HDFC <span className="font-mono">.txt</span> file here
            </p>
            <p className="mt-1 text-[13px] text-[var(--ink-3)]">
              Supports fixed-width, comma, tab & pipe-delimited exports
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-press)] px-5 py-2.5 text-[13px] font-medium text-white transition">
              <FileText className="h-3.5 w-3.5" />
              Browse files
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
              className="w-full rounded-[18px] bg-[var(--inset)] p-4 font-mono text-[12px] text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            <button
              type="button"
              onClick={handleParsePaste}
              disabled={!pastedText.trim()}
              className="w-full rounded-full bg-[var(--accent)] hover:bg-[var(--accent-press)] py-3 text-[14px] font-medium text-white disabled:opacity-40 cursor-pointer"
            >
              Analyze statement
            </button>
          </div>
        )}
      </div>

      {/* Saved On This Device (Opt-in) */}
      {savedStatements.length > 0 && onOpenSaved && (
        <div className="book-card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--line)]">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--ink-3)]">
              <History className="h-3.5 w-3.5" />
              Saved on this device ({savedStatements.length})
            </span>
            {onClearAllSaved && (
              <button
                type="button"
                onClick={onClearAllSaved}
                className="text-[12px] font-medium text-[var(--neg)] hover:underline cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>
          <div className="divide-y divide-[var(--line)]">
            {savedStatements.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-2 px-5 py-3">
                <button
                  type="button"
                  onClick={() => onOpenSaved(entry)}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <p className="text-[14px] font-medium text-[var(--ink)] truncate">{entry.filename}</p>
                  <p className="text-[12px] text-[var(--ink-3)]">
                    {entry.transactionCount} entries · Saved {entry.savedAt.slice(0, 10)}
                  </p>
                </button>
                {onDeleteSaved && (
                  <button
                    type="button"
                    onClick={() => onDeleteSaved(entry.id)}
                    aria-label={`Delete ${entry.filename}`}
                    className="rounded-full p-1.5 text-[var(--ink-3)] hover:bg-[var(--neg-soft)] hover:text-[var(--neg)] cursor-pointer"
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
      <div className="space-y-2.5">
        <p className="px-1 text-[13px] text-[var(--ink-3)]">Try a sample book</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {SAMPLE_STATEMENTS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleLoadSample(preset)}
              className="book-card book-card-hover p-4 text-left flex items-start justify-between gap-3 cursor-pointer"
            >
              <div className="min-w-0 space-y-1">
                <p className="text-[15px] font-medium text-[var(--ink)]">{preset.label}</p>
                <p className="text-[12px] text-[var(--ink-3)] leading-relaxed">{preset.description}</p>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--inset)] text-[var(--ink)]">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Collapsible How-to Guide */}
      <div className="book-card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowHowTo((v) => !v)}
          className="flex w-full items-center justify-between px-5 py-3.5 text-left text-[13px] font-medium text-[var(--ink-2)] cursor-pointer"
        >
          <span>How to download .txt from HDFC NetBanking</span>
          <ChevronRight
            className={`h-4 w-4 text-[var(--ink-3)] transition-transform ${showHowTo ? "rotate-90" : ""}`}
          />
        </button>
        {showHowTo && (
          <div className="border-t border-[var(--line)] px-5 py-3.5 text-[13px] text-[var(--ink-3)] space-y-1.5 leading-relaxed">
            <p>1. Open HDFC NetBanking → Accounts → Enquire → A/c Statement.</p>
            <p>2. Pick your account and date range.</p>
            <p>3. Choose format: Text or Delimited (.txt), download, and open here.</p>
          </div>
        )}
      </div>
    </div>
  );
}
