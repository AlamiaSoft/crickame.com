# CrickIQ: The Daily Wicket — Production Developer & Design Specs

## 1. Project Overview & Core Philosophy
- **Product Name**: CrickIQ — The Daily Wicket
- **Target Form Factor**: Mobile-First PWA (Optimized for 390px viewport width, `max-w-md` centered on desktop)
- **Design Principle**: **"One Screen, One Primary Purpose, One Dominant Action"** (Zero cognitive clutter, fast daily habit loop, 60-second completion target).
- **Core User Journey**:
  1. **Launch (Screen A)**: See today's mystery delivery silhouette & daily streak -> Tap `PLAY TODAY'S WICKET`.
  2. **Gameplay (Screen B)**: 6-delivery guess matrix, progressive clue unlocks, autocomplete search -> Tap `SUBMIT BALL`.
  3. **Results & Share (Screen C)**: Reveal legend, performance summary, Wordle-format emoji grid -> Tap `SHARE SCORE TO WHATSAPP`.
  4. **Competitive Rankings (Screen D)**: Daily & All-time rankings, friend circles, personal rank comparison.
  5. **Head-to-Head Duels (Screen E)**: Asynchronous 1v1 challenges, instant WhatsApp invites, turn-based play.
  6. **Player Profile & Telemetry (Screen F)**: Wordle-style guess distribution, solve velocity, career averages.

---

## 2. Active Screen Suite Architecture (Simplified)

| Screen Identifier | Screen Name | Placeholder ID | Primary Purpose | Dominant Action | Key Components Retained |
|---|---|---|---|---|---|
| **Screen A** | Home / Daily Wicket | `{{DATA:SCREEN:SCREEN_12}}` | Daily puzzle launch & streak check | `PLAY TODAY'S WICKET #042` | Hero silhouette card, reset countdown, 2-stat grid (Streak & Win Rate) |
| **Screen B** | Daily Puzzle Gameplay | `{{DATA:SCREEN:SCREEN_10}}` | Focused deduction & player guessing | `SUBMIT BALL 3 (4 LEFT) 🎯` | 6-ball delivery tracker, 3 confirmed clues card, guess history matrix, search input |
| **Screen C** | Game Completed / Results | `{{DATA:SCREEN:SCREEN_8}}` | Score celebration & 1-tap viral sharing | `SHARE SCORE TO WHATSAPP 💬` | Clean bow celebration banner, Glenn McGrath legend card, copyable emoji grid |
| **Screen D** | Leaderboard | `{{DATA:SCREEN:SCREEN_6}}` | Checking standings & personal rank | Segment tabs (Daily/Weekly/All-Time) | Sticky personal card (#142 Rohan_Dev), top 3 podium, top contender rows |
| **Screen E** | Duels & Challenges | `{{DATA:SCREEN:SCREEN_4}}` | 1v1 match action & friend invitations | `PLAY YOUR TURN →` | Record summary banner, 1-tap WhatsApp challenge card, active duel cards |
| **Screen F** | User Profile & Stats | `{{DATA:SCREEN:SCREEN_2}}` | Career habit telemetry & brag card | `SHARE STATS CARD TO WHATSAPP` | Verified profile header, 3 telemetry cards (Avg, Speed, Duels), 6-ball sweet spot chart |

*(Note: Legacy cluttered variants have been deprecated from the active suite).*

---

## 3. Design Tokens & Styling Specifications

### 3.1 Color Palette
- **Deep Canvas Background**: `#0A0E13` / `#0E141B` (Midnight Obsidian)
- **Pitch Surface Elevation 1**: `#121820` / `#161C23` (Card backgrounds)
- **Pitch Surface Elevation 2 (Elevated)**: `#1A232E` / `#222D39` (Input fields, active items)
- **Border / Divider Subtle**: `rgba(255, 255, 255, 0.08)` / `#222F3E`
- **Electric Lime / Wicket Neon (Primary CTA)**: `#CCFF00` (Text on Lime: `#000000` font-black)
- **Pitch Turf Green**: `#15803D` / `#0F4A32`
- **WhatsApp Action Green**: `#25D366` (Direct WhatsApp share CTA, text `#FFFFFF`)
- **Warning / Medium Amber**: `#F59E0B` (Partial clue match / difficulty indicator)
- **Wicket Down / Error Red**: `#EF4444` (Missed guess, dot ball)
- **Text Primary**: `#FFFFFF` (100% white)
- **Text Secondary**: `#94A3B8` (Slate 400)
- **Text Muted**: `#64748B` (Slate 500)

### 3.2 Typography System
- **Display & Headlines**: `Barlow Condensed` / `Outfit` / `Inter`, weights `700` to `900`, tracking tight, uppercase for athletic punch (`tracking-wider` on subtitles).
- **Body Copy**: `Inter` / system-ui, weights `400` (Regular) and `500` (Medium).
- **Telemetry & Numbers**: Monospaced tabular numerals (`font-mono font-bold`) for streaks, timers, scores, and countdowns.

### 3.3 Geometry & Spacing
- **Border Radius**:
  - Buttons / Main Cards: `12px` to `16px` (`rounded-xl` / `rounded-2xl`)
  - Badges / Filter Chips: `9999px` (`rounded-full`)
- **Spacing Scale**: 4px baseline rhythm (`p-3`, `p-4`, `p-6`, `gap-3`, `gap-4`).
- **Glow & Elevation**: Electric Lime accent shadow: `0 0 20px rgba(204, 255, 0, 0.25)`.

---

## 4. Component Implementations & Logic Guidelines

### 4.1 Wordle Matrix Engine (Gameplay)
- **Over Structure**: Exactly 6 balls per daily wicket.
- **Clue Attributes Unlocked per Ball**:
  - Ball 1: Country & Playing Era
  - Ball 2: Bowling Arm & Style (e.g., Right-arm Fast Medium)
  - Ball 3: International Debut Venue & Year
  - Ball 4: Key Career Milestone / Wicket Count
  - Ball 5: Signature Match / World Cup Spell
  - Ball 6: Direct Teammate / Captain Clue
- **Guess Tile Status Colors**:
  - Exact Match: `#22C55E` / `#CCFF00` (Green)
  - Higher/Lower Directional Arrow: Directional indicator with `#38BDF8` (Blue) or `#F59E0B` (Amber)
  - Miss / Dot Ball: `#EF4444` (Red) or `#334155` (Slate)

### 4.2 Viral Share Payload Generator (Results Screen)
```javascript
function generateShareText(puzzleNo, solveBall, timeSeconds, guessResults) {
  const grid = guessResults.map(r => r.emojis).join('\n');
  return `CRICKIQ #${puzzleNo} 🏏\n` +
         `Clean Bowled in ${solveBall}/6 balls (${timeSeconds}s)!\n\n` +
         `${grid}\n\n` +
         `Can you beat my score? 👇\n` +
         `https://crickiq.app/play/${puzzleNo}`;
}
```

### 4.3 Navigation Chrome (Persistent Shell)
- **Top Header**: Drawer hamburger toggle, CrickIQ brand mark, puzzle # pill, multilingual switch (`EN / اردو / हि`), and active streak flame (`🔥 14`).
- **Bottom Navigation Bar**: 4 tabs with frosted glass blur (`bg-slate-900/90 backdrop-blur-md`):
  1. `PLAY` -> Screen A & B
  2. `RANKS` -> Screen D
  3. `DUELS` -> Screen E
  4. `STATS` -> Screen F

---

## 5. Engineering Roadmap & Asset Checklist
1. **PWA Manifest & Offline Caching**: Cache daily mystery player payloads encrypted with local UTC midnight release keys.
2. **Guest Session & Local Storage**: Auto-generate guest UUID on initial visit; persist streaks and solve history in `localStorage`.
3. **WhatsApp Web Share API**: Fallback from `navigator.share()` to `https://api.whatsapp.com/send?text=...`.
4. **Multilingual Localization**: Text catalog ready for English, Urdu (RTL), and Hindi.
