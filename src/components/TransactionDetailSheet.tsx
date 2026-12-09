"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { Check, Copy, X } from "lucide-react";
import type { ParsedTransaction, TransactionCategory } from "@/lib/types";
import { formatINR } from "@/lib/statementAnalytics";
import { getMerchantInitials } from "@/lib/merchantAvatar";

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
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Transaction details"
        initial={{ y: 36, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 24, opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="w-full sm:max-w-[440px] rounded-t-[26px] sm:rounded-[26px] bg-[var(--card)] p-6 space-y-4 shadow-2xl max-h-[88vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--inset-2)] sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--tile)] text-white text-xs font-semibold">
              {getMerchantInitials(transaction.merchant)}
            </div>
            <div className="min-w-0">
              <h3 className="text-[19px] font-medium text-[var(--ink)] truncate">
                {transaction.merchant}
              </h3>
              <p className="text-[13px] text-[var(--ink-3)]">
                {transaction.displayDate} · {transaction.channel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction details"
            className="rounded-full p-1.5 text-[var(--ink-3)] hover:bg-[var(--inset)] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Amount Box (matches Fix entry field style) */}
        <div className="rounded-[18px] bg-[var(--inset)] p-4 flex items-center justify-between">
          <div>
            <span className="text-[12px] text-[var(--ink-3)] block">
              {transaction.credit > 0 ? "Received (Credit)" : "Spent (Debit)"}
            </span>
            <span
              className={`text-[26px] font-light tabular-nums ${
                transaction.credit > 0 ? "text-[var(--pos)]" : "text-[var(--ink)]"
              }`}
            >
              {transaction.credit > 0
                ? `+${formatINR(transaction.credit)}`
                : `-${formatINR(transaction.debit)}`}
            </span>
          </div>
          <div className="text-right tabular-nums">
            <span className="text-[12px] text-[var(--ink-3)] block">Closing Bal</span>
            <span className="text-[15px] font-medium text-[var(--ink)]">
              {transaction.closingBalance !== null ? formatINR(transaction.closingBalance) : "—"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-[13px]">
          <div className="rounded-[16px] bg-[var(--inset)] px-3.5 py-2.5">
            <span className="text-[11px] text-[var(--ink-3)] block">Value date</span>
            <span className="font-medium text-[var(--ink)] tabular-nums">{transaction.valueDate}</span>
          </div>
          <div className="rounded-[16px] bg-[var(--inset)] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[11px] text-[var(--ink-3)] block">Ref / Chq no</span>
              <span className="font-mono text-[12px] text-[var(--ink)] truncate block">
                {transaction.refNo || "—"}
              </span>
            </div>
            {transaction.refNo && (
              <button
                type="button"
                onClick={() => void handleCopy(transaction.refNo, "ref")}
                className="shrink-0 rounded-full p-1 text-[var(--ink-3)] hover:bg-[var(--card)] cursor-pointer"
                title="Copy reference number"
              >
                {copiedKey === "ref" ? (
                  <Check className="h-3.5 w-3.5 text-[var(--pos)]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>
        </div>

        <div className="rounded-[16px] bg-[var(--inset)] p-3.5 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--ink-3)]">Narration</span>
            <button
              type="button"
              onClick={() => void handleCopy(transaction.narration, "narr")}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer"
            >
              {copiedKey === "narr" ? (
                <>
                  <Check className="h-3 w-3 text-[var(--pos)]" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" /> Copy
                </>
              )}
            </button>
          </div>
          <p className="font-mono text-[12px] text-[var(--ink-2)] break-all leading-relaxed">
            {transaction.narration}
          </p>
        </div>

        {/* Category Pill Chips */}
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-[var(--ink-2)]">Category</span>
            <label className="inline-flex items-center gap-1.5 text-[12px] text-[var(--ink-3)] cursor-pointer">
              <input
                type="checkbox"
                checked={applyAllMerchant}
                onChange={(e) => setApplyAllMerchant(e.target.checked)}
                className="accent-[var(--accent)]"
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
                  className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition cursor-pointer ${
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]/30"
                      : "bg-[var(--inset)] text-[var(--ink-2)] hover:bg-[var(--inset-2)]"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-full bg-[var(--accent)] hover:bg-[var(--accent-press)] py-3 text-[14px] font-medium text-white transition cursor-pointer"
        >
          Done
        </button>
      </motion.div>
    </motion.div>
  );
}
