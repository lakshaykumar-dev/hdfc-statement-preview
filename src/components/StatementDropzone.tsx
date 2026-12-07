"use client";

import React, { useRef, useState } from "react";
import {
  FileText,
  Lock,
  Sparkles,
  UploadCloud,
  ClipboardPaste,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { SAMPLE_STATEMENTS, type SampleStatementPreset } from "@/lib/sampleStatements";

interface StatementDropzoneProps {
  onLoadText: (rawText: string, filename: string) => void;
  error: string | null;
}

export function StatementDropzone({ onLoadText, error }: StatementDropzoneProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const [showGuide, setShowGuide] = useState(false);

  const handleFile = async (file: File) => {
    const text = await file.text();
    onLoadText(text, file.name);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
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
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:py-14">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-800 mb-4">
          <Lock className="h-3.5 w-3.5" />
          100% Local Browser Processing — Your Statement Never Leaves Your Device
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
          HDFC Bank Statement Preview
        </h1>
        <p className="mt-3 text-base text-slate-600 max-w-2xl mx-auto">
          Open the <code className="rounded bg-slate-200/70 px-1.5 py-0.5 text-sm font-mono text-slate-800">.txt</code>{" "}
          statement downloaded from HDFC NetBanking or the Mobile Banking app to get an instant{" "}
          <span className="font-semibold text-slate-800">day-wise summary of spent, credit, debit</span>, and running
          balances.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
          <div>
            <p className="font-semibold">Unable to parse statement file</p>
            <p className="mt-0.5 text-rose-700">{error}</p>
          </div>
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center transition-all ${
          isDragging
            ? "border-blue-600 bg-blue-50/70 shadow-sm"
            : "border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50/50 shadow-xs"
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

        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0f294d] text-white shadow-sm">
          <UploadCloud className="h-7 w-7" />
        </div>

        <h2 className="text-lg font-semibold text-slate-900">
          Drop your HDFC <span className="font-mono">.txt</span> statement here
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">
          Supports comma-delimited, tab-delimited, pipe-delimited, and fixed-width HDFC text exports
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0f294d] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#173b6e] cursor-pointer"
          >
            <FileText className="h-4 w-4" />
            Choose .txt File
          </button>

          <button
            type="button"
            onClick={() => setShowPasteBox((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer"
          >
            <ClipboardPaste className="h-4 w-4" />
            {showPasteBox ? "Hide Paste Box" : "Paste Raw Text"}
          </button>
        </div>

        {showPasteBox && (
          <div className="mt-6 text-left border-t border-slate-200 pt-5">
            <label htmlFor="raw-statement-textarea" className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
              Paste HDFC statement contents
            </label>
            <textarea
              id="raw-statement-textarea"
              rows={6}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Date,Narration,Value Dat,Debit Amount,Credit Amount,Chq/Ref Number,Closing Balance&#10;01/11/26,UPI-SWIGGY-...,01/11/26,450.00,0.00,123456,50000.00"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={handleParsePaste}
                disabled={!pastedText.trim()}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer"
              >
                Preview Statement
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Quick-load sample presets */}
      <div className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          Try with a realistic sample HDFC statement
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SAMPLE_STATEMENTS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleLoadSample(preset)}
              className="flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-left transition hover:border-blue-300 hover:bg-blue-50/40 cursor-pointer"
            >
              <span className="text-sm font-semibold text-slate-900">{preset.label}</span>
              <span className="mt-1 text-xs text-slate-600">{preset.description}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Download instructions */}
      <div className="mt-4 rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="flex w-full items-center justify-between px-5 py-3.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <span>How to download your .txt statement from HDFC Bank</span>
          {showGuide ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
        </button>
        {showGuide && (
          <div className="border-t border-slate-100 px-5 py-4 text-sm text-slate-600 space-y-2 bg-slate-50/50">
            <p>
              <span className="font-semibold text-slate-800">1.</span> Log in to{" "}
              <span className="font-medium">HDFC NetBanking</span> or the HDFC Bank Mobile App and go to{" "}
              <span className="font-medium">Accounts → Enquire → A/c Statement</span>.
            </p>
            <p>
              <span className="font-semibold text-slate-800">2.</span> Choose your Savings/Current account and select
              the date range you want to inspect.
            </p>
            <p>
              <span className="font-semibold text-slate-800">3.</span> Under format, select{" "}
              <span className="font-medium">Delimited (.txt)</span> or <span className="font-medium">Text</span>,
              download the file, and open it right here.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
