---
name: The Daily Wicket
colors:
  surface: '#0e141b'
  surface-dim: '#0e141b'
  surface-bright: '#343a41'
  surface-container-lowest: '#090f15'
  surface-container-low: '#161c23'
  surface-container: '#1a2027'
  surface-container-high: '#242a32'
  surface-container-highest: '#2f353d'
  on-surface: '#dde3ed'
  on-surface-variant: '#c4c9ac'
  inverse-surface: '#dde3ed'
  inverse-on-surface: '#2b3139'
  outline: '#8e9379'
  outline-variant: '#444933'
  surface-tint: '#abd600'
  primary: '#ffffff'
  on-primary: '#283500'
  primary-container: '#c3f400'
  on-primary-container: '#556d00'
  inverse-primary: '#506600'
  secondary: '#99d3b2'
  on-secondary: '#003823'
  secondary-container: '#195339'
  on-secondary-container: '#8bc5a4'
  tertiary: '#ffffff'
  on-tertiary: '#003915'
  tertiary-container: '#66ff8e'
  on-tertiary-container: '#007433'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#c3f400'
  primary-fixed-dim: '#abd600'
  on-primary-fixed: '#161e00'
  on-primary-fixed-variant: '#3c4d00'
  secondary-fixed: '#b4f0cd'
  secondary-fixed-dim: '#99d3b2'
  on-secondary-fixed: '#002113'
  on-secondary-fixed-variant: '#165037'
  tertiary-fixed: '#66ff8e'
  tertiary-fixed-dim: '#3de273'
  on-tertiary-fixed: '#002109'
  on-tertiary-fixed-variant: '#005322'
  background: '#0e141b'
  on-background: '#dde3ed'
  surface-variant: '#2f353d'
typography:
  headline-xl:
    fontFamily: Barlow Condensed
    fontSize: 48px
    fontWeight: '800'
    lineHeight: 52px
    letterSpacing: 0.02em
  headline-xl-mobile:
    fontFamily: Barlow Condensed
    fontSize: 36px
    fontWeight: '800'
    lineHeight: 40px
    letterSpacing: 0.02em
  headline-lg:
    fontFamily: Barlow Condensed
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: 0.02em
  headline-lg-mobile:
    fontFamily: Barlow Condensed
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: 0.02em
  headline-md:
    fontFamily: Barlow Condensed
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 28px
    letterSpacing: 0.01em
  title-md:
    fontFamily: Outfit
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Outfit
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Outfit
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Outfit
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  stat-display:
    fontFamily: Barlow Condensed
    fontSize: 40px
    fontWeight: '800'
    lineHeight: 40px
    letterSpacing: 0.01em
  label-mono:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.04em
  label-sm-mono:
    fontFamily: JetBrains Mono
    fontSize: 10px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.05em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 0.75rem
  gutter-desktop: 1.25rem
  margin: 1rem
  margin-desktop: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

This design system powers a high-stakes, habit-forming daily cricket trivia experience. The brand marries the disciplined ritual of Wordle with the competitive social energy of Strava and the gamified dopamine loops of Duolingo. It is tailored for passionate cricket enthusiasts, pub quiz champions, and stats obsessives who take pride in sporting intellect.

The visual direction is **Tactile Athletic Modernism** set against a deep stadium-at-night canvas:
- **Atmosphere:** Pitch-black midnight stadium under floodlights. High tension, razor-sharp focus, and electrifying moments of victory.
- **Surfaces:** Dark, multi-tiered charcoal slabs combined with translucent frosted glass, evoking illuminated dugout scoreboards, high-end athletic telemetry gear, and tactical pitch radars.
- **Accents:** Electric neon lime that cuts through the dark like laser fielding lines and dynamic boundary ropes, paired with deep turf greens that ground the interface in cricket heritage.
- **Emotional Response:** Sharp, competitive, rewarding, and premium. Every correct deduction feels like a crisp cover drive or a clean bowled delivery.

## Colors

The palette balances dark stadium atmosphere with athletic neon signals:

- **Primary (`#CCFF00` - Electric Lime):** The core active accent used for triumphant states, primary actions, active input rings, streak counters, and score callouts. Demands immediate focus against dark backgrounds.
- **Secondary (`#134E35` - Pitch Turf Green):** Deep pitch green used for secondary brand anchors, container badges, pitch status markers, and tactile successful answer tiers.
- **Tertiary (`#25D366` - WhatsApp Share Green):** Dedicated viral social action color. Used specifically for the match result clipboard/share triggers and viral challenge buttons.
- **Neutral (`#12181F` - Midnight Pitch Charcoal):** The bedrock surface layer. Paired with elevated container tiers at `#1A222D` (raised cards) and deepest canvas at `#0B0F12`.
- **System States:**
  - **Hit / Wicket / Correct:** `#CCFF00` or `#10B981` (depending on contrast context).
  - **Partial / Close Call (Near Miss):** `#F59E0B` (Amber floodlight).
  - **Miss / Out / Dot Ball:** `#2D3748` (Muted boundary slate).
  - **Text:** Clean crisp `#FFFFFF` for primary typography, `#94A3B8` for secondary sports telemetry, and `#64748B` for disabled/grid outlines.

## Typography

The typographic hierarchy is structured around three dedicated disciplines:

1. **Barlow Condensed (Display & Impact):** Athletic, condensed, and powerful. Evoking stadium signage, jersey names, and scoreboard telemetry. Used uppercase in headers, modal titles, and stat callouts.
2. **Outfit (Interface & Narrative):** Modern, geometric, clean sans-serif designed for legibility on dark glass surfaces. Handles quiz questions, clues, explanation copy, and dialogue prompts.
3. **JetBrains Mono (Sports Telemetry & Timers):** Used for countdown clocks until the next daily wicket, live score ratios, streak counts, bowling economy notations, and leaderboard positions. Monospaced tracking prevents visual jitter when numbers tick up or down.

## Layout & Spacing

This design system adheres to a mobile-first, single-column ritual container. On screens wider than 480px, the gameplay canvas locks into a compact phone-emulation column (maximum width 440px on mobile, 520px on tablet/desktop) to retain one-handed ergonomics, finger reachability, and vertical tension.

- **Grid Discipline:** Content follows a dense 4px/8px vertical rhythm. Guessing grids and interactive tiles use tight gutters (`0.75rem`) to maximize hit target size while preventing accidental finger taps.
- **Safe Viewport Zones:** Fixed bottom thumb-zone hosts guess submission, keyboard triggers, and clue reveals. The top region is reserved for match day indicators, active streaks, and round countdowns.
- **Breakpoints:**
  - `Mobile (<640px)`: Single column, edge margins of `1rem`, compact navigation.
  - `Desktop (≥640px)`: Centered stadium frame with subtle frosted ambient glows radiating into the charcoal margins.

## Elevation & Depth

Visual hierarchy leverages **Tonal Stadium Stratification** combined with subtle back-lit glows:

- **Level 0 (Pitch Ground):** `#0B0F12` — Base stadium darkness, noise-free matte surface.
- **Level 1 (Turf Slab):** `#12181F` with a 1px border of `#2D3748` — Standard card containers, clue modules, unrevealed grid rows.
- **Level 2 (Active Playfield / Frosted Glass):** `rgba(26, 34, 45, 0.75)` with `backdrop-filter: blur(12px)` and a `1px` top-highlight border of `rgba(255, 255, 255, 0.12)`.
- **Level 3 (Modal / Overlays):** `#1A222D` with an ambient glow of `0 16px 40px -8px rgba(0, 0, 0, 0.7)` and a razor-thin border of `#374151`.
- **Triumph / Spotlight Elevation:** When a player wins or unlocks a golden streak, the component emits an ambient electric halo (`box-shadow: 0 0 24px rgba(204, 255, 0, 0.18)`), mimicking stadium floodlights catching the dew on the pitch.

## Shapes

The shape vocabulary employs **Refined Athletic Contours** (`roundedness: 2`):

- **Grid Cells & Interactive Buttons:** `0.5rem` (8px) corners, delivering a structured, punchy feel that simulates physical tournament score tiles.
- **Cards, Clue Slabs & Modals:** `1rem` (16px) corners for comfortable framing of rich sports data.
- **Pill Badges, Chips & Counter Badges:** Fully rounded capsule/pill silhouettes (`9999px`) used for country flags, streak badges, match statuses, and timer tags.
- **Motif Insets:** Subtle 45-degree chamfer accents on corner icons or cricket ball seams provide an authentic cricket equipment feel without tipping into skeuomorphic clutter.

## Components

### 1. Six-Row Wordle-Style Guess Grid
- **Idle State:** Deep charcoal tile (`#12181F`) with a thin border (`#2D3748`). Empty placeholder dot.
- **Active / Entering State:** Border flares to crisp `#FFFFFF` with a slight spring scale (1.02x).
- **Match States:**
  - **Direct Wicket (Correct):** Flipped reveal to Pitch Turf Green (`#134E35`) with bold Electric Lime text (`#CCFF00`) and a micro-shine border.
  - **Near Miss / Leg Before (Partial):** Flipped reveal to Muted Amber (`#D97706`) with white text.
  - **Dot Ball / Out (Incorrect):** Flipped reveal to Matte Charcoal (`#1F2937`) with muted grey text (`#6B7280`).

### 2. Mystery Clues Card (Progressive Disclosure)
- Multi-tier progressive card starting collapsed in frosted glass.
- Each failed guess unlocks a new clue tier:
  - *Tier 1: Batting/Bowling Style & Nation Pill*
  - *Tier 2: IPL / County Franchise badges*
  - *Tier 3: Career Defining Stat (e.g., '544 Test Wickets')*
  - *Tier 4: Iconic Match Silhouette*
- Locked tiers feature a subtle lock icon alongside dashed outlines in `#2D3748`.

### 3. Streak Counter & Flame Badge
- Capsule pill (`9999px`) utilizing a dual-tone background: deep pitch green fading into midnight charcoal.
- Features a fire glyph accented in `#CCFF00` coupled with monospaced numerical tracking (`JetBrains Mono`).
- Pulses subtly with an Electric Lime keyframe glow when a new milestone (3, 7, 30 days) is unlocked.

### 4. Primary & Share CTAs
- **Primary Play / Guess CTA:** Full-width Electric Lime (`#CCFF00`) block button, dark charcoal text (`#0B0F12`), bold condensed tracking. Slight bottom bevel (`inset 0 -2px 0 rgba(0,0,0,0.2)`) for a tactile, pushable feel.
- **WhatsApp Share CTA:** Vibrant green (`#25D366`), white bold text, left-aligned WhatsApp cricket bat icon. One-tap triggers dynamic formatted text with grid emoji blocks and user score telemetry.

### 5. Leaderboard Podium Cards
- Three-column podium deck for top daily competitors.
- Rank 1 sits raised on a frosted glass riser with an Electric Lime rim highlight; Ranks 2 and 3 flank at lower elevations.
- Displays competitor avatar, country pill, time elapsed (`label-mono`), and score efficiency (e.g., `3/6 Wkts`).

### 6. Search & Autocomplete Input Fields
- Deep charcoal fill (`#12181F`) with a 1px border (`#2D3748`).
- Focus state transforms border into `#CCFF00` with zero outline offset.
- Floating dropdown list with frosted backing (`backdrop-filter: blur(16px)`), highlighting matched player names in `#CCFF00` with nation flags in rounded capsules.