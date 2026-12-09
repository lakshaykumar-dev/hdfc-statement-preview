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
import { AnimatedContent } from "./reactbits/AnimatedContent";
import { BlurText } from "./reactbits/BlurText";
import { ClickSpark } from "./reactbits/ClickSpark";
import { ShinyText } from "./reactbits/ShinyText";
import { SpotlightCard } from "./reactbits/SpotlightCard";
import { Squares } from "./reactbits/Squares";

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
    <div className="relative isolate overflow-hidden">
      {/* Subtle React Bits Squares Background */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] -z-10"
        style={{
          maskImage: "radial-gradient(ellipse 80% 70% at 50% 25%, black 20%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(ellipse 80% 70% at 50% 25%, black 20%, transparent 100%)",
        }}
      >
        <Squares squareSize={40} />
      </div>

      <div className="mx-auto w-full max-w-2xl px-4 pt-7 pb-14 sm:py-14 space-y-6">
        {/* Editorial Hero */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/90 bg-white/90 px-3 py-1 text-[11px] font-semibold tracking-wide uppercase backdrop-blur-xs">
              <Lock className="h-3 w-3 text-emerald-600" />
              <ShinyText text="On-device · Zero upload · Offline PWA" />
            </span>
            {canInstall && onInstallClick && (
              <button
                type="button"
                onClick={onInstallClick}
                className="inline-flex items-center gap-1 rounded-full bg-zinc-950 px-3 py-1 text-[11px] font-semibold text-white hover:bg-zinc-800 transition cursor-pointer"
              >
                <Download className="h-3 w-3" />
                Install App
              </button>
            )}
          </div>

          <h1 className="text-[28px] sm:text-4xl font-bold tracking-[-0.03em] text-zinc-950 leading-[1.12]">
            <BlurText text="Your HDFC statement, distilled day by day." delay={38} />
          </h1>

          <p className="text-sm sm:text-[15px] text-zinc-600 leading-relaxed max-w-xl">
            Drop the <span className="font-mono text-[13px] font-medium text-zinc-900">.txt</span> export from HDFC
            NetBanking to inspect daily spent, credit, debit, payment modes, and running balances.
          </p>
        </div>

        {error && (
          <AnimatedContent distance={10} duration={0.28}>
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl bg-rose-50 px-4 py-3.5 text-xs sm:text-sm text-rose-900 border border-rose-200/80"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <div>
                <p className="font-semibold">Could not read that file</p>
                <p className="mt-0.5 text-rose-700">{error}</p>
              </div>
            </div>
          </AnimatedContent>
        )}

        {/* Main Studio Upload Card */}
        <AnimatedContent delay={0.08} distance={14}>
          <SpotlightCard
            spotlightColor="rgba(24, 24, 27, 0.05)"
            className="rounded-3xl bg-white p-4 sm:p-6 border border-zinc-200/90 shadow-[0_14px_40px_-16px_rgba(9,9,11,0.12)] space-y-4"
          >
            <div className="grid grid-cols-2 rounded-xl bg-zinc-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setInputMode("file")}
                className={`rounded-lg py-2 transition cursor-pointer ${
                  inputMode === "file" ? "bg-white text-zinc-950 shadow-xs" : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                Open .txt File
              </button>
              <button
                type="button"
                onClick={() => setInputMode("paste")}
                className={`rounded-lg py-2 transition cursor-pointer ${
                  inputMode === "paste" ? "bg-white text-zinc-950 shadow-xs" : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                Paste Text
              </button>
            </div>

            {inputMode === "file" ? (
              <ClickSpark sparkColor="#18181b" sparkRadius={22} sparkCount={8}>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`group rounded-2xl border border-dashed px-5 py-9 sm:py-11 text-center transition cursor-pointer ${
                    isDragging
                      ? "border-zinc-950 bg-zinc-100/80"
                      : "border-zinc-300 bg-zinc-50/70 active:bg-zinc-100 sm:hover:border-zinc-400 sm:hover:bg-zinc-50"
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
                  <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-950 text-white shadow-sm transition-transform group-hover:scale-105">
                    <Upload className="h-5 w-5" />
                  </div>
                  <p className="text-sm sm:text-base font-semibold text-zinc-950">
                    Tap to select HDFC <span className="font-mono">.txt</span> file
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Fixed-width, comma, tab & pipe-delimited exports supported
                  </p>
                  <span className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white">
                    <FileText className="h-3.5 w-3.5" />
                    Browse Files
                  </span>
                </div>
              </ClickSpark>
            ) : (
              <div className="space-y-3">
                <textarea
                  id="raw-statement-textarea"
                  rows={7}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder="Paste your HDFC statement rows here..."
                  className="w-full rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5 font-mono text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-zinc-400 focus:bg-white focus:outline-none"
                />
                <ClickSpark sparkColor="#ffffff" sparkRadius={20}>
                  <button
                    type="button"
                    onClick={handleParsePaste}
                    disabled={!pastedText.trim()}
                    className="w-full rounded-xl bg-zinc-950 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
                  >
                    Analyze Statement
                  </button>
                </ClickSpark>
              </div>
            )}
          </SpotlightCard>
        </AnimatedContent>

        {/* Saved On This Device (Opt-in) */}
        {savedStatements.length > 0 && onOpenSaved && (
          <AnimatedContent delay={0.12} distance={12}>
            <div className="rounded-2xl bg-white border border-zinc-200/80 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-zinc-100">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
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
              <div className="divide-y divide-zinc-100">
                {savedStatements.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-2 px-4 py-3">
                    <button
                      type="button"
                      onClick={() => onOpenSaved(entry)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="text-sm font-semibold text-zinc-900 truncate">{entry.filename}</p>
                      <p className="text-[11px] text-zinc-500">
                        {entry.transactionCount} transactions · Saved {entry.savedAt.slice(0, 10)}
                      </p>
                    </button>
                    {onDeleteSaved && (
                      <button
                        type="button"
                        onClick={() => onDeleteSaved(entry.id)}
                        aria-label={`Delete ${entry.filename}`}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </AnimatedContent>
        )}

        {/* Sample Statements */}
        <AnimatedContent delay={0.16} distance={12}>
          <div className="space-y-2">
            <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Try a Sample Statement
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SAMPLE_STATEMENTS.map((preset) => (
                <SpotlightCard
                  key={preset.id}
                  spotlightColor="rgba(24, 24, 27, 0.06)"
                  className="rounded-2xl bg-white border border-zinc-200/85 hover:border-zinc-300 transition"
                >
                  <button
                    type="button"
                    onClick={() => handleLoadSample(preset)}
                    className="flex w-full items-start justify-between gap-3 p-4 text-left cursor-pointer"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-zinc-950">{preset.label}</p>
                      <p className="text-xs text-zinc-500 leading-relaxed">{preset.description}</p>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-400 mt-0.5" />
                  </button>
                </SpotlightCard>
              ))}
            </div>
          </div>
        </AnimatedContent>

        {/* Collapsible How-to Guide */}
        <div className="rounded-2xl bg-white border border-zinc-200/80 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowHowTo((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-zinc-600 cursor-pointer"
          >
            <span>How to download .txt from HDFC NetBanking</span>
            <ChevronRight
              className={`h-4 w-4 text-zinc-400 transition-transform ${showHowTo ? "rotate-90" : ""}`}
            />
          </button>
          {showHowTo && (
            <div className="border-t border-zinc-100 px-4 py-3 text-xs text-zinc-600 space-y-1.5 leading-relaxed">
              <p>1. Open HDFC NetBanking → Accounts → Enquire → A/c Statement.</p>
              <p>2. Pick your account and date range.</p>
              <p>3. Choose format: Text or Delimited (.txt), download, and open here.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
