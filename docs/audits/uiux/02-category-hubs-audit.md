# GamePad.win — Batch 2 Audit: Category Hubs (`/puzzles`, `/arcade`, `/cards`, `/kids`)

**Screens Audited:**
- Puzzles Hub — `https://play.gamepad.win/puzzles` (`apps/web/puzzles.html`)
- Arcade Hub — `https://play.gamepad.win/arcade` (`apps/web/arcade.html`)
- Cards Hub — `https://play.gamepad.win/cards` (`apps/web/cards.html`)
- Kids Zone Hub — `https://play.gamepad.win/kids` (`apps/web/kids.html`, `apps/web/src/components/shell/kids-nav.ts`, `apps/web/src/learning/kids-progress.ts`)

**Viewports Inspected:** Desktop (`1280×800`) and Mobile (`390×844`) — live production captures  
**Audit Mode:** Report only (zero application code modified)

---

## 1. Overall Assessment

Auditing all 4 Category Hubs side by side confirms that **each hub was built independently with its own ad-hoc card layout, hardcoded game list, hardcoded progress counter, and different voice/tone**:

- **Puzzles (`/puzzles`)** suffers from a severe visual SVG watermark bleed across the top half of the screen, wrong artwork on its featured banner (Merge Rush `4/8/16` art labeled as GridLock), a permanently frozen `0 of 5 Solved` counter (contradicting the 11 cards right below it), and two stacked hero banners that push every single puzzle below the fold on mobile.
- **Arcade (`/arcade`)** is the heaviest offender for **AI slop and engineering jargon** — literally containing the exact verbatim bad copy example from `screen-audit.md` (*"Zero ad latency, instantaneous browser physics, and synchronized progressive scoring across mobile touch and desktop"*), repeating `"60 FPS"` six times, and padding cards with SaaS-style spec boxes.
- **Cards (`/cards`)** has a strong green-felt visual hero, **but hides critical trust & routing defects**: three hardcoded fake live tables (`Hamza`, `Ayesha`, `Zara`) with a fake `Refresh` button, conflicting routing (`/bhaabi` here vs `https://getaway.gamepad.win` on Home), and inconsistent naming (`Bhabi Thulla`, `Play Bhaabi`, `Get Away`).
- **Kids Zone (`/kids`)** has warm, playful color energy, **but suffers from a P0 mobile header collision** (music icon overlapping `"KIDS ZONE"`), a squashed 4-column grid inside a narrow `720px` desktop shell, duplicate activity cards pointing to identical `/learn` URLs, an exposed `"Default PIN: 1234"`, and **fabricated Parent Insights data** claiming a brand-new child has already completed 3 sessions (`"1 sessions"`, `"1 active days"`).

---

## 2. Issues Identified

### A. Puzzles Hub (`/puzzles`)

| # | Location | Current implementation | Problem | Recommendation | Priority |
|---|---|---|---|---|---|
| P-1 | **Hero & Featured Banner Background** (`apps/web/puzzles.html:58-113`) | Giant translucent geometric wireframe shapes bleed across the entire top half of `/puzzles` on desktop and mobile. | Makes the top of `/puzzles` look visually broken and noisy — especially on mobile where white vector outlines cover text and banner art. | Fix container clipping / remove oversized SVG backdrop injection from `/puzzles` hero & banner. | **Critical** |
| P-2 | **Today's Progress Counter (`#puzzles-progress-pill`)** (`apps/web/puzzles.html:79`) | Hardcodes `0 of 5 Solved` — never hydrated by any script. | Dead/frozen counter contradicting every other count on the site (`0/8` Home, `9 GAMES` nav, `All (11)` below it). | Connect to a single centralized Daily Progress store derived from the Scoring SOT. | **Critical** |
| P-3 | **Featured Banner Artwork Mismatch & Double Hero** (`apps/web/puzzles.html:89-113`) | Stacks a full hero card AND a marketing banner showing **Merge Rush (`4/8/16`)** labeled as **"GridLock Path Logic & Daily Checkpoints"**. | Wrong game artwork + two stacked heroes push all puzzle cards below the fold on mobile (`844px`). | Collapse into one compact header bar so playable puzzles appear immediately above the fold on mobile. | **High** |
| P-4 | **Inconsistent Card Styles, Badges & Names** (`apps/web/puzzles.html:131-428`) | Mixes 4 gradient `PLAY` buttons with 7 dark buttons; mixes noisy badges (`NEW • MATCH-3`, `NEW • #1 TOP`, `DAILY #1`, `CLASSIC GRID`); renames `Word Ladder` to `Word Ladder Duel`; truncates `Circuit Run` & `SweepIt` descriptions. | Looks stitched together; inconsistent naming with Home; static filler footers instead of live `Solved ✓` status. | Render all cards from a centralized Game Catalog with uniform card layout, one CTA style, crisp 1-line copy, and live completion state. | **High** |
| P-5 | **Technical / Verbose Hero Copy** (`apps/web/puzzles.html:66-73`) | `"DAILY MIND SPORTS"` + `"Fresh seed every midnight UTC with zero pre-rolls and fair skill leaderboards."` | Developer/ad-tech jargon (`seed`, `UTC`, `pre-rolls`). | Replace with concise player-facing copy. | **Medium** |
| P-6 | **11-Card Orphan Row & Hardcoded Filter Counts** (`apps/web/puzzles.html:122-131`) | Hardcoded counts `(11)`, `(7)`, `(3)`, `(1)` with single-item `Words & Letters (1)` tab. | Manual counts drift whenever games change; 1-item filter adds clutter. | Compute filter tabs and counts dynamically from the centralized Game Catalog. | **Medium** |

### B. Arcade Hub (`/arcade`)

| # | Location | Current implementation | Problem | Recommendation | Priority |
|---|---|---|---|---|---|
| A-1 | **Severe AI Slop & Engineering Jargon** (`apps/web/arcade.html:46-64, 210-225`) | Verbatim AI slop: `"Zero ad latency, instantaneous browser physics, and synchronized progressive scoring across mobile touch and desktop."` + `"60 FPS"` repeated **6 times** + `"Gamepad Arcade Standards"` footer (`Web Audio synthesis`, `Zero-Audio Lag`, `Zero Pre-Rolls`). | Talks about engine internals instead of fun games; violates core `screen-audit.md` principles. | Rewrite hero in plain gaming language; delete `"Gamepad Arcade Standards"` footer; strip all `"60 FPS"` / `"Zero-Audio Lag"` labels. | **Critical** |
| A-2 | **Bloated SaaS-Style Card Spec Boxes & Redundant Badges** (`apps/web/arcade.html:81-205`) | Every card has 2 pills (`ACTIVE`, `60 FPS`, `BOSS + ∞`) + 2 bordered spec boxes (`Corridors: 5 Progressive`, `Controls: Touch / Mouse`, `Weapons: Auto + Burst`). | Labeling a playable game `"ACTIVE"` or `"Controls: Touch / Mouse"` states the obvious and bloats vertical height. | Use the unified Game Card component (3D icon, title, short hook, Play CTA, optional personal best). | **High** |
| A-3 | **Mobile Header Wrap & Missing Shell Scripts** (`apps/web/arcade.html:71-77, 234-238`) | `"Arcade Games Catalog"` and `"100% Free • No Download"` both wrap onto 2 lines on 390px mobile; omits `<gamepad-drawer>` and `pwa-install-prompt.js`. | Cramped mobile header; inconsistent hub shell. | Shorten heading to `"Arcade games"`, remove filler tagline, use shared Hub Shell. | **Medium** |

### C. Cards Hub (`/cards`)

| # | Location | Current implementation | Problem | Recommendation | Priority |
|---|---|---|---|---|---|
| C-1 | **Hardcoded Fake "Open tables" & Fake Refresh** (`apps/web/cards.html:260-355, 543-545`) | 3 hardcoded fake rows (`Hamza`, `Ayesha`, `Zara`) with pulsing live dot + `refreshOpenTables()` that only displays a fake toast + stray curved border artifact under `Refresh`. | Fabricated multiplayer activity destroys trust when players click Join. | Wire to real live rooms API OR replace with honest **Quick Match (with bots)**, **Create Private Room**, and **Join by Room Code**. | **Critical** |
| C-2 | **Conflicting Routing Between Home & Cards Hub** (`apps/web/cards.html:180, 491-507` vs `apps/web/index.html:308`) | Home links to `https://getaway.gamepad.win`; `/cards` links every CTA to `/bhaabi`. | Two different destinations for the same game depending on entry point. | Define one canonical Bhabi Thulla route in the centralized Game Catalog. | **Critical** |
| C-3 | **Spelling & Player-Count Contradictions** (`apps/web/cards.html:150-185, 229`) | `Bhabi Thulla` heading vs `Play Bhaabi` CTA vs `How to play Bhaabi` vs `Also called Get Away · 4 players` (Home: `2 to 8 players`). | Three spellings on one card looks careless. | Standardize canonical name (`Bhabi Thulla`) and accurate player count via Game Catalog. | **High** |
| C-4 | **Fake "Notify me" Button for Rung** (`apps/web/cards.html:198-217, 527-541`) | Flips to `"Subscribed ✓"` using `localStorage` only — zero backend/email capture. | Promises a notification that can never be sent. | Show a quiet `"Coming soon"` tag (or wire a real waitlist tied to Google Auth). | **Medium** |
| C-5 | **Repeated Copy & Obscured Card in Fan** (`apps/web/cards.html:69, 131, 165`) | `"Bots fill empty seats"` repeated twice; `7♦` obscured behind `10♣`/`2♠`; duplicate `Quick Match Casual` CTA. | Redundant copy/buttons; slightly crowded card fan. | Deduplicate copy/CTAs and widen fan spacing slightly. | **Low** |

### D. Kids Zone Hub (`/kids`)

| # | Location | Current implementation | Problem | Recommendation | Priority |
|---|---|---|---|---|---|
| K-1 | **Mobile Header Collision Bug** (`apps/web/kids.html:274-294`) | On 390px mobile, music-note icon overlaps directly on top of `"KIDS ZONE"`, and `"1D Streak • LITTLE LEARNER"` wraps into 2 cramped lines. | Broken layout at the top of the screen on mobile. | Simplify mobile header: logo + `KIDS` badge on left; music toggle + compact streak chip on right (drop `LITTLE LEARNER` from mobile header). | **Critical** |
| K-2 | **Fabricated Parent Insights Data & Grammar Errors** (`apps/web/src/learning/kids-progress.ts:54-112`, `apps/web/kids.html:1203, 1241, 1262`) | Seeds fake completed sessions (`1 sessions`, `35%`/`30%`/`25%`, `13 min`, `1 active days`, `1D streak`) for brand-new visitors under `"Real historical progress"`. | Actively misleads parents with fake learning progress before a child plays once. | Start new learners at `0` with an honest empty state, fix pluralization (`1 session`, `1 active day`), and remove fake `1D Streak` fallback. | **Critical** |
| K-3 | **Parent Exit PIN Exposed in Plain Sight** (`apps/web/kids.html:644-654`) | Prints `"Default PIN: 1234"` right above `"Reset to 1234"` on the main Kids page. | Any 6-year-old who can read can bypass the parental gate immediately. | Move default hint out of open Kids view or use a grown-up math/hold gate; put Change/Reset PIN behind verification. | **High** |
| K-4 | **Squashed 4-Column Desktop Grid in 720px Container** (`apps/web/kids.html:25-29, 336, 429`) | `.kids-shell` caps width at `720px` while using `lg:grid-cols-4` (`~168px` cards); pillar titles wrap to 4 lines. | Cramped, skinny cards with huge empty margins on desktop. | Expand `.kids-shell` to `max-w-5xl` (or use `lg:grid-cols-3`). | **High** |
| K-5 | **Duplicate Activity Cards, Typo & Missing `Number Steps`** (`apps/web/kids.html:358-510, 1126-1142`) | `Picture Pairs` & `Picture Explorer` map to identical `/learn?activity=pictures&age=...`; `Count Along` & `Count & Match` map to identical `/learn?activity=numbers&age=...`; `"happy companions... and friendly companions"` typo; trophy hints reference wrong names (`Letter Friends`, `Super Matcher`); `/kids/number-steps` is missing. | Duplicate routes, typos, and missing flagship Kids game. | Deduplicate activities, add `Number Steps`, fix typo, and drive cards + trophy hints from one Kids Catalog. | **High** |
| K-6 | **Kids Bottom Nav Badge Overlap & Missing Music Tab** (`apps/web/src/components/shell/kids-nav.ts:18-45`) | Floating `KIDS` pill overlaps Home icon; omits `Music & Rhythm`; PIN actions use `window.alert()`. | Visual collision; incomplete nav; jarring native `alert()`. | Remove floating `KIDS` badge, add Music link, replace `alert()` with inline feedback. | **Medium** |
| K-7 | **Adult-Jargon Category Pills** (`apps/web/kids.html:333, 426, 522`) | `"Zero Move Limits"`, `"Zero Sudden Death"`, `"Melody Guaranteed"` + academic subheadings. | `"Zero Sudden Death"` is odd phrasing in a Kids Zone. | Remove corner pills and use warm, simple section headings. | **Medium** |

---

## 3. Content & Copy Improvements

| Screen / Location | Current Copy | Recommended Copy |
|---|---|---|
| Puzzles Hero | `DAILY MIND SPORTS` / `Curated daily logic... Fresh seed every midnight UTC with zero pre-rolls...` | `DAILY PUZZLES` / `New logic, math, memory, and word puzzles every day.` |
| Puzzles — Word Ladder | `Word Ladder Duel` / `Mutate one letter per step...` | `Word Ladder` / `Change one letter at a time to reach the target word.` |
| Puzzles — FloodIt | `Flood the entire mosaic in one luminous color before your turn counter runs out.` | `Fill the whole board with one color before you run out of moves.` |
| Arcade Hero | `Zero ad latency, instantaneous browser physics, and synchronized progressive scoring across mobile touch and desktop.` | `Jump straight into space shooters, brick breakers, and endless runners — right in your browser.` |
| Arcade Footer | `Gamepad Arcade Standards` / `60 FPS Engine · Zero-Audio Lag · Zero Pre-Rolls` | *(Remove entire section)* |
| Cards — Bhabi | `Bhabi Thulla` / `Also called Get Away · 4 players` / `Play Bhaabi` | `Bhabi Thulla` / `Classic card game · 2–8 players` / `Play Bhabi Thulla` |
| Kids — Picture Pairs | `Match happy companions, tasty fruits, and friendly companions.` | `Match cute animals, fruits, and everyday objects.` |
| Kids — Parent Summary | `Little Learner has completed 0.2h of learning across 1 active days with a 1D streak!` | `No activities played yet. Start any game above to track learning progress.` |

---

## 4. Systemic Patterns Identified (Input for Centralized Architecture)

1. **Missing Centralized Game Catalog:** Causes 4 conflicting puzzle counts (`0/8`, `0 of 5`, `9 GAMES`, `11`), missing games (`CodeBreak`, `Number Steps`), naming drift (`Bhabi`/`Bhaabi`, `Word Ladder`), and broken routing (`/bhaabi` vs `getaway.gamepad.win`).
2. **Missing Centralized Daily Progress & Scoring Hydration:** Home (`0/8`) and Puzzles (`0 of 5`) are disconnected from `/api/session` and the Scoring SOT.
3. **Missing Shared Hub Card Renderer:** Causes 4 divergent card designs, stray borders/button styles, and `/puzzles` SVG watermark overflow.
4. **Missing Honest Empty-State Policy:** Fake Open Tables on `/cards`, fake pre-seeded learning sessions on `/kids`, and fake guest ranks on `/home`.
