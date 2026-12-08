# GamePad.win — Batch 6 Audit: Marketing, Utility & Legacy Pages

**Screens Audited (Live Production `https://play.gamepad.win`):**
- Marketing & Legal: `landing.html` (`/landing`), `privacy.html` (`/privacy`), `terms.html` (`/terms`)
- Utility & Help: `how-to-play.html` (`/how-to-play`), `404.html`, `offline.html` (`/offline`)
- Legacy / Orphan HTML Inventory: `trivia.html`, `results.html`, `minefield.html`, `games.html`, `play.html`, `bhaabi.html`, `card-table.html`, `labs.html`

**Viewports Inspected:** Mobile (`390×844`) and Desktop (`1280×800`) — live production captures  
**Audit Mode:** Report only (zero application code modified)

---

## 1. Overall Assessment

- **Marketing & Legal (`landing.html`, `privacy.html`, `terms.html`)** are visually crisp, readable, and properly isolated from Play Platform skin overrides (honoring the `VISUAL-DIRECTION.md` hard boundary). Only light copy cleanup is needed (`Daily Mind Sports`, `Bhaabi`, `trivia games`).
- **How to Play (`/how-to-play`)** is **severely out of date**: it still links back to legacy `/games`, claims there are only *"4 daily challenges"*, documents retired **`Minefield`**, omits 8+ live puzzles, all 3 Arcade games, and Bhabi Thulla, and wraps its `PLAY →` button onto two lines on mobile.
- **404 & Offline (`/404`, `/offline`)** are clean and helpful, needing minor consistency fixes: `404.html` links `Bhaabi (4P)` to `/cards/bhaabi` and uses developer phrasing (`"moved to a clean URL"`); `offline.html` uses an outdated flat `GP GAMEPAD` badge instead of the real logo and uses technical jargon (`"completely client-side"`).
- **Legacy Orphan Pages:** Seven outdated/internal HTML files (`trivia.html`, `results.html`, `minefield.html`, `games.html`, `play.html`, `card-table.html`, `labs.html`) still ship in `apps/web/`, including leftover Cricket/Wicket pages (`trivia.html`, `results.html`) and a 1,239-line dev workbench (`labs.html`).

---

## 2. Issues Identified

| # | Page | Current implementation | Problem | Recommendation | Priority |
|---|---|---|---|---|---|
| U-1 | **How to Play** (`how-to-play.html`) | Back link points to `/games`; says `"All 4 daily challenges refresh simultaneously at midnight UTC"`; only covers `Play & Learn`, `GridLock`, retired `Minefield`, and `CodeBreak`; `PLAY →` button wraps to 2 lines on mobile; canonical points to `https://gamepad.win/how-to-play`. | Severely outdated documentation that contradicts the actual 17-game catalog and links to a dead lobby. | Generate the How-to-Play guide dynamically from the **Centralized Game Catalog** (every active Puzzle, Arcade, Card & Kids game with concise 2-line rules and canonical Play link), fix back link to `/`, and fix `whitespace-nowrap` on `PLAY →`. | **High** |
| U-2 | **Legacy & Orphan HTML Pages** (`trivia.html`, `results.html`, `minefield.html`, `games.html`, `play.html`, `labs.html`) | Leftover CrickIQ pages (`Cricket Trivia & Knowledge Hub`, `Wicket` results), retired `minefield.html`, old 3-game `games.html`, and 1,239-line internal `labs.html` still reside in `apps/web/`. | Pollutes bundle, confuses search engines, and risks exposing retired Cricket/Minefield screens. | Add clean 301/redirect rules (`/minefield` → `/puzzles/sweepit`, `/games` → `/puzzles`, `/trivia` & `/results` → `/`), and exclude `labs.html` from production builds (dev-only). | **High** |
| U-3 | **404 Page** (`404.html:39, 75`) | Copy says `"may have moved to a clean URL"`; quick-pick links `Bhaabi (4P)` to `/cards/bhaabi` (a 3rd conflicting Bhabi route!). | Technical phrasing + broken/inconsistent Bhabi route & spelling. | Change copy to `"The game or page you're looking for isn't here."` and pull quick-pick game links from the centralized Game Catalog. | **Medium** |
| U-4 | **Offline Page** (`offline.html`) | Uses flat teal `GP GAMEPAD` box instead of `/assets/gamepad-logo.webp`; says `"run completely client-side in your browser"`; promises offline scores `"automatically sync"` (misleading for guests). | Brand logo mismatch + technical jargon + inaccurate guest sync claim. | Use official `gamepad-logo.webp`, rewrite copy naturally (`"You're offline, but you can still play these puzzles right now."`), and clarify Google sign-in for cloud sync. | **Medium** |
| U-5 | **Landing / Terms** (`landing.html`, `terms.html`) | `landing.html` uses `"Daily Mind Sports"` and `"Bhaabi"`; `terms.html` references `"trivia games"`. | Minor brand/catalog drift. | Align naming (`Bhabi Thulla`, `Daily Puzzles`) with the centralized Game Catalog while preserving marketing visual isolation. | **Low** |
