import { NextResponse, type NextRequest } from "next/server";
import type { CostApiResponse } from "@/types/billing";

export const dynamic = "force-dynamic";

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const ACCOUNT_RE = /^\d{12}$/;
const STATUSES = new Set(["PAID", "UNPAID", "FAILED"]);

export async function GET(request: NextRequest) {
  const apiUrl = process.env.AWS_COST_API_URL;
  const apiKey = process.env.AWS_COST_API_KEY;

  if (!apiUrl || !apiKey) {
    return NextResponse.json(
      { error: "Server is missing AWS_COST_API_URL or AWS_COST_API_KEY." },
      { status: 500 },
    );
  }

  const incoming = request.nextUrl.searchParams;
  const month = incoming.get("month");
  const status = incoming.get("status")?.toUpperCase() ?? null;
  const accountId = incoming.get("accountId");

  if (month && !MONTH_RE.test(month)) {
    return NextResponse.json({ error: "month must use the format YYYY-MM." }, { status: 400 });
  }
  if (status && !STATUSES.has(status)) {
    return NextResponse.json({ error: "status must be PAID, UNPAID or FAILED." }, { status: 400 });
  }
  if (accountId && !ACCOUNT_RE.test(accountId)) {
    return NextResponse.json({ error: "accountId must be a 12-digit AWS account ID." }, { status: 400 });
  }

  const target = new URL(apiUrl);
  if (month) target.searchParams.set("month", month);
  if (status) target.searchParams.set("status", status);
  if (accountId) target.searchParams.set("accountId", accountId);

  try {
    const upstream = await fetch(target, {
      method: "GET",
      headers: { "x-api-key": apiKey, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(25_000),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `Billing API responded with status ${upstream.status}.` },
        { status: 502 },
      );
    }

    const data = (await upstream.json()) as CostApiResponse;
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message =
      error instanceof Error && error.name === "TimeoutError"
        ? "Billing API timed out."
        : "Could not reach the billing API.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
