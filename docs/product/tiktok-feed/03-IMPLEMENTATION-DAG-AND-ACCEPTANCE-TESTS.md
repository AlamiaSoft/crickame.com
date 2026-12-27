# Implementation DAG & Acceptance Tests — TikTok-Style Instant-Play Feed

> **Branch:** `feat/tiktok-feed-juicekit`

## 1. Implementation Dependency DAG

```mermaid
flowchart TD
    M0["M0: Branch, Teardown, PRD, Architecture & DAG"]
    M1A["M1A: packages/shared feed-contract.ts"]
    M1B["M1B: packages/game-engine feed-catalog.ts (28 Curated)"]
    M1C["M1C: D1 Migration 0035_tiktok_feed_and_social.sql"]
    M1D["M1D: workers/api feed.ts (/api/feed + /api/social/*)"]
    M1T["M1T: feed-social.test.ts + Full Vitest Gate"]
    M2A["M2A: Universal Sandboxed Feed Player & Bridge"]
    M2B["M2B: Vertical Snap Feed UI on / (For You, Following, Trending)"]
    M2C["M2C: Embed FeedEmbedController in Pilot Games"]
    M3["M3: /studio Remix Loop & Multi-Target Export Scaffolds"]

    M0 --> M1A
    M0 --> M1B
    M0 --> M1C
    M1A --> M1D
    M1B --> M1D
    M1C --> M1D
    M1D --> M1T
    M1T --> M2A
    M1T --> M2B
    M2A --> M2B
    M2B --> M2C
    M2B --> M3
```

## 2. Acceptance Test Matrix

| ID | Milestone | Scenario | Expected Result |
|---|---|---|---|
| **AT-01** | M1 | `FEED_CONTRACT_VERSION` & type guards | `FEED_CONTRACT_VERSION === '1.0'`; `isHostFeedMessage` and `isGameFeedEventMessage` validate genuine payloads and reject malformed objects. |
| **AT-02** | M1 | `GET /api/feed?tab=for-you` on clean store | Returns 28+ curated playable titles starting with `whistle-arrow`; zero Kids-isolated titles (`piano`, `bubbles`, etc.); zero synthetic fake counters (all stats start at `0`). |
| **AT-03** | M1 | Deep-link pinning `GET /api/feed?game=milo-boomerang-run` | `milo-boomerang-run` appears at index `0` without duplicates. |
| **AT-04** | M1 | Like & Bookmark toggles | `POST /api/social/like` & `/bookmark` toggle state idempotently per player and update live counts in `GET /api/feed`. |
| **AT-05** | M1 | Follow & Following tab | `POST /api/social/follow` adds `@creator` games to `GET /api/feed?tab=following`; unfollowing removes them. |
| **AT-06** | M1 | Comments sanitization & validation | `POST /api/social/comments/:gameId` strips HTML tags, persists text (`1..240` chars), rejects empty/oversized payloads (`400`), and lists newest-first. |
| **AT-07** | M1 | Report & Hide | `POST /api/social/report` hides the reported game from that viewer's subsequent `GET /api/feed` responses while leaving other viewers unaffected. |
| **AT-08** | M1 | Telemetry & Trending rank | `POST /api/feed/event` (`play_start`) increments play counts and lifts the game in `GET /api/feed?tab=trending`. |
| **AT-09** | M1 | COPPA Kids Safe Play isolation | Kids-isolated games (`piano`, `bubbles`) return `403` on like/bookmark/comments and never appear in `/api/feed`. `X-Kids-Safe: 1` blocks comment writes with `403`. |
| **AT-10** | M2 | Gesture & scroll isolation | Browsing locks pointer events to vertical `snap-y snap-mandatory` feed scrolling; engaging locks feed scroll (`overflow-hidden`) and forwards `feed:engage`. |
| **AT-11** | M2 | Preloading & memory budget | Only `idx` mounts live game runtime; `idx ± 1` renders lightweight poster; distant slots unmount completely. |
| **AT-12** | M2/M3 | Zero regressions + Studio Remix | Existing 753 tests stay green; Remix button opens `/studio` preloaded with source game context; direct SEO game URLs stay HTTP 200. |
