# GamePad.win — Batch 3 Audit: Social & Progress (`/ranks`, `/stats`, `/duels`)

**Screens Audited:**
- Leaderboard — `https://play.gamepad.win/ranks` (`apps/web/ranks.html`, `apps/web/public/session-store.js`)
- Profile & Career Stats — `https://play.gamepad.win/stats` (`apps/web/stats.html`, `apps/web/public/session-store.js`)
- 1v1 Duels — `https://play.gamepad.win/duels` (`apps/web/duels.html`)

**Viewports Inspected:** Desktop (`1280×800`) and Mobile (`390×844`) — live production captures  
**Audit Mode:** Report only (zero application code modified)

---

## 1. Overall Assessment

Batch 3 reveals the sharpest disconnect between the platform's **modernized backend (5-Star Scoring SOT v2 + Google-Auth-only scoring)** and **older legacy frontend templates**:

- **Leaderboard (`/ranks`)** has the right 3-tab structure (`Daily Puzzles`, `Arcade High Scores`, `Weekly All-Stars XP`) and a clear Google Sign-In banner, **but exhibits live data & copy contradictions**: the same player (`Ali Raza`) appears twice on the live podium (`#1` and `#2`), progress counts say `1/11 SOLVED` and `"Complete all daily puzzles"` while the Rules modal says `3+ puzzles` earns Grand Slam, guests still see an ugly `Player_playe (You)` row, and the subtitle uses the exact verbose scoring-mechanics style flagged in `screen-audit.md`.
- **Profile & Career Stats (`/stats`)** is heavily weighed down by **fabricated placeholder widgets and legacy CrickIQ artifacts**: brand-new guests with 0 games played are shown `100%` full bars in *Game Solves* and `Master (95%)` / `Specialist (90%)` / `Proficient (85%)` in *Cognitive Disciplines*, the `Sign In` button calls `toggleNavDrawer()` instead of Google Sign-In directly, both Preferences toggles are non-functional placebo switches, `0-0` wraps awkwardly onto two lines on mobile, and retired `Minefield` + cricket badges (`First-Ball Genius`, `Hat-trick Master`) remain hardcoded.
- **1v1 Duels (`/duels`)** has **two broken interactive features**: clicking **`Find Rival Now`** throws a `ReferenceError: API_BASE is not defined` (unhandled scope bug), and the `Active Duels / Pending / Completed` tabs only fire a toast without filtering anything. It also highlights the wrong bottom-nav tab (`Cards`), only supports 3 games including retired `Minefield`, links to legacy `.html` paths, and stacks 7 dense cards (including a redundant `"Zero-friction challenge protocol"` explanation box).

---

## 2. Issues Identified

### A. Leaderboard (`/ranks`)

| # | Location | Current implementation | Problem | Recommendation | Priority |
|---|---|---|---|---|---|
| R-1 | **Live Podium Duplicate Player** (`apps/web/ranks.html:151-213`, backend leaderboard query) | Live podium renders `#1 Ali Raza (990 pts, 1/11 SOLVED)` AND `#2 Ali Raza (982 pts, 1/11 SOLVED)` simultaneously. | Same user appearing in two podium slots (from pre-merge anonymous vs Google `player_id` or unmerged daily rows) undermines leaderboard credibility. | Deduplicate leaderboard entries by authenticated account (`google_sub` / `player_id`) and exclude non-Google guest rows in the centralized Scoring SOT queries. | **Critical** |
| R-2 | **Grand Slam Rule Contradiction (`1/11` vs `3+`)** (`apps/web/public/session-store.js:683, 857, 944` vs `apps/web/ranks.html:352`) | Podium shows `1/11 SOLVED`, user bar says `0 of 11 solved today · Grand Slam: Not Yet Earned`, table says `"Complete all daily puzzles today to join"`, while Rules modal says **3+ distinct daily puzzles** unlocks Grand Slam. | Players are told contradictory goals (`all 11` vs `3+`). | Derive Grand Slam target (`3` puzzles) and copy from the centralized Scoring SOT (`GRAND_SLAM_MIN_GAMES`). | **Critical** |
| R-3 | **Verbose Subtitle & Technical Footer Copy** (`apps/web/ranks.html:60, 301`) | Subtitle: `"Daily Puzzles (0–1,000 · 5★), Arcade High Scores, and Weekly All-Stars XP."` Footer: `"Rankings calibrated server-side • Daily reset at 00:00 UTC"`. | Introduces scoring mechanics, `XP`, `server-side`, and `00:00 UTC` jargon into top-level chrome (explicitly flagged in `screen-audit.md`). | Simplify subtitle to `"Daily puzzles, arcade high scores, and weekly leaders."` and replace technical footer with `"Resets daily"`. | **High** |
| R-4 | **Ugly Guest Row (`Player_playe (You)`) & Double Trophy Icon** (`apps/web/ranks.html:173-182, 236-269`) | Guests see `Player_playe (You) UNRANKED · 0 PTS` below the table even though the Sign-In banner is already at the top; `#1` podium stacks two identical trophy icons vertically; `SCORING RULES` button has a stray curved bottom-border artifact; mobile 3-tab labels wrap onto 2 uneven lines. | Exposes raw guest ID; cluttered `#1` icon stack; sloppy button/tab wrapping on mobile. | Hide or convert the bottom `(You)` card for guests; use a single clean crown/avatar on `#1`; fix `SCORING RULES` button styling; shorten mobile tab labels to `Daily`, `Arcade`, `Weekly`. | **High** |
| R-5 | **Retired `Minefield` in Meta & Share Copy** (`apps/web/ranks.html:8, 13, 14, 28, 413`) | Meta description and share text still say `"GridLock, Minefield, and CodeBreak"`; `og:url` points to `https://gamepad.win/ranks.html`. | Promotes a retired game name and wrong canonical host. | Update meta/share text from centralized catalog (`SweepIt`) and fix `og:url` to `https://play.gamepad.win/ranks`. | **Medium** |

---

### B. Profile & Career Stats (`/stats`)

| # | Location | Current implementation | Problem | Recommendation | Priority |
|---|---|---|---|---|---|
| S-1 | **Fabricated 100% Bars & Fake `Master (95%)` Mastery Radar** (`apps/web/stats.html:231-366`) | *Game Solves* hardcodes 4 bars (`GridLock`, `Minefield`, `CodeBreak`, `Play & Learn`) at `width: 100%` (`Active`/`Unlimited`). *Cognitive Disciplines* hardcodes `Master 95%`, `Specialist 90%`, `Proficient 85%`, `Foundational 100%` for every visitor — even with **0 plays**. | Completely fake progress metrics destroy trust on a player's personal stats page, and still display retired `Minefield`. | Remove the fake *Cognitive Disciplines* radar entirely (or compute from real data only when plays > 0) and hydrate *Game Solves* dynamically from `/api/session` + centralized Game Catalog. | **Critical** |
| S-2 | **Broken `Sign In` Button & Non-Functional Placebo Settings Toggles** (`apps/web/stats.html:95, 587-612`, `session-store.js:257`) | Top `SIGN IN` button calls `window.toggleNavDrawer()` instead of triggering Google Sign-In. Both *Preferences* toggles (`Haptic Feedback & Sound FX`, `Daily Game Reset Alert`) only toggle CSS classes — they do **not** persist, mute audio, or enable notifications. | Clicking `Sign In` doesn't sign in; settings switches lie to the user by visually flipping without doing anything. | Wire `SIGN IN` directly to `window.triggerGoogleSignIn()`; wire Sound FX toggle directly to centralized `adultSound` (or remove duplicate audio toggle since `<gamepad-header>` already has the Audio Mixer!) and remove the fake Reset Alert toggle. | **Critical** |
| S-3 | **Mobile `0-0` Line-Wrap Bug & `PLAYER_PLAYE` Header** (`apps/web/stats.html:121, 207`) | On 390px mobile, `1V1 DUELS` wraps `0-0` across two lines (`0-\n0`); guests see `PLAYER_PLAYE` in giant uppercase + `Player_playe's Player Card`. | Broken number layout on mobile; ugly auto-generated guest ID displayed as a player's name. | Add `whitespace-nowrap` on `0-0` and clean up card spacing; display `"Guest Player"` (with clean Sign-In CTA) instead of `PLAYER_PLAYE`. | **High** |
| S-4 | **Legacy CrickIQ Badges, Retired `Minefield` & Redundant Kids Trophies** (`apps/web/stats.html:380-548`) | Honor Cabinet has 10 cricket-rooted badges (`First-Ball Genius`, `Hat-trick Master`, `Solve 25 bonus challenge legends`, `same UTC date`) + a marketing banner (`"conquering daily puzzles... across the GamePad network"`). Repeats the Kids Zone *Mascot Trophy Case* (with wrong names `Letter Friends`, `Count & Match`). | Outdated cricket terminology, AI-fluff banner copy, and mixing Kids Zone collectibles into the adult profile screen. | Simplify Honor Cabinet to clean, real platform achievements (remove fluff banner & cricket jargon) and keep Kids Mascots inside Kids Zone. | **Medium** |
| S-5 | **Wrong Bottom-Nav Active Highlight** (`apps/web/stats.html:80`, bottom nav) | Bottom nav highlights `Ranks` when viewing `/stats`. | Confusing navigation feedback. | Pass `active="none"` (or no highlighted category tab) on `/stats` since Profile lives in `<gamepad-header>`. | **Medium** |

---

### C. 1v1 Duels (`/duels`)

| # | Location | Current implementation | Problem | Recommendation | Priority |
|---|---|---|---|---|---|
| D-1 | **`Find Rival Now` Broken by `ReferenceError: API_BASE is not defined`** (`apps/web/duels.html:478`) | `findGhostBtn` click handler calls `fetch(\`${API_BASE}/api/matchmaking/find\`)` where `API_BASE` is out of scope. | Clicking **`Find Rival Now`** fails 100% of the time with `"Unable to reach matchmaking server"`. | Use centralized `API_BASE` config from a shared client module. | **Critical** |
| D-2 | **Non-Functional Match Filter Tabs (`Active / Pending / Completed`)** (`apps/web/duels.html:438-444`) | `setDuelTab()` only swaps button CSS and toasts `"Showing pending matches"` without filtering `#active-duels-container`. | Broken interactive control that pretends to filter. | Wire tabs to actually filter `session.player.duels.items` by status (or remove tabs until duels exist). | **Critical** |
| D-3 | **Wrong Active Bottom-Nav Tab (`Cards`), Retired `Minefield` & Legacy `.html` Links** (`apps/web/duels.html:129, 173, 235, 261, 304, 373, 493, 526`) | `<gamepad-bottom-nav active="cards">` highlights `Cards` on a puzzle duels page; both pickers only show `GridLock`, `Minefield` (retired!), `CodeBreak`; duel links use `/${game}.html?duel=...` instead of canonical `/puzzles/...` routes. | Wrong nav state, dead game name, and broken/legacy route URLs. | Set nav active state properly (`puzzles` or `none`), populate supported duel games & canonical routes from the centralized Game Catalog (`SweepIt`, etc.). | **High** |
| D-4 | **Redundant Stacked Cards & AI-Slop Copy** (`apps/web/duels.html:66, 113-298`) | Stacks 7 cards: Record summary + Ghost Duel picker + Friend Challenge picker + Filter tabs + Empty state (with a 3rd WhatsApp CTA!) + `"How 1v1 Duels Work — Zero-friction challenge protocol"` + `"Head-to-Head Analytics — Lifetime Series"` (duplicating the top Record card) + `"00:00 UTC"` footer. | Over-explained, repetitive page where two different cards ask you to pick the same 3 games, and two different cards show the same 0-0 record. | Consolidate into 3 clean sections: (1) Single game picker with **Challenge a Friend** / **Race a Rival** actions, (2) **Your Matches** (only showing filter tabs/record once matches exist), (3) remove the `"Zero-friction challenge protocol"` explainer and duplicate `"Head-to-Head Analytics"` card. | **High** |

---

## 3. Content & Copy Improvements

| Screen / Location | Current Copy | Recommended Copy |
|---|---|---|
| **Ranks** — Subtitle (`ranks.html:60`) | `Daily Puzzles (0–1,000 · 5★), Arcade High Scores, and Weekly All-Stars XP.` | `Daily puzzles, arcade high scores, and weekly leaders.` |
| **Ranks** — Tabs (`ranks.html:77-83`) | `DAILY PUZZLES` / `ARCADE HIGH SCORES` / `WEEKLY ALL-STARS XP` | `Daily` / `Arcade` / `Weekly` |
| **Ranks** — Footer (`ranks.html:301`) | `Rankings calibrated server-side • Daily reset at 00:00 UTC` | `Leaderboards reset daily` |
| **Stats** — Guest Name (`stats.html:121`) | `PLAYER_PLAYE` | `Guest Player` |
| **Stats** — Honor Banner (`stats.html:387`) | `Earn exclusive metallic badges and tournament honors by conquering daily puzzles, card arenas, and Grand Slam masteries across the GamePad network.` | *(Remove banner — badge cards speak for themselves)* |
| **Stats** — Legacy Badges (`stats.html:416, 473, 501`) | `First-Ball Genius` / `Solve 25 bonus challenge legends` / `Solve all daily board games on the same UTC date` | `First-Try Ace` / `Solve 25 daily puzzles` / `Complete a Daily Grand Slam (3+ puzzles)` |
| **Duels** — Subtitle (`duels.html:66`) | `Real-time board puzzle showdowns on identical daily puzzles. Share via WhatsApp or direct link.` | `Challenge a friend on today's puzzle and compare scores.` |
| **Duels** — Explainer (`duels.html:253`) | `Zero-friction challenge protocol` | *(Remove entire 3-step explainer box)* |
| **Duels** — Footer (`duels.html:296`) | `Puzzles reset daily at 00:00 UTC • Same puzzle for both players to guarantee fair play` | `Both players get the exact same daily puzzle.` |

---

## 4. Systemic Patterns Reinforced (For Centralized Remediation)

1. **Centralized API & Auth Client (`apps/web/src/services/api-client.ts`):** Eliminates `API_BASE` scope bugs (like `/duels` crash), ensures `Sign In` always calls `triggerGoogleSignIn()` (fixing `/stats`), and guarantees every screen uses canonical routes (`/puzzles/...` instead of `/.html`).
2. **Centralized Guest Identity Formatter:** Eliminates raw `Player_playe` / `PLAYER_PLAYE` leaks across Home, Ranks, and Stats — formatting guests consistently as `"Guest"` with a single reusable Sign-In prompt component.
3. **Centralized Game Catalog & Scoring SOT Consumption:** Eliminates retired `Minefield` references across `/ranks`, `/stats`, and `/duels`, and eliminates the `1/11` vs `3+` Grand Slam contradiction.
4. **Zero-Fake-Data & Zero-Placebo-Control Policy:** Removes fake 95% Mastery Radars (`/stats`), fake 100% solve bars (`/stats`), placebo toggles (`/stats`), and fake filter tabs (`/duels`).
