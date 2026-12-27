# PRD & Competitive Teardown — GAMEPAD.win TikTok-Style Instant-Play Feed

> **Branch:** `feat/tiktok-feed-juicekit`  
> **Status:** Approved for Milestone 0–3 execution  
> **Date:** 2026-12-27

## 1. Product Objective

Transform **GAMEPAD.win** into a **mobile-first, TikTok-style vertical instant-play gaming feed** powered by our existing catalog (75 entries), Creator Studio V2, Cloudflare D1/Workers stack, and upstream **JuiceKit (`@alamiasoft/juicekit-shell-core` / `@alamiasoft/juicekit-shell`)**.

**Core principles:**
1. **The feed is the home screen (`/`):** Open app → see a curated game poster/live stage immediately → tap to play instantly, swipe up/down for the next/previous game.
2. **Preserve all existing hubs & SEO routes:** `/categories`, `/puzzles`, `/arcade`, `/board`, `/cards`, `/studio`, `/ranks`, `/stats`, and every direct game URL remain untouched and accessible via navigation and search engines.
3. **Strict Kids Safe Play COPPA isolation:** `/kids`, `/piano`, `/bubbles`, `/learn` stay completely isolated — zero ads, zero paywalls, zero comments, zero social rail, zero leakage into `/api/feed` or `/api/social/*`.
4. **Zero synthetic data:** Every like, bookmark, follow, comment, play count, and leaderboard score is backed by real Cloudflare D1 tables. Clean states display empty prompts instead of fake handles or inflated counters.
5. **Create Once, Publish Everywhere:** Creators remix/build in Creator Studio V2 and export through JuiceKit's target scaffolds (`gamepad-win`, `pwa`, `poki`, `crazygames`, `android-twa`, and future Luau/3D adapter).

## 2. Competitive Teardown

| Competitor | Strengths | Gaps / Risks | GamePad.win Advantage |
|---|---|---|---|
| **PlayOnYes** (`playonyes.com`) | Zero-download vertical swipe feed; live/animated full-screen previews; tap-to-play; persistent leaderboards & favorites | Closed library; no deep remixing or multi-target creator export | Real **75-game catalog** + **Creator Studio V2** + **JuiceKit export** |
| **Spielwerk** | One-thumb scrollable AI mini-game feed; strong prompt-to-play + social forking/remixing loop; likes/comments/leaderboards | Micro-toy scope; limited progression depth & no cross-portal SDK exports | Full multi-stage games (Trick-Shot Pack, Splash Buster 3D, Woodland Trail, Daily Puzzles) + AI generation + remix lineage |
| **Swip** (`playswip.com`) | Lightweight iframe sandbox SDK (`swip-sdk.js`); smooth browser swipe feed; zero forced ad breaks between micro-rounds | Basic discovery & limited creator monetization/economy | Bidirectional **`feedContractVersion: "1.0"`** bridge + D1 wallets, passes, house ads (`ad_free` respected), and Creator Studio |

## 3. AI Studio Prototype Reusability Audit

Evaluated `C:\Users\ali\Downloads\sunbeam-drift-—-juicekit+-engine (2)` (identical `src/` to `(1)`) and `sunburst-hop-project/sunburst-hop`:

| Source Module | Decision | Rationale |
|---|---|---|
| `GameFeedView.tsx` & `App.tsx` shell layout | **Reuse UX blueprint** | Vertical `snap-y snap-mandatory`, `engaged` vs `browsing` scroll lock, top `For You \| Following \| Trending` bar, right ergonomic action rail (Like, Comments, Ranks, Remix, Share, Save, Report), desktop left nav rail + `xl:` context drawer, mobile slide-up drawers, `↑/↓` keys, `/?game=<slug>` deep links. Convert Tailwind v4 opacities to v3 and map tokens to our Luminous 3D `--gp-*` theme. |
| `ActiveGameHost` / `PreloadedGamePoster` | **Replace** | Only ran 5 local POC specs. Replaced by **Universal Sandboxed Feed Player** supporting any `GAME_CATALOG` route via sandboxed `<iframe>` + `feedContractVersion: "1.0"` bridge and Creator Studio V2 inline packages. |
| `src/platform/store.ts` | **Reject** | `localStorage`-only POC with hardcoded fake stats/comments (`@alpine_kai`, `6240 plays`). Replaced by real D1 migration `0035_tiktok_feed_and_social.sql` + `/api/feed` & `/api/social/*`. |
| `src/juicekit-plus/*` & `src/juicekit/pro/*` | **Reject** | Superseded by upstream `@alamiasoft/juicekit-shell-core` & `@alamiasoft/juicekit-shell`. |
| `CreatorStudioView.tsx` & `gameSpec.ts` | **Reject** | Our existing Creator Studio V2 (`/studio`, World Studio, Sprite Creator, 2D+3D parity, 25 MCP tools) is far ahead; wire Remix/Create directly to `/studio`. |
| `sunburst-hop`, `frostBros`, `sunbeamDrift`, `vanguardIX` | **Optional future games** | Clean standalone games that can be added to the feed catalog later. |

## 4. Curated Launch Feed Roster (28 Titles)

Alternates action, trick-shots, platformers, physics breakers, and snappy daily puzzles across the opening swipes (all non-external, non-Kids, non-`comingSoon`):
`whistle-arrow`, `woodland-trail`, `splash-buster`, `gridlock`, `milo-boomerang-run`, `skyburst`, `blade-boomerang`, `orbit-snap`, `tower-toppler`, `critterlink`, `boomerang-shot`, `melashot`, `portal-bankshot`, `orbital-defense`, `ricochet-sniper`, `pinball-escalator`, `magnet-slingshot`, `dual-thumb-crossfire`, `orbit-blaster`, `sonar-sniper`, `prism-splitter`, `prism-break`, `merge-rush`, `brickit`, `cosmic-dash`, `circuit-run`, `orbitlink`, `hellfire-rider`.

Remaining eligible non-Kids, non-external, playable titles in `GAME_CATALOG` and public `arcade_games` appear after the curated opener and can surface dynamically via `trending` and `following`.
