# ADR-010: Creator Studio V2, Sprite Pipeline & Dual-Tier Security-First MCP

- **Status:** Accepted (Milestone 19 / Creator Studio V2 M1–M4.5 & Dual-Tier MCP)
- **Date:** 2026-12-10

## Context

Three coupled capabilities were introduced across `feat/creator-studio-v2` to turn Creator Studio from a static level editor into an end-to-end, AI-assisted game, asset, audio, and sprite creation platform while exposing safe automation interfaces:

1. **Creator Studio V2 (M1–M4):** Split-pane real-time `GameSpec` authoring, 10-biome procedural Web Audio (`worldAudioEngine.ts`) with lookahead sequencing and SFX ducking, declarative `When -> Do` rule triggers & secondary enemy archetypes, modular `.gamespec.json` / `.arcade-asset.json` export-import persisted in D1 (`/api/studio/*`), and universal Co-Pilot bot playtesting.
2. **M4.5 Dedicated Sprite Creator + Option C:** Pure browser TypeScript sprite-sheet processor (`spriteProcessor.ts`, ported from Apache-2.0 `aldegad/sprite-gen`), 3 input modes (16×16 Pixel Draw, Upload Sheet, AI Sprite Sheet with optional `img2img` reference image), deterministic 1-frame walk-cycle synthesizer (`composeSingleSpriteAnimatedWalkAtlas`), and animated runtime atlas rendering (`drawSpriteSheet`).
3. **Security-First Dual-Tier MCP:** A Cloudflare Workers Streamable HTTP JSON-RPC 2.0 server (`POST /api/mcp`) designed for internal/subagent automation today and untrusted end-user Creator MCP access later, alongside a hardened local stdio MCP (`tools/gamepad-studio/scripts/run-mcp.mjs`).

## Decision & Architectural Invariants

1. **Shared Pure Spec & Deterministic Playability Gate (`packages/game-engine/src/creator-studio/`):**
   - Canonical schemas (`gameSpec.ts`, `arcadeAssets.ts`, `wizardOntology.ts`) and `verifyAndRepairGameSpec()` live in `@crickiq/game-engine` with zero DOM, Node, or Cloudflare runtime dependencies.
   - Every AI-drafted, imported, UI-edited, or MCP-submitted `GameSpec` runs through deterministic BFS maze/goal reachability, platformer jump-gap repair, and bounds/hazard clamping before preview or persistence. Unfixable drafts are repaired or rejected cleanly without mutating live catalog entries.

2. **Lazy Chunking & PWA Budget Preservation ([ADR-009](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-009-lazy-game-chunking-and-pwa-cache-budget.md)):**
   - `AiGameBuilderModal`, `AssetWorkshopPanel`, `SpriteCreatorPanel`, and `GameSpecPlayOverlay` remain strictly behind `React.lazy()` in `CreatorStudioOverlays.tsx`, keeping `apps/web/src/arcade-suite/App.tsx` under the 60 KB byte guardrail and Workbox precache below 800 KiB (`perf-budget.test.ts`).

3. **Dual-Tier Sprite Atlas Storage & Strict URL Hygiene:**
   - Uploaded and generated WebP/PNG sprite sheets persist to Cloudflare R2 (`STUDIO_ASSETS`) when bound and transparently fall back to D1 (`arcade_sprite_blobs`, migration `0030`) under identical `/api/studio/sprites/:file` URLs so zero-cost free-tier environments and local Wrangler run cleanly without configuration drift.
   - `POST /api/studio/sprites` verifies PNG/WebP magic bytes and enforces an upper payload bound (`<= 512 KB`) to respect D1 SQLite row limits.
   - `isSafeSpriteAtlasUrl()` allow-lists only relative `/api/studio/sprites/*`, non-SVG `data:image/*` (`png`/`webp`/`jpeg`/`gif`), and `https:` origins; `javascript:`, `http:`, and `data:image/svg+xml` are rejected at schema sanitization.
   - Corner flood-fill matte removal, 4-connected BFS slicing, foot-anchored frame alignment, and 1-frame walk synthesis run in the client browser (`spriteProcessor.ts`) so Workers API stays well inside free-tier CPU budgets and single-image prompts avoid multi-frame AI distortion.

4. **Security-First Dual-Tier MCP Boundary:**
   - **Remote Workers MCP (`POST /api/mcp`, Streamable HTTP JSON-RPC 2.0):** Enforces strict role separation between `creator` (10 tools) and `admin` (3 `admin_*` tools).
     - `creator` tools execute in an isolated sandbox: `scope` is forced to `'user'` or `'community'`, `'system'` catalog templates cannot be overwritten or deleted, secrets/config cannot be read, and requests pass through edge rate limiting (`60` POST/min).
     - `admin_*` tools are hidden from unauthenticated `tools/list` introspection and fail closed with JSON-RPC `-32001` unless `X-Admin-Key` or `Authorization: Bearer` matches `ADMIN_KEY` via timing-safe comparison.
   - **Local Studio Stdio MCP (`tools/gamepad-studio/scripts/run-mcp.mjs`):** Confines all filesystem arguments via `resolveSafePath()` inside the workspace root, restricts file writes exclusively to `SAFE_WRITE_ROOTS` (`apps/web/public/assets`, `tools/gamepad-studio/assets`, `tmp`), caps PNG inputs at `8 MB` and `2048×2048`, and restricts `studio_api_call` to an explicit host allowlist (`127.0.0.1`, `localhost`, `api.gamepad.win`) to block SSRF.

5. **Workers-Native AI Integration Without Runtime Vendor Lock-In ([ADR-001](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-001-zero-paid-api-cloudflare-free-tier.md)):**
   - `workers/api/src/studio-ai.ts` uses Web Standard `fetch` (zero Node SDK dependencies) against operator-configured endpoints in `studio_ai_config`.
   - API keys remain exclusively in Worker secrets (`OPENAI_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`), never in D1 tables or client payloads. When no keys are configured, the studio falls back deterministically to `liveDraftSynthesizer.ts`, Pixel Draw, and sheet upload without throwing 500s.

## Tradeoffs & Failure Modes

| Tradeoff / Failure Mode | Architectural Impact & Mitigation |
|---|---|
| **D1 blob fallback vs. R2 scale** | Storing blobs in `arcade_sprite_blobs` enables instant local/free-tier rollout, capped at 512 KB per sheet. Production volume migrates seamlessly to R2 by binding `STUDIO_ASSETS` with zero URL changes. |
| **1-frame affine walk synthesis vs. multi-pose generation** | Pure geometric bob/lean/squash synthesis avoids AI limbs drifting across frames and works offline on any single uploaded/drawn sprite; rich distinct limb poses remain supported via sheet upload or `img2img` AI prompt. |
| **Unconfigured AI provider secrets** | AI draft and sprite routes fail cleanly with structured configuration hints while client heuristic synthesis (`liveDraftSynthesizer.ts`), Pixel Draw, and local sheet upload keep all studio workflows usable at zero API cost. |
| **Prompt injection or untrusted Creator MCP clients** | Creator MCP tools structurally force `'user' | 'community'` scoping and reject `'system'` slugs server-side, while `admin_*` tools remain unadvertised and `-32001` gated until `ADMIN_KEY` is verified. |
| **Local stdio MCP arbitrary file write / SSRF** | `resolveSafePath()` traversal guards, `SAFE_WRITE_ROOTS` confinement, and `studio_api_call` origin allowlisting prevent path escape or internal network probing from automated agents. |
