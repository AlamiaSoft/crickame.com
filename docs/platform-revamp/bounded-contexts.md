# GamePad Bounded Contexts and Layered Architecture (P3-01, P3-02)

**Version:** 1.0.0  
**Phase:** P3 — Target Architecture, Domain Model, and Contracts  
**Status:** RATIFIED  
**Governing Specs:** [`specs/001-platform-vision-and-shell/spec.md`](../specs/001-platform-vision-and-shell/spec.md), [`specs/002-category-catalogues-and-experiences/spec.md`](../specs/002-category-catalogues-and-experiences/spec.md), [`specs/003-player-identity-and-progression/spec.md`](../specs/003-player-identity-and-progression/spec.md), [`specs/004-realtime-rooms-and-communication/spec.md`](../specs/004-realtime-rooms-and-communication/spec.md), [`specs/005-economy-and-user-journeys/spec.md`](../specs/005-economy-and-user-journeys/spec.md)

---

## 1. Executive Summary

GamePad is architected as a modular, domain-driven multi-category gaming platform running on Cloudflare's Edge (Workers, D1, Durable Objects, R2, Assets). To avoid coupling game mechanics to multiplayer infrastructure, database storage, or visual presentation, GamePad establishes **9 cleanly separated Bounded Contexts** governed by unidirectional dependencies and strict trust boundaries.

```mermaid
flowchart TD
    subgraph ClientSurfaces ["Client Surfaces (PWA Shell)"]
        WebShell["PWA Play Shell (DOM / Web Components)"]
        AdminDashboard["Admin & Content Ops Dashboard"]
    end

    subgraph EdgeGateway ["Cloudflare Edge API Gateway"]
        AuthWorker["API Gateway & Session Hydration (/api/session)"]
        MediaWorker["Media Upload Gateway (Voice Notes -> R2)"]
    end

    subgraph RealtimeCoordination ["Authoritative Realtime State"]
        RoomDO["GamePad Room (Cloudflare Durable Object)"]
        BotProxy["AI Bot Proxy Runner (10s Grace Timer)"]
    end

    subgraph DomainEngines ["Domain & Category Engines (Zero Network/IO)"]
        BaseEngine["GamePad Base Engine & GDK"]
        CardEngine["Card Category Engine (Tricks, Melds, Seating)"]
        PuzzleEngine["Puzzle Category Engine (Seeds, Grids, Solvers)"]
        KidsEngine["Kids Category Engine (Safe Bands, Audio Guidance)"]
    end

    subgraph PersistenceLayer ["Edge Persistence & Storage"]
        D1DB[("Cloudflare D1 SQL (Identity, Ledgers, Streaks)")]
        R2Bucket[("Cloudflare R2 (Voice Notes, 7-Day TTL)")]
    end

    WebShell --> EdgeGateway
    WebShell <== "WebSocket WSS" ==> RoomDO
    AdminDashboard --> AuthWorker
    EdgeGateway --> D1DB
    MediaWorker --> R2Bucket
    RoomDO --> DomainEngines
    RoomDO -. "Flush Match Results" .-> D1DB
    RoomDO --> BotProxy
```

---

## 2. Bounded Context Map (P3-01)

| Context | Purpose & Responsibility | Data Ownership | External Integrations |
|---|---|---|---|
| **Identity & Access Management (IAM)** | Authentication, player accounts, guardian/child relationships, credential verification, session token lifecycle. | `players`, `identities`, `child_profiles`, `sessions` | Google OAuth 2.0 |
| **Catalog & Manifest Registry** | Metadata, capabilities, assets, categorization, feature flags, configuration schemas for all games. | `game_manifests`, `game_configs`, `category_catalogs` | CDN / Cloudflare Assets |
| **GamePad Base Engine (GDK)** | Pure state-machine lifecycle, command validation, event dispatch, time/randomness abstraction, render contracts. | Pure in-memory state; zero database footprint | None (Pure domain library) |
| **Category Engines** | Specialized domain rules for Cards (tricks, trump, penalty), Puzzles (daily seeds, solvers), Kids (child safety, narration). | Pure state models; category-specific rules | None (Sub-packages of Base Engine) |
| **Realtime Rooms & Match Orchestrator** | Authoritative room lifecycle, seat management, turn orchestration, disconnection grace timers (10s), bot proxy substitution. | Durable Object storage (in-memory + DO SQLite during match) | Cloudflare Durable Objects |
| **Economy & Ledger** | Play credits, daily stipend, match entry, reward settlement. Pure double-entry ledger. Zero client authority. | `wallets`, `credit_ledger`, `reward_entitlements` | In-game non-gambling rules |
| **Communication & Voice** | Ephemeral voice notes (opus/webm), R2 storage with 7-day lifecycle, in-room text/emotes, moderation filtering. | `voice_messages` metadata in D1, audio objects in R2 | Cloudflare R2 |
| **Progress, Streaks & Leaderboards** | Daily puzzle streaks, category mastery, competitive ranks, consolidated session read (`GET /api/session`). | `streaks`, `daily_puzzle_completions`, `leaderboards` | Sub-20ms atomic D1 batch |
| **Admin & Content Ops** | Game publishing, content generation, feature flag toggles, player risk flags, moderation audits. | `audit_logs`, `content_schedules`, `admin_roles` | Admin dashboard |

---

## 3. Layered Architecture & Component Boundaries (P3-02)

To ensure high maintainability, portability, and zero token waste during AI agent authoring, the repository enforces a 4-tier layered architecture:

```mermaid
classDiagram
    direction TB
    class Tier4_Presentation {
        <<Tier 4: Apps & UI>>
        apps/web (PWA Shell, Category Views, DOM Renderers)
        apps/admin (Admin Console, Moderation Tools)
    }
    class Tier3_Realtime_Edge {
        <<Tier 3: Edge Workers & Realtime>>
        workers/api (Hono API, Session Hydrator, Ledger Router)
        workers/api/rooms (Cloudflare Durable Objects, Bot Proxy)
    }
    class Tier2_Category_Engines {
        <<Tier 2: Category Engines>>
        packages/card-engine (Tricks, Suits, Dealing, Penalty)
        packages/puzzle-engine (Grids, Solvers, Move Budgets)
        packages/kids-engine (Audio Prompts, Safe Bands)
    }
    class Tier1_Base_Contracts {
        <<Tier 1: Core Foundation & Contracts>>
        packages/shared (DTOs, Commands, Events, Errors)
        packages/base-engine (GDK Lifecycle, Reducer, Render Adapter)
    }

    Tier4_Presentation ..> Tier3_Realtime_Edge : HTTP / WSS
    Tier3_Realtime_Edge ..> Tier2_Category_Engines : Imports Rules
    Tier3_Realtime_Edge ..> Tier1_Base_Contracts : Imports Contracts
    Tier2_Category_Engines ..> Tier1_Base_Contracts : Implements Engine
```

### Layer Rules & Invariants:
1. **Tier 1 (Core Foundation):** Has ZERO dependencies on other monorepo packages. Exports pure TypeScript types, interfaces, validation schemas, and base engine primitives.
2. **Tier 2 (Category Engines):** Depends ONLY on Tier 1. Zero network calls, zero file I/O, zero DOM references. Completely runnable and testable inside pure Node/Vitest environments.
3. **Tier 3 (Edge Workers & Realtime):** Owns Cloudflare bindings (D1, Durable Objects, R2, KV). Implements authoritative room reducers by composing Category Engines. Persists match outcomes into D1.
4. **Tier 4 (Presentation):** Consumes Tier 1 for contracts and DTOs. Renders UI using pure DOM/CSS/SVG by default, with optional canvas adapter for special graphical effects. Never bypasses Tier 3 for game state mutations.

---

## 4. Platform Service Ownership

| Service / Subsystem | Primary Owner | Secondary Owner | Read Invariant | Write Invariant |
|---|---|---|---|---|
| `/api/session` | API Gateway (`workers/api`) | Identity Context | Single D1 batch (<20ms) | Read-only aggregation |
| `GamePadRoomDO` | Realtime Context | GDK Runner | Local DO memory | Authoritative WS message sequence |
| `/api/wallet/*` | Ledger Context | API Gateway | D1 Wallet Row | Immutable ledger append only |
| `/api/media/voice` | Communication Context | API Gateway | Presigned R2 URL | 7-day TTL lifecycle |
| `/api/admin/*` | Admin Context | IAM Context | Session + RBAC | Append audit log on every write |
