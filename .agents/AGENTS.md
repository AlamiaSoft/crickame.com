# AI Workspace Instructions (AGENTS.md)

This file contains the foundational rules for all AI agents working in this repository. It is automatically injected into the context of every new conversation.

## 1. The AI Bootstrap Sequence
If you are entering a fresh conversation and do not have full context of this project, you **MUST NOT** immediately inspect the source code or reverse engineer the repository. 

Instead, you must strictly follow this read order:
1. Read .ai/README.md (Master Index)
2. Read .ai/transient/sprint/00-current-state.md
3. Read .ai/permanent/architecture/01-system-architecture.md
4. Read .ai/indexes/repository.md to map concepts to code.
5. Only then may you inspect the source code.

## 2. Documentation Ownership (Knowledge Manager)
- The documentation in .ai/ is strictly maintained by the **Knowledge Manager** agent. 
- If you (the Developer agent) modify the architecture, database models, workflows, or APIs, you must either update the docs yourself, or delegate to the Knowledge Manager.
- Never summarize source code in documentation. Document *intent, invariants, tradeoffs, and failure modes*.

## 3. Minimal-API & Consolidated State Invariant
- When designing read APIs for multi-screen web/PWA features, **always prefer consolidated central session endpoints** (`GET /api/session`) over fragmented micro-endpoints.
- A single edge request must return the unified state (identity, streaks, career averages, today's puzzle status, leaderboard standing) in one sub-20ms D1 query batch.
- Zero client-side round-trip waterfalls. Client templates must hydrate from a single session store.

## 4. Product-Wide Audit Discipline
- When hardcoded seed numbers, dummy personas, or broken selectors are identified on a UI screen, **do NOT perform isolated source edits immediately**.
- First conduct an exhaustive cross-screen audit across all template files (`index.html`, `play.html`, `results.html`, `ranks.html`, `duels.html`, `stats.html`).
- Map all hardcoded fields to a unified domain data model, log the findings in `docs/audits/`, and establish a holistic remediation plan before altering source code.

## 5. Mandatory Skill for New Games & Backlog Implementation
- When asked to create a new game, prototype a mechanic, or implement any candidate from the backlog (`docs/product/CANDIDATE-GAMES-BACKLOG.md`):
- **ALWAYS use the canonical skill `skills/gamepad-game-authoring/` (`SKILL.md`)**.
- **DO NOT create custom or one-off authoring skills** for individual games. Game-specific logic belongs in the prompt brief and resulting `GAME-SPEC.md`, not in fragmented skills.
- All games must be scaffolded from `skills/gamepad-game-authoring/templates/game-module/` (see `skills/gamepad-game-authoring/examples/number-steps/` as the golden reference).
- The authoring phase must produce a portable, zero-platform-dependency package strictly conforming to **GameAdapter Contract v1**, with pure domain logic, a standalone playable preview, and independent unit tests.
- Only after the portable package passes `npm run typecheck` and `npm test` with 100% success may it be integrated into the platform (`packages/game-engine` and `apps/web`).

## 6. Mandatory Skill for Platform Features
- When adding, modifying, or extending platform capabilities (APIs, D1 migrations, session hydration, wallets, entitlements, or telemetry):
- **ALWAYS use the canonical skill `skills/gamepad-platform-feature/` (`SKILL.md`)**.
- Declare your Layer Manifest first to minimize token waste (only touching the layers actually needed: Database, Shared DTO, API Route, or Session Store).
- Follow verified patterns for D1 atomic batching (`references/d1-patterns.md`), financial immutability (`references/idempotent-ledger-rules.md`), and consolidated session reads (`references/session-store-patterns.md`).
- Pass all monorepo typecheck and Vitest suites before concluding.

## 7. Play Platform Visual Direction, Canonical Game Designer Skill, Audio & Juice SSOT
- **`docs/design/VISUAL-DIRECTION.md`** is the single authoritative visual, motion, and audio standard for the entire Play Platform (`play.gamepad.win`). Do NOT reference archived legacy design docs in `docs/archive/legacy-design/` or superseded redesign skill drafts in `docs/branding/GamePad.win Home Redesign-project/skills/`.
- **ALWAYS use the canonical consolidated skill family `skills/gamepad-game-designer/SKILL.md`** (and its domain modules in `skills/gamepad-game-designer/references/`) whenever creating, restyling, auditing, or polishing any Play Platform hub, social screen, or game arena (Puzzles, Arcade Canvas, Card Tables, or Kids Safe Play).
- Respect the **5-Layer Identity vs. Presentation Architecture**: keep each game's 3D icon and Art Direction Contract distinctive while sharing the platform's outline-free Luminous 3D studio lighting, bevels, `--gp-*` dual-theme tokens (**Cosmic Sapphire Dark** & **Daylight Paper Light**), typography (`Bricolage Grotesque` / `Plus Jakarta Sans` / `DM Mono`), and arena shell ergonomics.
- Never hardcode legacy `#0B1020`, `#141B33`, CrickIQ `#c3f400`, `Space Grotesk`, or `Inter` overrides in new or upgraded Play Platform arenas. Mark bespoke outline-free stages, tiles, cards, canvases, and segmented controls with `data-luminous-stage="true"`, pair the official Studio 3D SVG icon (`getGameIconSvg`) with the title lockup, and wire centralized **`SoundEngine`** (ear-safe mobile mastering bus) + **`JuiceDirector`** (`adultSound`/`kidsSound`, `haptics`, `particles`).
- **Hard Boundaries:** Marketing pages (`/landing`, `/privacy`, `/terms`) stay untouched by Play Platform skins; Kids Zone (`/kids`, `/piano`, `/bubbles`, `/learn`) maintains COPPA-safe visual isolation when `isolateKids: true`.

## 8. Standardized Game HUD Reference (Web & Play Store)
- Whenever creating or upgrading an in-game HUD, dev agents **MUST** follow `.ai/permanent/standards/03-standardized-game-hud.md` (v2) and reuse `apps/web/src/components/hud/StandardGameHud.tsx` (React), `apps/web/src/components/hud/dom-standard-hud.ts` (standalone DOM/Canvas), or `apps/getaway/src/components/hud/StandardGameHud.tsx` (Card Club).
- The interactive HUD v2 Workbench lives inside Creator Studio at `/studio?tab=ui&view=hud` (`StudioHudPreviewWorkbench.tsx`), never on player-facing menus such as Card Club or Grid Masters.
- Keep 88–92%+ of the playfield unobstructed: show only a tiny circular **`i`** button (top-left, collapsed by default), a compact **Score** capsule (+ at most one secondary counter, top-center), an optional tiny circular **`⚙`** Settings button (top-right, opening a centered `role="dialog"`), and an optional **Tools/Items** dock.
- Place **Exit/Back**, **Landscape↔Portrait Layout Switch**, **Restart**, **Fullscreen**, and mode/status chips inside the expandable **`i`** control bar (Bhaabi pattern, wrapping cleanly in Portrait, auto-collapsing on outside tap or `Escape`), and honor each game's `orientationPolicy` (`portrait` | `landscape` | `adaptive`).

## 9. Zero Runtime Solvers & Seed-Time Baked Hints
- Heavy search solvers (BFS, A\*, DFS backtracking, GF(2)) **MUST NEVER** execute inside browser render loops, pointer handlers, move handlers, or level-load paths (see `docs/product/GAME-LEVELS-AND-SOLVERS-AUDIT.md`).
- Run solvers strictly at offline generation / build time (pre-baked static files like `levels-data.ts`), during admin seeding (`POST /api/admin/stages/seed`), inside Cloudflare Cron (`scheduled()` in `workers/api/src/index.ts`), or in Vitest validation suites.
- Bake solutions/hints into every puzzle stage (`solutionRots` for OrbitLink; `solution[]` + Undo recovery for GridLock Iso) so runtime hints execute in O(N²) or O(solution.length × entities) with zero UI stalls.
- Avoid per-frame `ctx.shadowBlur` storms in Canvas 2D games; use fast double-stroke/halo additive glow passes instead.
