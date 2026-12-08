# GamePad.win — Batch 5 Audit: Arcade & Kids Arenas (7 Games)

**Screens Audited (Live Production `https://play.gamepad.win`):**
- **Arcade (3):** `Cosmic Dash` (`/cosmic-dash`), `BrickIt` (`/arcade/brickit`), `Galaxy Invaders` (`/arcade/galaxy-invaders`)
- **Kids (4):** `Number Steps` (`/kids/number-steps`), `Piano Safari` (`/piano`), `Melody Bubbles` (`/bubbles`), `Play & Learn` (`/learn?activity=pictures&age=4`)

**Viewports Inspected:** Mobile (`390×844`) and Desktop (`1280×800`) — live production captures + DOM/console telemetry  
**Audit Mode:** Report only (zero application code modified)

---

## 1. Overall Assessment

Zero JS/console errors occurred across all 7 live screens, and the **3 Arcade games** already have strong `100dvh` fullscreen canvas ergonomics. However, live visual inspection caught several **P0/P1 defects**:

- **Arcade:** `Galaxy Invaders` accidentally renders **`Claim Victory`** and **`Copy Share`** buttons right on the initial start overlay before Wave 1 begins; `Cosmic Dash` contradicts `/arcade` hub (`35 progressive sectors` here vs `5 sectors` on `/arcade`), uses a different back button style, and sits at `/cosmic-dash` instead of `/arcade/cosmic-dash`; and all 3 Arcade games still display `"60 FPS"` technical jargon.
- **Number Steps:** Leaks a raw internal seed string (**`ID: #number-steps-number-steps:daily:2026-12-08-easy`**) directly on screen while simultaneously saying `DIFFICULTY: MEDIUM`; clips its active `Daily Challenge` chip off-screen to the left; cramps its 4 bottom buttons; and sets `back-href="/kids"` even though it is listed in Puzzles, not Kids Zone.
- **Kids Music & Learning (`Piano Safari`, `Melody Bubbles`, `Play & Learn`):** All 3 show the same fabricated `1D Streak` + orphan green medal icon (text hidden on mobile leaving a lone icon); `Piano Safari` renders a **Desktop QWERTY Key Map** on mobile touchscreens; `Melody Bubbles` clips active bubbles behind `<gamepad-kids-nav>` and exposes an `"Adult Drift"` tab inside Kids Zone; `Play & Learn` has an invisible icon on its active `Pictures` pill, academic copy pushing controls behind the bottom nav, and an age-band mismatch (`?age=4` showing `AGES 2–4`).

---

## 2. Issues Identified

### A. Arcade Arenas (`Cosmic Dash`, `BrickIt`, `Galaxy Invaders`)

| # | Game | Current implementation | Problem | Recommendation | Priority |
|---|---|---|---|---|---|
| AK-1 | **Galaxy Invaders** (`galaxy-invaders.html`) | Initial start overlay displays **`Claim Victory`** and **`Copy Share`** buttons underneath `LAUNCH SECTOR 1` before any wave is played. | Broken initial overlay state — players see end-of-game victory/share actions before starting. | Ensure `Claim Victory` and `Copy Share` are strictly hidden until a run finishes. | **Critical** |
| AK-2 | **Cosmic Dash** (`cosmic-dash.html`) | Says `"Navigate across 35 progressive sectors spanning 4 hazard tiers"` (vs `/arcade` hub's `"5 sectors"`); uses `"← Arcade Hub"` text pill instead of the clean icon-only `←` used by BrickIt & Galaxy Invaders; route is `/cosmic-dash` instead of `/arcade/cosmic-dash`; missing `<h1>` tag; `"MISSION DIRECTIVES & RULES"` sounds overly robotic. | Contradicts hub copy; inconsistent route & topbar pattern across the 3 arcade games. | Align sector copy across hub and game, unify all 3 arcade games under one `<gamepad-arcade-bar>` topbar & `/arcade/<slug>` canonical route, and simplify `"MISSION DIRECTIVES & RULES"` to `"How to Play"`. | **High** |
| AK-3 | **All 3 Arcade Games** (`cosmic-dash.html`, `brickit.html`, `galaxy-invaders.html`) | Titles and start overlays repeat `"60 FPS"` (`ARCADE · 60 FPS`, `ARCADE · 60 FPS · SECTOR DEFENSE`) and reference keyboard keys (`press Space`, `← / →`) on mobile touchscreens. | Technical frame-rate jargon + desktop-only control hints on mobile. | Remove `"60 FPS"` from all titles/overlays; show touch hints on touch devices and keyboard hints on desktop. | **Medium** |

### B. Kids & Learning Arenas (`Number Steps`, `Piano Safari`, `Melody Bubbles`, `Play & Learn`)

| # | Game | Current implementation | Problem | Recommendation | Priority |
|---|---|---|---|---|---|
| AK-4 | **Number Steps** (`number-steps.html`) | Displays raw internal debug string **`ID: #number-steps-number-steps:daily:2026-12-08-easy`** directly above the board while top-right says **`DIFFICULTY: MEDIUM`**; clips active `Daily Challenge` chip off-screen to the left; cramps 4 bottom action buttons; sets `back-href="/kids"` even though `/kids` doesn't list it. | Raw developer ID + contradicting difficulty + clipped active mode chip + broken taxonomy. | Remove the raw `#puzzle-id-display` line completely, fix difficulty sync, migrate to the unified `<gamepad-arena-shell>` (fixing chip clipping & button spacing), and align its canonical home (`Puzzles` vs `Kids`) in the Game Catalog. | **Critical** |
| AK-5 | **Piano Safari** (`piano.html`) | Renders **`Desktop QWERTY Key Map`** (`Z X C V B N M` / `Q W E R T Y U`) on 390px touchscreens; `PianoSafari` has no space; song dropdown clips (`Twinkle Twinkle Little Star (1`); canonical URL uses `https://gamepad.win/piano`; bottom nav highlights `Kids Home`. | Desktop-only keyboard guide wastes mobile screen space; squashed title & clipped song label. | Hide the QWERTY key map on touch/mobile viewports (`hidden lg:block`), add space (`Piano Safari`), shorten song labels cleanly, fix canonical URL, and update `<gamepad-kids-nav>`. | **High** |
| AK-6 | **Melody Bubbles** (`bubbles.html`) | Active bubbles (`6`) clip behind fixed `<gamepad-kids-nav>` at the bottom; `MelodyBubbles` has no space; song dropdown clips (`Twinkle Twinkle Little Star (100`); shows `"Adult Drift"` mode toggle right beneath a `KIDS` header badge; canonical URL uses `https://gamepad.win/bubbles`. | Playable bubbles get occluded by the bottom nav; `"Adult Drift"` breaks Kids Zone framing. | Remove `<gamepad-kids-nav>` during active gameplay (matching adult arenas, leaving clean back arrow to `/kids`), rename `"Adult Drift"` to `"Classic Mode"` or `"Chill Mode"`, add space (`Melody Bubbles`), and fix canonical URL. | **High** |
| AK-7 | **Play & Learn** (`learn.html`) | Active `Pictures` tab icon is invisible (blank yellow space); academic paragraph (`"Visual Logic: Recognize familiar animals, foods, and everyday items and connect them to their natural partners."`) pushes cards down so the bottom action peeks behind `<gamepad-kids-nav>`; `?age=4` displays `AGES 2–4` (mismatching `/kids`'s `Ages 4–6`). | Invisible active icon; toddler-unfriendly text box wasting vertical space; inconsistent age bands. | Fix active tab icon contrast, remove the academic text box from active gameplay (keep one short friendly prompt), align age bands (`4–6`, `7–9`, `10–12`) with `/kids`, and reclaim bottom-nav space during play. | **High** |
| AK-8 | **Shared Kids Header** (`piano.html`, `bubbles.html`, `learn.html`, `kids.html`) | All 4 Kids pages duplicate custom inline header markup, all hardcode `1D Streak` fallback on 0 plays, and hiding the level text on mobile leaves an **orphan green medal icon** inside the streak pill. | Duplicated broken header across 4 pages. | Extract one shared `<gamepad-kids-header>` web component with real streak hydration (starting at `0`) and clean mobile spacing. | **High** |

---

## 3. Content & Copy Improvements

| Screen / Location | Current Copy | Recommended Copy |
|---|---|---|
| **Cosmic Dash** — Overlay | `Navigate across 35 progressive sectors spanning 4 hazard tiers` / `MISSION DIRECTIVES & RULES` | `Dodge asteroids, collect crystals, and survive as far as you can.` / `How to Play` |
| **BrickIt** — Overlay | `ARCADE · 60 FPS` / `Tap or press Space to launch the orb and shatter all 5 brick stages.` | `ARCADE` / `Slide to move the paddle. Tap to launch and clear all 5 stages.` |
| **Galaxy Invaders** — Overlay | `ARCADE · 60 FPS · SECTOR DEFENSE` | `ARCADE · SPACE SHOOTER` |
| **Number Steps** — Board | `ID: #number-steps-number-steps:daily:2026-12-08-easy` / `AVAILABLE STEP OPERATIONS` | *(Remove raw ID)* / `Choose a step` |
| **Piano Safari / Melody Bubbles** | `PianoSafari` / `MelodyBubbles` / `Adult Drift` | `Piano Safari` / `Melody Bubbles` / `Chill Mode` |
| **Play & Learn** — Sub-banner | `Visual Logic: Recognize familiar animals, foods, and everyday items and connect them to their natural partners.` | *(Remove box — `"Find the matching pair!"` is enough)* |

---

## 4. Systemic Patterns Reinforced (For Centralized Remediation)

1. **Shared `<gamepad-kids-header>` Component:** Fixes the mobile header overlap on `/kids`, the orphan green medal icon on `/piano`, `/bubbles`, `/learn`, and the fabricated `1D Streak` fallback across all 4 Kids pages in one component.
2. **Unified `<gamepad-arena-shell>` for All Games:** Standardizes Arcade topbars (`←`, Audio, Pause, Fullscreen), removes mid-game `<gamepad-kids-nav>` occlusion on `Melody Bubbles` / `Play & Learn`, and fixes `Number Steps`'s clipped chips & canonical route.
3. **Centralized Game Catalog:** Eliminates `35 sectors` vs `5 sectors` drift, `Number Steps` Kids-vs-Puzzles confusion, `/cosmic-dash` vs `/arcade/*` route inconsistency, and wrong canonical hosts (`gamepad.win` vs `play.gamepad.win`).
