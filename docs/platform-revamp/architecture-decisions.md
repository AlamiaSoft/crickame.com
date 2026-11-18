# GamePad Architecture Decisions

**Status:** Approved baseline — 18 November 2026  
**Approval:** Product owner approved the recommended OSS foundation in the planning conversation.  
**Scope:** Technology and architectural direction for the GamePad multi-category platform.  
**Implementation status:** Decisions are approved; production integration and exact dependency-version validation remain subject to the DAG's proof and quality gates.

These decisions supersede the provisional positions in [the OSS foundation assessment](./oss-foundation-assessment.md). They do not authorize bulk dependency installation or production rollout.

## Decision summary

| ADR | Decision | Status |
|---|---|---|
| GP-ADR-001 | TypeScript, Vite, Tailwind CSS, Workbox | Accepted |
| GP-ADR-002 | Cloudflare Workers, Hono, D1, R2 | Accepted |
| GP-ADR-003 | Cloudflare Durable Objects for authoritative realtime rooms | Accepted |
| GP-ADR-004 | Build and own the GamePad Base Engine | Accepted |
| GP-ADR-005 | Separate Card, Puzzle, Kids, and future category engines | Accepted |
| GP-ADR-006 | DOM/CSS/SVG as default rendering technology | Accepted |
| GP-ADR-007 | Phaser 4 as an optional 2D renderer behind an adapter | Accepted |
| GP-ADR-008 | Do not adopt PixiJS or boardgame.io as baseline runtime dependencies | Rejected for baseline; reconsider only against a concrete requirement |
| GP-ADR-009 | Do not adopt Colyseus; use Durable Objects as the room coordination foundation | Rejected for baseline |
| GP-ADR-010 | MediaRecorder + R2 for asynchronous voice messages | Accepted |
| GP-ADR-011 | Defer live voice provider and architecture selection | Deferred |
| GP-ADR-012 | Vitest + Playwright as testing defaults, subject to repository audit | Accepted direction; compatibility verification pending |
| GP-ADR-013 | Agent-Native Gaming Platform via WebMCP (browser) and Remote MCP (edge) | Accepted |
| GP-ADR-014 | Dedicated Gameplay Focus Mode & Shared Arena Shell | Accepted |


## GP-ADR-001 — Web application foundation

**Decision:** Retain TypeScript, Vite, Tailwind CSS, and Workbox as the standard web application foundation.

**Rationale:** These tools are already present in the repository and fit the unified installable PWA model. Avoid introducing another frontend build system or styling framework.

**Consequences:** Preserve the existing application structure where practical. Validate the current Workbox integration, update lifecycle, and category-specific offline boundaries before expanding offline support.

## GP-ADR-002 — Cloudflare application and data foundation

**Decision:** Retain Cloudflare Workers + Hono for API execution, D1 for relational platform data, and R2 for object/media storage.

**Rationale:** This aligns with the incumbent stack and avoids operating a parallel application/data platform without a demonstrated need.

**Consequences:** Define explicit data ownership, migrations, backup/restore, observability, and storage boundaries. D1 is the durable platform record; R2 stores object/media assets. Do not treat room memory as the durable match record.

## GP-ADR-003 — Authoritative realtime rooms

**Decision:** Use Cloudflare Durable Objects as the default authoritative coordination runtime for active multiplayer rooms.

**Rationale:** Room-scoped coordination and WebSocket support fit the platform's room lifecycle, player turns, reconnect, and authoritative action validation while staying within the Cloudflare operating model.

**Consequences:** Build GamePad-owned room, match, command, and event contracts above Durable Objects. Validate concurrency, hibernation, reconnect, recovery, persistence, limits, observability, and cost in a focused spike. Persist durable match history/results outside ephemeral process memory. Do not introduce Colyseus alongside this design by default.

## GP-ADR-004 — GamePad-owned Base Engine

**Decision:** Build and own the GamePad Base Engine.

**Responsibilities:** Game lifecycle contracts, game manifests, capability declarations, configuration validation, command/action interfaces, authoritative state transitions, event envelopes, result contracts, adapter interfaces, test harnesses, and GDK.

**Non-responsibilities:** The Base Engine must not absorb every category's specialized mechanics, own identity-provider semantics, or couple platform domain logic to a particular renderer.

## GP-ADR-005 — Independent category engines

**Decision:** Maintain separate category engines for Card, Puzzle, and Kids experiences, with room for future categories.

**Rationale:** These categories have materially different rules, state models, content needs, accessibility requirements, and safety constraints. Shared contracts belong in the Base Engine; specialized mechanics belong in category engines.

**Consequences:** Individual games implement through category contracts. Do not force card seating/scoring concepts into puzzle or kids games, or educational progression into the universal runtime.

## GP-ADR-006 — DOM-first rendering

**Decision:** Use DOM, CSS, and SVG as the default presentation technology.

**Best fit:** Navigation, forms, settings, lobbies, accessible controls, card/table interfaces, profiles, chat, dashboards, and most responsive game screens.

**Consequences:** Keep presentation responsive and accessible. Measure complex animation and target-device performance. Canvas rendering is an opt-in capability, not a platform-wide requirement.

## GP-ADR-007 — Optional Phaser 4 renderer

**Decision:** Adopt Phaser 4 as the approved optional 2D scene renderer, integrated behind a GamePad rendering adapter.

**Best fit:** Games that need scene management, sprites, physics, particles, or richer 2D animation.

**Consequences:** Phaser must not own GamePad identity, rooms, authorization, scoring, rewards, persistence, or authoritative outcomes. Do not ship Phaser to experiences that do not need it. Validate package/runtime compatibility and a minimal adapter before production use.

## GP-ADR-008 — No baseline PixiJS or boardgame.io dependency

**Decision:** Do not include PixiJS or boardgame.io in the baseline runtime.

**Rationale:** DOM/CSS/SVG plus optional Phaser cover the current rendering needs without shipping overlapping renderers. GamePad's own contracts should own game state, turn rules, bots, and event semantics.

**Reconsideration triggers:** A measured rendering requirement that Phaser cannot meet may justify PixiJS. A bounded game requirement that cannot be served cleanly by GamePad-owned reducers/state machines may justify a boardgame.io integration evaluation. Reconsideration requires a new ADR and a specific benchmark or feature case.

## GP-ADR-009 — No Colyseus baseline

**Decision:** Do not adopt Colyseus. Durable Objects are the selected room coordination foundation.

**Rationale:** Running both would add a second realtime server architecture, deployment path, and operational burden without a demonstrated benefit.

**Reconsideration trigger:** A measured Cloudflare Durable Objects limitation that blocks a required capability or makes the operating economics unacceptable. Any reconsideration must compare a concrete alternative and document migration/exit costs.

## GP-ADR-010 — Voice messages

**Decision:** Use browser MediaRecorder for voice-message capture and R2 for media storage, with platform-owned metadata, access control, retention, and playback behavior.

**Rationale:** This solves asynchronous voice messages without prematurely selecting a real-time audio platform.

**Consequences:** Enforce upload limits, authorization, content-type validation, retention/deletion policy, and moderation/reporting controls. Howler.js is not required as a voice transport layer.

## GP-ADR-011 — Live voice deferred

**Decision:** Defer selection and implementation of live voice infrastructure.

**Rationale:** Provider selection depends on requirements not yet specified: room sizes, latency, moderation, recording policy, regional availability, reliability, and operating cost.

**Consequences:** Do not select a WebRTC provider or add a live-voice dependency during the foundation work. Specify requirements first, then compare managed and self-hosted options through a separate ADR.

## GP-ADR-012 — Testing defaults

**Decision:** Use Vitest for unit/integration testing and Playwright for browser end-to-end testing, subject to P0 repository audit.

**Rationale:** They are a suitable TypeScript-oriented default pairing for package logic, API/client integration, and real browser journeys.

**Consequences:** First inventory existing test frameworks and workflows. Reuse working infrastructure where possible; avoid duplicate runners. Confirm compatibility, CI runtime, browser coverage, and Cloudflare worker test requirements before changing dependencies.

## GP-ADR-013 — Agent-Native Gaming Platform via WebMCP and Remote MCP

**Decision:** Adopt a 3-tier hierarchical WebMCP architecture (Base Engine `gamepad_platform_*`, Category Engine `gamepad_category_*`, and Game-specific `<slug>_*`) exposing native Model Context Protocol tools directly in the browser runtime (`window.__GAMEPAD_WEBMCP__`) and edge API (`/api/mcp`).

**Rationale:** Aligns with the Alamia vision of building applications that expose capabilities to AI agents natively. Replaces brittle DOM/selector screen-scraping with structured JSON-RPC tool contracts while enforcing identical authentication, authorization, and server-authoritative command reduction.

**Consequences:** The Base Engine and Category Engines expose standard MCP tool definitions. All agent interactions pass through standard `CommandEnvelope` validation with zero privilege escalation. State returned to agents is strictly projected through `toPublicState()` to preserve hidden information secrecy. Full specification in [`GP-ADR-013-agent-native-webmcp.md`](./GP-ADR-013-agent-native-webmcp.md).

## GP-ADR-014 — Dedicated Gameplay Focus Mode & Shared Arena Shell

**Decision:** Adopt a strict runtime separation between **Discovery Mode** (platform shell with universal header, 5-tab category navigation, and drawer) and **Gameplay Focus Mode** (full-viewport arena host, discreet controls, pause modal, exit confirmation, and completion flow) implemented via `<gamepad-focus-shell>`.

**Rationale:** Maximizes player immersion, eliminates accidental navigation during high-speed play, guarantees safe session preservation during pauses, and ensures consistent cross-game completion and replay UX across all GamePad titles.

**Consequences:** Implemented centrally in `apps/web/src/components/shell/focus-shell.ts`. Individual games do not invent ad-hoc navigation or pause overlays; they slot into `<gamepad-focus-shell>` and listen to standardized lifecycle events (`gamepad:pause`, `gamepad:resume`, `gamepad:restart`, `gamepad:sound-toggle`). Full specification in [`GP-ADR-014-focus-mode-and-gameplay-shell.md`](./GP-ADR-014-focus-mode-and-gameplay-shell.md).

## Cross-cutting rules

1. The GamePad Base Engine and category engines own product-domain contracts; third-party libraries remain replaceable implementation details.
2. Server-side code is authoritative for competitive actions, match outcomes, scores, and reward eligibility.
3. Durable match events and results must survive room shutdown/restart; in-memory room state alone is insufficient.
4. Exact package versions, license identifiers, transitive dependencies, maintenance signals, and runtime compatibility must be checked at implementation time.
5. Approval of an ADR is not approval to install every dependency immediately.
6. Any material deviation requires a new or superseding ADR and a corresponding DAG update.

## Reference links

- [Vite](https://vite.dev/) · [Tailwind CSS](https://tailwindcss.com/) · [Workbox](https://developer.chrome.com/docs/workbox/)
- [Cloudflare Workers](https://developers.cloudflare.com/workers/) · [Hono](https://hono.dev/) · [D1](https://developers.cloudflare.com/d1/) · [R2](https://developers.cloudflare.com/r2/)
- [Durable Objects](https://developers.cloudflare.com/durable-objects/) · [Durable Objects WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/)
- [Phaser](https://phaser.io/) · [Phaser license](https://phaser.io/download/license)
- [Vitest](https://vitest.dev/) · [Playwright](https://playwright.dev/)
- [MediaRecorder API](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder)
