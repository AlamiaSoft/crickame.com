# CrickIQ — Product-Wide UX Writing & Microcopy Audit

> **Audit Framework**: Applied the [UX Writing Skill](https://github.com/content-designer/ux-writing-skill) standards: **Purposeful, Concise, Conversational, Clear**.
> **Date**: November 12, 2026
> **Branch**: `polish/crickiq-brand-ux-design`

---

## 1. Executive Summary

A comprehensive inventory of every user-facing string across the canonical multi-page PWA screens (`index.html`, `play.html`, `results.html`, `ranks.html`, `duels.html`, `stats.html`), shared clubhouse drawer (`drawer-menu.js`), game client (`game-client.js`), and admin console (`apps/admin/src/App.tsx`) was conducted.

The audit revealed three primary categories of content debt:
1. **Generic AI Fluff & Exaggeration**: Phrases like *"Mystery Delivery Loaded"*, *"STRIKE FIRST ON WHATSAPP"*, *"INSTANT RIVALRY CHALLENGE"*, *"Stadium Honors Deck"*, and *"Banter Points"* that read like generic AI prompts rather than natural cricket talk.
2. **Technical Leakage & Misplaced Jargon**: Terms like *"Telemetry"*, *"Vectors"*, *"Declare Wicket"*, and *"Histogram"* that confuse casual and non-native English players.
3. **Fictitious Popularity Claims**: Unsupported statistics like *"48,290 playing today across 18 nations"* and *"Faster than 91% of cricket heads"* that violate truth-in-advertising principles.

---

## 2. Screen-by-Screen Content Inventory & Fixes

### Screen A: Flagship Home & Lobby (`index.html`)

| Current String / Element | Identified Flaw | Approved Replacement | UX Writing Rationale |
|---|---|---|---|
| `Mystery Delivery Loaded` | Generic AI gaming filler | `TODAY'S WICKET` | Purposeful, tells the player what is ready. |
| `WHO IS THE MYSTERY BOWLER?` | Unnecessary uppercase shouting | `Who is today's mystery cricketer?` | Natural, human, conversant tone. |
| `6 Tries` (Attempts card) | Inconsistent terminology | `6 Guesses` | Standardized across all 6 screens. |
| `48,290 playing today across 18 nations` | Fictitious claim / fake social proof | **[REMOVED]** | Maintain product honesty; zero invented metrics. |
| `Takes ~60 seconds • Guess via 6 stats clues` | Awkward preposition phrasing | `Takes ~60s • 6 progressive hints` | Concise, scannable, natural microcopy. |
| `Top 4% worldwide` (Streak card) | Fake unverified statistic | `Daily Streak` / Active streak counter | Grounded in verified player history. |
| `2/6 WKTS` (Personal best) | Obscure cricket abbreviation | `Best: 2 Guesses` | Clear to both casual and veteran fans. |
| `Match Prediction • Ind vs Aus 2nd Test` | Deferred feature sitting on main flow | **[DEFERRED/REMOVED]** | Focus user attention strictly on today's wicket. |

---

### Screen B: Daily Puzzle Gameplay (`play.html`)

| Current String / Element | Identified Flaw | Approved Replacement | UX Writing Rationale |
|---|---|---|---|
| `GUESS 1 OF 6` | Monospace uppercase shouting | `Guess 1 of 6` | Sentence case, friendly and legible. |
| `Give Up & Reveal` | Slightly aggressive | `Reveal Answer` | Clear, direct action verb. |
| `Delivery Vector Over 0.1` | Technical jargon | `Ball 1` / `Guess 1` | Standard cricket and quiz language. |
| `ENTER YOUR 1ST GUESS` | Uppercase imperative | `Enter cricketer name` | Simple instruction. |
| `Search cricketer name (e.g. Tendulkar, Akram...)` | Long placeholder on mobile | `Search by player name...` | Fits comfortably in 360px viewports. |
| `CLUE UNLOCKED • DEBUT ERA` | Over-dramatized label | `Hint 1: Debut & Career Era` | Descriptive and progressive. |

---

### Screen C: Match Results (`results.html`)

| Current String / Element | Identified Flaw | Approved Replacement | UX Writing Rationale |
|---|---|---|---|
| `WICKET CLEAN BOWLED!` | Redundant double phrasing | `CLEAN BOWLED!` (Won) / `BETTER LUCK TOMORROW!` (Lost) | Authentic cricket voice preserved cleanly. |
| `You read the pitch masterfully and identified today's cricket legend!` | Overly verbose AI prose | `You solved today's mystery cricketer in ${attempts} guesses.` | Direct, factual, celebratory. |
| `Deliveries` | Inconsistent terminology | `Guesses` | Consistency across screens. |
| `Share Challenge to WhatsApp` | Repetitive words ("Challenge", "to") | `Share on WhatsApp` | Concise `[Verb] [Object]` pattern. |
| `Play Next Wicket in 08:32:15` | Misleading (only 1 wicket per day) | `Next wicket in 08:32:15` | Accurate expectation setting. |

---

### Screen D: Global & Weekly Leaderboard (`ranks.html`)

| Current String / Element | Identified Flaw | Approved Replacement | UX Writing Rationale |
|---|---|---|---|
| `Stadium Honors Deck` | AI techno-slop | `Weekly Podium` | Clear, standard tournament phrase. |
| `Championship Glory` | Over-promotional | `Weekly Cricket Blitz` | Grounded competition identity. |
| `Telemetry Metrics` | Technical jargon | `Weekly Points` | Clear calculation explanation. |
| `Guaranteed Cash Prize Pool` (if shown) | Unapproved prize promise | `Stadium Bragging Rights & Honors` | Avoids regulatory and compliance issues. |

---

### Screen E: Friend Duels Arena (`duels.html`)

| Current String / Element | Identified Flaw | Approved Replacement | UX Writing Rationale |
|---|---|---|---|
| `STRIKE FIRST ON WHATSAPP` | Aggressive uppercase shouting | `Challenge a Friend` | Clear human intention. |
| `INSTANT RIVALRY CHALLENGE` | AI marketing buzzwords | `1v1 Matchup` | Grounded and friendly. |
| `Banter 2.4k Points` | Meaningless invented metric | **[REMOVED]** | Eliminate non-existent stats. |
| `Trophies 2 Claim` | Misleading dead CTA | **[REMOVED]** | Remove fake claim triggers. |
| `Pick today's Daily Wicket #042 or a 5-ball speed shootout.` | Mentions non-existent 5-ball mode | `Send today's wicket to a friend and see who solves it in fewer guesses.` | Factual and accurate. |

---

### Screen F: Player Profile & Career Stats (`stats.html`)

| Current String / Element | Identified Flaw | Approved Replacement | UX Writing Rationale |
|---|---|---|---|
| `Career Telemetry` | Technical leakage | `Career Stats` | Plain English standard. |
| `6-BALL SWEET SPOT` | Ambiguous slang | `Guesses to Win` | Immediately obvious bar chart title. |
| `Faster than 91% of cricket heads` | Invented fake statistic | `Median Solve Time` | Factual server measurement. |
| `Test Veteran • ICC Tier I` | Hardcoded mock status | `Google Verified • Connected` / `Device Guest` | Truly dynamic auth-backed status. |
| `Strict Fair-Play Anti-Tamper Certified` | Over-defensive corporate jargon | `Official Verified Quiz Engine` | Simple, credible assurance. |

---

### Clubhouse Drawer & Rules Modal (`drawer-menu.js`)

| Current String / Element | Identified Flaw | Approved Replacement | UX Writing Rationale |
|---|---|---|---|
| `Install CrickIQ: Play offline • Instant access` | Cramped on small phones | `Install App • Play offline anytime` | Clean, scannable CTA. |
| `Review completed match scorecard` | Passive verb phrase | `View today's scorecard` | Active `[Verb] [Object]`. |
| `Cloud Continuity: Preserve your streaks across devices` | Slightly abstract | `Save Your Progress • Connect Google` | Clear user benefit. |
| `The Daily 6-Guess Over` (Rules) | Confusing mix of Over and Guesses | `The Daily 6-Guess Wicket` | Reinforces core brand concept. |

---

### Operations Console (`apps/admin/src/App.tsx`)

| Current String / Element | Identified Flaw | Approved Replacement | UX Writing Rationale |
|---|---|---|---|
| `Operational Warfare` / `Replenish Command` | Over-dramatized labels | `Replenish Queue Inventory` | Crisp professional tooling. |
| `Verified Future Coverage` | Accurate, but needs tooltip | `Verified Calendar Coverage (Days)` | Explains that days are consecutive. |
| `Shift date` | Ambiguous | `Reschedule to Date` | Clear action verb. |
