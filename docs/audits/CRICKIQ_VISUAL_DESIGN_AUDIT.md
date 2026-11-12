# CrickIQ — Product-Wide Visual Design & UI Polish Audit

> **Audit Framework**: Applied the [Impeccable](https://github.com/pbakaus/impeccable) design principles and [Craft Floor Rules](https://github.com/pbakaus/impeccable/blob/main/skill/reference/craft-floor.md).
> **Date**: November 12, 2026
> **Branch**: `polish/crickiq-brand-ux-design`

---

## 1. Visual Defect Analysis & Synthesis

CrickIQ possesses a distinctive brand foundation: deep night-stadium charcoal (`#0e141b`), electric pitch-lime green accents (`#c3f400`), floodlight mint (`#99d3b2`), and strong condensed athletic typography (`Barlow Condensed`).

However, several generic AI-generated frontend habits dilute this identity:
1. **Ghost Cards & Over-Elevation**: Elements combining both heavy 1px borders AND wide, glowing drop shadows (`shadow-[0_0_24px_rgba(195,244,0,...)]`). Per the craft floor, elevation must be declared once: either a clean border or a soft offset shadow, never a blinding zero-offset neon halo.
2. **Card-in-Card Nesting**: Sections where cards are nested inside other cards 3 levels deep (e.g. `bg-surface-container` inside `bg-surface-container-low` inside `bg-surface`), producing visual clutter and reducing contrast.
3. **Eyebrows on Every Section**: Nearly every card featured an uppercase tracking-widest kicker above the heading (e.g. `GROUP RIVALRY`, `DELIVERY BREAKDOWN`, `INSTANT RIVALRY CHALLENGE`). Per craft floor rules, headings must carry their own weight without repetitive label eyebrows.
4. **Spacing Collisions on Narrow Mobile (360px)**: The 3-column quick metric ribbon in the hero card overflows on small screens (iPhone SE / Galaxy A12 at 360px), pushing text against container borders.

---

## 2. Screen-by-Screen Visual Findings & Remediations

### Screen A: Flagship Home (`index.html`)
* **Mode**: *Persuade* (Captures attention within 3 seconds, drives action to Today's Challenge).
* **Defect 1 (Over-decoration)**: Blurry ambient color flares (`bg-primary-fixed/10 blur-3xl`, `bg-secondary-container/40 blur-2xl`) layered behind low-contrast text.
  - *Remediation*: Tone down to a subtle stadium floodlight vignette, increasing text readability.
* **Defect 2 (Nested Card Clutter)**: The metadata matrix row (Category, Difficulty, Attempts) nested 3 sub-cards inside the hero container.
  - *Remediation*: Convert into a unified single-line horizontal metadata pill row with clean separators.
* **Defect 3 (Deferred Content Distraction)**: The "Match Prediction" card at the bottom of Home competed with the core loop.
  - *Remediation*: Remove deferred card; let the primary Play CTA dominate.
* **Defect 4 (Excessive Neon Glow)**: Primary play CTA used `shadow-[0_4px_24px_rgba(195,244,0,0.35)]`.
  - *Remediation*: Replaced with a controlled, physical depth shadow: `shadow-[0_4px_16px_rgba(0,0,0,0.4)]` with a crisp 1px lime edge border.

---

### Screen B: Daily Gameplay (`play.html`)
* **Mode**: *Experience* (Focused game arena; interface recedes so the player focuses on the question).
* **Defect 1 (Visual Noise in Over Tracker)**: 6 balls had conflicting badge text (`NOW`, `WAIT`, `WAIT`) with borders and colored backgrounds competing for attention.
  - *Remediation*: Simplify to a clean 6-circle delivery tracker: completed green wicket icons, an active outlined ball, and muted empty dots.
* **Defect 2 (Autocomplete Floating Layer Contrast)**: Autocomplete dropdown blended into dark background without clear elevation.
  - *Remediation*: Enforce solid dark surface `#161c23` with a distinct `1px border border-[#c3f400]/40` and `shadow-2xl`.

---

### Screen C: Match Results (`results.html`)
* **Mode**: *Experience* (Celebration, emotional payoff, clear stats, easy WhatsApp sharing).
* **Defect 1 (Multiple Competing CTAs)**: Share to WhatsApp, Play Tomorrow, and View Stats competed with similar weights.
  - *Remediation*: Establish clear hierarchy:
    1. Primary: Big tactile WhatsApp Share button (`bg-[#c3f400] text-[#161e00]`).
    2. Secondary: Challenge a Friend / Leaderboard buttons in quiet dark pills.
* **Defect 2 (Scorecard Contrast)**: Share grid text and revealed cricketer bio had low contrast (`#444933`).
  - *Remediation*: Brightened secondary text to `#c4c9ac` (minimum 4.8:1 contrast against `#161c23`).

---

### Screen D: Global & Weekly Leaderboards (`ranks.html`)
* **Mode**: *Operate* (Fast scanning, comparing ranks, finding self).
* **Defect 1 (Podium Vertical Height)**: The 3-tier podium consumed 380px of vertical height on mobile, forcing the player's own rank below the fold.
  - *Remediation*: Compact the podium to 220px, ensuring the player's sticky row and top 5 standings are visible without scrolling on standard mobile screens.
* **Defect 2 (Rainbow Country Badges)**: Disorganized mix of country flags, emoji, and arbitrary ELO ranks.
  - *Remediation*: Harmonize into structured monospace rows: Rank, Avatar, Name/Flag, Puzzles Solved, Total Score.

---

### Screen E: Friend Duels Arena (`duels.html`)
* **Mode**: *Operate* (Creating challenge links, checking active duels).
* **Defect 1 (4-Grid Counter Clutter)**: 4 separate cards at top with non-existent metrics ("Banter", "Trophies").
  - *Remediation*: Replace 4-card grid with a compact 2-metric summary: `Active Duels` and `Win Rate`.
* **Defect 2 (Loud Gradient Card)**: `bg-gradient-to-br from-surface-container-high via-surface-container to-surface-container-low` with a screaming headline.
  - *Remediation*: Replace with a crisp, restrained action card: "Challenge a Friend — Send today's wicket on WhatsApp and compare scores".

---

### Screen F: Player Profile & Career Stats (`stats.html`)
* **Mode**: *Operate* (Reviewing personal history, milestones, and guess distribution).
* **Defect 1 (Hardcoded Player Mock)**: Hardcoded `Rohit_Cric99` and `Top 4%` disconnected from real authenticated state.
  - *Remediation*: Hydrated directly with dynamic authenticated identity (Google account name/avatar when linked, or clean "Guest Cricketer" when anonymous).
* **Defect 2 (Delivery Distribution Visuals)**: Inconsistent bar colors and arbitrary heights.
  - *Remediation*: Clean horizontal bar chart with proportional widths, clear numbers, and an active highlight on the most frequent solve ball.

---

### Shared Navigation Drawer & Rules Modal (`drawer-menu.js`)
* **Defect 1 (Cramped Spacing on Short Screens)**: On 600px mobile browser heights (with URL bar visible), footer streak overlapped with settings.
  - *Remediation*: Set clean flexbox spacing with `overflow-y-auto` and grouped navigation pills.
* **Defect 2 (Rules Modal Typography)**: Cluttered walls of text with unformatted point tables.
  - *Remediation*: Replaced with a scannable 3-card layout: (1) The Daily 6-Guess Over, (2) Progressive Hints, (3) Daily Match Scoring (600 down to 100 pts).
