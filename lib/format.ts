import type { BillingRecord } from "@/types/billing";

export type Currency = "USD" | "LKR";

const formatters: Record<Currency, Intl.NumberFormat> = {
  USD: new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  LKR: new Intl.NumberFormat("en-US", { style: "currency", currency: "LKR", minimumFractionDigits: 2, maximumFractionDigits: 2 }),
};

/** Formats a value that is already in the given currency (no conversion). */
export const formatCurrency = (value: number, currency: Currency): string => formatters[currency].format(value);

export const formatUsd = (value: number): string => formatCurrency(value, "USD");

export function parseCost(record: BillingRecord): number {
  const value = parseFloat(record.CostUSD);
  return Number.isFinite(value) ? value : 0;
}

export function formatMonth(month: string, style: "long" | "short" = "long"): string {
  const [year, m] = month.split("-").map(Number);
  if (!year || !m) return month;
  return new Date(Date.UTC(year, m - 1, 1)).toLocaleDateString("en-US", {
    month: "short",
    year: style === "long" ? "numeric" : "2-digit",
    timeZone: "UTC",
  });
}

const csvCell = (value: string | number): string => {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Pass `lkrRate` (LKR per 1 USD) to add a converted LKR column. */
export function recordsToCsv(records: BillingRecord[], lkrRate: number | null = null): string {
  const header = ["Account Name", "Account ID", "Billing Month", "Cost (USD)"];
  if (lkrRate) header.push("Cost (LKR)", "Rate (LKR per USD)");
  header.push("Payment Status");
  const rows = records.map((r) => {
    const cost = parseCost(r);
    const cells: (string | number)[] = [r.AccountName, r.AccountId, r.Month, cost.toFixed(2)];
    if (lkrRate) cells.push((cost * lkrRate).toFixed(2), lkrRate.toFixed(4));
    cells.push(r.PaymentStatus);
    return cells.map(csvCell).join(",");
  });
  return "\uFEFF" + [header.join(","), ...rows].join("\r\n");
}

export function downloadCsv(filename: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}