import type { TransactionType } from "./types";

export function getMerchantInitials(merchant: string): string {
  const words = merchant
    .replace(/[^A-Za-z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "TX";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function getAvatarClasses(type: TransactionType): string {
  return type === "credit"
    ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
    : "bg-zinc-100 text-zinc-700 border border-zinc-200/80";
}
