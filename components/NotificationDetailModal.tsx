"use client";

import { useEffect, useState } from "react";
import { Check, CheckCheck, Copy, Filter, OctagonAlert, TriangleAlert, Info, X } from "lucide-react";
import type { AwsNotification } from "@/types/billing";
import { isCritical, isSevere } from "@/lib/notifications";

const SEVERITY_BADGE: Record<string, string> = {
  CRITICAL: "bg-rose-100 text-rose-800 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/30",
  WARNING: "bg-amber-100 text-amber-800 ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/30",
  INFO: "bg-sky-100 text-sky-800 ring-sky-600/20 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-400/30",
};

interface Props {
  notification: AwsNotification | null;
  isOpen: boolean;
  isRead: boolean;
  onClose: () => void;
  onFilterAccount: (accountId: string) => void;
  onMarkRead: (notificationId: string) => void;
}

function formatUtcTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toUTCString();
}

function formatFullLocalTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "medium",
      });
}

export default function NotificationDetailModal({
  notification,
  isOpen,
  isRead,
  onClose,
  onFilterAccount,
  onMarkRead,
}: Props) {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !notification) return null;

  const copyToClipboard = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField((curr) => (curr === field ? null : curr)), 1500);
    } catch {
      // clipboard access might be unavailable
    }
  };

  const severityUpper = (notification.Severity ?? "INFO").toUpperCase();
  const badgeCls = SEVERITY_BADGE[severityUpper] ?? SEVERITY_BADGE.INFO;
  const critical = isCritical(notification);
  const severe = isSevere(notification);
  const SeverityIcon = critical ? OctagonAlert : severe ? TriangleAlert : Info;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-notification-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Dialog */}
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-stone-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-stone-200 px-6 py-4 dark:border-slate-800">
          <div className="min-w-0 flex-1 pr-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${badgeCls}`}>
                <SeverityIcon className="size-3.5" aria-hidden />
                {severityUpper}
              </span>
              {notification.Service && (
                <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700 dark:bg-slate-800 dark:text-slate-300">
                  {notification.Service}
                </span>
              )}
              {notification.Source && (
                <span className="text-xs text-stone-500 dark:text-slate-400">
                  via {notification.Source}
                </span>
              )}
              {isRead ? (
                <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                  <Check className="size-3.5" aria-hidden /> Read
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800 dark:bg-sky-500/20 dark:text-sky-300">
                  Unread
                </span>
              )}
            </div>
            <h2
              id="modal-notification-title"
              className="mt-2 text-lg font-semibold tracking-tight text-stone-900 dark:text-stone-100"
            >
              {notification.Title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notification details"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 focus-visible:outline-2 focus-visible:outline-sky-600 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Metadata Grid */}
          <div className="grid grid-cols-1 gap-3 rounded-lg border border-stone-200 bg-stone-50/75 p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-800/50">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-slate-400">Account</p>
              <p className="mt-0.5 text-sm font-semibold text-stone-900 dark:text-stone-100">
                {notification.AccountName}
              </p>
              <div className="mt-0.5 flex items-center gap-1.5">
                <span className="font-mono text-xs tabular-nums text-stone-600 dark:text-slate-400">
                  {notification.AccountId}
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(notification.AccountId, "accountId")}
                  title="Copy Account ID"
                  className="inline-flex items-center rounded p-1 text-stone-400 hover:bg-stone-200 hover:text-stone-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                >
                  {copiedField === "accountId" ? (
                    <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                  <span className="sr-only">Copy Account ID</span>
                </button>
                {copiedField === "accountId" && (
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400">Copied</span>
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-slate-400">Notification ID</p>
              <div className="mt-1 flex items-center gap-1.5">
                <span className="truncate font-mono text-xs text-stone-600 dark:text-slate-400">
                  {notification.NotificationId}
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(notification.NotificationId, "notificationId")}
                  title="Copy Notification ID"
                  className="inline-flex items-center rounded p-1 text-stone-400 hover:bg-stone-200 hover:text-stone-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                >
                  {copiedField === "notificationId" ? (
                    <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                  <span className="sr-only">Copy Notification ID</span>
                </button>
                {copiedField === "notificationId" && (
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400">Copied</span>
                )}
              </div>
            </div>

            <div className="sm:col-span-2 border-t border-stone-200/80 pt-3 dark:border-slate-700/80">
              <p className="text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-slate-400">Event Time</p>
              <div className="mt-1 flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-4 text-xs text-stone-700 dark:text-slate-300">
                <span>
                  <strong className="font-medium text-stone-900 dark:text-stone-200">Local:</strong>{" "}
                  {formatFullLocalTime(notification.EventTime)}
                </span>
                <span className="text-stone-400 dark:text-slate-500 hidden sm:inline">|</span>
                <span>
                  <strong className="font-medium text-stone-900 dark:text-stone-200">UTC:</strong>{" "}
                  {formatUtcTime(notification.EventTime)}
                </span>
              </div>
            </div>
          </div>

          {/* Complete Untruncated Message */}
          <div>
            <div className="flex items-center justify-between pb-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-slate-300">
                Message Content
              </h3>
              <button
                type="button"
                onClick={() => copyToClipboard(notification.Message, "message")}
                className="inline-flex items-center gap-1 text-xs text-sky-700 hover:underline dark:text-sky-400"
              >
                {copiedField === "message" ? (
                  <>
                    <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" /> Copied message
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" /> Copy message
                  </>
                )}
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto rounded-lg border border-stone-200 bg-stone-50 p-4 font-mono text-sm leading-relaxed text-stone-800 shadow-inner whitespace-pre-wrap break-words dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
              {notification.Message}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-stone-50/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-900/80">
          <button
            type="button"
            onClick={() => {
              if (!isRead) onMarkRead(notification.NotificationId);
            }}
            disabled={isRead}
            className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-sky-600 ${
              isRead
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 opacity-80 cursor-default dark:border-emerald-800/40 dark:bg-emerald-950/20 dark:text-emerald-300"
                : "border-stone-300 bg-white text-stone-800 hover:bg-stone-100 hover:text-stone-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            {isRead ? (
              <>
                <Check className="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden /> Marked as Read
              </>
            ) : (
              <>
                <CheckCheck className="size-4" aria-hidden /> Mark as Read
              </>
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => onFilterAccount(notification.AccountId)}
              className="inline-flex items-center gap-2 rounded-md bg-sky-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-sky-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950"
            >
              <Filter className="size-4" aria-hidden /> Filter Table by Account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
