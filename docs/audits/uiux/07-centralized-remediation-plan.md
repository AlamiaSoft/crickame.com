# GamePad.win — Centralized UI/UX & Content Remediation Plan

**Based on Complete 6-Batch Platform Audit:**
- [01-home-and-shell-audit.md](./01-home-and-shell-audit.md) — Home Screen & Shared Shell
- [02-category-hubs-audit.md](./02-category-hubs-audit.md) — Category Hubs (`/puzzles`, `/arcade`, `/cards`, `/kids`)
- [03-social-and-progress-audit.md](./03-social-and-progress-audit.md) — Social & Progress (`/ranks`, `/stats`, `/duels`)
- [04-daily-puzzle-arenas-audit.md](./04-daily-puzzle-arenas-audit.md) — Daily Puzzle Arenas (10 Games)
- [05-arcade-and-kids-arenas-audit.md](./05-arcade-and-kids-arenas-audit.md) — Arcade & Kids Arenas (7 Games)
- [06-marketing-utility-and-legacy-audit.md](./06-marketing-utility-and-legacy-audit.md) — Marketing, Utility & Legacy Pages

---

## Core Architectural Insight

Across **30+ audited pages**, over **85% of all P0 and P1 defects are symptoms of 6 missing centralized layers**, NOT isolated HTML bugs:

| Root Cause | Broken Symptoms Found Across Pages |
|---|---|
| **1. No Centralized Game Catalog SOT** | 4 conflicting puzzle counts (`0/8`, `0 of 5`, `9 GAMES`, `All (11)`); `CodeBreak` missing from Home; `Number Steps` missing from `/kids`; retired `Minefield` still in `/ranks`, `/stats`, `/duels`, `/how-to-play`; `Bhabi Thulla` spelled 3 ways (`Bhabi`, `Bhaabi`, `Get Away`) across 3 conflicting routes (`getaway.gamepad.win`, `/bhaabi`, `/cards/bhaabi`); `Cosmic Dash` `35 sectors` vs `5 sectors`; 7+ broken `<link rel="canonical">` URLs. |
| **2. No Centralized Session & Scoring Binder** | Home Hero `0/8` & `Done ✓` permanently frozen (reads nonexistent `session.daily.completed`); `/puzzles` `0 of 5 Solved` unwired; `/ranks` shows `1/11` vs `3+` Grand Slam contradiction + duplicate `Ali Raza` podium entries; `/stats` `SIGN IN` calls `toggleNavDrawer()` instead of Google Sign-In; `/duels` throws `ReferenceError: API_BASE is not defined`; raw `Player_playe` guest handles leak across Home, Ranks, and Stats; `Daily Flip` still shows 3 stars instead of 5. |
| **3. No Shared Hub Card & Grid Renderer** | 4 incompatible hand-coded hub layouts; `/puzzles` SVG watermark overflow + wrong Merge Rush art on GridLock banner + mixed PLAY button styles; `/arcade` verbatim AI slop + `"60 FPS"` ×6 + SaaS spec boxes; Home stray yellow `2 min` + Arcade cyan/purple border drift + category chips above the wrong sections. |
| **4. No Unified Arena Shell (`<gamepad-arena-shell>`)** | 3 competing puzzle arena layouts; `GridLock` H1 clipped under header + duplicate mute button; `Word Ladder` horizontal overflow clipping `Step` & Backspace; `Daily Flip` / `Target Six` / `Number Steps` left-clipped active mode chips; `Courtyard Craft` 4-row 8-button mobile header; `Number Steps` leaking raw seed ID; `Galaxy Invaders` showing `Claim Victory` on start screen. |
| **5. No Shared Kids Shell (`<gamepad-kids-header>`)** | `/kids` mobile header overlap (music icon on top of `"KIDS ZONE"`); orphan green medal icon on `/piano`, `/bubbles`, `/learn`; fake `1D Streak` fallback across all 4 Kids pages; `<gamepad-kids-nav>` overlapping `KIDS` badge and occluding live bubbles/cards during play; squashed `720px` 4-column desktop layout. |
| **6. No Honest Empty-State & Clean Copy Standard** | Fabricated `"Open tables"` (`Hamza`, `Ayesha`, `Zara`) + fake `Refresh` on `/cards`; fabricated `1 sessions` / `35% mastery` on `/kids`; fabricated `Master 95%` radar + `100%` solve bars + placebo toggles on `/stats`; non-filtering tabs on `/duels`. |

---

## The 6 Centralized Pillars (Design Blueprint)

### Pillar 1: Centralized Game Catalog SOT (`packages/game-engine/src/game-catalog.ts`)
One typed registry exporting every playable game on GAMEPAD.win — **zero hardcoded game lists in HTML**:
- **Fields per game:** `id`, `name`, `shortTitle`, `category` (`puzzles | arcade | cards | kids`), `subgenre` (e.g., `Path Logic`, `Tile Merge`, `Space Shooter`), `playTimeOrMode` (`4 min`, `5 stages`, `2–8 players`), `oneLineHook` (natural player language, zero AI slop / zero `60 FPS`), `howToPlaySteps[]`, `route` (one canonical URL per game — e.g., `/puzzles/gridlock`, `/arcade/cosmic-dash`, one canonical Bhabi destination), `iconKey` (mapped 1:1 to `game-icons.ts` 3D isometric SVGs), `isDailyEligible`, `isDuelEligible`, `kidsAgeBand`.
- **Derived automatically everywhere:**
  - Exact daily puzzle count (`DAILY_PUZZLES.length`) and Grand Slam threshold (`GRAND_SLAM_MIN_GAMES = 3` from `scoring-sot.ts`).
  - Category filter chips + dynamic counts (automatically omitting 1-item categories).
  - Home *"Today's dailies"* rail, Home *"All games"* 16-tile balanced grid, `/puzzles`, `/arcade`, `/cards`, `/kids`, `/ranks` game pills, `/duels` game picker, `/how-to-play` guide, and `404` quick-picks.

### Pillar 2: Centralized Session, Scoring & Auth Client (`apps/web/src/services/platform-state.ts`)
Replaces fragmented inline `<script>` hydration in `index.html`, `puzzles.html`, `ranks.html`, `stats.html`, `duels.html`, and dead CrickIQ selectors in `session-store.js`:
- **Single `API_BASE` & `SITE_URL` export** (eliminates `/duels` `ReferenceError` and `gamepad.win` vs `play.gamepad.win` canonical drift).
- **Declarative Progress Hydration (`hydrateProgressWidgets(session)`):** Binds any `[data-daily-progress]`, `[data-daily-ring]`, `[data-daily-status="<gameId>"]`, and `[data-daily-countdown]` directly to `session.platform.today.completedGameIds` + `DAILY_PUZZLES.length` + `GRAND_SLAM_MIN_GAMES`.
- **Centralized Guest Identity & Auth Helper:** Formats unauthenticated players cleanly as `"Guest"` (never `Player_playe` / `PLAYER_PLAYE`), provides one `triggerGoogleSignIn()` action used by `<gamepad-header>`, Home Weekly Ranks, `/ranks`, and `/stats`, and ensures backend `/api/leaderboard` + `/api/session` weekly snapshots **exclude anonymous rows and deduplicate by Google account**.

### Pillar 3: Unified Shell Chrome (`<gamepad-header>`, `<gamepad-bottom-nav>`, `<gamepad-kids-header>`, `<gamepad-kids-nav>`)
- **`<gamepad-header variant="hub">`:** Shows a clean, compact **`Sign in`** pill for guests (swapping to Google avatar + streak + coins once signed in).
- **`<gamepad-bottom-nav>`:** Removes all floating micro-badges (`9 GAMES`, `NEW`, `SAFE`), keeps clean icon + label tabs comfortable on `390px` mobile, constrains width to a centered dock on desktop (`lg+`), and supports `active="none"` for `/stats` and `/duels`.
- **`<gamepad-kids-header>` & `<gamepad-kids-nav>`:** One shared Kids header fixing mobile overlap, removing the orphan green medal icon & fake `1D Streak`, removing the colliding `KIDS` nav badge, adding `Music`, and hiding `<gamepad-kids-nav>` during active gameplay (`piano`, `bubbles`, `learn`).

### Pillar 4: Shared Hub Card & Section Renderer (`apps/web/src/components/hub/game-card.ts`)
One clean Web Component / renderer powering Home, `/puzzles`, `/arcade`, `/cards`, and `/kids`:
- Always renders the game's **3D isometric SVG icon** from `game-icons.ts` (including Hero GridLock and Bhabi Thulla).
- Enforces **one visual grammar**: uniform `--gp-*` borders, uniform `·` subtitle separator, muted metadata color, consistent CTA style, live `Done ✓` badge from Pillar 2, and zero SVG watermark bleed.
- Eliminates double-hero stacks on `/puzzles`, SaaS spec boxes & `"60 FPS"` footer on `/arcade`, and `720px` 4-column squeeze on `/kids`.

### Pillar 5: Unified Arena Shell (`<gamepad-arena-shell>` / shared `arena-shell.css`)
Standardizes all 17 game arenas on one responsive `100dvh` mobile-first frame:
- Always uses `<gamepad-header variant="arena">` (with Back, Title, Audio Mixer, Theme toggle, Fullscreen, optional `?` Rules modal) — eliminating duplicate H1s, duplicate mute buttons (`GridLock`), clipped headers (`GridLock`), and 4-row mobile headers (`Courtyard Craft`).
- Fixes shared chip-row CSS (`justify-start` / wrap) — fixing left-clipped active chips across `Daily Flip`, `Target Six`, and `Number Steps` in **one CSS rule**.
- Fixes targeted per-game P0 bugs: `Word Ladder` horizontal overflow, `CodeBreak` tap-to-pick `A–F` pegs + Practice mode, `Daily Flip` 5-star HUD, `Number Steps` raw seed ID removal, `Galaxy Invaders` hidden `Claim Victory` on start, `Piano Safari` mobile QWERTY hide.

### Pillar 6: Honest Data, Real Controls & Legacy Route Cleanup
- **Zero Fake Data:**
  - `/cards`: Remove hardcoded `Hamza`/`Ayesha`/`Zara` tables & fake `Refresh` / `Notify me` (or wire real live room API).
  - `/kids` (`kids-progress.ts`): Start new learners at `0 sessions / 0%` with an honest empty state and fix pluralization (`1 session`, `1 active day`). Hide `"Default PIN: 1234"` from open Kids view.
  - `/stats`: Remove fabricated `Master (95%)` Cognitive Disciplines radar, fabricated 100% solve bars, and non-functional placebo toggles; hydrate *Game Solves* from real `/api/session` career data.
  - `/duels`: Wire `Active / Pending / Completed` tabs to filter real duel items and simplify 7 stacked cards down to 3 clean sections.
- **Legacy Cleanup:** Redirect `/minefield` → `/puzzles/sweepit`, `/games` → `/puzzles`, `/cosmic-dash` → `/arcade/cosmic-dash` (with backward-compatible alias), retire Cricket leftovers (`trivia.html`, `results.html`), and keep `labs.html` dev-only.

---

## Recommended Implementation Phases

| Phase | Scope | Impact |
|---|---|---|
| **Phase 1: Core SOTs & Shell Chrome** | Build Pillar 1 (`game-catalog.ts`), Pillar 2 (`platform-state.ts` + backend leaderboard dedup/guest filter), and Pillar 3 (`<gamepad-header>`, `<gamepad-bottom-nav>`, `<gamepad-kids-header>`, `<gamepad-kids-nav>`). | Fixes 100% of broken counts, guest auth visibility, nav clutter, and Kids header collisions platform-wide. |
| **Phase 2: Home & 4 Category Hubs** | Build Pillar 4 (`game-card.ts`) and refactor `index.html`, `puzzles.html`, `arcade.html`, `cards.html`, `kids.html` to render from the centralized catalog & progress store. Remove all fake tables/analytics and AI slop. | Fixes every P0/P1 visual, copy, catalog, and trust issue on all 5 discovery screens. |
| **Phase 3: Social & Progress (`/ranks`, `/stats`, `/duels`)** | Wire `/ranks`, `/stats`, and `/duels` to Pillars 1–2; remove fake 95% radar, placebo toggles, `API_BASE` crash, retired `Minefield`, and duplicate/bloated cards. | Makes leaderboard, profile, and duels 100% truthful and functional. |
| **Phase 4: Unified Arena Shell & Game Fixes** | Apply Pillar 5 across all 10 Puzzles + 3 Arcade + 4 Kids arenas (fixing `Word Ladder` overflow, `GridLock` clip, `Daily Flip`/`Target Six`/`Number Steps` chips & 5★, `CodeBreak` `A–F` pegs, `Galaxy Invaders` start overlay, `Piano`/`Bubbles`/`Learn`). | Every game feels cohesive, fits mobile cleanly, and matches the 5-star Scoring SOT. |
| **Phase 5: Utility, SEO & Legacy Cleanup** | Auto-render `/how-to-play` from Pillar 1, polish `404` & `offline`, fix all canonical URLs, and redirect/clean up legacy CrickIQ/Minefield files. | Clean production footprint with zero dead links or legacy drift. |
