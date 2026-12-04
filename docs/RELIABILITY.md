# SmartPrep Reliability and Load-Test Runbook

## Scope

This document describes safe validation for SmartPrep. Do not run load tests against
production unless the owner explicitly approves the target, traffic level, and time.
Never include passwords, tokens, cookies, database URLs, or API keys in test output.

## Local smoke/load test

Start the local API, then run:

```text
node scripts/load-test.mjs --base http://localhost:5000/api --requests 100 --concurrency 10
```

The harness only calls read-only `/health` and `/goals` endpoints. It refuses the
known production URL unless `--allow-production` is explicitly provided.

For a Vercel preview:

```text
node scripts/load-test.mjs --base https://<preview-url>/api --requests 200 --concurrency 20
```

Record p50, p95, error rate, and database health. Repeat at 50, 100, and 500
requests. This is a smoke signal, not a capacity guarantee.

## Capacity gates

Before inviting users:

1. Verify `/api/health` returns healthy and the database is reachable.
2. Verify unauthenticated `GET /api/goals` returns `200`.
3. Verify authenticated read/write flows with a test account.
4. Verify expired access tokens refresh once and concurrent requests do not loop.
5. Verify code execution quotas and Judge0 timeout behavior.
6. Check Vercel function errors, duration, and database connection usage.
7. Check Neon compute, active connections, storage, and query latency.

Stop the test if error rate exceeds 2%, p95 latency exceeds 2 seconds for simple
reads, database connections saturate, or external providers return rate limits.

## Production scaling checklist

- Use Neon pooled runtime connections and the unpooled URL only for migrations.
- Move in-memory rate limits and code quotas to shared Redis/Upstash before
  multi-instance traffic.
- Cache public goals and roadmap metadata at the edge or in a shared cache.
- Keep AI and Judge0 behind per-user quotas, timeouts, and circuit breakers.
- Add structured request IDs, error tracking, and alerts for 5xx/error-rate spikes.
- Run migrations in a controlled release step; never reset production data.
- Keep secrets only in Vercel/Neon secret stores, never in the repository.

## Suggested staged targets

These are planning targets, not guarantees:

| Stage | Target | Gate |
| --- | --- | --- |
| Local | 100 requests / 10 concurrent | 0 unexpected failures |
| Preview | 500 requests / 20 concurrent | <2% errors, p95 <2s for reads |
| Beta | 50–200 users | monitored errors and DB connections |
| Public launch | 500+ users | shared rate limits and completed load test |
