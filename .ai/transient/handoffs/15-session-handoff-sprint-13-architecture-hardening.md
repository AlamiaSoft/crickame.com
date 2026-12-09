# Session Handoff — Sprint 13: Platform Architecture Hardening & Scale

**Date:** 2026-12-09
**Branch:** `chore/sprint-13-architecture-hardening` (12 commits above `a13d6b4`, plus closing commit `T4.3`)
**Outcome:** All 13 P0/P1 findings (`AUD-01`–`AUD-13`) in [2026-12-09-platform-architecture-audit.md](file:///e:/Alamia/crickame.com/docs/audits/2026-12-09-platform-architecture-audit.md) are **Verified Closed**.

---

## 1. Audit Closure Ledger (`AUD-01` – `AUD-13`)

| Audit ID | Task | Commit | Summary of Change |
|---|---|---|---|
| `AUD-01`, `AUD-04` | `T1.1` | `246780f` | Admin-gated `POST /api/wallet/grant`, fail-closed prod `ADMIN_KEY` check, strict CORS allowlist in `workers/api/src/index.ts` & `security.ts` |
| `AUD-03` | `T1.2` | `0d0e187` | Removed plaintext `ADMIN_KEY` from `wrangler.toml` / `wrangler.jsonc`, added `workers/api/.dev.vars.example` + static secret-scan guardrail test |
| `AUD-02` | `T1.3` | `88566d2` | Recorded `ADR-008`, enforced HMAC-SHA256 `gp1.` tokens + `gp_session` `HttpOnly` cookie / `X-Session-Token` across wallet/scoring/reviews & 7 frontend clients |
| `AUD-05` | `T1.4` | `a466102` | Added edge sliding-window `429` write throttles (`rate-limit.ts`) & single-use `gpn1.` reward-drop nonces (`/reward-drop/start` -> `/reward-drop`) |
| `AUD-06` | `T2.1`, `T2.2` | `f674f16` | Fixed Kids first-activity streak `NaN`, 30-day in-memory puzzle replenish, and 6 failing Vitest suites |
| `AUD-07` | `T2.3` | `aaed253` | Enforced full monorepo Vitest + typecheck + build in `.github/workflows/pr-checks.yml` on feature/hardening branch pushes & PRs |
| `AUD-08` | `T3.1` | `224b674` | Switched OG/PWA/Sweepit assets to `.jpeg`/`.webp`, deleted bloated PNGs, trimmed PWA SW precache |
| `AUD-09` | `T3.2` | `20e881e` | Recorded `ADR-009`, refactored `App.tsx` to `import type` + dynamic `import()` for all 11 engines and `React.lazy()` for 5 modals |
| `AUD-10` | `T3.3` | `2b25cfd` | Bridged Arcade `audio.ts` through `EarSafeMasterBus` and synced `gpad_sound_muted` / `AUDIO_SETTINGS_EVENT` / `getMasterVolume()` |
| `AUD-11` | `T4.1` | `d8c5568` | Split `workers/api/src/db.ts` (`121.3 KB`) into `0.3 KB` barrel + 7 domain modules (`<34 KB` each) & documented D1 migration order |
| `AUD-12` | `T4.2` | `508c573` | Migrated `public/session-store.js` -> typed Vite TS module `apps/web/src/services/session-store.ts` across 23 HTML entries, deleted legacy `games.html`, `card-table.html`, `session-store.js`, and bloated PDF |
| `AUD-13` | `T4.3` | Final Sprint 13 commit | Extracted `hudDefaults.ts`, `engineMount.ts`, `StudioPickerModal.tsx`, `PauseOverlay.tsx`, `ArcadeControlBar.tsx` from `App.tsx` (`86.4 KB` -> `54.5 KB`) |

**Architecture Decisions & Lessons Recorded:**
- `.ai/permanent/adr/ADR-008-signed-player-sessions.md`
- `.ai/permanent/adr/ADR-009-arcade-suite-code-splitting.md`
- `.ai/lessons/01-wallet-grant-and-cors-hardening.md`
- `.ai/lessons/02-signed-sessions-and-rate-limiting.md`

---

## 2. Verified Before / After Metrics

| Metric | Baseline (`M16.0`) | Post-Sprint 13 (`M16.4`) |
|---|---|---|
| Full Vitest Suite | `71 files / 583 pass, 10 fail` | **`76 files / 619 tests passed (0 failed)`** |
| Workspace Typecheck (`pnpm typecheck`) | Clean | **`0 errors`** |
| PWA SW Precache Payload | `4,799.46 KiB (124 entries)` | **`592.93 KiB (15 entries)`** |
| `arcadePlay-*.js` Main Chunk | `702.14 kB (185.62 kB gz)` | **`391.25 kB (107.61 kB gz)`** |
| Backend DB Module (`workers/api/src/db.ts`) | `121.3 KB` monolith | **`0.3 KB` barrel + 7 domain modules (`4.2`–`33.3 KB`)** |
| Client Session Coordinator | `74.5 KB` untyped `public/session-store.js` | **Typed TS `src/services/session-store.ts` (`49.62 kB` / `14.01 kB` gz)** |
| Arcade Orchestrator (`src/arcade-suite/App.tsx`) | `86,422 bytes` (`2,278 lines`) | **`54,511 bytes` (`< 60 KB` guardrail enforced)** |

---

## 3. Mandatory Pre-Deploy Runbook (Cloudflare Workers)

Before deploying `chore/sprint-13-architecture-hardening` or merged `main` to Cloudflare staging/production:

1. **Rotate compromised `ADMIN_KEY` & provision `SESSION_SECRET`** (plaintext `ADMIN_KEY` was purged from `wrangler` configs in `0d0e187`, so production Workers must have secrets set out-of-band):
   ```powershell
   # Production API Worker (crickiq-api)
   npx wrangler secret put ADMIN_KEY --config workers/api/wrangler.toml --env production
   npx wrangler secret put SESSION_SECRET --config workers/api/wrangler.toml --env production

   # Staging API Worker (crickiq-api-staging)
   npx wrangler secret put ADMIN_KEY --config workers/api/wrangler.toml --env staging
   npx wrangler secret put SESSION_SECRET --config workers/api/wrangler.toml --env staging
   ```
2. **Verify Edge Secret Presence:** Ensure `SESSION_SECRET` is a strong random 32+ byte secret so `gp1.` session tokens and `gpn1.` reward nonces validate cleanly across isolates.
3. **Deploy Order:** Deploy API Worker (`crickiq-api`) before or alongside Web static assets (`crickiq-web`) so client `X-Session-Token` headers and `/api/wallet/reward-drop/start` nonce endpoints exist prior to frontend rollout.

---

## 4. Remaining Sprint 14 P2 Backlog

- Consolidate duplicate `apps/web/src/styles/` & `src/components/` CSS layers under semantic `--gp-*` tokens.
- Expand Playwright / browser integration E2E coverage across `/`, `/categories`, `/studio`, `/arcade/*`, `/board/*`, `/puzzles/*`, `/kids`.
- Bhaabi Multiplayer Room Creation & Friend Inviting (`RoomDurableObject`), remaining 3D SVG icons on secondary cards, and next backlog games (`P11-07`–`P11-10`).
