# Sprint 13 — Platform Architecture Hardening & Scale DAG

- **Baseline Audit:** [2026-12-09-platform-architecture-audit.md](file:///e:/Alamia/crickame.com/docs/audits/2026-12-09-platform-architecture-audit.md)
- **Active Branch:** `chore/sprint-13-architecture-hardening` (branched from `feat/game-studio-integration` @ `a13d6b4`)
- **Lifecycle Owner:** Platform Engineering / Architect

---

## Dependency DAG

```text
M16.0 (Docs Catch-Up + Audit Baseline + DAG Init)
  │
  ├──► M16.2 [P1 Green Baseline & CI]
  │      ├── T2.1: Update 3 stale Milestone A/B tests (scoring-sot, routes, shell-components)
  │      ├── T2.2: Fix 3 real regressions (kids-progress streak bug, piano fullscreen test, replenish memory schedule)
  │      └── T2.3: Enforce full-monorepo Vitest + typecheck PR gate in GitHub Actions
  │
  ├──► M16.1 [P0 Security & Identity Hardening]
  │      ├── T1.1: Lock down POST /api/wallet/grant + fail-closed admin key + strict CORS allowlist
  │      ├── T1.2: Remove plaintext ADMIN_KEY from wrangler.toml -> Cloudflare Worker Secrets
  │      ├── T1.3: Issue & enforce HMAC-SHA256 HttpOnly signed session cookie / JWT (ADR-008)
  │      └── T1.4: Edge rate-limiting + signed ad-session nonce on /api/wallet/reward-drop
  │
  ├──► M16.3 [P1 Mobile Perf & PWA Diet]  (after M16.2)
  │      ├── T3.1: Compress PNG brand assets -> WebP & trim SW precache 4.80 MB -> <800 KB
  │      ├── T3.2: Code-split & dynamically import all 11 engines + 3 Studio modals in App.tsx (ADR-009)
  │      └── T3.3: Unify arcade-suite audio.ts under platform SoundEngine master bus
  │
  └──► M16.4 [P1 De-Monolith Refactor & Hygiene]  (after M16.3)
         ├── T4.1: Split workers/api/src/db.ts (121.3 KB) by domain + normalize migration sequence
         ├── T4.2: Migrate session-store.js (74.5 KB) to typed Vite TS & prune dead legacy HTML entries
         └── T4.3: Extract per-game host adapters out of App.tsx (85.7 KB) + Sprint 13 handoff
```

---

## Hard Quality Gates (Required Before Any Task -> `[x] Done`)

1. **Scoped Commit:** Atomic commit citing Task ID + Audit ID (`[T#.# / AUD-##]`).
2. **Type Safety:** `pnpm typecheck` exits `0` across the full monorepo.
3. **Full Regression Suite:** Full `pnpm exec vitest run` exits `0` (mandatory from `M16.2` onward).
4. **Measurable Proof:** Concrete verification evidence recorded in the task row (test counts, curl status codes, byte sizes).
5. **Same-Commit Doc Sync:** Audit table in `docs/audits/2026-12-09-platform-architecture-audit.md`, this DAG file, and `00-current-state.md` updated in the same commit.

---

## Task Execution Ledger

### Milestone 16.0 — SDLC & Audit Initialization
| Task | Title | Depends On | Audit IDs | Status | Commit | Verification Proof |
|---|---|---|---|---|---|---|
| `M16.0` | Initialize audit log, Sprint 13 DAG, and catch up sprint state | `—` | `—` | `[x] Done` | `1f47365` | Created `docs/audits/2026-12-09-platform-architecture-audit.md`, `02-audit-remediation-dag.md`, updated `00-current-state.md` |

### Milestone 16.2 — Restore 100% Green Vitest Baseline & CI Gate
| Task | Title | Depends On | Audit IDs | Target Files | Acceptance Criteria | Status | Commit | Proof |
|---|---|---|---|---|---|---|---|---|
| `T2.1` | Update 3 stale Milestone A/B test suites | `M16.0` | `AUD-06` | `packages/game-engine/tests/scoring-sot.test.ts`, `apps/web/tests/routes.test.ts`, `apps/web/tests/shell-components.test.ts` | Star-scaled `50` coins asserted; `/games` -> `categories.html`; 4-tab nav asserted cleanly | `[x] Done` | `f674f16` | `pnpm typecheck` 0 errors; `vitest run` 71/71 files (594/594 tests) passing |
| `T2.2` | Fix 3 functional/contract regressions | `M16.0` | `AUD-06` | `apps/web/src/learning/kids-progress.ts`, `kids-progress.test.ts`, `fullscreen.test.ts`, `workers/api/src/db.ts` | Kids streak increments from `0 -> 1` on first activity; `piano.html` checked for `<gamepad-kids-header show-fullscreen="true">`; in-memory `replenishAdminQueue` schedules 30-day lookahead returning `'success'` | `[x] Done` | `f674f16` | `pnpm typecheck` 0 errors; `vitest run` 71/71 files (594/594 tests) passing |
| `T2.3` | Enforce full Vitest + typecheck CI gate | `T2.1`, `T2.2` | `AUD-07` | `.github/workflows/pr-checks.yml` | PR workflow runs `pnpm typecheck` + `pnpm exec vitest run` cleanly | `[x] Done` | `aaed253` | `.github/workflows/pr-checks.yml` triggers `pnpm typecheck` & `pnpm test` on `push` (`main`, `staging`, `production`, `revamp/*`, `feat/**`, `chore/**`, `fix/**`) + `pull_request` |

### Milestone 16.1 — P0 Security & Identity Hardening
| Task | Title | Depends On | Audit IDs | Target Files | Acceptance Criteria | Status | Commit | Proof |
|---|---|---|---|---|---|---|---|---|
| `T1.1` | Gate `/api/wallet/grant` behind admin auth + strict CORS allowlist | `M16.0` | `AUD-01`, `AUD-04` | `workers/api/src/security.ts`, `wallet.ts`, `index.ts`, `wallet.test.ts`, `security.test.ts` | Public `/api/wallet/grant` returns `401` without admin token; production fails closed without `ADMIN_KEY`; unknown origins receive no `Access-Control-Allow-Origin` header | `[x] Done` | `246780f` | `pnpm typecheck` 0 errors; `vitest run` 72/72 files (600/600 tests, incl. 6 new `security.test.ts` assertions); postmortem `.ai/lessons/01-wallet-grant-and-cors-hardening.md` |
| `T1.2` | Move `ADMIN_KEY` out of `wrangler.toml` into Cloudflare Worker Secrets | `T1.1` | `AUD-03` | `workers/api/wrangler.toml`, `apps/web/wrangler.jsonc`, `.dev.vars.example`, `security.test.ts` | No production/staging secrets in Git; user-supplied secret rotated via `wrangler secret put` | `[x] Done` | `0d0e187` | Removed `ADMIN_KEY` from `workers/api/wrangler.toml` & `apps/web/wrangler.jsonc`; added `.dev.vars.example` + static secret scan test in `security.test.ts` |
| `T1.3` | Signed HMAC `HttpOnly` session cookie / Bearer token auth middleware (`ADR-008`) | `T1.1`, `T2.2` | `AUD-02` | `workers/api/src/session-auth.ts`, `index.ts`, `wallet.ts`, `scoring.ts`, `games.ts`, client callers | Forged `X-Player-ID` header rejected (`401`) on wallet/score/review/profile mutations without valid HMAC session token | `[x] Done` | `88566d2` | `pnpm typecheck` 0 errors; `vitest run` 72/72 files (603/603 tests, incl. anti-impersonation & cookie auth guardrails in `security.test.ts`); `ADR-008` authored |
| `T1.4` | Edge rate-limiting & signed nonce for `/api/wallet/reward-drop` | `T1.3` | `AUD-05` | `workers/api/src/rate-limit.ts`, `wallet.ts`, `index.ts`, `platform-entitlements.ts` | Write endpoints throttled; `/api/wallet/reward-drop` validates single-use ad nonce | `[x] Done` | `a466102` | `pnpm typecheck` 0 errors; `vitest run` 72/72 files (605/605 tests, incl. nonce replay `409` & rate-limit `429` assertions); `.ai/lessons/02-signed-sessions-and-rate-limiting.md` |

### Milestone 16.3 — Mobile Performance & PWA Diet
| Task | Title | Depends On | Audit IDs | Target Files | Acceptance Criteria | Status | Commit | Proof |
|---|---|---|---|---|---|---|---|---|
| `T3.1` | Compress PNG assets & trim PWA SW precache `< 800 KB` | `T2.2` | `AUD-08` | `apps/web/public/assets/`, `apps/web/vite.config.ts`, `manifest.json`, `perf-budget.test.ts` | `gamepad-logo` & OG/icons converted; `dist/sw.js` precache under `800 KiB` | `[x] Done` | `224b674` | SW precache reduced **4,799.46 KiB (`124 entries`) -> `620.68 KiB` (`15 entries`)**; 7 bloated/legacy assets (~2.18 MB) deleted; `perf-budget.test.ts` enforces `<150 KB` per image & `73/73` suites green |
| `T3.2` | Lazy-load 11 engines + 3 Studio modals in `App.tsx` (`ADR-009`) | `T3.1` | `AUD-09` | `apps/web/src/arcade-suite/App.tsx`, `perf-budget.test.ts`, `ADR-009` | Single-game route loads only its engine chunk (entry chunk < 400 KB raw, 0 chunk warnings) | `[x] Done` | `20e881e` | `arcadePlay-*.js` cut **702.14 kB (`185.62 kB` gz) -> `388.86 kB` (`106.86 kB` gz)** (-44.6%, 0 >500k warnings); `pnpm typecheck` & `73/73` Vitest suites green |
| `T3.3` | Unify Arcade `audio.ts` with platform `SoundEngine` master bus | `T3.2` | `AUD-10` | `apps/web/src/arcade-suite/game/audio.ts`, `App.tsx`, `arcade-audio-sync.test.ts` | Header SFX toggle & Master Volume slider control all 11 Arcade/Board games | `[x] Done` | `2b25cfd` | Bridged 26 output nodes through `createEarSafeMasterBus` + bidirectional `AUDIO_SETTINGS_EVENT` / `gpad_sound_muted` / `getMasterVolume()` sync; `arcade-audio-sync.test.ts` passing |

### Milestone 16.4 — De-Monolith Refactor & Hygiene
| Task | Title | Depends On | Audit IDs | Target Files | Acceptance Criteria | Status | Commit | Proof |
|---|---|---|---|---|---|---|---|---|
| `T4.1` | Modularize `workers/api/src/db.ts` + normalize D1 migrations | `T1.4` | `AUD-11` | `workers/api/src/db.ts`, `workers/api/src/db/*`, `database/migrations/README.md`, `migration.test.ts`, `architecture-hygiene.test.ts` | `db.ts` split into cohesive domain modules (<35 KB each); migration numbering documented/guarded | `[x] Done` | `d8c5568` | `db.ts` `121.3 KB -> 0.3 KB` barrel + 7 modules (`types` 4.2, `players` 13.7, `puzzles` 13.1, `duels` 33.3, `admin-puzzles` 19.5, `admin-analytics` 14.0, `session` 22.7 KB); `75/75` suites (616/616 tests) green |
| `T4.2` | Migrate `session-store.js` to typed Vite TS & prune dead HTML entries | `T3.2` | `AUD-12` | `apps/web/src/services/session-store.ts`, `apps/web/*.html`, `vite.config.ts` | Strictly typed TS session module; orphaned legacy HTML entries removed cleanly | `[x] Done` | `508c573` | Migrated 23 HTML entry points to `/src/services/session-store.ts` (`49.62 kB` / `14.01 kB` gz), deleted `public/session-store.js`, `games.html`, `card-table.html`; precache `592.93 KiB` (`15 entries`); `76/76` suites (619/619 tests) green |
| `T4.3` | Extract per-game host adapters out of `App.tsx` + Sprint 13 handoff | `T3.3`, `T4.2` | `AUD-13` | `apps/web/src/arcade-suite/`, `.ai/transient/handoffs/` | Thin `App.tsx` orchestrator; full test/build verified; Sprint 13 handoff committed | `[x] Done` | Pending commit | Extracted `hudDefaults.ts`, `engineMount.ts`, `StudioPickerModal.tsx`, `PauseOverlay.tsx`, `ArcadeControlBar.tsx`; `App.tsx` `86.4 KB -> 54.5 KB`; `arcadePlay` `391.25 kB` (`107.61 kB` gz); `76/76` suites (619/619 tests) green; handoff `15` recorded |
