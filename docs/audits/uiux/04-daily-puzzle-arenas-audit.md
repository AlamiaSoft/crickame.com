# GamePad.win — Batch 4 Audit: Daily Puzzle Arenas (10 Games)

**Screens Audited (Live Production `https://play.gamepad.win/puzzles/*`):**
1. **GridLock** (`apps/web/gridlock.html`)
2. **Daily Flip** (`apps/web/daily-flip.html`)
3. **Target Six** (`apps/web/target-six.html`)
4. **Word Ladder** (`apps/web/word-ladder.html`)
5. **Merge Rush** (`apps/web/merge-rush.html`)
6. **Circuit Run** (`apps/web/circuit-run.html`)
7. **FloodIt** (`apps/web/floodit.html`)
8. **SweepIt** (`apps/web/sweepit.html`)
9. **CodeBreak** (`apps/web/codebreak.html`)
10. **Courtyard Craft** (`apps/web/courtyard-craft.html`)

**Viewports Inspected:** Mobile (`390×844`) and Desktop (`1280×800`) — live production captures + DOM/console telemetry  
**Audit Mode:** Report only (zero application code modified)

---

## 1. Overall Assessment

Zero JS/console errors occurred across all 10 live puzzle arenas — a solid technical baseline. However, **visually and ergonomically the 10 puzzles are split into 3 completely different generations of arena shells**:

- **Best-in-class (`Circuit Run`, `Merge Rush`, `FloodIt`, `SweepIt`):** Fit inside a single mobile screen (`844px` / `100dvh`), focus immediately on the board, and feel like real mobile puzzle games. They only need minor shell unification and mode-pill wrapping cleanup.
- **Broken / Cramped Legacy Shell (`GridLock`, `Daily Flip`, `Target Six`, `Word Ladder`):** Built on the older scrolling `puzzle-shell` template (`1,244–1,555px` tall on mobile), which causes **P0/P1 mobile defects**: `Word Ladder` breaks horizontal viewport width (`overflowX: true`, clipping the `Step` button, Backspace key, and header Fullscreen icon); `GridLock` slices the top half of its H1 under the fixed header; `Daily Flip` and `Target Six` clip their leftmost mode chips (`3×4` and active `Daily Target`) completely off-screen to the left; and `Daily Flip` still renders 3 stars (`★★★`) instead of 5 stars.
- **Mismatched UX (`CodeBreak`, `Courtyard Craft`):** `CodeBreak` is a bare text-input form that never even tells players which letters (`A–F`) are valid and has no tap-to-pick symbol buttons or Practice mode. `Courtyard Craft` stacks 8 header controls into 4 rows (~200px tall) on mobile and leaves light-beige panels/hover states clashing with dark mode.

---

## 2. Issues Identified

| # | Game(s) | Current implementation | Problem | Recommendation | Priority |
|---|---|---|---|---|---|
| Z-1 | **Word Ladder** (`word-ladder.html`) | `overflowX: true` on 390px mobile: the `Step ↓` button extends past the card & right viewport edge, clipping the header Fullscreen button and pushing the virtual keyboard's Backspace key off-screen. | Broken mobile layout on a core daily puzzle. | Fix `.word-ladder-form` flex sizing (`min-w-0` on input, compact `Step` button) and responsive `.word-ladder-kb-row` key widths so the entire board + keyboard fit comfortably inside `390px`. | **Critical** |
| Z-2 | **GridLock** (`gridlock.html:24-48`) | Fixed `<gamepad-header variant="arena">` slices off the top half of the `GridLock` H1 on 390px mobile (`pt-14` is smaller than the header); renders a **duplicate mute button** right beneath the header's Audio Mixer; shows the `PRACTICE SANDBOX` card while in Daily mode. | Clipped title looks broken immediately on load; duplicate audio icon confuses controls; unnecessary vertical scroll. | Remove the redundant H1/mute row (header already shows `GridLock` + Audio Mixer) and move Daily/Practice into a compact single-row mode bar; only show Practice options when Practice is active. | **Critical** |
| Z-3 | **Daily Flip & Target Six** (`daily-flip.html:30-36`, `target-six.html:30-35`) | `.daily-flip-chips-row` uses centered flex + horizontal overflow, which **clips the leftmost chips off-screen to the left** (`3×4 (6 Pairs)` on Daily Flip; the **active `Daily Target` chip** on Target Six!). Target Six's 4 bottom action buttons cramp (`New Target` wraps to 2 lines, `Submit` clips right edge). | Players on mobile cannot even see the `Daily Target` chip or `3×4` chip without guessing to scroll left; cramped action buttons hurt touch accuracy. | Use `justify-start` (or `flex-wrap` / 2×2 grid) on chip rows so the first chip is always visible; keep Target Six's action row cleanly proportioned (`Undo`, `Reset`, `New`, `Submit`). | **Critical** |
| Z-4 | **CodeBreak** (`codebreak.html:22-54`) | Bare text `<input placeholder="ABCD">` + `"Check sequence"` button with a large empty void above it; **valid symbols (`A–F`) are never mentioned anywhere on the visible screen** (only in `<meta description>`); no Practice mode. | Players have no idea whether to type letters `A–F`, `A–Z`, or numbers `1–6`, and forcing a native mobile keyboard for a 4-symbol Mastermind game feels clunky. | Replace raw text input with tactile tap-to-pick `A–F` colored symbol buttons (plus clear `"Symbols: A–F"` cue) and add a Practice mode toggle. | **Critical** |
| Z-5 | **3 Arena Shell Inconsistencies** (`merge-rush.html`, `circuit-run.html`, `courtyard-craft.html` vs `<gamepad-header>`) | 7 puzzles use `<gamepad-header variant="arena">`, while `Merge Rush`, `Circuit Run`, and `Courtyard Craft` build custom headers (missing the unified Audio Mixer popover and Light/Dark theme toggle). `Courtyard Craft`'s header wraps into **4 rows of 8 controls** (~200px tall) on mobile. | Inconsistent navigation, audio controls, and theme controls across games; bloated mobile header in Courtyard Craft. | Standardize **every** puzzle arena on a single `<gamepad-arena-shell>` / `<gamepad-header variant="arena">` with optional compact game-action slots (Undo / Hint / Reset). | **High** |
| Z-6 | **Redundant Double Titles & Scrolling Bloat** (`daily-flip.html`, `target-six.html`, `word-ladder.html`, `codebreak.html`, `gridlock.html`) | Every legacy puzzle repeats its title TWICE (`<gamepad-header title="...">` + giant eyebrow + `<h1>` + 2-line instructions), pushing boards & HUDs down (`1,244–1,555px` tall on mobile). | Wastes ~180–220px of prime mobile viewport before the board starts. | Remove the giant duplicate `.puzzle-heading` block on mobile (the arena header already displays the game title; move rules into a compact `?` info button). | **High** |
| Z-7 | **Daily Flip 3-Star Legacy HUD** (`daily-flip.html:85`) | Performance panel still displays `☆☆☆` / `★★★` (3 stars) instead of the platform's centralized **5-Star** rating system. | Visual contradiction with the 5-star Scoring SOT. | Wire Daily Flip's star display to the centralized 5-Star Scoring SOT (`★★★★★`). | **High** |
| Z-8 | **FloodIt & SweepIt Mode-Pill Orphan Wrap + Missing Theme Toggle** (`floodit.html`, `sweepit.html`, `gridlock.html`) | On 390px mobile, `FloodIt` (`Daily | 10×10 | 12×12 | 14×14`) and `SweepIt` (`Daily | 8×8 | 10×10 | 12×12`) wrap the 4th pill onto an awkward orphan row right-aligned under the others. `SweepIt` and `GridLock` headers omit the Theme toggle shown on `FloodIt`/`Daily Flip`. | Uneven top bar rhythm on mobile; inconsistent header buttons. | Put all 4 compact mode pills on a single clean horizontal row below the header (no duplicate title beside them), and fix theme-policy detection consistently across all arenas. | **Medium** |
| Z-9 | **Courtyard Craft Dark-Mode Clashes** (`courtyard-craft.html:109`) | `.back-hub-link:hover { background: #e1d8c5; }` turns white text unreadable on hover; unbuilt garden cards render bright beige boxes inside dark Luminous OS panels; missing `<h1>` tag; opens into a 2,027px garden hub instead of quick play. | Jarring light-theme remnants inside dark mode; poor accessibility on hover. | Replace `#e1d8c5` and beige card backgrounds with semantic `--gp-*` tokens and tighten the mobile header/hub layout. | **Medium** |
| Z-10 | **Merge Rush Footer Collision** (`merge-rush.html`) | On 390px mobile, `Par: 8 moves` wraps to 2 lines and touches the right edge of the `5×5 Hard` pill. | Minor crowding in an otherwise clean arena. | Put `Par: 8 moves` neatly centered on its own slim line beneath the mode pills (matching `Circuit Run`). | **Low** |
| Z-11 | **Canonical URL, Naming & Legacy Flag Drift** (all 10 HTML files) | 3 canonical URLs point to `https://gamepad.win/puzzles/...` (wrong host), 4 point to `https://play.gamepad.win/<slug>` (missing `/puzzles/`), and only 3 are correct (`https://play.gamepad.win/puzzles/<slug>`). `Word Ladder` says `Word Ladder` in header, `DAILY WORD MUTATION DUEL` in eyebrow, and `Word Ladder Duel` in H1. `sweepit.html` still references `minefield`; `courtyard-craft.html` references `CrickIQ`. | SEO/canonical fragmentation and naming drift. | Generate canonical `<head>` metadata and titles consistently from the centralized Game Catalog. | **Medium** |

---

## 3. Content & Copy Improvements

| Game / Location | Current Copy | Recommended Copy |
|---|---|---|
| **Word Ladder** — Eyebrow & H1 (`word-ladder.html:24-25`) | `DAILY WORD MUTATION DUEL` / `Word Ladder Duel` | `Word Ladder` *(remove eyebrow & `"Duel"`/`"Mutation"`)* |
| **Daily Flip** — Eyebrow (`daily-flip.html:24`) | `DAILY MEMORY MATCHING CHALLENGE` | *(Remove redundant eyebrow + duplicate H1)* |
| **FloodIt** — Subtitle (`floodit.html`) | `Unify every tile from the top-left corner` | `Fill the board with one color from the top-left.` |
| **CodeBreak** — Instructions (`codebreak.html:25`) | `Crack the hidden four-symbol sequence in eight guesses.` *(omits valid symbols!)* | `Crack the 4-letter code (A–F) in 8 guesses.` |
| **Courtyard Craft** — Hero (`courtyard-craft.html`) | `Complete Match-3 stages to earn Stars, clear overgrowth, and pick your favorite architectural style.` | `Beat Match-3 levels to earn stars and restore your garden.` |

---

## 4. Systemic Patterns Reinforced (For Centralized Remediation)

1. **One Unified `<gamepad-arena-shell>` Layout for All 10 Puzzles:**
   - Eliminates the 3 competing arena templates (`puzzle-shell` vs `corner-nav` vs bespoke `courtyard-craft`), removes duplicate H1s and duplicate mute buttons, guarantees `100dvh` mobile fit without horizontal overflow, and standardizes `Daily | Practice` mode pills + `?` rules modal across every puzzle.
2. **Centralized 5-Star Scoring & Post-Game Result Component:**
   - Fixes `Daily Flip`'s leftover 3-star HUD (`☆☆☆`) and guarantees every puzzle shows the exact same 5-star score card, Coins, and Google Sign-In prompt for guests.
3. **Centralized Canonical Metadata & Naming:**
   - Fixes all 7 broken `<link rel="canonical">` tags, removes `Word Ladder Duel` / `Mutation` / `Minefield` / `CrickIQ` drift in one place.
