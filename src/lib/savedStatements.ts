import type { ParsedStatement } from "./types";

export interface SavedStatementEntry {
  id: string;
  filename: string;
  savedAt: string;
  transactionCount: number;
  statement: ParsedStatement;
}

const STORAGE_KEY = "hdfc_preview_saved_statements_v1";
const BUDGET_KEY = "hdfc_preview_daily_budget_v1";
const STORAGE_EVENT = "hdfc-preview-storage-change";
const EMPTY_SAVED: SavedStatementEntry[] = [];

let cachedRawSaved: string | null = null;
let cachedParsedSaved: SavedStatementEntry[] = EMPTY_SAVED;

function emitChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(STORAGE_EVENT));
  }
}

export function subscribeLocalPrefs(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(STORAGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(STORAGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function getSavedStatementsSnapshot(): SavedStatementEntry[] {
  if (typeof window === "undefined") return EMPTY_SAVED;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRawSaved) return cachedParsedSaved;
    cachedRawSaved = raw;
    if (!raw) {
      cachedParsedSaved = EMPTY_SAVED;
      return cachedParsedSaved;
    }
    const parsed = JSON.parse(raw);
    cachedParsedSaved = Array.isArray(parsed) ? parsed : EMPTY_SAVED;
    return cachedParsedSaved;
  } catch {
    return EMPTY_SAVED;
  }
}

export function getSavedStatementsServerSnapshot(): SavedStatementEntry[] {
  return EMPTY_SAVED;
}

export function loadSavedStatements(): SavedStatementEntry[] {
  return getSavedStatementsSnapshot();
}

export function saveStatementLocally(
  filename: string,
  statement: ParsedStatement
): SavedStatementEntry[] {
  const existing = loadSavedStatements();
  const id = `${filename}-${statement.transactions.length}-${statement.transactions[0]?.dateISO ?? ""}`;
  const entry: SavedStatementEntry = {
    id,
    filename,
    savedAt: new Date().toISOString(),
    transactionCount: statement.transactions.length,
    statement,
  };
  const next = [entry, ...existing.filter((e) => e.id !== id)].slice(0, 6);
  try {
    const raw = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, raw);
    cachedRawSaved = raw;
    cachedParsedSaved = next;
    emitChange();
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function deleteSavedStatement(id: string): SavedStatementEntry[] {
  const next = loadSavedStatements().filter((e) => e.id !== id);
  try {
    const raw = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, raw);
    cachedRawSaved = raw;
    cachedParsedSaved = next;
    emitChange();
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function clearAllSavedStatements(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    cachedRawSaved = null;
    cachedParsedSaved = EMPTY_SAVED;
    emitChange();
  } catch {
    // Ignore storage errors
  }
}

export function loadDailyBudget(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BUDGET_KEY);
    if (!raw) return null;
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

export function saveDailyBudget(amount: number | null): void {
  if (typeof window === "undefined") return;
  try {
    if (amount === null || amount <= 0) {
      window.localStorage.removeItem(BUDGET_KEY);
    } else {
      window.localStorage.setItem(BUDGET_KEY, String(amount));
    }
    emitChange();
  } catch {
    // Ignore storage errors
  }
}
