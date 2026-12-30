# Current Sprint State: Sprint 14 — Growth, Anti-Cheat Integrity & Multiplayer Scale

**Current Phase:** `Visual Remix Studio v2 (driver-aware GameObjectManifest, rich skin/texture architecture, fixed Circuit Run Playtest, live Bot Play, and 12 ComfyUI DreamShaper 8 WebP assets) verified locally — uncommitted pending sign-off & deploy.`
**Active Branch:** `feat/tiktok-feed-juicekit` @ `dfcc50f` (synced with `origin/feat/tiktok-feed-juicekit`, plus uncommitted Visual Remix Studio v2 & ComfyUI packs)  
**Latest Handoff:** [.ai/transient/handoffs/19-session-handoff-visual-remix-studio-bot-play-and-comfyui-packs.md](file:///e:/Alamia/crickame.com/.ai/transient/handoffs/19-session-handoff-visual-remix-studio-bot-play-and-comfyui-packs.md)
**Standard:** `responsive-pwa-engineering` (v1.1.0), `docs/design/VISUAL-DIRECTION.md`, & AGENTS.md Bootstrap Protocols  
**Rule Compliance:** Full compliance with minimal-API central session store, visual direction SSOT (Rule 7), source preservation invariant, zero invented data invariant. Sprint 14 execution DAG tracked in [03-sprint-14-growth-dag.md](file:///e:/Alamia/crickame.com/.ai/transient/backlog/03-sprint-14-growth-dag.md).

---

## 1. Platform Implementation Status

*(Sprint 12 Milestones 16–18 below were completed and deployed prior to opening Sprint 13.)*

- [x] **Milestone 1: Staging/Production Architecture & CI/CD Pipelines**:
  - Created root composite `tsconfig.json` enabling monorepo-wide `pnpm typecheck` (`tsc -b --force`).
  - Resolved latent strictness type mismatches across `workers/api` (`db.ts`, `games.ts`, `minefield.ts`, `index.ts`).
  - Configured `workers/api/wrangler.toml` for `[env.staging]` (`crickiq-api-staging`) and `[env.production]` (`crickiq-api`) with isolated D1 bindings and env vars.
  - Configured `apps/web/wrangler.jsonc` for `staging` (`crickiq-web-staging`) and `production` (`crickiq-web`) static asset deployments.
  - Implemented GitHub Actions workflows (`pr-checks.yml`, `deploy-staging.yml`, `deploy-production.yml`).
  - Created and pushed remote branches `origin/staging` and `origin/production`.

- [x] **Milestone 2: Platform Games Integration (`docs/games-for-integration`)**:
  - [x] **Target Six (`target-six`)**:
    - Core engine: `packages/game-engine/src/games/target-six/` (rules, solver, generator, scoring, share, adapter).
    - Features: Daily deterministic challenge (UTC cycle), Random Target generator (`🎲 New Target`), difficulty modes (Easy, Medium, Hard), Web Audio synthesizer, full responsive 2-column arena.
    - Verified live on Cloudflare: `https://gamespad-win.amr-shah.workers.dev/target-six`.
  - [x] **Word Ladder Duel (`word-ladder-duel`)**:
    - Core engine: `packages/game-engine/src/games/word-ladder/` (rules, dictionary with lengths 3, 4, 5, BFS shortest-path graph, generator, scoring, share, adapter).
    - Features: Daily challenge, mutated letter highlighting, physical & virtual on-screen QWERTY touch keyboard, 1v1 duel comparator.
    - Verified live on Cloudflare: `https://gamespad-win.amr-shah.workers.dev/word-ladder`.
  - [x] **Daily Flip (`daily-flip`)**:
    - Core engine: `packages/game-engine/src/games/daily-flip/` (rules, Unicode emoji catalog with ~430 emojis, board dimension parsers, generator, scoring, share, adapter).
    - Features: 3D flip card animations with CSS preserve-3d, board sizes (`3×4`, `4×4`, `4×5`, `5×6`, `6×6`), mismatch shake, matched halo, Web Audio chimes, victory modal with spoiler-free color recall grid.
    - Verified live on Cloudflare: `https://gamespad-win.amr-shah.workers.dev/daily-flip`.
  - [x] **Platform Hub Integration**:
    - Registered all 3 games in `apps/web/src/games/lobby.ts` (Games Lobby), `apps/web/how-to-play.html`, `apps/web/vite.config.ts`, `apps/web/public/sitemap.xml`.
    - D1 foreign key migration applied: `0011_seed_target_six_and_platform_games.sql`.

- [x] **Milestone 3: GAMEPAD Game Authoring Skill Validation & Protocol Established**:
  - Independent validation executed on dedicated branch `feat/validate-gamepad-game-authoring` with original game **Number Steps** (`skills/gamepad-game-authoring/examples/number-steps/`).
  - Hardened authoring scaffold (`templates/game-module/`): fixed Vitest root test discovery in `vite.config.ts`, added Mulberry32/FNV-1a starter PRNG in `src/domain/generator.ts`, added `"build": "vite build"`, and eliminated redundant duplicate loose files.
  - Added Section 13 to `SKILL.md` with practical batching instructions for external Claude Free/Web UI authors.
  - **Established Mandatory Invariant:** All future games or candidate implementations from `docs/product/CANDIDATE-GAMES-BACKLOG.md` **MUST** use `skills/gamepad-game-authoring/` (SKILL.md) and its scaffold. No custom one-off authoring skills. Enforced in `.agents/AGENTS.md`, `.ai/README.md`, and `CANDIDATE-GAMES-BACKLOG.md`.
  - All 16 Number Steps standalone tests pass in 7ms, strict typecheck clean.

- [x] **Milestone 4: Number Steps Full Integration & Production Release**:
  - Mounted pure Number Steps domain, BFS solver, PRNG, and Contract v1 adapter in `packages/game-engine/src/games/number-steps/`.
  - Added unit test suite in `packages/game-engine/tests/number-steps.test.ts` (18 tests passing in 14ms).
  - Registered adapter, daily challenge factory, and practice challenge generator (`GET /api/games/number-steps/generate`) in `workers/api/src/games.ts`.
  - Applied D1 migration `0012_seed_number_steps.sql` across local, staging, and production D1 databases.
  - Built responsive PWA client at `apps/web/number-steps.html` & `src/games/number-steps.ts` with audio synthesis, practice difficulty chips, random target generator, move history, and victory modal with spoiler-free WhatsApp/clipboard share grid.
  - Registered Number Steps in `apps/web/src/games/lobby.ts`, `apps/web/vite.config.ts`, `apps/web/how-to-play.html`, and `apps/web/public/sitemap.xml`.
  - Re-deployed Cloudflare static assets and API Worker; verified live Kids Play & Learn routes (`/learn?activity=pictures&age=5`) and Number Steps (`/number-steps`).

- [x] **Milestone 5: Platform Feature Skill & P1 Monetization Foundation (Wallet Subsystem & Atomic Play Authorization)**:
  - Created canonical skill `skills/gamepad-platform-feature/` with strict 4-tier layer selection matrix, verified D1 atomic batch patterns, Hono API routes, and session store subscriber recipes.
  - Applied migration `database/migrations/0013_wallet_integrity_and_metering.sql` aligning `player_wallets` to `ON DELETE RESTRICT` (matching ledger audit immutability) and establishing `player_daily_practice` table.
  - Exported shared DTOs in `packages/shared/src/types.ts` (`WalletDTO`, `CreditLedgerEntryDTO`, `PlayAuthorizationRequestDTO`, `PlayAuthorizationResponseDTO`).
  - Created wallet domain service in `workers/api/src/wallet.ts` and mounted `/api/wallet` endpoints (`/`, `/practice-usage`, `/authorize-play`, `/grant`).
  - Implemented server-authoritative play authorization: checks 3 free practice plays/day per game; atomically debits 5 credits via D1 batch when quota is exhausted; handles idempotency keys; preserves 100% free daily challenges.
  - Integrated wallet balance into `GET /api/session` (`workers/api/src/db.ts:getSessionState`) and hydrated via `apps/web/public/session-store.js` (`gamepad-wallet-updated` event & `#header-credits-pill`).
  - Added comprehensive test suite `workers/api/tests/wallet.test.ts` (8 tests passing).

- [x] **Milestone 6: Dynamic Registry, Streaks & Career Aggregation, Query Parallelization & Podium Bug Fixes**:
  - Built dynamic game registry in `workers/api/src/registry.ts` resolving all 7 daily games (`getPlatformDailyGameIds()`) with zero hardcoding.
  - Eliminated 11-query sequential waterfall in `getSessionState` using 2-stage `Promise.all` concurrent execution, reducing edge latency from ~2.5s down to <200ms.
  - Added 10-second edge isolate cache for Grand Slam leaderboard and 5-minute cache for daily puzzles to scale smoothly to thousands of parallel users.
  - Corrected `isAnonymous: !player.googleSub && Boolean(player.isAnonymous)` and added `style="display: none;"` to `#profile-cloud-backup-pill` on raw HTML, eliminating the guest banner flash for signed-in users.
  - Unified multi-game career stats aggregation from `game_sessions` into `player.stats` (`totalPlayed`, `totalWins`, `winRate`).
  - Resolved Championship Podium duration bug (`0s`) by standardizing duration mappings (`durationSeconds` / `totalDurationSeconds`) in `session-store.js` and including complete `entries` array in `session.leaderboard`.
  - Removed duplicate/conflicting `game-client.js` from `stats.html` and `ranks.html`.
  - Fixed icon contrast on `kids.html` and `learn.html`.

- [x] **Milestone 7: Platform Revamp Navigation Shell, GP-ADR-014 Focus Mode, & P9 Category Engine Framework**:
  - Unified cross-screen navigation across all 14 HTML templates into reusable Web Components (`<gamepad-header>`, `<gamepad-bottom-nav>`, `<gamepad-drawer>`).
  - Fixed guest sign-in banner clearance on `stats.html` (+16.8px breathing margin below header).
  - Implemented **GP-ADR-014 Dedicated Gameplay Focus Mode** (`<gamepad-focus-shell>` / `<gamepad-arena-shell>`):
    - Full viewport allocation (`100dvh`), hidden global header/bottom-nav during active gameplay.
    - Accidental exit confirmation overlay guarding active match state.
    - Top-right discreet pause button and live metrics HUD.
    - Pause overlay with Resume, Restart, and Exit to Hub; completion overlay with replay/next actions.
    - Auto-save and state restoration (`localStorage.getItem('gamepad_saved_merge_rush')`).
  - Implemented **Phase P9: Category Engine Framework & Engines (P9-01 - P9-12)**:
    - Base category engine lifecycle (`ICategoryEngine`, `BaseCategoryEngine`) and GDK semantic major version registry (`CategoryEngineRegistry`).
    - **Card Category Engine (P9-03 - P9-05)**: Standard 52-card and custom cut decks, Fisher-Yates PRNG shuffle, hand sorting, round-robin/batch dealing, turn order, trick-taking evaluation, 2v2 partner teams, hidden information state projection (`maskCardStateForSeat`), and suit-following validation.
    - **Puzzle Category Engine (P9-06 - P9-07)**: 2D grid matrix, BFS shortest-path graph traversal, tile shift/merge line primitives (Merge Rush / 2048), move validation, undo/redo history, progressive hints, and difficulty score multipliers.
    - **Kids Category Engine (P9-08 - P9-09)**: Learning objectives, 1-3 positive reinforcement stars (never 0 stars), skill mastery aggregation, age bands ('4-6', '7-9', '10-12'), parent gate arithmetic challenge, and zero-monetization COPPA safety.
    - **Trivia Category Engine (P9-10)**: Timed question rounds, fast-finger bonus, streak multipliers, synchronized reveal, and client-side answer secrecy masking.
    - **Category Configuration Schemas (P9-11)**: Declarative schemas registered in `CategorySchemaRegistry`.
    - **Category GDK Documentation & Starter Templates (P9-12)**: `docs/platform-revamp/category-engines.md` and starter templates (`CARD_STARTER_MANIFEST`, `PUZZLE_STARTER_MANIFEST`, `KIDS_STARTER_MANIFEST`, `TRIVIA_STARTER_MANIFEST`).
    - Dedicated Category Hubs with fixed header clearance: `apps/web/cards.html` and `apps/web/puzzles.html`.

- [x] **Milestone 8: Platform Revamp — Phase P10 Match Events, Logs, Replay, AI Players & Communication (P10-01 - P10-15)**:
  - **Match Event Log & Immutability (P10-01 - P10-04)**:
    - Tamper-evident append-only event envelope with FNV-1a hash chaining (`packages/game-engine/src/matches/event-log.ts`).
    - Periodic state snapshots and fast restore manager (`packages/game-engine/src/matches/snapshots.ts`).
    - Immutable match result finalizer with `ERR_MATCH_FINALIZED` guard (`packages/game-engine/src/matches/finalizer.ts`).
  - **Deterministic Replay & Auditing (P10-05 - P10-06)**:
    - Replay timeline scrubber with step-forward and step-backward (`packages/game-engine/src/matches/replay.ts`).
    - JSONL event stream exporter with secret card/hand redaction for spectators (`packages/game-engine/src/matches/jsonl-exporter.ts`).
  - **Autonomous Server-Side AI Players (P10-07 - P10-09)**:
    - Server-side `BotParticipant` execution interface with human-like simulated thinking latency (`packages/game-engine/src/ai/bot-interface.ts`).
    - Heuristic decision strategies for cards and puzzles across Novice, Intermediate, and Expert tiers (`packages/game-engine/src/ai/bot-strategies.ts`).
    - Turn delay scheduler and 10-second grace period timeout fallback proxy (`packages/game-engine/src/ai/bot-scheduler.ts`).
  - **Decoupled Match Communication & Safety (P10-10 - P10-13)**:
    - In-game text chat service with per-seat burst rate limiting (`packages/game-engine/src/communication/chat-service.ts`).
    - Voice notes service with 15-second duration limit, 256KB cap, and 7-day retention (`packages/game-engine/src/communication/voice-notes.ts`).
    - Live audio WebRTC signaling coordinator and speaking indicators (`packages/game-engine/src/communication/webrtc-signaling.ts`).
    - Moderation service with profanity masking, mute/block sets, and report queuing (`packages/game-engine/src/communication/moderation.ts`).
  - **Universal UI Overlays (P10-14 - P10-15)**:
    - Native `<gamepad-communication-overlay>` custom element (`apps/web/src/components/shell/communication-overlay.ts`).
    - Native `<gamepad-replay-viewer>` custom element (`apps/web/src/components/shell/replay-viewer.ts`).
  - Unit test suite expanded to **411 tests passing 100% across 40 test files** with 0 typecheck errors.

- [x] **Milestone 9: Platform Revamp — Phase P11 Bhaabi Dhola Game Implementation (P11-01 - P11-06)**:
  - **P11-01 (Card Game Implementation Template)**: Standardized card game adapter in `packages/game-engine/src/categories/card/card-game-template.ts` conforming to `GameAdapter Contract v1` and verified via `category-card-template.test.ts`.
  - **P11-02 (Rules & Spec)**: Authoritative Bhaabi Dhola rules and variant specification in `docs/platform-revamp/games/bhaabi-dhola-rules.md`.
  - **P11-03 (Authoritative State Machine & Turn Reducer)**: Mandatory ♠A opening trick invariant, suit-following revoking validation, and Thoka penalty resolution in `packages/game-engine/src/games/bhaabi/rules.ts`.
  - **P11-04 (Configuration & Seating Validation)**: 3-to-6 player capacity checks and turn security in `packages/game-engine/src/games/bhaabi/validation.ts`.
  - **P11-05 (Table Arena & UI Experience)**: Responsive oval felt table with DOM/CSS/SVG rendering, Web Audio synthesis, 3 autonomous bot seats, countdown ring, Thoka banner, and podium modal in `apps/web/card-table.html` & `apps/web/src/games/bhaabi.ts`.
  - **P11-06 (Bot Heuristic Tiers)**: Specialized `BhaabiBotStrategy` with Novice, Intermediate, and Expert heuristics (short-suit voiding, liability shedding) in `packages/game-engine/src/ai/bot-strategies.ts`.
  - **Bhaabi Core Rule & Interaction Adjustments (Live Refinements)**:
    - Single-tap card play (eliminated redundant "Play Selected Card" button).
    - 4th-card visibility and 1.5s trick completion delay with central summary banner.
    - Most senior card ($A > K > Q > \dots > 2$) wins clean trick and leads next.
    - Thulla penalty recipient picks up trick pile and leads next trick.
    - Spectator mode and clean turn progression for cleared players (`SAFE`), preventing 10s timer stalls when holding 0 cards.
    - Multi-environment staging sync deployed to both `gamepad-staging` and `gamespad-win-staging`.
  - Unit test suite expanded to **434 tests passing 100% across 42 test files** with 0 typecheck errors.

- [x] **Milestone 8: Kids Zone Uplift, Puzzles & GridLock Refresh, and Real Player Ranks Engine**:
  - **Kids Zone Uplift**:
    - Expanded Rhyme Hop vocabulary dataset to 200+ phonetically clustered words (`apps/web/src/learning/rhymes-data.ts`) with randomized round generation.
    - Standardized card art/text layout with centered icon on top and target word below.
    - Fixed Rhyme Hop card routing (`/learn?activity=rhymes&age=4`) and eliminated redundant duplicate word elements.
    - Hardened Parent Gate PIN security (`parent-gate.ts`) by requiring old PIN verification prior to setting/changing PINs.
    - Fixed 390px mobile layout for Rhymes activity.
  - **Puzzles & GridLock Visual Refresh**:
    - Uplifted `apps/web/puzzles.html` to align with the home screen and card lounge design language.
    - Uplifted `apps/web/gridlock.html` and `gridlock.css`: modern header, responsive arena, checkpoints styling, and touch optimization.
  - **Weekly Ranks & Ranks Screen Overhaul**:
    - Documented cross-screen audit in `docs/audits/leaderboard-and-weekly-ranks-audit.md`.
    - Eliminated invented/fake player names (`"Ayesha"`, `"Hamza"`, `"Champion"`, `"Challenger"`, `"Strategist"`, `"All-Rounder"`).
    - Multi-game weekly aggregation engine across 8 daily puzzle games, CrickIQ Daily Wickets, and card matches in `workers/api/src/db.ts`.
    - Transparent computer/bot player representation with `[BOT]` badge pills and robot icon (`smart_toy`).
    - Empty podium slots display `Awaiting Solves · Open Slot` with `— pts` rather than synthetic personas.
    - Single edge hydration (`GET /api/session`) delivering both Daily Grand Slam and Weekly Blitz Championship without round-trip waterfalls.
    - Timeframe tab switching on `ranks.html` (`daily`, `weekly`, `alltime`) with dynamic API routing.
    - Applied D1 migration `0016_seed_circuit_run.sql` across production and staging databases.

- [x] **Milestone 10: Centralized Juice & Game-Feel Engine, Kids Liveliness & Ambient Music**:
  - Built centralized, reusable, zero-asset juice subsystem in `packages/game-engine/src/juice/`:
    - `audio.ts`: Procedural Web Audio API sound synthesis with dual audience profiles (`'adult'` vs. `'kids'`), pentatonic scales, chords, twinkles, and persistent mute controls.
    - `kids-music.ts`: Procedural 16-step pentatonic music-box ambient background loop (calming, gentle, toddler/kid-friendly, -18dB volume) with mute/play toggle.
    - `haptics.ts`: Micro-haptics wrapper for tactile mobile feedback (`step`, `checkpoint`, `match`, `error`, `victory`).
    - `particles.ts`: 60fps canvas particles overlay (gold sparks, stars, victory confetti) with auto-cleanup and `prefers-reduced-motion` detection.
    - `mascot-controller.ts`: State machine governing Kids Zone companions (Leo 🦁, Pip 🐥, Sparky 🤖, Ollie 🦉, Sparkle 🦄) with idle breathing, tap wave greetings with speech bubbles, thinking head-tilts after 7s pause, joyful hops with star eyes on matches, and celebratory 360 victory spins.
    - `juice.css`: GPU-accelerated micro-animations (`.juice-pop`, `.juice-wobble`, `.juice-pulse-glow`, `.mascot-idle`, `.mascot-wave`, `.mascot-hop`, `.mascot-think`, `.mascot-spin`, `.mascot-speech-bubble`).
  - Added unit test suite `packages/game-engine/tests/juice.test.ts` (10 tests passing).
  - Integrated into adult games:
    - **GridLock**: Wired sleek acoustic step notes (`adultSound.playStep`), checkpoint bells & sparks, mismatch wobbles, confetti on board cleared, and audio mute toggle button in header.
    - **Daily Flip**: Replaced local synthesizer with `adultSound`, wired card pop on flip, dual sparks on match, shake wobble on mismatch, and confetti on victory.
  - Integrated into Kids Zone:
    - **Circuit Run Kids**: Connected mascot companion to `MascotController`, wired pentatonic path steps, star sparks on checkpoints, and celebration fanfare.
    - **Daily Flip Kids**: Connected cheerful pops, star particles on pairs, and victory fanfare.
    - **Rhyme Hop & Learning Hub (`learn.html`)**: Connected `MascotController` to `mascotAvatar`, animated card pops & star bursts on rhyming matches, wobbles on incorrect choices, and added Kids Music Box toggle in safe header.
    - **Kids Zone Hub (`kids.html`)**: Added Kids Music Box toggle in header and animated Mascot Trophy Shelf friends with chime twinkles and star sparkles on tap.
  - Verified across desktop and mobile viewports via browser subagent.

- [x] **Milestone 10: GamePad Music Studio, Virtual Piano & Melody Bubbles Integration**:
  - Authored and integrated zero-dependency audio and music subsystem:
    - `packages/game-engine/src/audio/song-catalog.ts`: Typed database of 15 iconic songs (5 Kids, 5 Cross-Over, 5 Adult/Lofi) with exact note frequencies, durations, BPM, and groove metadata.
    - `packages/game-engine/src/juice/drums.ts`: Procedural Web Audio drum synthesizer (Kick, Snare, Hi-hat, Shaker, Pop) with adaptive groove step sequencers (`nursery_bounce`, `cadence_march`, `folk_swing`, `lofi_acoustic`, `gentle_waltz`).
    - `packages/game-engine/src/games/virtual-piano/`: 2–3 octave virtual piano engine with polyphonic harmonic overtone synthesis, multi-touch glissando, desktop QWERTY bindings, `🎹 Studio` vs `🌈 Rainbow` skins, and falling-note guided mode.
    - `packages/game-engine/src/games/melody-bubbles/`: 60fps upward bubble floating physics, guaranteed sequential melody progression on tap, and timing ring accuracy scoring.
  - Built web arenas:
    - `apps/web/piano.html` & `apps/web/src/games/piano.ts`: Responsive Virtual Piano arena outfitted with the standard **Kids Safe Header** (back to `/kids`, GamePad KIDS badge, streak pill) and dedicated `<gamepad-kids-nav>` bottom navigation bar.
    - `apps/web/bubbles.html` & `apps/web/src/games/bubbles.ts`: Melody Bubbles tap arena with `Kids Pop` vs `Adult Drift` mode switch, beats accompaniment, and Kids Safe Header / `<gamepad-kids-nav>`.
  - Mounted cards in `apps/web/kids.html` under the new **🎵 Music & Rhythm** category (**Piano Safari** and **Melody Bubbles**).
  - Added clean canonical routing in `apps/web/src/routes.ts` (`/piano`, `/bubbles`, `/kids/piano`, `/kids/bubbles`).
  - Added Vitest unit test suites: `virtual-piano.test.ts` and `melody-bubbles.test.ts` (340 / 340 tests passing across 32 test files in `packages/game-engine`).

- [x] **Milestone 11: GAMEPAD Game Studio Adaptation & Integration (`feat/game-studio-integration`)**:
  - Forked and adapted upstream `agy-game-studio` (`danicat/agy-game-studio`) into pure TypeScript/Node.js monorepo package `tools/gamepad-studio/` (`@gamepad/studio`).
  - **Eliminated Go compiler prerequisite**: Replaced Go WASM build step and Go MCP server with pure Node.js MCP server using `@modelcontextprotocol/sdk`, `pngjs`, and standard PCM WAV audio synthesizer (`sfx-synth.mjs`).
  - **Dynamic Web Game Runner**: Serves game HTML with injected 60fps canvas interception harness (`preserveDrawingBuffer: true`, `window.__ACTIVE_GAME_CANVAS__`), WebAudio suspension tracking, zero-encoding GPU blit 10-second DVR ring buffer (250 slots @ ~25 FPS), hotkey pause (`F8` / `` ` ``), and parent postMessage bridge.
  - **Auto-Discovery Service (`game-scanner.mjs`)**: Discovers all 10 canonical GAMEPAD PWA games (`gridlock`, `circuit-run`, `merge-rush`, `daily-flip`, `target-six`, `word-ladder`, `bhaabi`, `piano`, `bubbles`, `number-steps`), built-in 60 FPS physics QA Calibration scene (`__calibration__`), and standalone authoring preview modules (`skills/gamepad-game-authoring/examples/*/preview.html`).
  - **Rebranded Playtest UI & Antigravity Sidecar**: Upgraded `sidecars/studio/` with clean dark-mode UI, 10s timeline scrubber, visual canvas annotator (pen, arrow, box, text), animated GIF exporter, and Antigravity sidecar manifest (`sidecar.json`).
  - **Skills & MCP Tools**: Created `skills/gamepad-studio/SKILL.md` (surfaces `[GAMEPAD Game Studio](sidecar://gamepad-studio/studio/playtest)`), `skills/vibe-game-developer/SKILL.md` (workflow orchestrator), and stdio MCP server exposing 7 game tools (`sound_presets`, `sfx_synthesize`, `music_validate`, `sprite_inspect`, `sprite_extract_palette`, `sprite_normalize`, `game_catalog`).
  - **Full Test & Build Verification**: Server unit tests passing (8/8 in `tests/studio-server.test.mjs`), monorepo tests passing (519/519 across 56 test files), and web PWA precache build clean (89 assets).

- [x] **Milestone 12: Cosmic Dash Arcade Platform Integration & Studio Discovery (`feat/game-studio-integration`)**:
  - **Authoring Upgrade (`skills/gamepad-game-authoring/examples/cosmic-dash/`)**:
    - Upgraded `types.ts`, `rules.ts`, `renderer.ts`, `scoring.ts`, and `main.ts` with:
      - **Start Screen** (`phase: 'START'`) with title directives, high-score, and "🚀 LAUNCH MISSION" action.
      - **5 Progressive Sectors**: Sector 1 (Asteroid Outskirts, 2k pts), Sector 2 (Kuiper Belt, 5k pts), Sector 3 (Solar Flare Corridor, 9k pts), Sector 4 (Nebula Storm, 14k pts), Sector 5 (Deep Core Event Horizon, 20k pts) with scaling obstacle density and speeds.
      - **Cumulative Scoring**: Score accumulates continuously across sectors; sector clearance gives `+500 * combo` bonus, +1 life repair, and full shield recharge.
      - **HUD Sector Track**: Displays `SECTOR X / 5` with segmented progress bar and sector name.
      - **Intermission Overlay**: Celebratory sector clearance overlay with "CONTINUE TO NEXT SECTOR ⏩".
    - Standalone preview bundle built & inlined: `preview.html` (21.5 KB JS bundle), standalone Vitest suite passing (9/9).
  - **Platform Engine Integration (`packages/game-engine/`)**:
    - Created `packages/game-engine/src/games/cosmic-dash/` (`adapter.ts`, `rules.ts`, `scoring.ts`, `types.ts`, `prng.ts`, `index.ts`).
    - Prefixed exports to protect existing platform functions, added unit test suite `packages/game-engine/tests/cosmic-dash.test.ts` (2/2 passed).
    - Registered `cosmicDashAdapter` in `workers/api/src/registry.ts`.
  - **PWA Arena (`apps/web/`)**:
    - Built `apps/web/cosmic-dash.html` with immersive edge-to-edge canvas stage (`width: 100%; height: 100%; max-height: 100dvh;`), omitting static discovery bars in favor of floating translucent top controls (Exit to Arcade Hub, Sound, Directives, Share, Fullscreen).
    - Moved mission directives and hazard rules into a sleek modal dialog popup (`#modal-directives`), freeing 100% of the mobile screen height for gameplay.
    - Responsive canvas auto-scaling: dynamically scales logical coordinates to match the exact physical aspect ratio on mobile portrait (390×844 bounding box: 100% full screen coverage).
    - Created `apps/web/src/games/cosmic-dash.ts` importing from `@crickiq/game-engine`.
    - Created `apps/web/arcade.html` (Arcade Games Lounge) as the canonical category hub for high-velocity 60 FPS arcade titles.
    - Upgraded `<gamepad-bottom-nav>` to canonical 6-tab navigation (`home`, `cards`, `puzzles`, `arcade`, `kids`, `ranks`).
    - Fixed hardcoded games count badge on `index.html` to dynamically calculate visible count from DOM tiles and category filters.
    - Registered in `apps/web/vite.config.ts`, `apps/web/src/routes.ts` (`/cosmic-dash`, `/arcade`), `apps/web/src/games/lobby.ts`, and `apps/web/public/sitemap.xml`.
  - **Database Migration**:
    - Added and locally executed D1 migration `0017_seed_cosmic_dash.sql`.
  - **Game Studio Discovery**:
    - Added `/api/fs/info` and `/api/fs/list` routes in `tools/gamepad-studio/server/index.mjs` returning all 12 monorepo games (`packages` & `games`).
    - Added dropdown picker `<select id="ready-game-select">` to `PlaytestStudioUI.ts` home card.

- [x] **Milestone 13: GAMEPAD Luminous Arcade-Console OS SSOT, `/labs` Brand Configurator, 15 Studio 3D SVG Icons & Ear-Safe Audio/Juice Overhaul (`feat/game-studio-integration`)**:
  - **Visual Direction SSOT & Governance**:
    - Created canonical `docs/design/VISUAL-DIRECTION.md` aligning all Play Platform screens and game arenas with the Luminous 3D marketing artwork.
    - Archived obsolete CrickIQ/Option 2 design docs into `docs/archive/legacy-design/` (`REMOVAL-CANDIDATES.md`) and preserved unmodified originals (`merge-rush.html`, `circuit-run.html`, `courtyard-craft.html`) in `docs/archive/original-game-designs/`.
    - Recorded `ADR-007` (`.ai/permanent/adr/ADR-007-parametric-svg-first-game-ui-assets.md`) and enforced Rule 7 in `.agents/AGENTS.md` + Invariant 8 in `skills/gamepad-game-authoring/SKILL.md`.
  - **Flagship Standard Skin & `/labs` Brand Configurator**:
    - Shipped `gamepad-luminous-os-dark` and `gamepad-luminous-os-light` in `apps/web/src/labs/skin-engine.ts` and wired `gamepad-luminous-os-dark` as the automatic Play Platform default via `bootPlatformBrandSkin()` (`apps/web/src/services/brand-skin.ts`), keeping marketing pages untouched and `/kids` isolated.
    - Locked flagship defaults: Bottom Nav = Docked Bar (`navStyle: 'docked'`, `floatingDock: false`), Active Tab = Neon Glow (`navActiveStyle: 'glow'`), Typography = `'Bricolage Grotesque'` / `'Plus Jakarta Sans'` / `'DM Mono'`.
    - Added D1 migration `database/migrations/0018_platform_brand_skins.sql`, `/api/brand-skin` routes (`workers/api/src/brand-skins.ts`), consolidated session hydration, and interactive `/labs` configurator (`apps/web/labs.html`).
    - Mounted `<gamepad-header>` on `ranks.html`, `codebreak.html`, and `minefield.html`, and bridged `puzzle-games.css`, `gridlock.css`, `merge-rush.html`, `circuit-run.html`, and `courtyard-craft.html` onto semantic `--gp-*` tokens.
  - **Parametric 3D SVG Assets & 15-Game Studio Icon Pack**:
    - Built parametric Emblem 3D SVG engine (`apps/web/src/labs/emblem-3d-svg.ts`) with 6 distinct 9-slice board frames (`varied` auto-per-game mode + Shuffle) and 8 unique 3D SVG card cover motifs, plus reusable CLI sprite/QA tooling in `scripts/assets/`.
    - Authored complete 15-game outline-free Luminous 3D Studio SVG icon pack (`apps/web/src/assets/game-icons.ts`) and codified `skills/gamepad-game-icon-authoring/`.
  - **Ear-Safe Mobile Loudness Audio Bus, Header Audio Mixer & JuiceDirector**:
    - Upgraded `packages/game-engine/src/juice/` with an ear-safe mobile mastering chain (`80 Hz` HPF → `+3.5 dB @ 1.8 kHz` → `4.4 kHz` ear-care LPF → soft-knee compressor + persistent `0–100%` Master Volume), `SoundEngine v2` (`audio.ts`), opt-in `PlatformBgmEngine` (`bgm.ts`), upgraded `KidsMusicEngine` (`kids-music.ts`), and `JuiceDirector` (`director.ts` + `apps/web/src/juice.css`).
    - Added crisp opaque **Audio Mixer Popover** (SFX ON/OFF, BGM ON/OFF, Master Volume slider) to `<gamepad-header>`.
    - Wired audio & juice across `codebreak.ts`, `minefield.ts`, `merge-rush.ts`, `circuit-run.ts`, `daily-flip.ts`, and hub clicks.

- [x] **Milestone 14: Platform-Wide UI/UX Remediation & Unified Cards (`cards.gamepad.win` — Bhabi Thulla + Rung)**:
  - **Centralized Catalog & Shell SOT**: Created `packages/game-engine/src/game-catalog.ts`, `apps/web/src/components/hub/hub-renderer.ts`, `apps/web/src/services/platform-state.ts`, and `<gamepad-kids-header>`. Refactored Home, `/puzzles`, `/arcade`, `/cards`, `/kids`, `/ranks`, `/stats`, `/duels`, and `/how-to-play` to render from `GAME_CATALOG` (eliminating ~2,600 lines of duplicated HTML and all fabricated metrics).
  - **Product Decisions Locked**: Moved `Number Steps` to Puzzles (`/puzzles/number-steps`); filtered anonymous guests and deduplicated by `google_sub` in `workers/api/src/db.ts` leaderboards; fixed `galaxy-invaders.html` start-overlay bug and mobile chip/header clipping across puzzle & kids arenas.
  - **Rung (Court Piece) on `cards.gamepad.win`**: Ported Rung from `docs/games-for-integration/getaway-v2` onto our latest upgraded `apps/getaway` Bhabi Thulla codebase (preserving `useFullscreen()`, landscape modals, and Cloudflare `GetawayHubDO` Workers safety). Added unified Google Auth + `POST /api/scores/record` (`apps/getaway/src/services/gamepadPlatform.ts`), registered `'rung'` in `CARD_GAME_IDS`, authored `buildRungIconSvg()` in `game-icons.ts`, and deployed `cards.gamepad.win` + `cards.gamepad.win/rung`.

- [x] **Milestone 15 (Completed & Deployed): First-Party Ad Network, Platform Cosmetic Shop, 7-Game Arcade Expansion & 3-Tier Creator Entitlements**:
  - **First-Party `GamePadAdNetworkAdapter` (`AdProvider` Contract)**: Replaces simulated ad stubs with GamePad.win's own campaign-driven adapter (initially serving GamePad.win house campaigns + `"Advertise on GamePad.win"` CTA -> `/advertise` marketing page; architected for future D1 self-serve advertiser campaigns and 1-file plug-in of `AdsterraAdapter` / `GoogleH5Adapter`). COPPA-blocked in Kids Zone; bypassed when `adFreePass` is active.
  - **Platform-Wide Cosmetic Shop & Ad-Free Pass**: Elevated out of individual games into a platform-wide modal accessible from `<gamepad-header>` / `/arcade` / `/stats`, backed by unified Coins (`gamepad_wallet_credits`).
  - **7-Game Arcade Suite Expansion (from `docs/better-platform/gamepad.win`, excluding `Signal Zero`)**: Port **Slice & Balance**, **Snack Drop**, **Orbit Snap**, **Tiny Horde**, **Stack & Crush**, **Flip & Stick**, and **Pocket Golf (+ UGC Course Maker)** with minimal changes to their clean UI/UX, wired to `ARCADE_GAME_IDS` + `reportGameScore()` (365 unique deterministic Daily tours/year + infinite Endless stages).
  - **3-Tier Viral Share & Creator Upgrade Model**:
    - *Guest*: Unlimited play + accept any `?duel=` / `?golf_ugc=` link + free basic spoiler-free score card share + 1 free Duel link/day (preserves viral K-factor without signup walls).
    - *Signed-In Free (Google Auth)*: Unlimited basic 1v1 Duels + up to 2 saved/shared custom UGC levels + full D1 Coins & Leaderboards.
    - *Creator / Pro Pass (Coins or Paid Upgrade, bundles Ad-Free Pass)*: Unlimited custom UGC levels, public Community Courses publishing, custom branded duels, and zero interstitials.

- [x] **Milestone 16: Server-Authoritative Shop Wallet, 0-Latency Reward Economy & 4 Coin-Funded Passes (`a981c16`, `987dbc8`)**:
  - Migration `0025_player_shop_entitlements.sql` & `0026_player_entitlement_grants.sql`; server-authoritative `POST /api/wallet/spend`, `/equip`, `/reward-drop`, `/entitlements`, `/purchase-pass`.
  - Centralized SOT economy in `packages/game-engine/src/passes-catalog.ts` & `scoring-sot.ts` (star-scaled arcade coins `[10, 15, 25, 35, 50]`, atomic daily run caps, 4 decoupled Coin-Funded Passes: `coin_booster`, `creator_pass`, `ad_free`, `vip_all_access`, and reversible optimistic UI on `session-store.js`).

- [x] **Milestone 17: 11-Game Arcade/Board Suite, `/board` Hub, 10-Game Creator Studio & Level Generator (`2cbc3d5`)**:
  - Added `'board'` category + `/board` (`board.html`) with 4 new games (`ricochet-shot`, `carrom-strike`, `turbo-ludo`, `classic-ludo`) and upgraded all 7 existing arcade engines, 44 D1 cosmetics, 4 3D SVG icons, 10-game `/studio` Creator Workshop, and `scripts/generate-year-levels.ts` (20,075 stages/year).

- [x] **Milestone 18: 4-Tab Nav, Unified Categories Explorer & D1 Anonymous-Capable Reviews (`a13d6b4`)**:
  - Simplified `<gamepad-bottom-nav>` to 4 tabs (`Home · Categories · Studio · Ranks`), created `/categories` (`categories.html` + `categories-explorer.ts`), migration `0027_game_ratings_and_reviews.sql` (`game_reviews`), `GET /api/catalog/metrics`, `GET/POST /api/games/:slug/reviews` with anonymous display toggle, and COPPA Kids isolation.

- [x] **Sprint 14 (Complete): Growth, Anti-Cheat Integrity & Multiplayer Scale (`S14.0`–`S14.5`)**:
  - [x] **S14.0**: Retired staging configs purged (`d801c2c` merged & pushed to `origin/main`), `03-sprint-14-growth-dag.md` initialized (`863a3eb`).
  - [x] **S14.1**: Leaderboard Anti-Cheat (`gpr1.` single-use signed `runToken`, `POST /api/scores/run/start`, `<2s` high-score implausible duration rejection, server elapsed clamp `863a3eb`).
  - [x] **S14.2**: Elo Rating UI Clarity (`Duel Elo (PvP)` & `Unranked (1200)` until 1st PvP match in `apps/admin/src/App.tsx` and `/duels`, `863a3eb`).
  - [x] **S14.3**: Creator Studio D1 Cloud Sync & Community Gallery (`0028_ugc_levels_and_community.sql`, `workers/api/src/ugc.ts`, `ugc-cloud.ts`, Community tab in `StudioPickerModal.tsx`, `c859699`).
  - [x] **S14.4**: Live Board Multiplayer (`GamepadRoomDO` turn-enforced `BOARD_STATE_SYNC`, `classic-ludo`/`turbo-ludo`/`carrom-strike` manifests, lazy `BoardMultiplayerModal.tsx`, `45b8fb8`).
  - [x] **S14.5**: Fiat Monetization Bridge (`workers/api/src/billing.ts` Stripe & Paddle HMAC webhook verification into `player_entitlement_grants`, `'iap'` grant type, real D1/D7 `retentionFunnel` & Admin dashboard panel; handoff logged in `.ai/transient/handoffs/16-session-handoff-sprint-14-growth-and-retention.md`).

- [x] **Milestone 19: Creator Studio V2 — Milestones 1–4.5 & Dual-Tier Secure MCP ([ADR-010](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-010-creator-studio-v2-sprite-pipeline-and-dual-tier-mcp.md), Live in Production on `main`)**:
  - **M1 (Real-Time Split-Pane Studio + Procedural World/Genre Audio Engine)**: Added explicit `Apply & Preview` gated split-pane `AiGameBuilderModal.tsx`, `liveDraftSynthesizer.ts`, and `worldAudioEngine.ts` (10 world/genre adaptive music profiles, lookahead sequencer, stereo reverb, SFX-to-music ducking, ear-safe master bus, plus `audioTier`/`customTrackUrl` hooks for future Gold Creator Pass audio).
  - **M2 (Portable Game/Asset Export-Import + D1 Persistence)**: Added `.gamespec.json` & `.arcade-asset.json` codec in `packages/game-engine/src/creator-studio/arcadeAssets.ts`, D1 migration `database/migrations/0029_creator_studio_games_and_assets.sql` (`arcade_games`, `arcade_game_versions`, `arcade_assets`, `studio_ai_config` + 4 system games & 10 modular system assets), `scripts/seed-d1-templates.mjs`, and Workers API `/api/studio/*` (`workers/api/src/creator-studio.ts` + `studio-ai.ts`).
  - **M3 (Declarative Rule/Event Engine, Power-Ups & 2nd Enemy Archetypes)**: Integrated `When -> Do` triggers (`freeze_hazards`, `grant_shield`, `speed_surge`, `magnet_pull`, `slow_mo`, `score_burst`), power-up pickups, and secondary enemy behaviors (`chaser`, `bouncer`, `ambush`, `sniper`, `patrol`) in `gameSpecEngine.ts`.
  - **M4 (Creator Asset Workshop & Universal Bot Playtester)**: Ported `AssetWorkshopPanel.tsx` (custom Vector Rigs, biomes, synth waves, rules) and `CoPilotTesterBar.tsx` / `coPilotTester.ts` wired across both Creator Studio previews and all 11 built-in arcade/board games; surfaced **✨ AI Game & Asset Creator Studio** in `StudioPickerModal.tsx` while keeping `App.tsx` at `60,427` bytes (`< 60 KiB`) and PWA precache at `15 entries (599.34 KiB)`.
  - **M4.5 (Dedicated Sprite Creator — Pixel Draw, Upload `sprite-gen` Pipeline & AI Sprite Sheet Generator + Option C)**: Added `SpriteSheetConfig` schema & sanitization (`packages/game-engine/src/creator-studio/gameSpec.ts`, `arcadeAssets.ts`), D1 migration `0030_studio_sprite_blobs.sql` + R2/D1 sprite endpoints (`/api/studio/sprites` + `/api/studio/ai/sprite` with `img2img` reference support in `workers/api/src/creator-studio.ts` & `studio-ai.ts`), pure TypeScript `aldegad/sprite-gen` pipeline (`spriteProcessor.ts`: corner flood-fill matte removal, 4-connected BFS slicing, foot-anchored alignment, WebP atlas export, plus `composeSingleSpriteAnimatedWalkAtlas` 1-frame walk synthesizer), 3-mode `SpriteCreatorPanel.tsx` integrated into `AssetWorkshopPanel.tsx`, and animated `drawSpriteSheet()` rendering across all genres in `gameSpecEngine.ts`.
  - **Dual-Tier Security-First MCP (`workers/api/src/mcp.ts` + `tools/gamepad-studio/scripts/run-mcp.mjs`)**: Added remote Streamable HTTP JSON-RPC `/api/mcp` with RBAC scope isolation (10 safe Creator tools exposed publicly without overwriting `'system'` templates; 3 `admin_*` tools hidden from `tools/list` and gated `-32001` behind `ADMIN_KEY` + edge rate limit) and hardened `tools/gamepad-studio/scripts/run-mcp.mjs` with workspace path sandboxing, safe write roots (`assets`/`tmp` only), `sprite_auto_animate`, `sprite_slice_and_align`, and `studio_api_call`.

- [x] **Milestone 20: TikTok-Style Instant-Play Feed, Unified Discovery, Zero-Deploy Cartridges & Ecosystem Roadmap Alignment (Live on `feat/tiktok-feed-juicekit` @ `fad727a`)**:
  - **84 Live Feed Games:** `21` live-attract self-playing engines, `37` broadcast-loud R2 gameplay+music clips (HTTP `206` Range), `26` static posters; D1 social backend (`0035_tiktok_feed_and_social.sql`) with COPPA Kids isolation.
  - **Discovery Phase 1 & TikTok UX Phase 2 (`bdb2120`):** Consolidated `GET /api/feed` (`q`, `tag`, `creator`, `saved`, `mode`, `popularTags`), 9:16 `FeedResultsGrid`, `FeedDiscoverOverlay`, URL deep links, double-tap heart burst, swipe hint, post-run `Replay` / `Next Game ↓` overlay, and actionable empty `Following` state.
  - **Zero-Deploy R2 Cartridges (`0036_game_cartridges.sql`) & Import Skill (`fad727a`):** `publish-cartridge.mjs` + `capture-feed-clips.mjs` + reusable [skills/juicekit-cartridge-import/SKILL.md](file:///e:/Alamia/crickame.com/skills/juicekit-cartridge-import/SKILL.md); published `frost-bros`, `arcade-pack` (+13 children), and `vault-breaker` with zero Worker/PWA redeploy.
  - **Ecosystem Direction & ADR-011 Locked (2026-12-28):** Documented revenue-first milestones (`CM-1`..`CM-4`), 5 engine-agnostic Creator Studio contracts, Daily Gaming Challenges wedge, and portable 5-agent AI Production Framework (`AP-1`..`AP-4`) in [GAMEPAD-ECOSYSTEM-MASTER-ROADMAP.md](file:///e:/Alamia/crickame.com/docs/product/GAMEPAD-ECOSYSTEM-MASTER-ROADMAP.md), [GAMEPAD-AI-PRODUCTION-FRAMEWORK-PRD.md](file:///e:/Alamia/crickame.com/docs/product/GAMEPAD-AI-PRODUCTION-FRAMEWORK-PRD.md), and [ADR-011](file:///e:/Alamia/crickame.com/.ai/permanent/adr/ADR-011-ecosystem-contracts-and-portable-production-agents.md).

---

## 2. Quality Verification Gates

- **Creator Studio V2 + M4.5 + MCP Verification (`feat/creator-studio-v2`)**: `pnpm typecheck` clean (`0` errors); `pnpm exec vitest run` **81/81 test files passing (638/638 tests)** (including `mcp.test.ts`, `sprite-processor.test.ts`, `creator-studio.test.ts`, & `perf-budget.test.ts`); `apps/web` build clean (SW precache `600.41 KiB` / `15 entries`, `AiGameBuilderModal` `145.96 kB` / `32.99 kB` gz, `App.tsx` `60,427 bytes`); `node tools/gamepad-studio/scripts/run-mcp.mjs --verify` passing (10 tools + traversal/write guardrails); local Wrangler D1 `0029` & `0030` applied (`4` system games, `10` modular assets).
- **Production Deployments Live (`main` @ `3097b6b`):**
  - API Production (`api.gamepad.win` / `gamepad-win-api`): `aa4a9518-a273-4d27-9170-99bc09956f9b` (remote D1 `0029` & `0030` applied: `4` system games, `10` system assets, `arcade_sprite_blobs` ready; live smoke-checked: `/api/studio/games`, `/api/studio/assets`, `GET /api/mcp` `10` creator tools, unauth `admin_platform_health` `-32001`, `studio_verify_gamespec` BFS passed)
  - Web Production (`gamepad.win` & `play.gamepad.win` / `gamepad-win`): `7d0344cc-8f93-4f4c-8f69-18977fff632b` (`103` new/modified assets uploaded + `62` unchanged, SW precache `15 entries (600.41 KiB)`; `/studio` HTTP `200` + `/api/mcp` proxy verified)
  - Cards Production (`cards.gamepad.win` / `gamepad-getaway`): `d516d515-385d-4cdb-9a05-2b303c1ca574`
  - Admin Production (`platformadmin.gamepad.win` / `gamepad-win-admin`): `677d4fa5-bae7-4825-b3da-9d3d579fd7f7` (`index-DWHQZbOo.js` 256.00 kB)

---

## 3. Next Session Priorities

- [ ] **P0 (`CM-1`) — Revenue-First 30-Day Execution ([GAMEPAD-ECOSYSTEM-MASTER-ROADMAP.md](file:///e:/Alamia/crickame.com/docs/product/GAMEPAD-ECOSYSTEM-MASTER-ROADMAP.md))**:
  - **CM-1A:** Launch JuiceKit OSS vs Pro commercial positioning & licensing via Paddle (`juicekit.gamepad.win`).
  - **CM-1B (`AT-15`):** Persist `/games/*` cartridge `score` / `game_over` bridge events into D1 leaderboards (`/api/scores/record`).
  - **CM-1C (`AT-16`):** Ship **Daily Gaming Challenges** (Daily Game, Challenge, Leaderboard, Streak, Weekly Championship, first sponsored pilot).
  - **CM-1D (`AT-17`):** Capture broadcast-loud R2 preview clips for the remaining 26 static-poster games.
  - **CM-1E:** Stand up funnel, retention (`D1/D7`, launch→complete, replay rate), creator output & net OPEX dashboards.
- [ ] **P1 (`AP-1`) — 5-Agent Antigravity Production Plugin POC ([GAMEPAD-AI-PRODUCTION-FRAMEWORK-PRD.md](file:///e:/Alamia/crickame.com/docs/product/GAMEPAD-AI-PRODUCTION-FRAMEWORK-PRD.md))**:
  - Package `Game Director`, `Game Experience / UX Director`, `Art Director`, `Game Engineer`, and `QA & Playtesting Agent` under `gamepad-production-team/`; benchmark on 1 KAPLAY game vs single-agent baseline before selecting LangGraph/Agno/OpenHands + hybrid Ollama/cloud routing.
- [ ] **P1 (`CM-2`) — Engine-Agnostic 5-Contract Creator Studio MVP + Remix Lineage (`AT-18`, `AT-19`)**:
  - Enforce Project, Runtime, Export, Publishing, and Monetization contracts; surface real `stats.remixes` + `"Remixed from …"` attribution; enable self-serve external creator publishing to GamePad. (External **Poki/CrazyGames/Android** export adapters `CM-3` are intentionally deferred until `CM-1` & `CM-2` stabilize.)
- [ ] **Backlog (Queued) — JuiceKit JS & GEC v1.0 Integration ([04-juicekit-gec-integration.md](file:///e:/Alamia/crickame.com/.ai/transient/backlog/04-juicekit-gec-integration.md))**:
  - Adopt `@alamiasoft/juicekit` + GEC v1.0 (`arcade-meta`, `daily-puzzle`, `card-table`, `kids-safe`) across GAMEPAD.win's 4 arena archetypes, build `GamepadWinPortalAdapter` (`session-store.js` + D1 + House-Ad feed), surface the GEC Journey Checklist in `tools/gamepad-studio`, and wire Gate 9 `runExperienceJourney()` into `lifecycle-motion-verification.cjs` / CI.
- [ ] **Backlog (In Progress) — TikTok-Style Instant-Play Feed & "Create Once, Publish Everywhere" ([06-tiktok-feed-and-publish-everywhere.md](file:///e:/Alamia/crickame.com/.ai/transient/backlog/06-tiktok-feed-and-publish-everywhere.md))**:
  - M0, M1, M2, Discovery P1, TikTok UX P2, and Zero-Deploy R2 Cartridges are **live** (`84` games on `feat/tiktok-feed-juicekit`). Remaining items are tracked under `CM-1`..`CM-4` and `AT-15`..`AT-20` in [03-IMPLEMENTATION-DAG-AND-ACCEPTANCE-TESTS.md](file:///e:/Alamia/crickame.com/docs/product/tiktok-feed/03-IMPLEMENTATION-DAG-AND-ACCEPTANCE-TESTS.md).
- [ ] **Backlog (Queued) — Picnic March Full Game & Slot-Buffer Peeling Spin-Offs ([05-picnic-march-full-game.md](file:///e:/Alamia/crickame.com/.ai/transient/backlog/05-picnic-march-full-game.md))**:
  - Expand the 3-stage JuiceKit Showcase demo into the full 8+ stage + 365-day Daily **Picnic March** title using `AntsMarchSynth` + `GamepadWinPortalAdapter`, plus spin-offs (*Scrapyard Salvage*, *Fossil Dig*, *Harbor Unload*, *Honeycomb Harvest*) and mechanic twists (Conveyor, Drill/Dual-Color, 3D Voxel Peeling, 1v1 Race).
- [ ] **P0 PRIORITY TODO (Next Session) — Splash Buster Phases 3 + 4 (Perks/Skins Shop + Reusable Platform-Wide Teams & Tournaments)**:
  - Unified `player_wallets`-backed **Perks & Skins Shop** (including `ad_free` pass, coin-funded bonus ammo/free play).
  - **Reusable platform-wide Teams & Tournaments** (`database/migrations/0035_player_teams.sql` + atomic seat-guarded `/api/teams/*`) shared across **Splash Buster 3D**, **Bhaabi**, and **Rung**.
- [ ] **P1 Polish (Next Session) — Woodland Trail Stage 2 Crab Clipping Fix**:
  - Adjust red River Crab horizontal offset/path in the gap between the first two cliffs on Stage 2 so it no longer slightly clips into the left dirt edge of the second cliff.
- [ ] **P0 PRIORITY TODO (Retained) — OSS Foundation Evaluation Before Any Custom Composable Engine Build ([game-engine-evaluation-17-dec-2026.md](file:///e:/Alamia/crickame.com/docs/reviews/game-engine-evaluation-17-dec-2026.md))**:
  - Freeze further custom engine-level implementation of the proposed Composable Studio Kernel / Capability Catalogue V3 until OSS candidates are evaluated head-to-head against our three creation benchmarks: **Prism Relay** (optical grid puzzle), **Felix's Planetary Quest / Orbital Journey** (entities, movement, collectibles, reactions), and **Mosslight: The Last Garden** (tower defense / strategy).
  - Primary candidates to investigate: **GDevelop** (object/behavior/event model + programmatic/headless control independent of hosted services), **PlayCanvas** (MIT editor + scene model + MCP integration + local project/publishing constraints), **Phaser** (retaining GamePad runtime/shell + building only the missing AI authoring/composition layer), with **Godot** as comparison baseline.
  - Evaluate each candidate on the 5 review criteria (existing capability coverage, documented/headless API & MCP operability, preview/test/validate/export reliability, GamePad embeddability, ongoing custom maintenance) using the **70–80% decision rule**, while preserving GamePad's product-owned differentiation (catalog, curated versioned assets, remix lineage, AI workflow, publishing/multiplayer/monetization, UGC security).
- [ ] **P0 PRIORITY TODO (Next Session) — Build & Evaluate a Side-Scroller Platformer via Studio/MCP Tools**:
  - Use `/api/mcp` (`studio_list_capabilities` -> `studio_list_sprites` -> `studio_compose_game` -> `studio_simulate_playtest` -> `studio_analyze_difficulty` -> `studio_certify_game` -> `studio_save_factory_package`) to author a playable side-scrolling platformer end-to-end without writing custom game code.
  - Playtest the generated game live in both 2D Canvas and Three.js 3D (`/arcade/play/<slug>` and `/arcade/play/<slug>?render=3d`) on desktop and mobile (`390×844`) viewports.
  - Audit and document how much manual configuration or code adjustment (if any) was still required, and log any remaining Studio/MCP ergonomic gaps.
- [x] **Production Secret Rotation & Live Rollout (Sprint 13)**: Rotated `ADMIN_KEY` & `SESSION_SECRET` provisioned on `gamepad-win-api`, live deployed across `api.gamepad.win`, `gamepad.win`, `play.gamepad.win`, and `cards.gamepad.win`, merged/pushed `d801c2c` to `origin/main` (staging retired).
- [x] **Remote D1 Migration `0028` Applied**: `0022`..`0028_ugc_levels_and_community.sql` applied cleanly on remote `crickiq-db` (`ugc_levels` table verified live).
- [x] **Deploy Sprint 14 API & Web Workers**: `gamepad-win-api` (`0266ae01-92fd-48db-845c-86374f751e9b`) and `gamepad-win` (`277c8c06-3ee2-4690-8573-5e8d7565becf`) live in production and smoke-checked.
- [x] **Deploy Sprint 14 Web Worker (`gamepad-win` audio overhaul)**: `970437cf-e9c1-4164-97e6-f6dc79cc28a7` live on `gamepad.win` & `play.gamepad.win`.
- [x] **Deploy Sprint 14 Admin UI (`gamepad-win-admin`)**: `677d4fa5-bae7-4825-b3da-9d3d579fd7f7` live at `platformadmin.gamepad.win`.
- [x] **Game Factory Phase 0 Architecture Audit (`docs/audits/GAME-STUDIO-AI-FACTORY-ARCHITECTURE-AUDIT.md`)**: Completed full 8-domain audit, target 5-layer composable capability architecture, TypeScript contract schemas (`CapabilityDefinition`, `GamePackageV2`, `CertificationReport`), unified MCP toolset plan, Factory Proof Point #1 blueprint (Cat Sliding-Bar Tower Climber), and zero-rewrite Phases 0–6 roadmap aligned with `docs/reviews/gamestudio-review-16-dec-2026.md`.
- [x] **Game Factory Phase 1 — Capability Registry, Composable `GamePackageV2`, Headless Core & Factory MCP (`packages/game-engine/src/studio-factory/` & `workers/api/src/mcp.ts`)**: Built 12 discoverable capabilities spanning all 10 categories, dependency/conflict graph validator, Level-2 `BehaviorRuleNode` evaluator, Level-3 `MechanicPlugin` escape hatch, `GamePackageV2`/`adaptGameSpecV1ToV2` backward-compatibility adapter, deterministic fixed-timestep `StudioSimulation` with `runHeadlessBot`, 8-gate `certifyGamePackage()`, and 4 new Factory MCP tools (`studio_list_capabilities`, `studio_inspect_capability`, `studio_compose_game`, `studio_certify_game`). Verified with `pnpm typecheck` (`0` errors) and **89/89 test files (671/671 tests passing)**.
- [x] **Game Factory Phase 2 — Factory Proof Point #1: Cat Jump + Studio Sprite Viewer (`CAT_JUMP_PACKAGE` & `StudioSpriteViewerModal.tsx`)**: Generated & keyed crisp 4×2 (`512×256`, `79.2 KB`) `cat-climber.png` sprite sheet; composed `CAT_JUMP_PACKAGE` declaratively from 11 Phase 1 capabilities + 2 Level-2 behavior rules (**zero custom physics code, zero Level-3 plugins**); added reusable `StudioPackageRenderer`, `StudioPackageAudio` (`EarSafeMasterBus`), `StudioPackagePlayOverlay`, and interactive `StudioSpriteViewerModal` (with frame inspection, animation preview, FPS/zoom, and custom sprite hot-swap) mounted cleanly on `/arcade/cat-jump` & Studio Picker while keeping `App.tsx` untouched (`< 60 KiB`).
- [x] **Game Factory Phases 3 & 4 — Clean Separation, Certification Gate, Simulation/Difficulty MCP & Dynamic Publishing (`workers/api/src/creator-studio.ts`, `mcp.ts`, `routes.ts`, `game-catalog.ts`, `game-icons.ts`)**:
  - Strictly separated `StudioSpriteViewerModal` (standalone Creator Studio tool at `/studio?tool=sprites`) and Studio QA tools (`Bot`, `100%` badge, `Sprites` button -> `studio_preview` mode only) from live player arenas (`/arcade/cat-jump`, `/arcade/play/:slug`).
  - Added Phase 3 MCP simulation/difficulty tools (`studio_simulate_playtest`, `studio_analyze_difficulty`) and repository-wide `FACTORY_CATALOG_PACKAGES` 8/8 certification + `< 150 KB` asset gate test (`89/89` files, `672/672` tests green).
  - Added Phase 4 dynamic Factory persistence (`/api/studio/factory/packages`, `/api/studio/factory/packages/:slug`, admin-gated certified `POST /api/studio/factory/promote`), admin MCP tool `studio_promote_to_catalog` (`17` creator / `21` total), dynamic `/arcade/play/:slug` host resolution in `routes.ts` & `CreatorStudioOverlays.tsx`, automatic `scoring-sot.ts` resolution for Factory packages, and `Cat Jump` catalog + Studio 3D SVG icon registration.
- [x] **Game Factory Phases 5 & 6 — Unified 2D/3D Renderer Parity & Creator Capability Remixer (`StudioPackage3DCanvas.tsx`, `StudioFactoryRemixModal.tsx`, `workers/api/src/creator-studio.ts`)**:
  - Built lazy Three.js 3D adapter (`StudioPackage3DCanvas.tsx`, isolated `598.5 kB` lazy chunk) driven by the same deterministic `StudioSimulationSnapshot` and subscribed to `platform-visual-settings.ts`, plus seamless `2D / 3D` player toggle in `StudioPackagePlayOverlay.tsx` and global visual setting sync in legacy `gameSpecEngine.ts`.
  - Built `StudioFactoryRemixModal.tsx` (`/studio?tool=factory`) auto-generating controls directly from `STUDIO_CAPABILITY_REGISTRY`, live 8-gate certification meter (`100%`), `Preview 2D` / `Preview 3D`, `.package.json` export, and provenance-preserving remix API (`POST /api/studio/factory/packages` & `POST /api/studio/factory/packages/:slug/remix`).
  - Verified `pnpm typecheck` (`0` errors), **89/89 Vitest files (673/673 tests)**, clean Vite production build, and live Playwright QA across 3D WebGL Cat Jump and Factory Workbench.
- [x] **Full-Page Studio Workspace, Unified Animated Sprite Hub, Creator Pass AI Quota & Agent Sprite MCP ([Canonical Map](file:///e:/Alamia/crickame.com/docs/studio/GAME-STUDIO-ARCHITECTURE-AND-MAP.md))**:
  - Replaced popup Studio picker with full-page `StudioWorkspaceShell.tsx` (`Factory V2 · Sprites · AI Builder · Level Makers · Community`) using embeddable `StudioSpriteViewerModal`, `StudioFactoryRemixModal`, and `StudioSpriteHubPanel` while keeping `App.tsx` untouched (`< 60 KiB`).
  - Added canonical `STUDIO_SPRITE_LIBRARY` (`packages/game-engine/src/studio-factory/sprite-library.ts`) seeding `Cat Climber` + `<AnimatedSpriteCastPicker />` (animated sprite selection + inline `"Describe & Generate Sprite"`) inside `AiGameBuilderModal.tsx` Step 3 (`3. Cast`).
  - Enforced server-authoritative daily UTC AI generation quotas (`passes-catalog.ts` `'studio_ai_quota_boost'`, `0031_studio_ai_quota.sql`, `GET /api/studio/ai/quota`: guest `0` sprites / `1` draft, free `2/day` sprites / `3` drafts, Creator Pass/VIP `20/day` sprites / `30` drafts, Admin unlimited).
  - Added 3 Agent Sprite MCP tools (`studio_list_sprites`, `studio_inspect_sprite`, `studio_generate_sprite`) + documented the entire architecture for humans & AI agents in `docs/studio/GAME-STUDIO-ARCHITECTURE-AND-MAP.md`.
- [x] **Side-Scroller Platformer Capability Pack (16 Capabilities, Starter Sprites, 2D+3D Runtimes & MCP `studio_save_factory_package`)**:
  - Added 4 side-scroller Factory V2 capabilities (`world.side_scroll_tilemap`, `controls.platformer_moveset`, `actors.patrol_enemy`, `actors.collectibles_and_goal`) to `STUDIO_CAPABILITY_REGISTRY` (`16` capabilities total across 10 categories) with conflict/dependency validation.
  - Built deterministic fixed-timestep `SideScrollerRuntime` + shared `computeSideScrollerBotInput()` (`side-scroller-sim.ts`) supporting double jumps, wall-slide/wall-jump, dash, moving & bouncy platforms, patrol enemy top-stomp, collectible gems/key, checkpoint flag, and goal portal, plus side-scroller Gate 3 fairness certification in `certifier.ts`.
  - Added 3 Luminous 3D 4×2 SVG starter sprite sheets (`astro-fox.svg`, `slime-patroller.svg`, `star-gem.svg` — all `< 10 KB`) registered in `STUDIO_SPRITE_LIBRARY` (`4` entries total), creator-scoped MCP tool `studio_save_factory_package` (`21` creator / `25` admin tools), and full 2D Canvas + Three.js 3D + Audio + Play Overlay parity.
- [x] **First-Class World Studio (`feat/world-studio-v1`) — `StudioWorldSpec`, 8 Canonical Biomes, `/studio?tab=worlds`, Undo/Redo & 3-Mode AI Director**:
  - Unified all 8 `wizardOntology.ts` worlds (`ocean`, `meadow`, `city`, `sky`, `jungle`, `space`, `volcano`, `desert`) + 2 extra presets into the 7-subsystem `StudioWorldSpec` (`packages/game-engine/src/studio-factory/world-spec.ts`), linked into Factory V2 (`package-schema.ts`, `scene-ir.ts`, all 4 drivers/sims), and synced with V1 `WorldAssetPayload`.
  - Built universal 2D Canvas (`studioPackageRenderer.ts`, 11 landmark renderers + ordered `layerOrder` + fog/ground) & Three.js 3D (`StudioPackage3DCanvas.tsx`, depth-banded pooled landmark meshes, lighting & exponential fog) rendering parity.
  - Added `/studio?tab=worlds` (`StudioWorldStudioPanel.tsx`) with 30-step Undo/Redo (`Ctrl+Z`/`Ctrl+Y`), 8 canonical + cloud worlds, live 2D/3D Diorama & In-Game preview, 3-mode AI World Director (`create`/`modify`/`transform`), D1 save/remix, `.world.json` export, and one-click `Apply to Factory Game`.
  - Added `0032_seed_canonical_world_assets.sql`, `/api/studio/worlds*` endpoints, upgraded `POST /api/studio/ai/world`, and added `studio_list_worlds`, `studio_save_world`, `studio_apply_world_to_package` to `/api/mcp` (**25 creator / 29 admin** total tools).
- [ ] **TODO (Future — Stripe / Paddle Live Keys)**: Provision `STRIPE_WEBHOOK_SECRET` & `PADDLE_WEBHOOK_SECRET` via `wrangler secret put --env production` when Stripe/Paddle accounts are ready (platform currently operates normally without them, failing closed `503` on webhook routes).
- [ ] **TODO (Future — Optional Audio Hookup & Gold Creator Pass Audio Tiers)**:
  - **Engine & Master Bus (Done):** `packages/game-engine/src/juice/audio.ts` master bus and `apps/web/src/arcade-suite/game/worldAudioEngine.ts` (M1 generalized 10-biome adaptive lookahead sequencer + stereo reverb + SFX auto-ducking) are built and active for **Orbit Snap** (`orbitAudio.ts`) and all **Creator Studio V2** games (`gameSpecEngine.ts`).
  - **Remaining Optional Hookup:** Wire the other 10 built-in arcade/board engines (`slice`, `merge`, `horde`, `stack`, `flip`, `golf`, `ricochet`, `carrom`, `turbo-ludo`, `classic-ludo`) and standalone puzzle arenas to `soundEngine.configureWorldAudio(...)` / `startWorldMusic(...)` so they share the same 10-biome adaptive soundtrack (zero new engine/asset bytes), plus optional future `audioTier` (`premium_pack` / `ai_generated`) curated tracks behind Gold Creator Pass.
- [ ] **TODO (Future — Creator Studio V2 DAG Milestones M5 & M6)**:
  - **M5 (Interactive Level Authoring & Multi-Stage Campaigns):** Direct click-to-edit maze walls & platforms on canvas, multi-stage templates & checkpoints, and boss wave finale loop.
  - **M6 (Genre Expansion Pack — V3 Runtimes):** Grid Puzzle (Match-3 / Sokoban), Lane / Path Tower Defense, and Top-Down Adventure / Mini-RPG engines wired into the Creator Studio, asset registry, and audio stack.
  - Room creation dialog/modal with custom 6-character room code.
  - Shareable direct invite links (`https://gamepad.win/card-table?room=XYZ123`), clipboard copy, and WhatsApp sharing.
  - Lobby waiting table with seated players, vacant slots, and host "Start Match" / bot-toggle controls.
  - Real-time multiplayer synchronization via Cloudflare Durable Object WebSockets (`RoomDurableObject`).
- [ ] Roll out 15-game Studio 3D SVG icons (`apps/web/src/assets/game-icons.ts`) directly onto any remaining static hub cards/secondary screens.
- [ ] P11-07: Rung (Court Piece) 2v2 trump-calling game module (Coming Soon / Deferred for initial release).
- [ ] P11-08: GridLock sliding puzzle adapter.
- [ ] P11-09 to P11-10: Kids Interactive Math & Animal matching games.
