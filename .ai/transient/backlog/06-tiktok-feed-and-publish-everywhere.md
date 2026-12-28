# TikTok-Style Instant-Play Feed, Ecosystem Roadmap & "Create Once, Publish Everywhere"

> **Status:** Active on branch `feat/tiktok-feed-juicekit` (`84` live feed games as of 2026-12-28).  
> **Master Ecosystem Roadmap:** [GAMEPAD-ECOSYSTEM-MASTER-ROADMAP.md](../../../docs/product/GAMEPAD-ECOSYSTEM-MASTER-ROADMAP.md)  
> **AI Production Framework PRD:** [GAMEPAD-AI-PRODUCTION-FRAMEWORK-PRD.md](../../../docs/product/GAMEPAD-AI-PRODUCTION-FRAMEWORK-PRD.md)  
> **Architecture Decision Record:** [ADR-011](../../permanent/adr/ADR-011-ecosystem-contracts-and-portable-production-agents.md)  
> **Original Feasibility & Master Prompt:** [TIKTOK-FEED-AND-CREATE-ONCE-PUBLISH-EVERYWHERE.md](../../../docs/product/TIKTOK-FEED-AND-CREATE-ONCE-PUBLISH-EVERYWHERE.md)  
> **Reusable Cartridge Import Skill:** [skills/juicekit-cartridge-import/SKILL.md](../../../skills/juicekit-cartridge-import/SKILL.md)

## Decisions Locked
1. **Branching / Workspace:** Dedicated feature branch `feat/tiktok-feed-juicekit` inside `E:\Alamia\crickame.com`. Reuses D1 schema, auth, `player_wallets`, house-ads, Kids Safe Play, Creator Studio V2, and existing games.
2. **Ecosystem Positioning (`ADR-011`):** Single four-capability ecosystem (**Discover**, **Studio**, **Creators**, **Network**) with **JuiceKit + AI Production Framework** as strategic Alamia technology assets. Clear tier separation between **JuiceKit OSS** (MIT), **JuiceKit Pro** (Paddle lifetime/subscription), and **GamePad Creator Studio**.
3. **Revenue-First Gating (`CM-1` → `CM-4`):** Defer Poki/CrazyGames/Android export adapters (`CM-3`) until `CM-1` (JuiceKit revenue, cartridge score persistence, Daily Gaming Challenges, remaining 26 clips, funnel/OPEX dashboards) and `CM-2` (engine-agnostic 5-contract Studio MVP) stabilize.
4. **Portable AI Production Team (`AP-1` → `AP-4`):** Package 5 MVP agents as a native Antigravity plugin first, benchmark LangGraph / Agno / CrewAI / OpenHands on 1 real KAPLAY game, and apply hybrid local (GTX 1080 Ti) + cloud model routing.

## Execution Progress (`feat/tiktok-feed-juicekit`)
- [x] **M0 — Design Pack:** `docs/product/tiktok-feed/01-PRD-AND-COMPETITIVE-TEARDOWN.md`, `02-ARCHITECTURE-AND-FEED-CONTRACT.md`, `03-IMPLEMENTATION-DAG-AND-ACCEPTANCE-TESTS.md`.
- [x] **M1 — Shared Contract, Catalog, D1 `0035` & Workers API:** `feed-contract.ts`, `feed-catalog.ts`, `0035_tiktok_feed_and_social.sql`, `/api/feed` & `/api/social/*`, `AT-01`..`AT-09`.
- [x] **M2 — Vertical Snap Feed, Universal Sandboxed Player & Broadcast-Loud Clips:** `FeedApp.tsx`, `UniversalFeedPlayer.tsx`, `feed-bridge.ts`, R2 `gamepad-feed-clips` (`206` Range), `capture-feed-clips.mjs`, mobile Chrome PWA PNG icons (`6d6b14a`).
- [x] **M2.5 — Discovery Phase 1 & TikTok UX Phase 2 (`bdb2120`):** `GET /api/feed` (`q`, `tag`, `creator`, `saved`, `mode`, `popularTags`), `FeedResultsGrid.tsx`, `FeedDiscoverOverlay.tsx`, URL deep links, double-tap heart burst, swipe hint, post-run `Replay` / `Next Game ↓` overlay, actionable empty `Following` (`AT-14`).
- [x] **M2.6 — Zero-Deploy R2 Cartridges (`0036`) & Reusable Import Skill (`fad727a`):** `gamepad-cartridges` R2 bucket, `game_cartridges` D1 registry, `publish-cartridge.mjs`, `skills/juicekit-cartridge-import/SKILL.md`; live imports: `frost-bros`, `arcade-pack` + 13 children, `vault-breaker` (**84 live games**).
- [x] **Strategy Documentation Alignment (`ADR-011`):** Master Roadmap, AI Production Framework PRD, updated DAG & acceptance tests (`AT-15`..`AT-20`).

## Remaining Milestones (Ordered by Commercial Gate)
- [ ] **CM-1A:** Launch JuiceKit OSS/Pro positioning & licensing via Paddle (`juicekit.gamepad.win`).
- [ ] **CM-1B (`AT-15`):** Persist `/games/*` cartridge `score` / `game_over` bridge events into D1 leaderboards.
- [ ] **CM-1C (`AT-16`):** Ship **Daily Gaming Challenges** (Daily Game, Challenge, Leaderboard, Streak, Weekly Championship, first sponsored pilot).
- [ ] **CM-1D (`AT-17`):** Capture broadcast-loud preview clips for the remaining 26 static-poster games.
- [ ] **CM-1E:** Funnel, retention & OPEX dashboards (impression → launch → complete → replay, D1/D7, net margin).
- [ ] **M3E (`AT-18`):** Real UGC `stats.remixes` aggregation & `"Remixed from …"` attribution on feed cards.
- [ ] **CM-2 (`AT-19`):** Formalize the 5 engine-agnostic Creator Studio contracts (Project, Runtime, Export, Publishing, Monetization) + self-serve external creator publish.
- [ ] **AP-1 / AP-2:** Build 5-agent native Antigravity plugin (`gamepad-production-team/`) and benchmark LangGraph / Agno / CrewAI / OpenHands on 1 KAPLAY game with hybrid Ollama + cloud routing.
- [ ] **CM-3 (`AT-20`):** Poki, CrazyGames & Android/TWA export adapters + compliance checklists + referral attribution (gated behind `CM-1` & `CM-2`).
- [ ] **CM-4 / AP-3–4:** Creator subscriptions, remix rev-share, developer analytics SaaS, B2B white-label portals, Studio natural-language agent team, and agent marketplace.
