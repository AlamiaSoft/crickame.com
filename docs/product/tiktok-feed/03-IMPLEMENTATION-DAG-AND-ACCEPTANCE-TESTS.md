# Implementation DAG & Acceptance Tests — TikTok-Style Instant-Play Feed & Ecosystem Gates

> **Branch:** `feat/tiktok-feed-juicekit`  
> **Updated:** 2026-12-28 (aligned with [GAMEPAD-ECOSYSTEM-MASTER-ROADMAP.md](../GAMEPAD-ECOSYSTEM-MASTER-ROADMAP.md), [GAMEPAD-AI-PRODUCTION-FRAMEWORK-PRD.md](../GAMEPAD-AI-PRODUCTION-FRAMEWORK-PRD.md), and [ADR-011](../../../.ai/permanent/adr/ADR-011-ecosystem-contracts-and-portable-production-agents.md))

## 1. Implementation Dependency DAG

```mermaid
flowchart TD
    M0["M0: Branch, Teardown, PRD, Architecture & DAG (DONE)"]
    M1["M1: Shared Contract, Catalog, D1 0035 & /api/feed + /api/social/* (DONE)"]
    M2["M2: Vertical Snap Feed, Universal Player & Pilot Bridges (DONE)"]
    DISC["M2.5: Discovery P1 (Search, 9:16 Grid, #Tags, Saved/Creator) & TikTok UX P2 (DONE)"]
    CART["M2.6: Zero-Deploy R2 Cartridges, D1 0036 & juicekit-cartridge-import Skill (DONE)"]

    M3A["M3A / CM-1B: Cartridge Scores -> D1 Leaderboards"]
    M3B["M3B / CM-1C: Daily Gaming Challenges, Streaks & Sponsored Pilot"]
    M3C["M3C / CM-1D: Remaining 26 Static-Poster Clips (100% Moving Feed)"]
    M3D["M3D / CM-1E: Funnel, Retention & OPEX Dashboards"]
    M3E["M3E: UGC Remix Lineage & Real stats.remixes"]

    M4A["M4A / CM-2: 5 Engine-Agnostic Studio Contracts (JuiceKit/KAPLAY/Three.js)"]
    M4B["M4B / AP-1: 5-Agent Antigravity Production Plugin Benchmark"]
    M5["M5 / CM-3: Poki / CrazyGames / Android Export Adapters & Attribution"]
    M6["M6 / CM-4: Creator Economy, Rev-Share, B2B Portals & Studio Agent Team"]

    M0 --> M1 --> M2 --> DISC --> CART
    CART --> M3A
    DISC --> M3B
    CART --> M3C
    DISC --> M3D
    M2 --> M3E
    M3A --> M4A
    M3B --> M4A
    M3D --> M4A
    M4A --> M4B
    M4A --> M5
    M4B --> M6
    M5 --> M6
```

## 2. Acceptance Test Matrix

| ID | Milestone | Status | Scenario | Expected Result |
|---|---|---|---|---|
| **AT-01** | M1 | **DONE** | `FEED_CONTRACT_VERSION` & type guards | `FEED_CONTRACT_VERSION === '1.0'`; `isHostFeedMessage` and `isGameFeedEventMessage` validate genuine payloads and reject malformed objects. |
| **AT-02** | M1 | **DONE** | `GET /api/feed?tab=for-you` on clean store | Returns 28+ curated playable titles starting with `whistle-arrow`; zero Kids-isolated titles; zero synthetic counters (all stats start at `0`). |
| **AT-03** | M1 | **DONE** | Deep-link pinning `GET /api/feed?game=milo-boomerang-run` | `milo-boomerang-run` appears at index `0` without duplicates. |
| **AT-04** | M1 | **DONE** | Like & Bookmark toggles | `POST /api/social/like` & `/bookmark` toggle state idempotently per player and update live counts in `GET /api/feed`. |
| **AT-05** | M1 | **DONE** | Follow & Following tab | `POST /api/social/follow` adds `@creator` games to `GET /api/feed?tab=following`; unfollowing removes them. |
| **AT-06** | M1 | **DONE** | Comments sanitization & validation | `POST /api/social/comments/:gameId` strips HTML tags, persists text (`1..240` chars), rejects empty/oversized payloads (`400`), and lists newest-first. |
| **AT-07** | M1 | **DONE** | Report & Hide | `POST /api/social/report` hides the reported game from that viewer's subsequent `GET /api/feed` responses while leaving other viewers unaffected. |
| **AT-08** | M1 | **DONE** | Telemetry & Trending rank | `POST /api/feed/event` (`play_start`) increments play counts and lifts the game in `GET /api/feed?tab=trending`. |
| **AT-09** | M1 | **DONE** | COPPA Kids Safe Play isolation | Kids-isolated games return `403` on like/bookmark/comments and never appear in `/api/feed`. `X-Kids-Safe: 1` blocks comment writes with `403`. |
| **AT-10** | M2 | **DONE** | Gesture & scroll isolation | Browsing locks pointer events to vertical `snap-y snap-mandatory` scrolling; engaging locks feed scroll and forwards `feed:engage`. |
| **AT-11** | M2 | **DONE** | Preloading & memory budget | Only `idx` mounts live runtime; `idx ± 1` renders lightweight poster; distant slots unmount completely. |
| **AT-12** | M2 | **DONE** | Video-clip tier & mobile 3D fast-path | R2 `.webm` clips stream HTTP `206`, group `live-attract` → `video-clip` → `poster`, with `audioDetected: true` on curated clips. |
| **AT-13** | M2.6 | **DONE** | Zero-deploy R2 cartridge publish | `publish-cartridge.mjs` publishes `/games/<slug>/` + `icon.svg` + D1 row + R2 clip with zero Worker/PWA redeploy (`frost-bros`, `arcade-pack` + 13 children, `vault-breaker` → **84 live games**). |
| **AT-14** | M2.5 | **DONE** | Unified Discovery (`q`, `tag`, `creator`, `saved`, `popularTags`) | Weighted search returns `frost-bros` first, `q=piano`/`tag=kids` return `0`, 9:16 results grid launches filtered swipe feeds, URL deep links sync cleanly, TikTok UX polish live (`bdb2120`). |
| **AT-15** | M3A (`CM-1B`) | **PENDING** | Cartridge score → D1 Leaderboard | `score` / `game_over` bridge events from `/games/*` cartridges persist validated runs into `/api/scores/record` and appear in Ranks drawer & `/ranks`. |
| **AT-16** | M3B (`CM-1C`) | **PENDING** | Daily Gaming Challenges & Streak | One featured UTC Daily Challenge with shared seed, Daily Leaderboard, streak increment, and Weekly Championship rollup (plus sponsor slot readiness). |
| **AT-17** | M3C (`CM-1D`) | **PENDING** | 100% moving feed media | Remaining 26 static-poster games receive broadcast-loud R2 gameplay+music clips (`audioDetected: true`, HTTP `206`) or animated previews. |
| **AT-18** | M3E | **PENDING** | UGC remix lineage & real counter | `stats.remixes` reflects real D1 counts from `remixed_from_id` and UGC cards display clickable `"Remixed from …"` attribution. |
| **AT-19** | M4 (`CM-2` / `AP-1`) | **PENDING** | 5-Contract Studio MVP + 5-Agent Plugin Benchmark | External creator publishes a JuiceKit/KAPLAY game self-serve under the 5 contracts; 5-agent Antigravity plugin benchmarked on 1 KAPLAY game vs single-agent baseline. |
| **AT-20** | M5 (`CM-3`) | **PENDING** | External portal export & attribution | At least one external adapter (Poki or CrazyGames) builds a compliant SDK-wrapped package with policy/exclusivity checklist and measurable referral attribution. |
