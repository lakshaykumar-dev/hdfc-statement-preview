"use client";

import React, { useState } from "react";
import { Check, Copy, Tag, X } from "lucide-react";
import type { ParsedTransaction, TransactionCategory } from "@/lib/types";
import { formatINR } from "@/lib/statementAnalytics";
import { getAvatarClasses, getMerchantInitials } from "@/lib/merchantAvatar";

const ALL_CATEGORIES: TransactionCategory[] = [
  "Food & Dining",
  "Shopping",
  "Bills & Utilities",
  "Travel & Fuel",
  "ATM & Cash",
  "Salary & Income",
  "Investments & EMI",
  "Bank & Interest",
  "UPI & Transfers",
  "Other",
];

interface TransactionDetailSheetProps {
  transaction: ParsedTransaction | null;
  onClose: () => void;
  onUpdateCategory: (txnId: string, category: TransactionCategory, applyToMerchant: boolean) => void;
}

export function TransactionDetailSheet({
  transaction,
  onClose,
  onUpdateCategory,
}: TransactionDetailSheetProps) {
  const [copiedKey, setCopiedKey] = useState<"ref" | "narr" | null>(null);
  const [applyAllMerchant, setApplyAllMerchant] = useState(true);

  if (!transaction) return null;

  const handleCopy = async (text: string, key: "ref" | "narr") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Transaction details"
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 pb-7 sm:p-6 space-y-4 shadow-2xl max-h-[88vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-slate-200 sm:hidden" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-sm font-bold ${getAvatarClasses(
                transaction.type
              )}`}
            >
              {getMerchantInitials(transaction.merchant)}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 truncate">{transaction.merchant}</h3>
              <p className="text-xs text-slate-500">
                {transaction.displayDate} · {transaction.channel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction details"
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Amount Hero */}
        <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200/70 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {transaction.credit > 0 ? "Credited" : "Debited (Spent)"}
            </p>
            <p
              className={`text-2xl font-bold tabular-nums mt-0.5 ${
                transaction.credit > 0 ? "text-emerald-600" : "text-rose-600"
              }`}
            >
              {transaction.credit > 0
                ? `+${formatINR(transaction.credit)}`
                : `-${formatINR(transaction.debit)}`}
            </p>
          </div>
          <div className="text-right tabular-nums">
            <p className="text-[11px] text-slate-400">Closing Balance</p>
            <p className="text-sm font-semibold text-slate-800 mt-0.5">
              {transaction.closingBalance !== null ? formatINR(transaction.closingBalance) : "—"}
            </p>
          </div>
        </div>

        {/* Metadata Grid */}
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl bg-slate-50/80 px-3 py-2.5 ring-1 ring-slate-200/60">
            <span className="text-slate-400 block text-[11px]">Value Date</span>
            <span className="font-semibold text-slate-800 tabular-nums">{transaction.valueDate}</span>
          </div>
          <div className="rounded-xl bg-slate-50/80 px-3 py-2.5 ring-1 ring-slate-200/60 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-slate-400 block text-[11px]">Chq / Ref No</span>
              <span className="font-mono font-semibold text-slate-800 truncate block">
                {transaction.refNo || "—"}
              </span>
            </div>
            {transaction.refNo && (
              <button
                type="button"
                onClick={() => void handleCopy(transaction.refNo, "ref")}
                className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-700 cursor-pointer"
                title="Copy reference number"
              >
                {copiedKey === "ref" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Raw Narration */}
        <div className="rounded-xl bg-slate-50/80 p-3 ring-1 ring-slate-200/60 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Bank Narration
            </span>
            <button
              type="button"
              onClick={() => void handleCopy(transaction.narration, "narr")}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              {copiedKey === "narr" ? (
                <>
                  <Check className="h-3 w-3 text-emerald-600" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" /> Copy
                </>
              )}
            </button>
          </div>
          <p className="font-mono text-xs text-slate-700 break-all leading-relaxed">
            {transaction.narration}
          </p>
        </div>

        {/* Live Category Override */}
        <div className="space-y-2 pt-1 border-t border-slate-100">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Tag className="h-3.5 w-3.5 text-slate-400" />
              Category
            </span>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
              <input
                type="checkbox"
                checked={applyAllMerchant}
                onChange={(e) => setApplyAllMerchant(e.target.checked)}
                className="rounded border-slate-300 text-[#0b192c]"
              />
              Apply to all &ldquo;{transaction.merchant}&rdquo;
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {ALL_CATEGORIES.map((cat) => {
              const active = transaction.category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onUpdateCategory(transaction.id, cat, applyAllMerchant)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    active
                      ? "bg-[#0b192c] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
