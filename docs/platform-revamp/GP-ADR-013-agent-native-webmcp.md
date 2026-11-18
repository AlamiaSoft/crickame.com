# GP-ADR-013 — Agent-Native Gaming Platform via WebMCP and Remote MCP

## Status
**Accepted** — 18 November 2026

## Context & Problem Statement
Traditional web gaming platforms are black boxes designed solely for human visual interaction. AI agents interacting with them must resort to fragile DOM inspection, coordinate clicking, or visual screen-scraping (e.g., standard Playwright/Puppeteer automation).

To make GamePad genuinely **agent-native** and aligned with the broader Alamia ecosystem, GamePad must expose first-class Model Context Protocol (MCP) tool capabilities natively in both:
1. **The Browser Runtime (WebMCP)**: In-page agent discovery interface (`window.__GAMEPAD_WEBMCP__` / browser WebMCP bridge) allowing browser-based AI companions, player agents, or testing agents to interact directly with game logic without DOM scraping.
2. **The Cloudflare Edge API (Remote MCP)**: Server-to-server SSE / HTTP endpoint (`/api/mcp`) exposing the platform tool registry to external AI clients and autonomous agent swarms.

## Decision
GamePad adopts a **3-tier hierarchical WebMCP architecture** built directly into the platform contracts:

$$\text{Tier 1: GamePad Base Engine Tools} \longrightarrow \text{Tier 2: Category Engine Tools} \longrightarrow \text{Tier 3: Individual Game Tools}$$

### 1. Tier Breakdown
1. **Tier 1 — Base Engine Platform Tools (`gamepad_platform_*`)**:
   - `gamepad_platform_get_session`: Retrieve player profile, wallet balances, streak counts, and today's Grand Slam progress.
   - `gamepad_platform_list_games`: Discover all registered games across Card, Puzzle, Kids, and future categories.
   - `gamepad_platform_get_game_manifest`: Inspect game metadata, supported player bounds, modes, and capabilities.
   - `gamepad_platform_join_room` / `gamepad_platform_create_room`: Room lifecycle entry points.
2. **Tier 2 — Category Engine Tools (`gamepad_category_*`)**:
   - `puzzle_*`: Board inspection, move submission, hint requests, difficulty profiles.
   - `card_*`: Trick state, current hand (own seat only), legal moves, card play.
   - `kids_*`: Learning objective progress, age-safe challenge submission.
3. **Tier 3 — Individual Game Tools (`<game_slug>_*`)**:
   - E.g. **Merge Rush**: `merge-rush_get_state`, `merge-rush_dispatch_action` (slide tiles), `merge-rush_get_legal_actions`, `merge-rush_restart`.

### 2. Core Architectural & Security Invariants
1. **Zero Client Trust & Zero Privilege Escalation**:
   - Agent tool calls pass through the exact same Command Envelope validation (`validateCommand()`), actor seat checks, and deterministic Reducer logic as human touch/keyboard inputs.
   - Calling an MCP tool cannot bypass turn order, forge invalid moves, or manipulate scores.
2. **Server Authority & Information Hiding**:
   - In competitive or multiplayer matches (e.g. Bhaabi Card Game), game state returned to the agent is strictly filtered via `toPublicState()` or seat-specific projection. Opponent hidden hands and secret server seeds are NEVER exposed in tool responses.
3. **Authentication & Identity**:
   - Competitive or persistent actions require a valid `McpCallerContext` with verified internal GamePad player identity (`playerId` / `authToken`).
4. **Child Safety Invariant**:
   - Kids category tools contain zero financial hooks, wallet interactions, or unrestricted open communication.

## Consequences & Benefits
- **AI Agents as First-Class Citizens**: Autonomous testing agents, AI player bots, assistive accessibility companions, and human-in-the-loop agents can play, verify, and interact with GamePad natively.
- **Robust End-to-End Verification**: Eliminates brittle selector/DOM scraping from automated test suites. Agents can query state, dispatch moves, and verify reducer transitions with mathematical certainty.
- **Ecosystem Alignment**: Fulfills Alamia's core vision: building applications that expose capabilities to AI agents natively.
