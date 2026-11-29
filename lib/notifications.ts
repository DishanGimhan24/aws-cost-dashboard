import type { AwsNotification } from "@/types/billing";

const ALERT_RE = /PAST[_ ]DUE|RESTRICTED/i;

export const isCritical = (n: AwsNotification): boolean => (n.Severity ?? "").toUpperCase() === "CRITICAL";

export const isSevere = (n: AwsNotification): boolean =>
  ["CRITICAL", "WARNING"].includes((n.Severity ?? "").toUpperCase());

/** Severe by level, or by wording (past due / restricted). */
export const isAlert = (n: AwsNotification): boolean =>
  isSevere(n) || ALERT_RE.test(`${n.Title ?? ""} ${n.Message ?? ""}`);

export function eventTimestamp(n: AwsNotification): number {
  const t = Date.parse(n.EventTime);
  return Number.isNaN(t) ? 0 : t;
}

export const sortNewest = (list: AwsNotification[]): AwsNotification[] =>
  [...list].sort((a, b) => eventTimestamp(b) - eventTimestamp(a));

/** Critical first, then newest. */
export const sortByUrgency = (list: AwsNotification[]): AwsNotification[] =>
  [...list].sort(
    (a, b) => Number(isCritical(b)) - Number(isCritical(a)) || eventTimestamp(b) - eventTimestamp(a),
  );

export function formatEventTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}
