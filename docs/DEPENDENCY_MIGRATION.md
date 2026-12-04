# SmartPrep Controlled Dependency Migration Plan

> Created after patching non-breaking `source-map-js` via `npm audit fix`. Do **not** run `npm audit fix --force` because the remaining 3 advisories require major-version migrations.

## Current Production Audit Summary (`npm audit --omit=dev`)
- **`source-map-js`**: Patched (resolved in `982cd7c`).
- **`esbuild` / `vite` (`<=6.4.3` → `8.x`)**: Dev-server advisory only (`GHSA-67mh-4wv8-2f99`), does **not** affect Vercel production builds or runtime.
- **`react-router-dom` (`6.x` → `7.x`)**: High advisories mostly affect SSR hydration (`deserializeErrors`) and `redirect()` paths; SmartPrep uses client-side `HashRouter` with no SSR. Still plan upgrade to v7 cleanly.
- **`zod` (`3.x` → `4.x`)**: High advisory (`GHSA-mrhx-c7xc-m3w5`) for oversized constrained collections; mitigated in SmartPrep via strict `express.json({ limit: '10mb' })` and explicit small array/string caps (`max(5)`, `max(1000)`). Plan upgrade to v4 cleanly.

## Phased Migration Order (Lowest Risk First)
1. **Phase A — `react-router-dom` v6 → v7** (dedicated branch `upgrade/react-router-v7`):
   - Replace `react-router-dom` with `react-router@^7` (or `react-router-dom@^7`).
   - Verify `HashRouter`, `useNavigate`, `useLocation`, `Navigate`, and deep links (`/`, `/login`, `/dashboard`, `/roadmap`, `/practice`, `/goals`, `/assistant`, `/leaderboard`, `/profile`).
   - Run `npm run build`, `npm run lint`, `npm run test:run`, and Preview smoke checks.
2. **Phase B — `zod` v3 → v4** (dedicated branch `upgrade/zod-v4`):
   - Audit `server/lib/validators.ts` and `server/routes/ai.ts` for Zod v4 schema API changes (`z.string().email()`, error map formatting, `ZodError.issues`).
   - Add unit tests for all auth, practice, code-run, and AI mentor schemas before merging.
3. **Phase C — `vite` v5 → v7/v8 + `@vitejs/plugin-react` + `vitest`** (dedicated branch `upgrade/vite-v8`):
   - Upgrade `vite`, `@vitejs/plugin-react`, `@tailwindcss/vite`, and `vitest` together in lockstep.
   - Verify bundle size, CSS Tailwind v4 compilation, HMR, and full Vitest suite.
