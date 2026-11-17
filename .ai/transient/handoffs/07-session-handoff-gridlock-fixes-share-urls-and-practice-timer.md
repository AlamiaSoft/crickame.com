# Session Handoff 07: GridLock Completion Fix, Share URL Deduplication, Env-Driven Public URLs, and Practice Timer Tracking

**Session Date:** November 16, 2026  
**Document ID:** `HANDOFF-07-GRIDLOCK-COMPLETION-SHARE-URLS-AND-PRACTICE-TIMER`  
**Current Branch:** `main` (synced with `origin/main` at `cbcd6b4`, clean working tree)  
**Associated Commits:**
- `cbcd6b4` fix(gridlock): enable live timer tracking and duration calculation for practice boards
- `d74f1b9` feat(config): resolve share URLs from environment variables and fallback to Cloudflare Pages deployment
- `2addd9b` fix(share): prevent duplicate URLs in native share sheets and update canonical links to gamepad.win
- `858ae63` fix(games): eliminate state mismatch race condition on game session completion
- `c48c1e7` fix(games): timer starts on page load and stops upon solve
- `2ea203b` Merge pull request #10 from AlamiaSoft/games-improvements
- `015b6dd` fix(games): fix timer start on first move and purge legacy cricket copy from duel share text

---

## 1. Executive Summary

This session resolved multiple critical production bugs across game completion, timer tracking, share generation, and domain routing:

1. **GridLock Completion Race Condition Fixed (409 Elimination)**:
   - **Root Cause**: The session completion endpoint `POST /api/games/sessions/:sessionId/complete` checked `if (JSON.stringify(submittedState) !== JSON.stringify(persistedState)) return c.json({ error: 'Submitted state does not match the latest server-validated session state.' }, 409)`. Because client-side intermediate moves in GridLock were debounced by 450ms, a rapid solve submitted a full path before the debounced PUT state settled in D1, rejecting valid winning solutions.
   - **Resolution**: Removed the fragile equality check from `workers/api/src/games.ts`. The server now evaluates `submittedState` authoritatively via `evaluateRuntimeCompletion(adapter, runtimeSession, challenge, context)` (verifying path continuity, orthogonal adjacency, checkpoints in order, and board coverage) and directly commits the winning state into `state_json`.

2. **Timer Calibration (Page Load to Solve)**:
   - **Daily Games**: Timer starts on initial board/page load and stops immediately when the final cell completes the puzzle, preventing mobile autosave latency from skewing recorded duration.
   - **Practice Games**: Previously, practice boards hardcoded `durationSeconds: 0`. Now, `generatePracticeBoard` resets `pageLoadTime = Date.now()` and completion calculates actual duration: `Math.max(1, Math.round((Date.now() - pageLoadTime) / 1000))`, computing score dynamically via `Math.max(100, 1000 - Math.min(900, durationSeconds * 2))`.
   - **Live HUD Timer**: Added `#gridlock-timer` in the GridLock meta header (`TODAY'S BOARD` | `⏱ 0:14` | `14/25 CELLS`). Ticks every second and stops upon completion.

3. **Share URL Deduplication**:
   - **Root Cause**: Native share handlers in `gridlock.ts`, `codebreak.ts`, and `session-store.js` embedded the URL at the end of the text string **and** passed `url` as a separate argument to `navigator.share({ text, url })`. On mobile OS share targets (WhatsApp, SMS, Telegram), the system automatically appends `url` to `text`, resulting in duplicated URLs (`... Can you solve today's board? https://... https://...`).
   - **Resolution**: Separated `shareBody` from `shareUrl`. When `navigator.share` is supported, `shareBody` contains only the descriptive copy; `url` is passed solely in the `url` property. For clipboard fallbacks, `${shareBody} ${shareUrl}` is copied with the URL included exactly once.

4. **Environment-Driven Public URLs (Cloudflare Pages/Workers Deployment)**:
   - Until custom domains (`crickame.com`, `gamepad.win`) are fully acquired and mapped via DNS, all public-facing share links must point to the active deployment (`https://crickiq-web.amr-shah.workers.dev`).
   - **Frontend**: Added `VITE_SITE_URL` to `apps/web/.env.production`, `.env.local`, `.env`, and documented in `.env.example`. Created `apps/web/src/services/siteConfig.ts` with `getSiteUrl()` falling back gracefully to `window.location.origin` and `https://crickiq-web.amr-shah.workers.dev`.
   - **Backend**: Added `WEB_APP_URL = "https://crickiq-web.amr-shah.workers.dev"` to `workers/api/wrangler.toml` `[vars]` and bound it to `Env`. Duel invites (`/api/challenges`) and token migration now resolve target URLs from `c.env.WEB_APP_URL`.

5. **Legacy Copy Purged from Duels**:
   - Purged residual cricket references from 1v1 duel invite generators for `gridlock`, `minefield`, and `codebreak`.

---

## 2. Live Production Deployments & Verification

| Surface / Service | Production URL | Version / Status | Verified Behavior |
| :--- | :--- | :--- | :--- |
| **Web Application** | [https://crickiq-web.amr-shah.workers.dev](https://crickiq-web.amr-shah.workers.dev) | Version `0d31878b-f886-47a2-b039-1f26c39f1fac` | 200 OK; PWA precache active |
| **GridLock Arena** | [https://crickiq-web.amr-shah.workers.dev/gridlock.html](https://crickiq-web.amr-shah.workers.dev/gridlock.html) | Version `0d31878b` | Live timer ticks; practice timer tracks; 409 error resolved |
| **1v1 Duels Hub** | [https://crickiq-web.amr-shah.workers.dev/duels.html](https://crickiq-web.amr-shah.workers.dev/duels.html) | Version `0d31878b` | Generates `https://crickiq-web.amr-shah.workers.dev/duels.html?duel=...` links |
| **Edge API Worker** | [https://crickiq-api.amr-shah.workers.dev](https://crickiq-api.amr-shah.workers.dev) | Version `44242bc4-a2ca-4e34-93ee-8297e1b84ae1` | D1 database bound; `WEB_APP_URL` active |
| **Cloudflare D1** | `crickiq-db` (`b0d0399a-359e-49e4-af1e-d14f206345d6`) | Healthy | Sessions, duels, events committing smoothly |

---

## 3. Verification Evidence

1. **Vitest Unit & Integration Tests**:
   - 16 test files passed, 161 / 161 tests passing (100% pass rate).
2. **Monorepo Build**:
   - `tsc && vite build` passed cleanly across `@crickiq/web`.
3. **Playwright Live Automation**:
   - Verified on `https://crickiq-web.amr-shah.workers.dev/gridlock.html`:
     - `#gridlock-timer` renders and ticks from `0:00`.
     - Clicking "Generate practice board" resets timer to `0:00` and resumes ticking.
     - Board completion evaluates without 409 error.
   - Verified on `https://crickiq-web.amr-shah.workers.dev/duels.html`:
     - Generated challenge returns `shareUrl: "https://crickiq-web.amr-shah.workers.dev/duels.html?duel=..."` with no duplicate URL.

---

## 4. Pending Work / Next Session Objectives

1. **Canonical Domain Cutover (`gamepad.win`)**:
   - Once `gamepad.win` is acquired in the Cloudflare registrar/zone, update `VITE_SITE_URL` and `WEB_APP_URL` to `https://gamepad.win` and configure custom domain routes.
2. **Minefield & CodeBreak Timer Alignment**:
   - Bring the `#gridlock-timer` HUD style to Minefield and CodeBreak headers for consistency across the daily board game suite.
3. **Offline Service Worker Strategy**:
   - Review PWA service worker caching rules to ensure HTML updates invalidate promptly on worker version deployment.
