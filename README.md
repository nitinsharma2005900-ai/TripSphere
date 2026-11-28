# TripSphere

Existing luxury hotel application repaired in place: Next.js 15, Express, FastAPI, PostgreSQL and Redis. Payments and hotel inventory are explicitly sandbox/synthetic. In-app notifications work; external email and real payment providers are not configured.

## Verified locally

- 20 inherited Jest tests pass after correcting stale fixtures and enforcing authentication.
- 14 inherited pytest tests pass.
- 18 stack checks exercise real PostgreSQL, Redis, FastAPI and two API processes, including simultaneous holds, duplicate confirmation, authorization, declined payment, cancellation, refunds and valid PDF downloads.
- Browser verification and cloud deployment are in progress. See `docs/verification/` for final evidence when available.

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

Repository: https://github.com/nitinsharma2005900-ai/TripSphere

Deployment URLs, all 15 assessment statuses, measured test results and known free-tier limitations are recorded in the final verification report and updated technical specification PDF. Do not infer completed production integrations from the original project scaffold.
