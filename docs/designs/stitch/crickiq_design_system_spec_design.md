# DESIGN SYSTEM: CRICKIQ — THE DAILY WICKET

## 1. Brand Identity & Vision
- **Product**: CrickIQ (The Daily Wicket)
- **Tagline**: *Play smart. Beat your friends.*
- **Archetype**: Daily habit-forming sports trivia PWA (Wordle meets athletic gaming). 60-second daily puzzle, streaks, global/friend leaderboards, WhatsApp instant challenges. Zero registration barrier.

## 2. Color Palette & Tokens
- **Background Deep Canvas**: `#0A0E13` (Midnight Obsidian)
- **Surface Elevation 1**: `#121820` (Pitch Surface Card)
- **Surface Elevation 2**: `#1A232E` (Interactive Elev Card / Glass overlay)
- **Border Subtle**: `#222F3E` / `rgba(255, 255, 255, 0.08)`
- **Pitch Green Accent**: `#0F4A32` (Turf Deep) to `#15803D` (Pitch Green)
- **Electric Lime / Wicket Neon**: `#CCFF00` / `#A3E635` / `#22C55E` (High-contrast energy, CTA focus, streak glow)
- **Wicket Warning / Yellow**: `#F59E0B` (Amber clues / medium difficulty)
- **Out / Error Red**: `#EF4444` (Wicket down / incorrect guess)
- **Text Primary**: `#FFFFFF` (100% white)
- **Text Secondary**: `#94A3B8` (Slate 400)
- **Text Muted**: `#64748B` (Slate 500)
- **WhatsApp Social Green**: `#25D366` (Direct viral invite color)

## 3. Typography Hierarchy
- **Display / Headers**: `Outfit`, `Barlow Condensed`, or `Inter` heavy weights (font-black, uppercase, tracked tight, athletic punch).
- **Body & Subtitles**: `Inter` / system-ui, regular and medium weights with high legibility.
- **Numbers / Timers / Stats**: Monospaced tabular numerals (`font-mono font-bold`) for live countdowns, scores, and streak counters.

## 4. UI Patterns & Component Guidelines
- **Grid Layout**: 390px mobile viewport primary container with desktop auto-centering (`max-w-md mx-auto min-h-screen relative shadow-2xl`).
- **Tactile Inputs**: Autocomplete search bar with high contrast dropdown, instant feedback chips.
- **Progressive Clue Tiles**: Frosted dark cards that unlock sequentially with each guess, showing icon + attribute tag + clue text.
- **Wordle Guess Matrix**: 6-attempt pill matrix or grid indicators (Green = match, Yellow = partial/related, Dark Gray = miss).
- **Social Result Grid**: Instant copyable spoiler-free emoji grid for WhatsApp & X (`CRICKIQ #042 🏏 Solved in 3/6`).
- **Bottom Navigation**: Persistent frosted bar with 4 core tabs (Play, Leaderboard, Challenges, Profile) + glowing active indicator.
- **Zero-Friction Onboarding**: Anonymous guest profile generation with localStorage sync and optional cloud upgrade.
