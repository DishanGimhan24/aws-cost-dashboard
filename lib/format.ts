import type { BillingRecord } from "@/types/billing";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const formatUsd = (value: number): string => usd.format(value);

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

export function recordsToCsv(records: BillingRecord[]): string {
  const header = ["Account Name", "Account ID", "Billing Month", "Cost (USD)", "Payment Status"];
  const rows = records.map((r) =>
    [r.AccountName, r.AccountId, r.Month, parseCost(r).toFixed(2), r.PaymentStatus]
      .map(csvCell)
      .join(","),
  );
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
