# ADR-009: Lazy Game Chunking & PWA Cache Budget

- **Status:** Accepted (Sprint 13 / `T3.1`–`T3.2` — `AUD-08`, `AUD-09`)
- **Date:** 2026-12-09

## Context
Previously:
1. Workbox `globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,jpeg,json}']` precached **124 entries (`4,799.46 KiB`)** on first mobile visit, including every legacy HTML page and unoptimized PNG assets (`gamepad-logo.png` 1.23 MB, `gamepad-og-1200x630.png` 567.6 KB, `gamepad-icon-512.png` 287.4 KB).
2. `apps/web/src/arcade-suite/App.tsx` statically imported all 11 Canvas game engines and all 3 Creator Studio modals (`GolfMakerModal`, `SpatialUgcModal`, `RulesUgcModal`), producing a **702.14 KB** (`185.62 KB` gzip) single `arcadePlay` entry chunk even when a player only launched one game.

## Decision
1. **PWA Precache Ceiling (`< 800 KiB`):**
   - `vite.config.ts` precaches only the core App Shell, runtime scripts (`session-store.js`, `drawer-menu.js`, `analytics.js`), core CSS/JS, and compact brand/icon assets.
   - All per-game code chunks (`StaleWhileRevalidate`) and images (`CacheFirst`) populate dynamically via same-origin Workbox `runtimeCaching`.
2. **Per-Image Size Budget (`<= 150 KB`):**
   - Every static image in `apps/web/public/assets/` must be optimized (`.webp` / compressed `.jpeg`) and stay `<= 150 KB`.
3. **Mandatory Dynamic Loading in Multi-Game Suites:**
   - `apps/web/src/arcade-suite/App.tsx` MUST use `import type` for all game engines and dynamically `await import('./game/<engine>')` on active game mount with an effect cancellation guard.
   - Studio modals (`GolfMakerModal`, `SpatialUgcModal`, `RulesUgcModal`) MUST use `React.lazy()` wrapped in `<Suspense>`.
4. **Automated Enforcement:**
   - `apps/web/tests/perf-budget.test.ts` runs in Vitest on every PR and push to enforce image size limits, lean Workbox config, lazy engine imports, and SW precache entry budgets.
