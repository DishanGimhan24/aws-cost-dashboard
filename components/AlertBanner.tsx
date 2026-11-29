"use client";

import { Eye, Filter, OctagonAlert, TriangleAlert, X } from "lucide-react";
import type { AwsNotification } from "@/types/billing";
import { formatEventTime, isCritical } from "@/lib/notifications";

interface Props {
  alert: AwsNotification;
  /** Other unread alerts waiting behind this one. */
  moreCount: number;
  onViewAccount: (accountId: string) => void;
  onOpenDetail: (alert: AwsNotification) => void;
  onDismiss: (notificationId: string) => void;
}

export default function AlertBanner({
  alert,
  moreCount,
  onViewAccount,
  onOpenDetail,
  onDismiss,
}: Props) {
  const critical = isCritical(alert);
  const Icon = critical ? OctagonAlert : TriangleAlert;
  const tone = critical
    ? "border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-100"
    : "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100";
  const iconTone = critical ? "text-rose-600 dark:text-rose-400" : "text-amber-600 dark:text-amber-400";

  return (
    <div role="alert" className={`mb-6 flex items-start gap-3 rounded-lg border p-4 ${tone}`}>
      <Icon className={`mt-0.5 size-5 shrink-0 ${iconTone}`} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">
          {alert.AccountName}{" "}
          <span className="font-normal tabular-nums opacity-80">({alert.AccountId})</span>
        </p>
        <p className="mt-0.5 text-sm font-medium">{alert.Title}</p>
        <p className="mt-0.5 line-clamp-3 break-words text-sm opacity-90">{alert.Message}</p>
        <p className="mt-1 text-xs opacity-70">
          {formatEventTime(alert.EventTime)}
          {moreCount > 0 && ` · ${moreCount} more unread alert${moreCount === 1 ? "" : "s"}`}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenDetail(alert)}
            className="inline-flex items-center gap-1.5 rounded-md border border-current/30 bg-white/60 px-2.5 py-1.5 text-sm font-medium hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:bg-black/20 dark:hover:bg-black/40"
          >
            <Eye className="size-4" aria-hidden /> View Details
          </button>
          <button
            type="button"
            onClick={() => onViewAccount(alert.AccountId)}
            className="inline-flex items-center gap-1.5 rounded-md border border-current/20 bg-transparent px-2.5 py-1.5 text-sm font-medium hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:hover:bg-white/10"
          >
            <Filter className="size-4" aria-hidden /> Filter by Account
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(alert.NotificationId)}
        aria-label="Dismiss alert"
        className="rounded p-1 opacity-70 hover:bg-black/10 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-sky-600 dark:hover:bg-white/10"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
