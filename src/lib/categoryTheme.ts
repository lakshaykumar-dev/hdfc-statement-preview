import type { TransactionCategory } from "./types";

export type CategoryColorGroup = "bills" | "food" | "travel" | "shopping" | "other";

export const CATEGORY_GROUP_META: Record<
  CategoryColorGroup,
  { label: string; color: string }
> = {
  bills: { label: "Bills & Transfers", color: "#0a7a55" },
  food: { label: "Food & Dining", color: "#2a78d6" },
  travel: { label: "Travel & Fuel", color: "#c43d7e" },
  shopping: { label: "Shopping", color: "#8a5fe0" },
  other: { label: "Other & Cash", color: "#86918c" },
};

export function getCategoryGroup(category: TransactionCategory): CategoryColorGroup {
  switch (category) {
    case "Bills & Utilities":
    case "Investments & EMI":
    case "UPI & Transfers":
    case "Salary & Income":
      return "bills";
    case "Food & Dining":
      return "food";
    case "Travel & Fuel":
      return "travel";
    case "Shopping":
      return "shopping";
    default:
      return "other";
  }
}

export function getCategoryColor(category: TransactionCategory): string {
  return CATEGORY_GROUP_META[getCategoryGroup(category)].color;
}

export function splitINRParts(amount: number): {
  sign: string;
  major: string;
  minor: string;
} {
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);
  const [major, minor = "00"] = formatted.split(".");
  return {
    sign: amount < 0 ? "-" : "",
    major,
    minor: `.${minor}`,
  };
}
