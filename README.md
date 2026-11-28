# TripSphere

Existing luxury hotel application repaired in place: Next.js 15, Express, FastAPI, PostgreSQL and Redis. Payments and hotel inventory are explicitly sandbox/synthetic. In-app notifications work; external email and real payment providers are not configured.

## Verified locally & live

- **Core API (Jest)**: 28/28 tests pass across 6 suites (`npm run test:api`), including booking lifecycle, RBAC & IDOR boundaries, double-booking concurrency, timezone civil-time rules, transaction rollback, database-based search fallback, and invalid/zero pricing rejection.
- **Pricing Service (pytest)**: 21/21 tests pass (`python -m pytest services/pricing-service/tests -q`).
- **Frontend TypeScript**: `npx tsc --noEmit -p apps/web/tsconfig.json` passes with 0 errors.
- **Live Stack Verification (`scripts/verify-stack.mjs`)**: 13/13 checks pass against `https://tripsphere-core-i2vc.onrender.com` and `https://tripsphere-nitinsharma.vercel.app`, exercising real PostgreSQL (`tripsphere` isolated database), Redis (`tripsphere:*`), FastAPI pricing/recommendations, atomic holds, declined payment handling, concurrent confirmation idempotency, ownership protection, PDF voucher download, wishlist/itinerary/notifications, cancellation/refund, and token revocation.

## Start with Docker

Run `node scripts/setup-local.mjs`, then `docker compose up --build`.
Open http://localhost:3000. Swagger: http://localhost:4000/docs. FastAPI docs: http://localhost:8000/docs.

The generated `.env` contains private development secrets. Do not publish it. Registration creates travelers only. Staff accounts require private provisioning; there is no public role switcher or administrator quick login.

## Native development

Install Node.js 22+, Python 3.12+, PostgreSQL 16+ and Redis 7+.
Run `npm ci`, `npm run build --workspace packages/shared-types`, and `pip install -r services/pricing-service/requirements.txt`.
Configure `services/core-api/.env` from `.env.example` with a real database, Redis and pricing URL.
Run FastAPI, `npm run dev:api`, and `npm run dev:web` in separate terminals.
Set `API_UPSTREAM` and `PRICING_UPSTREAM` in `apps/web/.env.local` to the corresponding server origins. Browser requests use the same-origin Next proxy.

## Persistence and concurrency

PostgreSQL is the system of record. To preserve the existing domain modules, a unit of work loads the small catalog under a PostgreSQL transaction advisory lock and persists only changed rows. The same lock protects workers and every API replica; unique constraints bind each hold and payment to a single reservation. HTTP success waits for commit. Database failures never switch to memory. This intentionally favors correctness over throughput for a small assessment application; larger catalogs should move to indexed repositories and finer row locks.

Memory mode is restricted to automated unit tests or explicit development configuration. It is not the deployed storage engine. Redis coordinates maintenance and records heartbeats/failures. Expiry also runs at availability and reservation boundaries, so stale holds cannot be used even while a free web host sleeps.

## Tests

```sh
npm run build:api
npm run test:api
python -m pytest services/pricing-service/tests -q
node scripts/verify-stack.mjs
npx playwright test
npm run build:web
```

The stack verification defaults to ports 8400/8401, pricing 8800, PostgreSQL 55432 and Redis 56379 in this workspace. Override `TEST_API_URL`, `TEST_REPLICA_URL` and `TEST_WEB_URL` for other environments. Staff verification requires the private `SEED_PASSWORD` fixture. No real payment is collected.

## Hosting and assessment evidence

- **Live Frontend (Vercel)**: https://tripsphere-nitinsharma.vercel.app
- **Core API (Render)**: https://tripsphere-core-i2vc.onrender.com (Swagger: https://tripsphere-core-i2vc.onrender.com/docs)
- **Pricing & Recommendations Service (Render FastAPI)**: https://tripsphere-pricing-i2vc.onrender.com (Docs: https://tripsphere-pricing-i2vc.onrender.com/docs)
- **GitHub Repository**: https://github.com/nitinsharma2005900-ai/TripSphere

Known free-tier limitations: Render free-tier web services sleep after 15 minutes of inactivity, so the first request after idle may take ~25–35 seconds to wake up. Property search automatically falls back to database-backed ranking if the FastAPI recommendation service is temporarily unavailable, while pricing calculation requires a live pricing response and never invents `$0` or fallback prices in production. Payments and hotel inventory are synthetic/sandbox-only; notifications are delivered in-app (external SMTP/email is not configured).
