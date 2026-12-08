# GamePad.win — Batch 1 Audit: Home Screen & Shared Shell

**Screen Audited:** Home Screen (`https://play.gamepad.win/`)  
**Source Scope:** `apps/web/index.html`, `apps/web/src/components/shell/header.ts`, `apps/web/src/components/shell/bottom-nav.ts`, `apps/web/public/session-store.js`  
**Viewports Inspected:** Desktop (`1280×800`), Tablet (`768×1024`), Mobile (`390×844`) — live production captures  
**Audit Mode:** Report only (zero application code modified)

---

## 1. Overall Assessment

The Home screen has strong visual bones: the dark navy luminous palette, crisp `GAMEPAD.win` logo, and bespoke 3D isometric game icons immediately signal a real game hub rather than a generic web app. Most core surfaces are clean, readable, and reasonably uncluttered.

However, **functional drift, broken live wiring, and layout inconsistencies** noticeably hold the screen back:

1. **Broken live progress & messy rank data:** The Hero's `0/8` progress ring and `"Done ✓"` daily card badges read a nonexistent API field (`session.daily.completed`), so they stay frozen at `0/8` forever. Meanwhile, **Weekly ranks** renders ugly truncated guest IDs (`Player_playe`), shows a fake `#4 Player_playe (You) 0` row to signed-out guests, omits score units, and contradicts the Google-auth-only scoring rule.
2. **Broken filter placement:** Category chips (`All | Cards | Puzzles | Arcade | Words | Kids`) sit near the top of the screen, directly above *"Today's dailies"* and *"Play with friends"*, yet clicking them **only filters *"All games"* two screens further down**. On mobile, tapping `Arcade` produces zero visible change in the viewport.
3. **Catalog drift & visual inconsistency:** The Hero (`GridLock`) and *"Play with friends"* (`Bhabi Thulla`) use flat vector placeholders instead of their already-built 3D isometric icons; `CodeBreak` is missing from *"All games"* (leaving a 15-card orphan row); Arcade tiles mix technical jargon (`Arcade • 60 FPS`, `Arcade • Boss + ∞`) and different bullet/border styles; and the 6-tab bottom bar is cramped on 390px mobile with stale micro-badges (`9 GAMES` when there are 10+ puzzles).

---

## 2. Issues Identified

| # | Location | Current implementation | Problem | Recommendation | Priority |
|---|---|---|---|---|---|
| 1 | **Hero Progress Ring & Today's Dailies Status** (`apps/web/index.html:726-745`) | Reads `session.daily.completed` and hardcodes `totalDailyCount = 8`. Displays an unlabeled `0/8` ring next to `Play today's puzzle`. | `/api/session` returns `session.platform.today.completedGameIds` and `totalEligible`, **not** `session.daily.completed`. As a result, the ring is permanently stuck at `0/8` and daily cards never switch to `Done ✓`. Also, `0/8` has no label and doesn't match the 6 cards shown below or the 3-game Grand Slam sweep. | Wire hydration to `session.platform.today.completedGameIds` and `totalEligible` via the centralized scoring/progress store, and pair the count with a short label (or move progress next to *Today's dailies*). | **Critical** |
| 2 | **Weekly Ranks Snapshot** (`apps/web/index.html:607-641, 748-799`) | Renders live data as: `1 Player_playe 2,250`, `2 Ali Raza 982`, `4 Player_playe (You) 0`. | (1) Raw auto-generated guest handles (`Player_playe`) leak into a Google-auth-only leaderboard. (2) Guests see a meaningless `#4 Player_playe (You) 0` row instead of a sign-in prompt. (3) Numbers have **no unit** (`pts` vs `XP`). (4) Skipping `#3` (`1 → 2 → 4`) looks jarring. | Filter anonymous/guest rows out of the snapshot; show Top 3 real players with clear units matching `/ranks`; for signed-out guests, replace the `(You)` row with a compact `"Sign in with Google to join the leaderboard"` action row. | **Critical** |
| 3 | **Category Filter Chips Placement** (`apps/web/index.html:148-173, 664-693`) | Chips (`All`, `Cards`, `Puzzles`, `Arcade`, `Words`, `Kids`) sit directly under the Hero, **above** *"Today's dailies"* and *"Play with friends"*, but `filterCategory()` only toggles tiles inside `#all-games-grid`. | Violates cause-and-effect: on mobile (`390px`), tapping `Arcade` or `Cards` changes **nothing visible on screen** because *"All games"* is far below the fold. Additionally, `Cards`, `Words`, and `Kids` each return only **1 tile**. | Move the category chips directly **into the *"All games"* section header** (right above the grid they control) — OR hide upper sections when a non-`All` chip is selected. Merge single-game `Words` into `Puzzles`. | **Critical** |
| 4 | **Bottom Navigation Bar — Tab Count & Stale Badges** (`apps/web/src/components/shell/bottom-nav.ts:15-22`) | 6 tabs (`Home`, `Cards`, `Puzzles`, `Arcade`, `Kids`, `Ranks`) with 3 floating micro-badges (`9 GAMES`, `NEW`, `SAFE`). | `9 GAMES` is factually outdated (10+ puzzles exist); 6 tabs on 390px mobile gives only ~65px per target; permanent `NEW` and `SAFE` pills add noise on every page; desktop stretches a full-width mobile bar across 1,280px. | Remove all floating micro-badges (`9 GAMES`, `NEW`, `SAFE`). Keep tabs clean and comfortable on mobile, and render as a centered dock (or header nav) on desktop (`lg+`). | **High** |
| 5 | **Hero Artwork & Desktop CTA Proportion** (`apps/web/index.html:85-124`) | Flat 4×4 CSS dots box (`animate-float-soft`), ~1,100px stretched yellow CTA on desktop, and mobile subtitle truncating on its last word (`"...without crossing your..."`). | Flat dots look lower craft than GridLock's bespoke 3D isometric icon; 1,100px CTA slab looks stretched on desktop; dropping 1 word (`"trail."`) to `...` on mobile looks sloppy. | Use GridLock's 3D isometric icon; cap CTA width in a balanced two-column desktop hero; tighten subtitle so it fits cleanly on 2 mobile lines without truncation. | **High** |
| 6 | **Play with Friends Card — Art, Truncation & Static "Live" Claim** (`apps/web/index.html:298-335`) | Flat 2D white card outline; static `"Live tables · 2 to 8 players online"` with pulsing red dot (truncates to `...players on...` on mobile); links off-domain to `https://getaway.gamepad.win`, duplicating the `Bhabi Thulla (Getaway)` tile in *"All games"*. | Flat 2D icon clashes with 3D icons; unverified pulsing "live/online" claim; mobile truncation; duplicate card & link (`Rooms` and card go to identical URL). | Use Bhabi Thulla's 3D isometric icon; change copy to `"Multiplayer tables · 2–8 players"` (unless wired to real live room count); unify routing across Home and `/cards`. | **High** |
| 7 | **All Games Catalog — Missing `CodeBreak`, Taxonomy Drift & Orphan Slot** (`apps/web/index.html:346-603`) | 15 tiles (orphan slot on both 4-col desktop and 2-col mobile); `CodeBreak` missing; `Number Steps` links to `/kids/number-steps` yet has `data-category="puzzles"`; `Bhabi Thulla (Getaway)` truncates to `Bhabi Thulla (Getaw...` on mobile. | Unbalanced grid; missing live game; inconsistent taxonomy (`Number Steps` + `Kids Zone`); truncated title on mobile. | Render from a centralized Game Catalog including `CodeBreak` (balanced 16 tiles: `4×4` desktop, `8×2` mobile) and shorten title to `"Bhabi Thulla"`. | **High** |
| 8 | **All Games Card Metadata — Technical Jargon & Style Drift** (`apps/web/index.html:360-600`) | Puzzles use `·` (`Memory · 2 min`) in muted text; Arcade switches to `•` (`Arcade • 60 FPS`, `Arcade • 5 Stages`, `Arcade • Boss + ∞`) in cyan/purple text with colored borders. | `"60 FPS"` is an engine spec, not player-facing copy; `"Boss + ∞"` is cryptic; inconsistent bullets/borders/colors make the grid look stitched together. | Standardize every tile to one format (`Genre · Play time/Mode`), one separator (`·`), one muted metadata color, and uniform borders. | **High** |
| 9 | **Guest Sign-In Discoverability in Top Header** (`apps/web/src/components/shell/header.ts:427-478`) | Header shows `[🔥 0]` `[🪙 0]` `[🔊]` `[☀️]` `[👤]` for signed-out guests. | Zero visible indication of Guest Mode or how to sign in with Google to save scores; mobile has no hover tooltips. | Show a clean, compact **`Sign in`** button for signed-out guests in `<gamepad-header>` (swapping to the player's Google avatar once signed in). | **High** |
| 10 | **Today's Dailies Rail — Stray Yellow Text, Desktop Gap & Incomplete Set** (`apps/web/index.html:186-294`) | 6 narrow `132px` cards stop at ~65% width on desktop; `Merge Rush`'s `2 min` text is randomly bright yellow (`#FFC857`); missing `FloodIt`, `SweepIt`, `CodeBreak`. | Accidental color mismatch; 35% empty gap on desktop; unclear which games are dailies. | Fix `Merge Rush`'s label color; render dynamically from the centralized daily catalog with responsive desktop fill. | **Medium** |
| 11 | **Dead Legacy Hydration & CrickIQ Naming Leftovers** (`apps/web/public/session-store.js:1182-1270`, `apps/web/index.html:19-28`) | `hydrateHomeScreen()` queries nonexistent CrickIQ IDs (`#home-daily-progress-pill`, `#home-leaderboard-preview`, etc.); JSON-LD spells `Bhaabi` while UI spells `Bhabi Thulla (Getaway)` and omits Arcade. | Dead code diverged from `index.html`; brand spelling drift. | Consolidate Home hydration into one centralized store and remove dead CrickIQ selectors. | **Medium** |
| 12 | **Mobile Chip Clipping & Idle Animations** (`apps/web/index.html:71-72, 148-173`) | On 390px mobile, `Words` clips mid-letter (`"W"`) with no scroll cue; continuous pulsing `animate-glow-gold` and `animate-float-soft`. | Abrupt clipping hides `Kids`; constant idle pulsing adds visual noise. | Reduce chips to 5 (or add subtle edge fade) and replace idle pulsing with crisp hover/tap feedback. | **Low** |

---

## 3. Content & Copy Improvements

| Location | Current Copy | Issue | Recommended Copy |
|---|---|---|---|
| Hero — GridLock subtitle | `Connect sequential numbered checkpoints without crossing your trail.` | Robotic wording + truncates on 390px mobile. | `Connect the numbers in order without crossing your path.` |
| Hero — Countdown | `New in 14:47:06` | Slightly abrupt without a noun. | `Resets in 14:47:06` |
| Hero — Progress Ring | `0/8` *(no label)* | Ambiguous + wrong denominator. | `0/7 daily` *(dynamically derived from Scoring SOT)* |
| Play with friends — Status | `Live tables · 2 to 8 players online` | Unverified live claim + mobile truncation. | `Multiplayer tables · 2–8 players` |
| Card game title | `Bhabi Thulla (Getaway)` *(JSON-LD: `Bhaabi`)* | Clips on mobile + inconsistent spelling. | `Bhabi Thulla` |
| Cosmic Dash subtitle | `Arcade • 60 FPS` | Technical frame-rate spec + wrong bullet. | `Runner · Quick play` |
| BrickIt subtitle | `Arcade • 5 Stages` | Wrong bullet + colored text mismatch. | `Brick Breaker · 5 stages` |
| Galaxy Invaders subtitle | `Arcade • Boss + ∞` | Cryptic shorthand + wrong bullet. | `Space Shooter · Endless` |
| GridLock / Merge Rush | `Puzzles · 4 min` / `Puzzles · 2 min` | Generic parent category while siblings name mechanics. | `Path Logic · 4 min` / `Tile Merge · 2 min` |
| Weekly ranks — Guest row | `4  Player_playe (You)  0` | Broken guest handle + fake rank + unitless `0`. | `Sign in with Google to save scores & rank` |
| Weekly ranks — Scores | `2,250` / `982` | Missing unit. | `2,250 pts` *(or `XP` matching `/ranks`)* |
| Bottom nav badges | `9 GAMES`, `NEW`, `SAFE` | Outdated & noisy on persistent chrome. | *(Remove all three)* |

---

## 4. Visual & UX Improvements

- **Simplified:** Strip floating badges from `<gamepad-bottom-nav>`; cap desktop Hero CTA width in a balanced 2-column layout; fold single-game `Words` chip into `Puzzles`.
- **Removed:** `9 GAMES` / `NEW` / `SAFE` nav pills; unverified pulsing live dot on Bhabi; guest `#4 Player_playe (You) 0` row; dead CrickIQ `hydrateHomeScreen()` code; continuous idle animations.
- **Replaced:** Hero flat 4×4 dots → GridLock 3D isometric icon; Bhabi flat 2D card → Bhabi 3D isometric icon; Arcade jargon (`60 FPS`, `Boss + ∞`) → natural genre labels; blank guest silhouette → explicit `Sign in` header button.
- **Repositioned:** Category chips directly above *"All games"*; desktop bottom nav constrained to a centered dock (or header links).
- **Visually improved:** Fill desktop *"Today's dailies"* row evenly; add `CodeBreak` for a balanced 16-tile grid (`4×4` desktop, `8×2` mobile).
- **Made more consistent:** Unified card borders, muted subtitle color, `·` separator, `Merge Rush` time label color, `Bhabi Thulla` spelling, and semantic `--gp-*` tokens.

---

## 5. Recommended Changes — Prioritized

- **P0:** Fix daily progress & `Done ✓` wiring via centralized Scoring SOT; clean up Weekly Ranks snapshot (real signed-in players, units, guest sign-in row); reposition Category Chips directly above *"All games"*.
- **P1:** Upgrade Hero & Bhabi artwork to 3D isometric icons + fix desktop CTA proportion & mobile truncation; declutter `<gamepad-bottom-nav>`; add explicit Guest `Sign in` button in `<gamepad-header>`; add `CodeBreak` and unify *"All games"* metadata/borders.
- **P2:** Fix `Today's dailies` stray yellow label & desktop row fill; replace unverified live-table claim; align `Number Steps` / `Kids` taxonomy & fold 1-item `Words` chip.
- **P3:** Migrate inline legacy hexes (`#0B1020`, `#141B33`) to `--gp-*` tokens; add mobile horizontal-scroll fade cues.

---

## 6. Final Verdict (Top 5 Highest-Value Improvements)

1. **Connect Home daily progress (`0/8` & `Done ✓`) to the centralized Scoring SOT.**
2. **Clean up Weekly Ranks + add explicit Guest Google Sign-In in Header & Ranks.**
3. **Move Category Chips directly above *"All games"* and remove single-item chips.**
4. **Unify visual craft across Hero, Bhabi, and *"All games"*** (3D icons, 16-tile symmetry with `CodeBreak`, no `"60 FPS"` / `"Boss + ∞"` jargon).
5. **Declutter `<gamepad-bottom-nav>`** by removing stale `9 GAMES`, `NEW`, and `SAFE` micro-badges.
