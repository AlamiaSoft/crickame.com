# 02 — Reusable Game Engine Architecture

## Architectural objective

Provide a stable, domain-neutral lifecycle contract so a new game can be added without modifying the runtime or existing cricket game rules.

The existing `@crickiq/game-engine` package already contains cricket-specific functions. Preserve those exports. Add generic contracts, registry and runtime as separate modules within the package for now. If generic engine usage grows materially, extract it into a dedicated workspace package in a separately reviewed change.

## Layer boundaries

```text
CrickIQ Web PWA
  ├── Cricket IQ screens (existing)
  └── Games lobby + per-game UI
           │
           ▼
Game API (Hono / Cloudflare Worker)
  ├── Registry lookup and availability
  ├── Session lifecycle endpoints
  ├── Server-side adapter validation
  ├── Canonical score calculation
  └── Leaderboard and game analytics
           │
           ▼
Universal Game Runtime (@crickiq/game-engine)
  ├── GameManifest / GameAdapter contracts
  ├── GameRegistry
  ├── RuntimeSession lifecycle
  ├── Command dispatch
  └── Completion validation contract
           │
           ├── GridLock adapter (first implementation)
           └── Future independent adapters
           │
           ▼
D1 shared platform tables
  ├── games
  ├── game_sessions
  └── game_events
```

## Core contracts

### GameManifest

Required metadata:

- Stable immutable `id` and URL-safe `slug`.
- Human-readable `name` and `description`.
- Semantic `version` and `contractVersion`.
- `status`: draft, active or disabled.
- `mode`: daily, endless or multiplayer (only daily is in scope now).
- Supported difficulty labels and public presentation metadata.

Never use display names as identifiers. A slug change requires an explicit route migration.

### GameAdapter

Each game adapter owns:

- `manifest`
- `createInitialState(config, context)`
- `applyCommand(state, command, config, context)`
- `validateCompletion(state, config, context)`
- `calculateScore(state, config, context)`

The adapter is deterministic for the same config, state, command and context. It must not read the database, access network APIs, inspect browser state or mutate global state. Persistence and transport belong to the API layer.

### GameRegistry

Registry responsibilities:

- Register adapters during Worker bootstrap.
- Reject duplicate IDs and slugs.
- Validate slug format and required manifest fields.
- Return a stable sorted list of manifests.
- Resolve a game by ID or slug.
- Never execute dynamically uploaded code or import arbitrary modules from user-controlled values.

The registry is code-defined and allow-listed. Database status controls operational enable/disable; it does not turn D1 records into executable plugins.

### Runtime session

A runtime session carries:

- Session ID, game ID and game version.
- Player ID and challenge date.
- Lifecycle status: active, completed or abandoned.
- Current state and monotonically increasing revision. The Worker persists `state_json` and uses compare-and-swap on `revision` when saving progress.
- Server-created start/completion timestamps.

Runtime transitions must be pure and deterministic. A command is accepted only for an active session. Completion is a separate operation and must call adapter validation before scoring.

## Lifecycle

1. **Discover:** registry + persisted game status.
2. **Challenge:** retrieve the public daily config; never expose private answer material.
3. **Start/resume:** create or return the unique player/game/date session.
4. **Play:** client renders state and applies optimistic UI commands; a debounced state endpoint persists validated progress using optimistic revision checks. Server remains authoritative for final validation.
5. **Complete:** server loads canonical challenge config, validates submitted state, derives elapsed time from server timestamps and computes score.
6. **Persist:** conditional state transition from active to completed; unique constraints prevent duplicate ranked results.
7. **Compete:** leaderboard queries canonical completed sessions.
8. **Measure:** append immutable game events and aggregate admin KPIs.

## Engine invariants

- Game-specific rules never enter generic runtime code.
- The client never chooses the canonical score, completion timestamp or leaderboard rank.
- Every request is scoped to an authenticated/anonymous player ID and a game session.
- A session can transition to completed at most once.
- Duplicate completion requests return the already persisted result; they do not award points again.
- Future puzzle definitions are not accessible before their release date.
- Challenge dates use server time, not client-supplied timezone/date.
- Game version and challenge schema version are persisted for historical compatibility.
- Adapter failures fail closed; they never produce a successful score.
- No arbitrary code execution, eval, dynamic remote imports or user-provided adapters.

## Persistence boundary

The engine is pure TypeScript and does not import Hono, Cloudflare types, D1, React or browser APIs. Adapters may optionally expose `validateProgress` for safe persistence of incomplete client state. The Worker translates HTTP payloads to adapter inputs and persists outputs. This keeps unit tests fast and permits reuse by admin tooling, offline validation and future runtimes.

## Scaling decision

Do not introduce Durable Objects, queues, WebSockets, Redis or a separate game service for this phase. D1 is sufficient for daily sessions and leaderboard reads. Add stronger primitives only when measured contention, concurrency or product requirements justify them.
