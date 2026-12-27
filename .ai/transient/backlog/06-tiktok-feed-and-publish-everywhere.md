# TikTok-Style Instant-Play Feed & "Create Once, Publish Everywhere" (`crickame.com` / GAMEPAD.win)

> **Status:** Queued for dedicated feature branch (`feat/tiktok-feed-juicekit`) inside `E:\Alamia\crickame.com`.
> **Canonical Strategy, Feasibility & Master AI Build Prompt:** [TIKTOK-FEED-AND-CREATE-ONCE-PUBLISH-EVERYWHERE.md](../../../docs/product/TIKTOK-FEED-AND-CREATE-ONCE-PUBLISH-EVERYWHERE.md)
> **Prerequisite / Paired Ticket:** [04-juicekit-gec-integration.md](./04-juicekit-gec-integration.md)

## Decisions Locked
1. **Branching / Workspace:** Dedicated feature branch `feat/tiktok-feed-juicekit` inside `E:\Alamia\crickame.com` (NOT a separate repo, NOT inside `Alamia-JuiceKit-Pro`). Reuse D1 schema, auth, `player_wallets`, house-ads, Kids Safe Play, Creator Studio V2, and existing games.
2. **Upstream JuiceKit `packages/shell` Split-Tier Model:**
   - **Free (MIT):** `StageController`, `HapticsManager`, `BackStackManager`, `I18nManager`, basic Free `mountShell`.
   - **Pro (`$100–$300`):** Pro `mountShell` widget slots, `feedMode` / `setFeedEngaged` vertical-feed contract, `ComplianceMonetizationBridge` (Ad/IAP + Kids-Safe Age Gate + `--j-ad-bottom`), `ActionButtonCluster`, `npx juicekit export android | pwa`.
3. **Product Ideology ("Create Once, Publish Everywhere"):** GamePad is the discovery & instant-play feed; JuiceKit + Creator Studio is the universal game spec & multi-target export hub (GamePad native first, then HTML5 SDK wrappers for Poki/CrazyGames, Android/iOS packaging, and future Roblox Luau/3D adapter).

## Pre-Implementation Checklist
- [x] Audit existing `crickame.com` and `Alamia-JuiceKit-Pro` capabilities (zero duplication).
- [x] Review PlayOnYes, Spielwerk, and Swip hands-on for feed transition & interaction benchmarks.
- [x] Author PRD, architecture spec, implementation DAG, and acceptance tests before coding (`docs/product/tiktok-feed/`).
- [x] Launch plan: 28 curated playable games in the primary vertical feed (`packages/game-engine/src/feed-catalog.ts`) before opening broad UGC publishing.
- [x] Enforce strict Kids Safe Play COPPA isolation (zero ads, zero paywalls, separate safe experience).

## Execution Progress (`feat/tiktok-feed-juicekit`)
- [x] **Milestone 0 — Design Pack:** `docs/product/tiktok-feed/01-PRD-AND-COMPETITIVE-TEARDOWN.md`, `02-ARCHITECTURE-AND-FEED-CONTRACT.md`, `03-IMPLEMENTATION-DAG-AND-ACCEPTANCE-TESTS.md`.
- [x] **Milestone 1 — Shared Contract, Catalog, D1 Migration & Workers API:**
  - `packages/shared/src/feed-contract.ts` (`FEED_CONTRACT_VERSION = '1.0'`, wire-compatible with `@alamiasoft/juicekit-shell`)
  - `packages/game-engine/src/feed-catalog.ts` (28 curated launch games + eligibility guard)
  - `database/migrations/0035_tiktok_feed_and_social.sql` (`game_likes`, `game_bookmarks`, `creator_follows`, `game_comments`, `game_reports`, `game_feed_events`)
  - `workers/api/src/feed.ts` mounted at `/api/feed` & `/api/social` with `X-Kids-Safe` CORS + rate limits
  - `workers/api/tests/feed-social.test.ts` (AT-01..AT-09 passing; full suite 103/103 files, 762/762 tests green, `pnpm typecheck` 0 errors)
- [ ] **Milestone 2 (Next Thread):** Vertical snap feed UI + Universal Sandboxed Feed Player speaking `feedContractVersion: "1.0"` + social rail/drawers (mount at `/` or `/feed`).
- [ ] **Milestone 3:** Creator Studio V2 Remix loop + `@alamiasoft/juicekit-shell` multi-target export (`pwa`, `poki`, `crazygames`, `android-twa`).
