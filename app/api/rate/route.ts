import { NextResponse } from "next/server";

interface RateResult {
  rate: number;
  updatedAt: string;
  source: string;
}

async function fromOpenErApi(): Promise<RateResult> {
  const res = await fetch("https://open.er-api.com/v6/latest/USD", {
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`open.er-api.com responded ${res.status}`);
  const body = (await res.json()) as { rates?: { LKR?: number }; time_last_update_unix?: number };
  const rate = body.rates?.LKR;
  if (typeof rate !== "number" || !Number.isFinite(rate)) throw new Error("LKR rate missing");
  const updated = body.time_last_update_unix ? new Date(body.time_last_update_unix * 1000) : new Date();
  return { rate, updatedAt: updated.toISOString(), source: "open.er-api.com" };
}

async function fromCurrencyApi(): Promise<RateResult> {
  const res = await fetch("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json", {
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`currency-api responded ${res.status}`);
  const body = (await res.json()) as { date?: string; usd?: { lkr?: number } };
  const rate = body.usd?.lkr;
  if (typeof rate !== "number" || !Number.isFinite(rate)) throw new Error("LKR rate missing");
  const updated = body.date ? new Date(body.date) : new Date();
  return { rate, updatedAt: updated.toISOString(), source: "currency-api" };
}

export async function GET() {
  for (const source of [fromOpenErApi, fromCurrencyApi]) {
    try {
      return NextResponse.json(await source());
    } catch {
      /* try the next provider */
    }
  }
  return NextResponse.json({ error: "Could not fetch the USD to LKR exchange rate." }, { status: 502 });
}