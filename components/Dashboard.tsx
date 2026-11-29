"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  CircleCheck,
  Clock,
  Copy,
  Download,
  Inbox,
  LogOut,
  RefreshCw,
  Search,
  TriangleAlert,
  Wallet,
  Building2,
  X,
} from "lucide-react";
import type { AwsNotification, BillingRecord, CostApiResponse, PaymentStatus } from "@/types/billing";
import { downloadCsv, formatCurrency, formatMonth, parseCost, recordsToCsv, type Currency } from "@/lib/format";
import { isAlert, sortByUrgency } from "@/lib/notifications";
import { useReadNotifications } from "@/lib/useReadNotifications";
import AlertBanner from "./AlertBanner";
import NotificationCenter from "./NotificationCenter";
import NotificationDetailModal from "./NotificationDetailModal";
import type { MonthlySpend } from "./SpendChart";

const SpendChart = dynamic(() => import("./SpendChart"), {
  ssr: false,
  loading: () => <div className="h-64 motion-safe:animate-pulse rounded bg-stone-100 dark:bg-slate-800" />,
});

const ALL = "ALL";
type StatusFilter = typeof ALL | PaymentStatus;
const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: ALL, label: "All" },
  { value: "UNPAID", label: "Unpaid" },
  { value: "PAID", label: "Paid" },
  { value: "FAILED", label: "Failed" },
];

const BADGE: Record<PaymentStatus, string> = {
  PAID: "bg-emerald-100 text-emerald-800 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/30",
  UNPAID: "bg-amber-100 text-amber-800 ring-amber-600/20 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/30",
  FAILED: "bg-rose-100 text-rose-800 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/30",
};

const controlCls =
  "rounded-md border border-stone-300 bg-white text-sm outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/30 dark:border-slate-700 dark:bg-slate-900";
const buttonCls =
  "inline-flex items-center gap-2 rounded-md border border-stone-300 bg-white px-3 py-2 text-sm font-medium transition hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800";

interface Settled {
  key: string;
  error?: string;
  at: number;
}

interface ExchangeRate {
  rate: number;
  updatedAt: string;
  source: string;
}

export default function Dashboard() {
  const router = useRouter();
  const [month, setMonth] = useState<string>(ALL);
  const [status, setStatus] = useState<StatusFilter>(ALL);
  const [query, setQuery] = useState("");
  const [sortDir, setSortDir] = useState<"asc" | "desc" | null>(null);
  const [nonce, setNonce] = useState(0);
  const [data, setData] = useState<CostApiResponse | null>(null);
  const [months, setMonths] = useState<string[]>([]);
  const [settled, setSettled] = useState<Settled | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [currency, setCurrency] = useState<Currency>("USD");
  const [exchange, setExchange] = useState<ExchangeRate | null>(null);
  const [rateError, setRateError] = useState(false);
  const [notifications, setNotifications] = useState<AwsNotification[]>([]);
  const [activeNotification, setActiveNotification] = useState<AwsNotification | null>(null);
  const [accountFilter, setAccountFilter] = useState<string | null>(null);
  const { readIdList, markRead, markAllRead } = useReadNotifications();
  const readIds = useMemo(() => new Set(readIdList), [readIdList]);

  const key = `${month}|${status}|${nonce}`;
  const loading = settled?.key !== key;
  const error = settled?.key === key ? settled.error : undefined;

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (month !== ALL) params.set("month", month);
    if (status !== ALL) params.set("status", status);

    (async () => {
      try {
        const res = await fetch(`/api/costs?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const body = (await res.json().catch(() => null)) as (CostApiResponse & { error?: string }) | null;
        if (!res.ok || !body) throw new Error(body?.error ?? `Request failed (${res.status}).`);

        setData(body);
        if (Array.isArray(body.aws_notifications)) setNotifications(body.aws_notifications);
        setMonths((prev) => {
          const merged = new Set(prev);
          body.records.forEach((r) => merged.add(r.Month));
          return Array.from(merged).sort().reverse();
        });
        setSettled({ key, at: Date.now() });
      } catch (e) {
        if (controller.signal.aborted) return;
        setSettled({
          key,
          at: Date.now(),
          error: e instanceof Error ? e.message : "Something went wrong while loading billing data.",
        });
      }
    })();

    return () => controller.abort();
  }, [key, month, status, router]);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch("/api/rate", { cache: "no-store", signal: controller.signal });
        const body = (await res.json().catch(() => null)) as (ExchangeRate & { error?: string }) | null;
        if (!res.ok || !body?.rate) throw new Error(body?.error ?? "Rate unavailable");
        setExchange(body);
        setRateError(false);
      } catch {
        if (!controller.signal.aborted) setRateError(true);
      }
    })();
    return () => controller.abort();
  }, [nonce]);

  const active: Currency = currency === "LKR" && exchange ? "LKR" : "USD";
  const factor = active === "LKR" && exchange ? exchange.rate : 1;
  const fmt = (usdValue: number) => formatCurrency(usdValue * factor, active);

  const visible = useMemo<BillingRecord[]>(() => {
    const q = query.trim().toLowerCase();
    const rows = (data?.records ?? []).filter(
      (r) =>
        (!accountFilter || r.AccountId === accountFilter) &&
        (!q || r.AccountName.toLowerCase().includes(q) || r.AccountId.includes(q)),
    );
    return rows.sort((a, b) => {
      if (sortDir) return (parseCost(a) - parseCost(b)) * (sortDir === "asc" ? 1 : -1);
      return b.Month.localeCompare(a.Month) || a.AccountName.localeCompare(b.AccountName);
    });
  }, [data, query, sortDir, accountFilter]);

  const summary = useMemo(() => {
    if (data && !query.trim() && !accountFilter) return data.summary;
    const sum = (s?: PaymentStatus) =>
      visible.filter((r) => !s || r.PaymentStatus === s).reduce((t, r) => t + parseCost(r), 0);
    const total = sum();
    const paid = sum("PAID");
    return { total_usd: total, paid_usd: paid, unpaid_usd: total - paid };
  }, [data, query, accountFilter, visible]);

  const accountCount = useMemo(() => new Set(visible.map((r) => r.AccountId)).size, [visible]);

  const chartData = useMemo<MonthlySpend[]>(() => {
    const byMonth = new Map<string, MonthlySpend>();
    for (const r of visible) {
      const row = byMonth.get(r.Month) ?? { month: r.Month, paid: 0, unpaid: 0, failed: 0 };
      const cost = parseCost(r);
      if (r.PaymentStatus === "PAID") row.paid += cost;
      else if (r.PaymentStatus === "FAILED") row.failed += cost;
      else row.unpaid += cost;
      byMonth.set(r.Month, row);
    }
    return Array.from(byMonth.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((r) => ({ ...r, paid: +(r.paid * factor).toFixed(2), unpaid: +(r.unpaid * factor).toFixed(2), failed: +(r.failed * factor).toFixed(2) }));
  }, [visible, factor]);

  const alerts = useMemo(
    () => sortByUrgency(notifications.filter((n) => !readIds.has(n.NotificationId) && isAlert(n))),
    [notifications, readIds],
  );

  function selectAccount(accountId: string) {
    setAccountFilter(accountId);
    setQuery("");
  }

  async function copyId(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1500);
    } catch {
      /* clipboard unavailable (e.g. insecure context) */
    }
  }

  function exportCsv() {
    const name = `aws-billing-${month === ALL ? "all-months" : month}-${status.toLowerCase()}.csv`;
    downloadCsv(name, recordsToCsv(visible, active === "LKR" ? factor : null));
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const SortIcon = sortDir === "asc" ? ArrowUp : sortDir === "desc" ? ArrowDown : ArrowUpDown;
  const showSkeleton = loading && !data;
  const showChart = month === ALL && chartData.length > 0;

  const kpis = [
    { label: "Total spend", value: fmt(summary.total_usd), icon: Wallet, tone: "text-sky-600 dark:text-sky-400" },
    { label: "Paid", value: fmt(summary.paid_usd), icon: CircleCheck, tone: "text-emerald-600 dark:text-emerald-400" },
    {
      label: "Unpaid / pending",
      value: fmt(summary.unpaid_usd),
      icon: Clock,
      tone: summary.unpaid_usd > 0 ? "text-amber-600 dark:text-amber-400" : "text-stone-400 dark:text-slate-500",
    },
    { label: "Tracked accounts", value: String(accountCount), icon: Building2, tone: "text-stone-500 dark:text-slate-400" },
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">AWS billing monitor</h1>
          <p className="text-sm text-stone-500 dark:text-slate-400">
            Monthly cost and payment status for every client account.
            {settled && !loading && (
              <> Updated {new Date(settled.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.</>
            )}
          </p>
        </div>
        <button type="button" onClick={logout} className={buttonCls}>
          <LogOut className="size-4" aria-hidden /> Sign out
        </button>
      </header>

      {alerts.length > 0 && (
        <AlertBanner
          alert={alerts[0]}
          moreCount={alerts.length - 1}
          onViewAccount={selectAccount}
          onOpenDetail={setActiveNotification}
          onDismiss={markRead}
        />
      )}

      {/* KPI strip */}
      <section
        aria-label="Summary"
        className="mb-6 grid grid-cols-2 divide-stone-200 overflow-hidden rounded-lg border border-stone-200 bg-white lg:grid-cols-4 lg:divide-x dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900"
      >
        {kpis.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="p-4 sm:p-5">
            <div className="flex items-center gap-2 text-sm text-stone-500 dark:text-slate-400">
              <Icon className={`size-4 ${tone}`} aria-hidden /> {label}
            </div>
            {showSkeleton ? (
              <div className="mt-2 h-8 w-28 rounded bg-stone-200 motion-safe:animate-pulse dark:bg-slate-800" />
            ) : (
              <p className={`mt-1 text-2xl font-semibold tabular-nums sm:text-3xl ${tone}`}>{value}</p>
            )}
          </div>
        ))}
      </section>

      {/* Filters */}
      <section aria-label="Filters" className="mb-4 flex flex-wrap items-center gap-3">
        <select
          aria-label="Billing month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className={`${controlCls} px-3 py-2`}
        >
          <option value={ALL}>All months</option>
          {months.map((m) => (
            <option key={m} value={m}>
              {formatMonth(m)}
            </option>
          ))}
        </select>

        <div role="group" aria-label="Payment status" className="inline-flex rounded-md border border-stone-300 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
          {STATUS_TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={status === t.value}
              onClick={() => setStatus(t.value)}
              className={`rounded px-3 py-1.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-sky-600 ${
                status === t.value
                  ? "bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950"
                  : "text-stone-600 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div role="group" aria-label="Currency" className="inline-flex rounded-md border border-stone-300 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
          {(["USD", "LKR"] as const).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={currency === c}
              onClick={() => setCurrency(c)}
              className={`rounded px-3 py-1.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-sky-600 ${
                currency === c
                  ? "bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950"
                  : "text-stone-600 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="relative min-w-56 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" aria-hidden />
          <input
            type="search"
            aria-label="Search accounts"
            placeholder="Search by name or account ID"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={`${controlCls} w-full py-2 pl-9 pr-3`}
          />
        </div>

        <div className="ml-auto flex gap-2">
          <NotificationCenter
            notifications={notifications}
            readIds={readIds}
            onMarkRead={markRead}
            onMarkAllRead={markAllRead}
            onSelectAccount={selectAccount}
            onOpenDetail={setActiveNotification}
          />
          <button type="button" onClick={() => setNonce((n) => n + 1)} disabled={loading} className={buttonCls}>
            <RefreshCw className={`size-4 ${loading ? "motion-safe:animate-spin" : ""}`} aria-hidden /> Refresh
          </button>
          <button type="button" onClick={exportCsv} disabled={visible.length === 0} className={buttonCls}>
            <Download className="size-4" aria-hidden /> Export CSV
          </button>
        </div>
      </section>

      {accountFilter && (
        <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-stone-600 dark:text-slate-300">
          Showing account
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 py-0.5 pl-2.5 pr-1 font-medium tabular-nums text-sky-800 dark:bg-sky-500/15 dark:text-sky-300">
            {accountFilter}
            <button
              type="button"
              onClick={() => setAccountFilter(null)}
              aria-label="Clear account filter"
              className="rounded-full p-0.5 hover:bg-sky-200 dark:hover:bg-sky-500/30"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </span>
        </p>
      )}

      {currency === "LKR" && (
        <p role="status" className="mb-4 text-sm text-stone-500 dark:text-slate-400">
          {exchange
            ? `Converted at 1 USD = ${exchange.rate.toFixed(2)} LKR (live rate from ${exchange.source}, updated ${new Date(exchange.updatedAt).toLocaleString()}).`
            : rateError
              ? "Exchange rate unavailable, so amounts are shown in USD. Press Refresh to try again."
              : "Loading exchange rate…"}
        </p>
      )}

      {error && (
        <div role="alert" className="mb-4 flex items-start gap-3 rounded-lg border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div className="flex-1">
            <p className="font-medium">Billing data could not be loaded</p>
            <p className="mt-0.5">{error}</p>
          </div>
          <button type="button" onClick={() => setNonce((n) => n + 1)} className="font-medium underline underline-offset-2">
            Try again
          </button>
        </div>
      )}

      {showChart && (
        <section aria-label="Monthly spend" className="mb-6 rounded-lg border border-stone-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-medium">Monthly spend by payment status</h2>
          <SpendChart data={chartData} currency={active} />
        </section>
      )}

      {/* Table */}
      <section
        aria-label="Billing records"
        aria-busy={loading}
        className="overflow-hidden rounded-lg border border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-stone-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Account name</th>
                <th scope="col" className="px-4 py-3 font-medium">Account ID</th>
                <th scope="col" className="px-4 py-3 font-medium">Billing month</th>
                <th scope="col" className="px-4 py-3 text-right font-medium" aria-sort={sortDir === "asc" ? "ascending" : sortDir === "desc" ? "descending" : "none"}>
                  <button
                    type="button"
                    onClick={() => setSortDir((d) => (d === "desc" ? "asc" : "desc"))}
                    className="inline-flex items-center gap-1.5 font-medium hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-sky-600 dark:hover:text-white"
                  >
                    Cost ({active}) <SortIcon className="size-3.5" aria-hidden />
                  </button>
                </th>
                <th scope="col" className="px-4 py-3 font-medium">Payment status</th>
              </tr>
            </thead>
            <tbody className={`divide-y divide-stone-100 dark:divide-slate-800 ${loading && data ? "opacity-60" : ""}`}>
              {showSkeleton &&
                Array.from({ length: 6 }, (_, i) => (
                  <tr key={i}>
                    {[40, 32, 24, 20, 20].map((w, j) => (
                      <td key={j} className="px-4 py-3.5">
                        <div className={`h-4 rounded bg-stone-200 motion-safe:animate-pulse dark:bg-slate-800 ${j === 3 ? "ml-auto" : ""}`} style={{ width: `${w * 4}px` }} />
                      </td>
                    ))}
                  </tr>
                ))}

              {!showSkeleton &&
                visible.map((r) => (
                  <tr key={`${r.AccountId}-${r.Month}`} className="hover:bg-stone-50 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3 font-medium">{r.AccountName}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 tabular-nums text-stone-600 dark:text-slate-300">
                        {r.AccountId}
                        <button
                          type="button"
                          onClick={() => copyId(r.AccountId)}
                          aria-label={`Copy account ID ${r.AccountId}`}
                          className="rounded p-1 text-stone-400 transition hover:bg-stone-200 hover:text-stone-700 focus-visible:outline-2 focus-visible:outline-sky-600 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                        >
                          {copiedId === r.AccountId ? (
                            <Check className="size-3.5 text-emerald-600" aria-hidden />
                          ) : (
                            <Copy className="size-3.5" aria-hidden />
                          )}
                        </button>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-stone-600 dark:text-slate-300">{formatMonth(r.Month)}</td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">{fmt(parseCost(r))}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${BADGE[r.PaymentStatus] ?? BADGE.UNPAID}`}>
                        {r.PaymentStatus}
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {!showSkeleton && visible.length === 0 && !error && (
          <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
            <Inbox className="size-8 text-stone-300 dark:text-slate-600" aria-hidden />
            <p className="font-medium">No billing records match</p>
            <p className="text-sm text-stone-500 dark:text-slate-400">Clear the search or choose a different month or status.</p>
          </div>
        )}

        {!showSkeleton && visible.length > 0 && (
          <p className="border-t border-stone-100 px-4 py-2.5 text-xs text-stone-500 dark:border-slate-800 dark:text-slate-400">
            Showing {visible.length} of {data?.records.length ?? 0} records
          </p>
        )}
      </section>

      <NotificationDetailModal
        notification={activeNotification}
        isOpen={activeNotification !== null}
        isRead={activeNotification ? readIds.has(activeNotification.NotificationId) : false}
        onClose={() => setActiveNotification(null)}
        onFilterAccount={(accountId) => {
          selectAccount(accountId);
          setActiveNotification(null);
        }}
        onMarkRead={(id) => markRead(id)}
      />
    </main>
  );
}