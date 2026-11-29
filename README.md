# AWS Billing Monitor

Next.js (App Router) + TypeScript + Tailwind CSS dashboard that tracks monthly AWS costs and payment status across client accounts. It reads from an existing AWS Lambda Function URL through a server-side proxy, so the API key never reaches the browser.

## Features

- KPI strip: total, paid, unpaid and tracked-account count
- Month dropdown (built from the data), status tabs, instant search by name or 12-digit account ID
- Sortable cost column, copy-to-clipboard account IDs, CSV export of the filtered view
- Stacked monthly spend chart (Paid / Unpaid / Failed) when "All months" is selected
- Loading skeletons, empty state, error banner with retry
- Password gate: HTTP-only cookie, validated in `proxy.ts` (Next.js 16 Proxy, formerly Middleware)
- Dark mode follows the system setting

## Requirements

- Node.js 20.9 or newer
- Yarn 1.x (`yarn.lock` is committed; do not use npm)

## Setup

```bash
yarn install
cp .env.example .env.local   # then fill in the values
yarn dev                     # http://localhost:3000
```

Production check:

```bash
yarn build
yarn start
```

## Environment variables

| Name | Description |
| --- | --- |
| `AWS_COST_API_URL` | Lambda Function URL, e.g. `https://<id>.lambda-url.us-east-1.on.aws/` |
| `AWS_COST_API_KEY` | Sent as the `x-api-key` header, server-side only |
| `DASHBOARD_PASSWORD` | Password for the login page |

Changing `DASHBOARD_PASSWORD` signs out everyone, because the session cookie is derived from it.

## Architecture

```
Browser ──► /api/costs (Route Handler) ──► Lambda Function URL
              adds x-api-key, cache: "no-store"
proxy.ts      blocks every page and API route without a valid session cookie
```

- `app/api/costs/route.ts` validates `month` (`YYYY-MM`), `status` and `accountId` (12 digits) before forwarding.
- `types/billing.ts` holds `BillingRecord`, `CostSummary`, `CostApiResponse`.
- `CostUSD` arrives as a string; `parseCost()` in `lib/format.ts` parses it safely.

## Deploy

**Vercel / AWS Amplify Hosting:** push to GitHub with `yarn.lock` committed, add the three environment variables in the project settings, and deploy. Both detect Yarn and run `yarn build`.
