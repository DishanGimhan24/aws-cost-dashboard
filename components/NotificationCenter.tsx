"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, BellOff, Check, CheckCheck, Eye, Filter } from "lucide-react";
import type { AwsNotification } from "@/types/billing";
import { formatEventTime, isCritical, isSevere, sortNewest } from "@/lib/notifications";

type Tab = "all" | "severe" | "unread";
const TABS: { value: Tab; label: string }[] = [
  { value: "all", label: "All" },
  { value: "severe", label: "Critical / Warning" },
  { value: "unread", label: "Unread" },
];

const SEVERITY_BADGE: Record<string, string> = {
  CRITICAL: "bg-rose-100 text-rose-800 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/30",
  WARNING: "bg-amber-100 text-amber-800 ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/30",
  INFO: "bg-sky-100 text-sky-800 ring-sky-600/20 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-400/30",
};

interface Props {
  notifications: AwsNotification[];
  readIds: Set<string>;
  onMarkRead: (notificationId: string) => void;
  onMarkAllRead: (notificationIds: string[]) => void;
  onSelectAccount: (accountId: string) => void;
  onOpenDetail: (notification: AwsNotification) => void;
}

export default function NotificationCenter({
  notifications,
  readIds,
  onMarkRead,
  onMarkAllRead,
  onSelectAccount,
  onOpenDetail,
}: Props) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("all");
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const sorted = useMemo(() => sortNewest(notifications), [notifications]);
  const unread = useMemo(() => sorted.filter((n) => !readIds.has(n.NotificationId)), [sorted, readIds]);
  const shown = useMemo(() => {
    if (tab === "severe") return sorted.filter(isSevere);
    if (tab === "unread") return unread;
    return sorted;
  }, [tab, sorted, unread]);

  const badgeTone = unread.some(isCritical)
    ? "bg-rose-600"
    : unread.some(isSevere)
      ? "bg-amber-500"
      : "bg-sky-600";

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Notifications, ${unread.length} unread`}
        className="relative inline-flex items-center rounded-md border border-stone-300 bg-white p-2 transition hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
      >
        <Bell className="size-4" aria-hidden />
        {unread.length > 0 && (
          <span className={`absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full px-1 text-[11px] font-semibold leading-5 text-white ${badgeTone}`}>
            {unread.length > 99 ? "99+" : unread.length}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 z-30 mt-2 w-[min(28rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-stone-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3 dark:border-slate-800">
            <h2 className="text-sm font-semibold">Notifications</h2>
            <button
              type="button"
              disabled={unread.length === 0}
              onClick={() => onMarkAllRead(notifications.map((n) => n.NotificationId))}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-700 hover:underline disabled:cursor-not-allowed disabled:opacity-40 dark:text-sky-400"
            >
              <CheckCheck className="size-4" aria-hidden /> Mark all as read
            </button>
          </div>

          <div role="group" aria-label="Filter notifications" className="flex gap-1 border-b border-stone-200 px-3 py-2 dark:border-slate-800">
            {TABS.map((t) => (
              <button
                key={t.value}
                type="button"
                aria-pressed={tab === t.value}
                onClick={() => setTab(t.value)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                  tab === t.value
                    ? "bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950"
                    : "text-stone-600 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {shown.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-stone-500 dark:text-slate-400">
              <BellOff className="size-6" aria-hidden />
              {notifications.length === 0 ? "No notifications from AWS." : "Nothing matches this filter."}
            </div>
          ) : (
            <ul className="max-h-96 divide-y divide-stone-100 overflow-y-auto dark:divide-slate-800">
              {shown.map((n) => {
                const isRead = readIds.has(n.NotificationId);
                const badge = SEVERITY_BADGE[(n.Severity ?? "").toUpperCase()] ?? SEVERITY_BADGE.INFO;
                return (
                  <li
                    key={n.NotificationId}
                    className={`transition hover:bg-stone-50/80 dark:hover:bg-slate-800/40 ${isRead ? "opacity-75" : ""}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onOpenDetail(n);
                        setOpen(false);
                      }}
                      className="block w-full px-4 pb-1 pt-3 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-sky-600"
                    >
                      <span className="flex items-center gap-2">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${badge}`}>
                          {(n.Severity ?? "INFO").toUpperCase()}
                        </span>
                        {!isRead && <span className="size-2 rounded-full bg-sky-500" aria-label="Unread" />}
                        <span className="ml-auto text-xs text-stone-500 dark:text-slate-400">{formatEventTime(n.EventTime)}</span>
                      </span>
                      <span className="mt-1.5 block text-sm font-medium">
                        {n.AccountName} <span className="font-normal tabular-nums text-stone-500 dark:text-slate-400">({n.AccountId})</span>
                      </span>
                      <span className="mt-0.5 block text-sm font-semibold">{n.Title}</span>
                      <span className="mt-0.5 block line-clamp-2 break-words text-sm text-stone-600 dark:text-slate-400">
                        {n.Message}
                      </span>
                    </button>
                    <div className="flex items-center justify-between px-4 pb-3 pt-1">
                      <div>
                        {isRead ? (
                          <span className="inline-flex items-center gap-1 text-xs text-stone-500 dark:text-slate-400">
                            <Check className="size-3.5" aria-hidden /> Read
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onMarkRead(n.NotificationId);
                            }}
                            className="text-xs font-medium text-sky-700 hover:underline dark:text-sky-400"
                          >
                            Mark as read
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            onOpenDetail(n);
                            setOpen(false);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline dark:text-sky-400"
                        >
                          <Eye className="size-3.5" aria-hidden /> View details
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectAccount(n.AccountId);
                            setOpen(false);
                          }}
                          className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-stone-800 dark:text-slate-400 dark:hover:text-slate-200"
                        >
                          <Filter className="size-3" aria-hidden /> Filter account
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
