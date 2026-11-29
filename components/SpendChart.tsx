"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatMonth, formatUsd } from "@/lib/format";

export interface MonthlySpend {
  month: string;
  paid: number;
  unpaid: number;
  failed: number;
}

export default function SpendChart({ data }: { data: MonthlySpend[] }) {
  const hasFailed = data.some((d) => d.failed > 0);
  return (
    <div className="h-64 w-full text-stone-500 dark:text-slate-400">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.2} vertical={false} />
          <XAxis
            dataKey="month"
            tickFormatter={(m: string) => formatMonth(m, "short")}
            tick={{ fill: "currentColor", fontSize: 12 }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            tickFormatter={(v: number) => `$${v}`}
            tick={{ fill: "currentColor", fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            width={56}
          />
          <Tooltip
            cursor={{ fill: "currentColor", fillOpacity: 0.08 }}
            labelFormatter={(m) => formatMonth(String(m))}
            formatter={(value) => formatUsd(Number(value))}
            contentStyle={{ borderRadius: 6, fontSize: 12 }}
          />
          <Legend iconType="square" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="paid" name="Paid" stackId="s" fill="#10b981" />
          <Bar dataKey="unpaid" name="Unpaid" stackId="s" fill="#f59e0b" radius={hasFailed ? 0 : [3, 3, 0, 0]} />
          {hasFailed && <Bar dataKey="failed" name="Failed" stackId="s" fill="#f43f5e" radius={[3, 3, 0, 0]} />}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
