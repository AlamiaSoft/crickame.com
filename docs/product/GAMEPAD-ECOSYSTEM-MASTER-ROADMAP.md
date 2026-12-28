# GAMEPAD.win — Ecosystem Master Roadmap

> **Status:** Approved Strategic Direction (2026-12-28)  
> **Branch:** `feat/tiktok-feed-juicekit`  
> **Source Strategy:** `C:\Users\ali\Downloads\ChatGPT_GamePad-Strategy-Advice_20261228-1808.md`  
> **Companion Specs:**
> - [GAMEPAD-AI-PRODUCTION-FRAMEWORK-PRD.md](./GAMEPAD-AI-PRODUCTION-FRAMEWORK-PRD.md)
> - [ADR-011 — Ecosystem Contracts & Portable Production Agents](../../.ai/permanent/adr/ADR-011-ecosystem-contracts-and-portable-production-agents.md)
> - [TIKTOK-FEED-AND-CREATE-ONCE-PUBLISH-EVERYWHERE.md](./TIKTOK-FEED-AND-CREATE-ONCE-PUBLISH-EVERYWHERE.md)
> - [TikTok Feed Implementation DAG & Acceptance Tests](./tiktok-feed/03-IMPLEMENTATION-DAG-AND-ACCEPTANCE-TESTS.md)

---

## 1. Strategic Identity & Four Capabilities of One Platform

**Identity:** **Gaming Ecosystem (Option B)** with **JuiceKit + GamePad AI Production Framework (Option C)** as strategic Alamia technology assets.

**Core Flywheel:**
> **Create once → Publish everywhere → Discover anywhere → Bring players back to GamePad.**

GAMEPAD.win is not a single-purpose gaming portal with a vertical feed. It is four interconnected capabilities sharing one runtime, account, and data layer:

| Capability | Role | Primary Users |
|---|---|---|
| **GamePad Discover** | Vertical instant-play swipe feed, Search, `#Hashtags`, Daily Challenges, leaderboards, social interactions | Players |
| **GamePad Studio** | Engine-agnostic creation, remixing, testing, packaging, and publishing (GamePad default) | Creators & Developers |
| **GamePad Creators** | Creator profiles, portfolios, followers, collections, challenges, and creator earnings | Indie Creators |
| **GamePad Network** | External distribution adapters, sponsored challenges, developer analytics, ads & monetization | Brands, Publishers & Developers |

**Shared Technology Foundation:** Alamia JuiceKit (OSS + Pro), KAPLAY.js, Three.js, standardized manifests, export adapters, and unified telemetry.

---

## 2. Baseline Audit — Already Shipped vs. Needs Development

Do **not** rebuild shipped infrastructure. Treat the following split as authoritative (as of 2026-12-28 on `feat/tiktok-feed-juicekit`):

### Already Shipped (Live)
- **Instant-Play Feed (`/` / `feed.html`):** **84 live games** (`21` live-attract self-playing, `37` broadcast-loud video+music clips on R2 with HTTP `206` Range streaming, `26` static posters).
- **Discovery Phase 1 (`bdb2120`):** Consolidated `GET /api/feed` with weighted `?q=`, `?tag=`, `?creator=`, `?saved=1`, `?mode=`, and `popularTags`; 9:16 `FeedResultsGrid`; `FeedDiscoverOverlay` (search debounce, recent searches, trending `#hashtags` ribbon, quick filters, `Swipe #<tag> Feed`); URL deep links; offline parity.
- **TikTok UX Phase 2 (`bdb2120`):** Double-tap-to-like floating heart burst (`adultSound.playPop()` + haptic), one-time swipe-up hint, post-`game_over` `Replay` / `Next Game ↓` overlay, actionable empty `Following` state.
- **Social Backend (`0035_tiktok_feed_and_social.sql`):** D1-backed likes, bookmarks, creator follows, sanitized comments, report-and-hide, telemetry events, strict COPPA Kids isolation.
- **Zero-Deploy Cartridge Pipeline (`0036_game_cartridges.sql`, `fad727a`):** R2 `gamepad-cartridges` + D1 registry, `/kit/gamepad-cartridge-bridge.js` (`feedContractVersion: "1.0"`), multi-game pack child routing, and reusable [skills/juicekit-cartridge-import/SKILL.md](../../skills/juicekit-cartridge-import/SKILL.md) (`frost-bros`, `arcade-pack` + 13 children, `vault-breaker`).
- **Creator Studio V2 Foundation:** World Studio, Sprite Creator, Factory V2 capabilities, 2D+3D parity, and 25 creator / 29 admin MCP tools (`ADR-010`).
- **Monetization Plumbing:** D1 `player_wallets`, 4 coin-funded passes, `GamePadAdNetworkAdapter`, Stripe/Paddle webhook bridge (`workers/api/src/billing.ts`), and Paddle integrated on `juicekit.gamepad.win`.
- **Mobile Chrome PWA Installability (`6d6b14a`):** Valid PNG manifest icons (`any` / `maskable`), zero installability errors.

### Still Needed
1. **Cartridge score persistence:** Wire `score` / `game_over` bridge events from `/games/*` cartridges into D1 leaderboards (`/api/scores/record`).
2. **Daily Gaming Challenges:** Unified Daily Game, Daily Challenge, Daily Leaderboard, Daily Streak, Weekly Championship, and Creator Challenge loop.
3. **Feed media completeness:** Record/attach animated gameplay+music clips for the remaining **26** static-poster games.
4. **UGC remix lineage:** Real `stats.remixes` aggregation and `"Remixed from …"` card attribution.
5. **5 Formal Studio Contracts:** Engine-agnostic Project, Runtime, Export, Publishing, and Monetization contracts separating JuiceKit OSS, JuiceKit Pro, and Creator Studio tiers.
6. **Funnel & OPEX Dashboards:** Real tracking of feed conversion, session completion, retention, creator output, and hosting/payment net margin.
7. **AI Production Team POC (`AP-1`):** 5-agent native Antigravity plugin benchmarked on one KAPLAY game.
8. **External Distribution Adapters (`CM-3`):** Poki, CrazyGames, and Android/TWA SDK wrappers with policy/exclusivity checklists.

---

## 3. Five Protected Architectural Contracts

Creator Studio must remain **engine-agnostic** — JuiceKit is the deepest first-class integration, not a hard lock-in.

| Contract | Invariant / Responsibility | Key Failure Mode Prevented |
|---|---|---|
| **1. Game Project Contract** | Standardized manifest, engine declaration, assets, configuration, and semantic version across all authoring sources | Fragile per-engine project formats |
| **2. Runtime Contract** | Common lifecycle baseline (`ready`, `pause`, `resume`, `score`, `stage_clear`, `game_over`, `replay`, `analytics`) with optional engine-specific extensions for JuiceKit, KAPLAY, and Three.js | Forcing dissimilar engines into broken lowest-common-denominator APIs |
| **3. Export Contract** | Each destination implements its own adapter and capability declaration (GamePad native default, Poki, CrazyGames, Android/TWA) | Hardcoded export hacks per portal |
| **4. Publishing Contract** | Versioning, immutable builds, release states, rollbacks, and destination-specific metadata/review status | Confusing technical export with platform approval |
| **5. Monetization Contract** | Strict separation between JuiceKit licensing (OSS/Pro), Creator Studio subscriptions, GamePad player economy, external portal ads, and creator earnings | Accidentally giving away Pro value inside free Studio or mixing portal ad revenue with player wallets |

### Destination Capability Matrix

| Capability | GamePad.win (Default) | Poki | CrazyGames | Android / TWA |
|---|---|---|---|---|
| **HTML5 Build** | Yes | Yes | Yes | Wrapped |
| **Platform SDK** | Native (`feedContractVersion: "1.0"`) | Adapter | Adapter | Native / Billing |
| **Leaderboards** | Native (D1) | Platform-specific | Platform-specific | Platform-specific |
| **Monetization** | GamePad Ads / Passes | Portal-controlled | Portal-controlled | Store-compliant |
| **Submission** | Direct (Zero-Deploy) | Curated Review | Review | Store Review |
| **Return Attribution** | Native | Permitted branding/campaign only | Permitted branding/campaign only | Deep-link |

### Commercial Separation: JuiceKit OSS vs. Pro vs. Creator Studio
- **JuiceKit OSS (MIT):** Core runtime, community adoption, self-hosting; supported inside Creator Studio without forcing a Pro purchase.
- **JuiceKit Pro (Paddle — lifetime licence / subscription):** Commercial licensing, premium components, monetization/compliance bridge, advanced tooling, and export utilities.
- **GamePad Creator Studio (Free + Paid tiers):** Managed authoring, cloud workspace, AI production agents, publishing, and analytics.

---

## 4. Primary Retention & Sponsorship Wedge: Daily Gaming Challenges

Build on existing D1 daily-puzzle, streak, and leaderboard foundations (no separate subsystem):

- **Daily Game:** One featured instant-play game per UTC day.
- **Daily Challenge:** Same seed/objective for all players.
- **Daily Leaderboard:** Ranked comparison via D1 leaderboards.
- **Daily Streak:** Consecutive-day participation rewards.
- **Weekly Championship:** Aggregated standing across selected daily games.
- **Creator Challenge:** Community competitions driving creator submissions.

**Why prioritize this in `CM-1`:** High daily return intent, organic social competition without real-time multiplayer overhead, works across casual genres, and provides natural inventory for sponsored challenge pilots.

---

## 5. Revenue-First Commercial Milestones (`CM-1` → `CM-4`)

Each milestone is an **investment gate** — do not build the full ecosystem before generating repeatable revenue.

### Financial Targets (Net of payment fees, refunds, taxes, rev-share, support)
1. **OPEX Coverage:** Hosting, edge infrastructure, essential APIs, and services.
2. **Product Profitability:** Net positive margin after operating and distribution costs.
3. **Growth Capital:** Reinvestment budget for content, marketing (SEO/AEO/AI visibility), and expansion.

### Prioritized Revenue Streams
- **Immediate:** JuiceKit Pro lifetime licence & subscription (Paddle live on `juicekit.gamepad.win`).
- **Early:** GamePad ads, `ad_free` / VIP passes, and one sponsored Daily Challenge pilot.
- **Post-MVP:** Creator Studio subscriptions & AI production credits/presets.
- **Later / B2B:** Third-party publishing rev-share, white-label gaming portals, AI game creation as a service, developer analytics SaaS.

### Commercial Gate Matrix

| Milestone | Scope | Exit Gate (Go / No-Go) |
|---|---|---|
| **CM-1: Initial Revenue** *(Next 30 Days)* | Launch JuiceKit OSS/Pro via Paddle; gameplay quality (cartridge score persistence, remaining 26 clips); Daily Gaming Challenges; core funnel & OPEX dashboards; first sponsored challenge pilot | First repeatable revenue covering progress toward OPEX |
| **CM-2: Creator Studio MVP + Agent POC** | Enforce the 5 architectural contracts; unified JuiceKit + KAPLAY + Three.js adapters; self-serve publish to GamePad; `AP-1` 5-agent Antigravity plugin benchmark | An external creator builds and publishes to GamePad without owner intervention |
| **CM-3: External Distribution Flywheel** | Build Poki & CrazyGames SDK export adapters + pre-flight compliance checklists (respecting web-exclusivity rights); submit flagship GamePad games; measure referral attribution & destination revenue | At least one external channel demonstrates measurable commercial return or verified referral lift |
| **CM-4: Creator Economy & B2B Network** | Creator subscriptions, remix lineage & rev-share, developer analytics SaaS, B2B white-label portals / sponsored custom games, `AP-3` Creator Studio natural-language agent team | Active non-player revenue from creators, developers, or B2B clients |

> **External Portal Policy Guardrail:** Treat Poki and CrazyGames as independent revenue-generating distribution channels — never embed unauthorized promotional redirects. Use only permitted developer branding, creator identity, and campaign attribution.

---

## 6. Core Funnel & Retention KPIs

An 84-game catalog is only valuable if players launch, finish, return, and create. Track:

- Feed impression → game launch conversion
- Game launch → completed session conversion
- Average play duration per session
- Replay rate (post-run `Replay` vs exit)
- D1 and D7 retention
- Games saved per active user
- Games created and published per creator
- External portal referral attribution (clicks, sessions, retention)
- Net margin vs. OPEX (`JuiceKit` sales, ads, passes, sponsorships)

---

## 7. Master Execution DAG

```mermaid
flowchart TD
    DONE["Shipped: 84-Game Feed, Discovery P1/P2, Zero-Deploy R2, Studio V2, Paddle"]
    CM1A["CM-1A: JuiceKit OSS/Pro Launch (Paddle)"]
    CM1B["CM-1B: Cartridge Scores -> D1 Leaderboards"]
    CM1C["CM-1C: Daily Gaming Challenges & Streaks"]
    CM1D["CM-1D: Remaining 26 Static-Poster Clips"]
    CM1E["CM-1E: Funnel, Retention & OPEX Dashboards"]
    AP1["AP-1: 5-Agent Antigravity Plugin POC"]
    CM1G["Gate CM-1: First Repeatable Revenue"]
    CM2["CM-2: 5 Studio Contracts + Engine-Agnostic MVP"]
    AP2["AP-2: LangGraph / Agno / OpenHands Benchmark + Model Routing"]
    CM2G["Gate CM-2: Self-Serve External Creator Publish"]
    CM3["CM-3: Poki / CrazyGames Export Adapters & Attribution"]
    AP3["AP-3: Creator Studio Natural-Language Agent Team"]
    CM4["CM-4: Creator Economy, Remix Rev-Share & B2B White-Label"]

    DONE --> CM1A
    DONE --> CM1B
    DONE --> CM1C
    DONE --> CM1D
    DONE --> CM1E
    DONE --> AP1
    CM1A --> CM1G
    CM1B --> CM1G
    CM1C --> CM1G
    CM1E --> CM1G
    CM1G --> CM2
    AP1 --> AP2
    CM2 --> CM2G
    AP2 --> AP3
    CM2G --> CM3
    CM2G --> AP3
    CM3 --> CM4
    AP3 --> CM4
```

*Note: `CM-3` (external portal adapters) is intentionally gated behind `CM-1` and `CM-2` so export complexity never delays initial revenue or core publishing stability.*
