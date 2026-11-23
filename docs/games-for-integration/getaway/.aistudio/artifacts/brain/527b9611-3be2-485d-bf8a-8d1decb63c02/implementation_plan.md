# Getaway: Custom Boot Slider, Public Auto-Matchmaking, Adaptive Table & Public App Polish

Upgrade **Getaway** with a balance-capped custom boot slider across every mode, real-time online presence with flexible public auto-matchmaking (no hard countdown cutoff, plus an instant **Start Game** button once 2+ players join), live public match spectating, a viewport-adaptive (`vw`/`vh`) tilted felt table with a hidden-by-default compact **`i` (Info)** top bar, and a game-development polish pass that hides internal engineering tools behind a dev flag while preserving their source code.

## User Review & Critical Decisions

> [!IMPORTANT]
> Your revisions and feedback have been incorporated below. Please review the updated decisions—especially the **Public vs. Dev-Hidden Features** recommendation—and approve when ready to build.

- **Confirmed Decision 1 — Flexible Auto-Match Waiting with Instant Start Button**: Match request popups stay live without a forced 20-second timeout so more online players can keep joining open seats. As soon as **2 or more players have joined**, a **Start Game** button is immediately available to joined players so nobody is ever forced to wait indefinitely for remaining seats.
- **Confirmed Decision 2 — Public-Only Spectating Directory**: Only public matches appear in the live Ongoing Matches spectator list; private rooms remain strictly invite-only via room code or link.
- **Confirmed Decision 3 — Balance-Capped Boot Slider**: Boot amounts are selected via a smooth slider from `1H` (100 coins) up to the player's current available balance, with live short-form readouts (`1H`, `5H`, `1K`, `2.5K`, `5K`) and pot payout previews across Solo, Private Rooms, and Public Auto-Match.
- **Confirmed Decision 4 — Balance-Gated Match Invites**: Auto-Match invitations are pushed only to online idle players (not already in a match or lobby) whose available coin balance can afford the requested boot.
- **Confirmed Decision 5 — Open-Source Google Fonts Only**: Strictly SIL Open Font License (OFL) Google Fonts (`Fraunces`, `Plus Jakarta Sans`, `JetBrains Mono`)—zero commercial or licensed fonts.
- **Confirmed Decision 6 — Viewport-Adaptive Table & Collapsible `i` Top Bar**: The 3D table perspective adapts dynamically to `vw`/`vh` screen proportions, and the in-game top bar is hidden by default behind a minimal **`i` (Info)** button that expands a compact control strip on click.
- **Recommended Decision 7 — Hide Dev/Debug Tools from Public UI (Keep Source)**: Hide the *Bot Benchmark Lab*, *Live Bot Memory Inspector*, *Watch AI (Seat 0 Bot)* mode, *Per-Seat Custom Tier* overrides, *Instant QA Speed*, and *Raw PWA File Export* behind a dev toggle (`?dev=1`) so the public app feels like a true consumer card game while keeping every dev tool intact in code.

---

## 1. Overview & Core Concept

- **What It Does**: Evolves Getaway into a streamlined, production-grade desktop & mobile card game. Players set custom stakes up to their available coin balance, invite eligible online players via live non-expiring match popups (starting immediately once 2+ join or waiting for more), watch live public games as guests, and enjoy maximum table space on both phones and monitors thanks to viewport-adaptive perspective and a collapsible **`i`** info bar.
- **Target Audience / Persona**: Casual and competitive South Asian card-game players on mobile and desktop who want fast, uncluttered access to solo matches, private friend tables, instant public matchmaking, and live high-stakes spectating.
- **Key Value**: Maximizes screen real estate for cards and gameplay, eliminates lobby friction during matchmaking, and trims engineering/debug clutter from the public player experience.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Balance-Capped Boot Slider (All Modes)**
   - Available across **Solo vs AI**, **Private Room Creation & Lobby Settings**, and **Public Auto-Match**.
   - Smooth slider from `1H` (100 coins) up to the player's available coin balance, snapping cleanly to intuitive step increments (100-coin steps for standard balances, scaling proportionally for larger bankrolls while always reaching the exact available balance max).
   - Live tabular readout shows selected boot (`5H`), total pot (`2K`), and 1st/2nd-place rewards dynamically as the user drags. If a player's balance changes after a hand, the slider automatically clamps to their new maximum.

2. **Online Presence & Flexible Public Auto-Matchmaking**
   - Opening Getaway connects a persistent WebSocket presence session marking the user as **Online (Idle)** along with their display name and current coin balance.
   - On the Main Menu's **Online** tab, players see real-time online counts (e.g., `5 online · 4 available`) and can choose **Public Auto-Match** (with table size 2–8, difficulty, and boot slider) or **Private Room**.
   - Clicking **Auto-Match** opens a live **Public Match Staging** room and pushes an interactive **Match Request Popup** to all eligible idle online players (`coins >= requestedBoot`):
     - Headline: `Player X is asking for a match`
     - Unboxed metadata line: `5H Boot · 1/4 Joined · 2K Max Pot` (updates live as additional players accept—no arbitrary 20s cutoff!)
     - Actions: **Accept & Join** and **Decline** (dismisses locally without blocking others).
   - **No Indefinite Waiting**: As soon as **2 or more players have joined** the public match staging room, a prominent **Start Game** button activates for joined players so anyone seated can deal immediately rather than waiting for all remaining seats. If all requested seats fill up, the match starts automatically; joined players can also optionally click **+ Fill Bot** on an empty seat before starting.
   - As soon as the match starts (or if the host cancels), any remaining open invite popups on other clients are automatically dismissed cleanly.

3. **Live Ongoing Public Matches & Guest Spectating**
   - Only active **Public** matches appear in the **Ongoing Public Matches** live feed on the Main Menu (private rooms stay invite-only via room code/URL).
   - Each row presents clean, unboxed metadata separated by `·`: table code, players seated & trick progress (`3P · Trick 5`), stakes (`5H Boot · 1.5K Pot`), and active viewer count (shown only when `> 0`), paired with a single-line **Watch as Guest** button.
   - Clicking **Watch as Guest** enters the live table immediately in read-only spectator mode (all player hands hidden, full symmetrical oval table view).

4. **Adaptive Viewport Table & Collapsible `i` (Info) Top Bar**
   - **Adaptive 3D Felt Perspective**: Instead of a fixed `1000px` / `40deg` transform, the felt table computes responsive perspective and tilt from live `vw`/`vh` dimensions—e.g., gentler tilt and tighter perspective on narrow mobile viewports (`~30°–35°`, scaling perspective with `vw`/`vh`) transitioning smoothly to a richer tabletop angle (`~40°`) on widescreen desktops so opponent seats, center tricks, and player hands always maximize screen space without clipping.
   - **Hidden-by-Default Top Bar (`i` Toggle)**: During active gameplay (Solo & Multiplayer), the top utility bar is collapsed by default to give maximum vertical space to the table and cards.
     - *Collapsed State*: A single compact circular **`i` (Info)** icon button sits unobtrusively in the top corner. In multiplayer games, whenever `guests.length > 0`, a quiet inline spectator label (e.g., `3 guests`, `6 guests`) is visible right beside it—and completely hidden when `guests.length === 0`.
     - *Expanded State*: Clicking **`i`** reveals a sleek, compact floating top bar with Exit, Room Code copy (multiplayer), Trick/Burned counter, Auto-Bot toggle (multiplayer), Sound toggle, and Guest count (only when `> 0`). Clicking **`i`** again collapses it immediately.

### Visual Identity & Theme

- **Aesthetic Direction**: Authentic high-stakes card room—rich emerald casino felt, warm mahogany rail, crisp white playing cards, gold-amber primary controls, and calm dark slate overlays.
- **Color Palette & Mood (60-30-10 Discipline)**:
  - *60% Dominant Surface*: Deep emerald felt (`#0E4F2D` → `#093820`) and dark room backdrop (`#0A0F0D`).
  - *30% Structural Surfaces*: Charcoal slate panels (`#111714` / `#18181B`) with subtle warm hairline borders (`rgba(253, 230, 138, 0.16)`) and crisp `#FFFFFF` playing cards.
  - *10% Focal Accent*: Gold amber (`#F59E0B`) for primary CTAs and boot slider fill, emerald (`#10B981`) for online match acceptance and start actions, and sky (`#38BDF8`) strictly for guest spectator affordances.
- **Typography & Licensing (100% Open-Source Google Fonts — SIL OFL 1.1)**:
  - *Display*: **`Fraunces`** (Google Fonts, SIL OFL 1.1) — warm editorial serif for brand and match headings (`text-wrap: balance`).
  - *UI Body*: **`Plus Jakarta Sans`** (Google Fonts, SIL OFL 1.1) — crisp geometric sans for controls and single-line labels (`whitespace-nowrap shrink-0`).
  - *Numeric Telemetry*: **`JetBrains Mono`** (Google Fonts, SIL OFL 1.1) with `tabular-nums` for coin values, slider readouts, pot breakdowns, and guest counts.
- **Restraint & Ergonomics**: Zero static pill enclosures around metadata (use clean inline text with `·` separators), touch targets $\ge 40\text{px}$, compositor-only animations (`transform`, `opacity` $\le 200\text{ms}$), and full `prefers-reduced-motion` support.

---

## 3. Game-Development Product Audit: Public App vs. Dev-Only Tools

From a real desktop/mobile card game perspective (comparable to Teen Patti, Uno, Ludo King, or Spades Royale), shipping internal AI diagnostics alongside consumer gameplay dilutes focus and confuses players. Below is the recommended split—**hiding developer tools from the public UI behind a clean dev flag (`?dev=1`) while keeping 100% of their source code intact for testing and balancing**:

| Feature | Recommendation | Rationale (Real Game Product Perspective) |
| :--- | :--- | :--- |
| **Bot Benchmark Lab** | **Hide in Public (Dev-Only)** | Running 200 simulated AI hands is an engineering QA/tuning tool; real players never run Monte Carlo benchmarks from a game header. |
| **Live Bot Memory Inspector** | **Hide in Public (Dev-Only)** | Exposing exact bot void-maps, tracked cards, and AI reasoning breaks immersion and functions like a debug cheat overlay. |
| **Watch AI (Seat 0 Bot) & Pause AI** | **Hide in Public (Dev-Only)** | Players want to play solo or spectate *real humans*—not configure themselves as a bot to watch AI simulations. |
| **Per-Seat Custom Bot Tiers & Instant Speed** | **Hide in Public (Dev-Only)** | Competing difficulty systems (*Easy/Med/Hard %* vs *Casual/Tactical/GM per seat*) add menu bloat, and `Instant` (90ms) is strictly a QA fast-forward speed. Keep clean *Normal / Fast* pace and *Easy / Med / Hard* difficulty publicly. |
| **Raw PWA Code Export (`manifest.json` / `sw.js`)** | **Hide in Public (Dev-Only)** | Keep the native one-tap **Install App** button for players, but hide raw JSON/JS developer export dialogs. |
| **Core Table, Coins Economy, Boot Slider, Streak Bonus Popup, House Rules, Private & Public Multiplayer, Live Spectating** | **Keep Prominent in Public** | Directly forms the core gameplay loop, social play, bankroll progression, and regional rule authenticity expected in a commercial card game. |

---

## 4. Key Product Decisions & Trade-Offs

- **Decision 1 — Persistent Open-Ended Match Invites + Early Start Button**
  - *Chosen Approach*: Auto-Match creates a live public staging room whose invite popup remains active for eligible idle players until the match starts, fills up, or is canceled. Once 2+ players join, any joined player can click **Start Game** immediately.
  - *Why*: Avoids the frustration of a 20-second popup disappearing right as someone reaches for their phone, allows 3–4+ player public matches to assemble naturally, and prevents deadlock when only 2 players are available.
  - *Alternatives Considered*: Hard 20s timeout or auto-starting on the very first accept (which prevented 3rd/4th players from ever joining a public match).

- **Decision 2 — Viewport-Adaptive (`vw`/`vh`) Table Transform + Collapsible `i` Bar**
  - *Chosen Approach*: Drive table perspective and tilt from viewport aspect ratio (`vw` and `vh`) via responsive CSS custom properties, and hide all in-game top-bar chrome behind a single compact **`i`** toggle button (keeping only the conditional `N guests` cue when `> 0`).
  - *Why*: Reclaims ~10–15% of precious vertical space on mobile landscape/portrait screens and keeps the focus entirely on cards and opponents.
  - *Alternatives Considered*: Permanent floating top-left/top-right button clusters and hardcoded `1000px` perspective, which cramped smaller screens.

- **Decision 3 — Unified WebSocket Channel for Presence, Invites, Live Feed & Gameplay**
  - *Chosen Approach*: One persistent WebSocket connection handles global online presence, Auto-Match invites, live ongoing public match updates, and room gameplay transitions.
  - *Why*: Zero reconnect lag when clicking **Accept** or **Watch as Guest**, real-time accuracy on who is idle vs. in-game, and instant cleanup on tab close.

- **Decision 4 — Non-Destructive Dev Mode Gate (`?dev=1`)**
  - *Chosen Approach*: Gate developer-facing drawers and controls behind a single lightweight runtime check (`?dev=1` query param or `localStorage` dev toggle) without deleting any engine or UI source files.
  - *Why*: Delivers a clean, focused commercial-grade game UI immediately while preserving full benchmark and memory-debugging power whenever you need to test or tune AI logic.

---

## 5. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                          Browser Client (SPA)                           │
│                                                                         │
│  ┌─────────────────────┐      ┌──────────────────────────────────────┐  │
│  │ Local Profile Store │─────▶│ Persistent Presence & Room WS Hook   │  │
│  │ (coins, streak,     │      │ (online counts, live match invites,  │  │
│  │  displayName, ID)   │      │  public feed, room state & actions)  │  │
│  └─────────────────────┘      └───────────────────┬──────────────────┘  │
│                                                   │                     │
│   ┌───────────────────────────────────────────────┼──────────────────┐  │
│   │                                               ▼                  │  │
│   │  ┌──────────────────────┐   ┌───────────────────────────────┐    │  │
│   │  │ Main Menu Launcher   │   │ Global Match Request Popup    │    │  │
│   │  │ • Boot Amount Slider │   │ ("Player X is asking for a    │    │  │
│   │  │ • Solo vs AI         │   │   match" · Live X/N Joined ·  │    │  │
│   │  │ • Public Auto-Match  │   │   Accept / Decline)           │    │  │
│   │  │ • Ongoing Public List│   └───────────────────────────────┘    │  │
│   │  │ • Private Room/Join  │                                        │  │
│   │  └──────────┬───────────┘                                        │  │
│   │             ▼                                                    │  │
│   │  ┌──────────────────────┐   ┌───────────────────────────────┐    │  │
│   │  │ Public/Private Lobby │──▶│ Full-Screen Adaptive Table    │    │  │
│   │  │ • Host Boot Slider   │   │ • vw/vh Adaptive 3D Felt      │    │  │
│   │  │ • Early Start Game   │   │ • Collapsible "i" Info Bar    │    │  │
│   │  │   (unlocked at 2+)   │   │ • Conditional "N guests" (>0) │    │  │
│   │  │ • Seat / Bot Fill    │   │ • Hand / Guest Watcher Bar    │    │  │
│   │  └──────────────────────┘   └───────────────────────────────┘    │  │
│   │                                                                  │  │
│   │  [Dev Mode Only (?dev=1): Benchmark Lab · Memory Inspector]      │  │
│   └──────────────────────────────────────────────────────────────────┘  │
└───────────────────────────────────────┬─────────────────────────────────┘
                                        │ Single WebSocket (/ws) + REST
                                        ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    Authoritative Express + WS Server                    │
│                                                                         │
│  ┌───────────────────────────┐   ┌───────────────────────────────────┐  │
│  │ Online Presence Registry  │   │ Public Matchmaking Coordinator    │  │
│  │ • clientId -> ws, name,   │──▶│ • Open-ended public staging rooms │  │
│  │   coins, status (idle /   │   │ • Filters idle + coins >= boot    │  │
│  │   in_lobby / playing)     │   │ • Live invite updates (X/N joined)│  │
│  └─────────────┬─────────────┘   │ • Start Game allowed at 2+ joined │  │
│                │                 └──────────────────┬────────────────┘  │
│                ▼                                    ▼                   │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │ Authoritative Room & Game Engine Manager                          │  │
│  │ • visibility: 'public' | 'private'                                │  │
│  │ • custom bootAmount (>= 100, balance-validated per seated human)  │  │
│  │ • Broadcasts live Ongoing Public Matches feed to online clients   │  │
│  │ • Sanitizes hidden hands for Guests + syncs live guest counts     │  │
│  └───────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State

- **Online Presence Record (Server Memory)**: Stores `clientId`, `name`, `coins`, `currentStreak`, `status` (`'idle' | 'in_lobby' | 'playing' | 'spectating'`), and `roomCode`. Synced automatically whenever balance or display name changes.
- **Public Match Invite State (Server Memory)**: Bound directly to a `visibility: 'public'` room while in `phase: 'lobby'`—tracks `roomCode`, `requesterName`, `bootAmount`, `maxPlayers`, `filledSeats`, `difficulty`, and `declinedClientIds`. Stays live as long as the room is open with empty seats; automatically revoked and dismissed on all invited clients the moment the match starts, fills up, or closes.
- **Room & Game Boot Configuration**: Both Solo config and server Room state carry `bootAmount: number` (`>= 100`, capped at available balance on the client and validated server-side for every seated human before dealing).
- **Ongoing Public Match Summary (Broadcast DTO)**: Lightweight live object pushed to menu clients for every `visibility === 'public'` room in `phase === 'playing'`: `code`, `hostName`, `playerCount`, `bootAmount`, `potAmount`, `trickNumber`, `guestCount`, and `difficulty`.
- **Adaptive Viewport Metrics (Client Layout State)**: CSS responsive custom properties (augmented with a lightweight resize listener for exact `vw`/`vh` aspect ratio) smoothly interpolating table `perspective` and `rotateX` across portrait phones, landscape phones, tablets, and desktop monitors.

### Interactive Component & State Mapping

- **Boot Amount Slider**: Clamps `min = 100`, `max = Math.max(100, availableBalance)`; updates Solo config, Public Auto-Match settings, Private room creation, and Private Lobby `room:update_settings` with real-time short-form coin and pot displays.
- **Public Auto-Match & Invite Popup**:
  - Requester clicks **Auto-Match** → emits `match:create_public` → opens public staging room & pushes live `match:invite` to all idle clients with `coins >= bootAmount`.
  - Invited client sees popup (`"Player X is asking for a match · 5H Boot · 1/4 Joined"`) → **Accept** joins the public staging room immediately; **Decline** hides the popup for that room.
  - Inside the public staging room, once `filledSeats >= 2`, **Start Game** activates for joined players (`room:start_game`) so they can begin immediately without waiting indefinitely, while additional invited players can still accept until the game starts or seats fill.
- **Ongoing Public Matches Feed**: Renders live public matches from `lobby:state`; clicking **Watch as Guest** emits `room:join` with `role: 'guest'` and transitions directly to the live table.
- **Collapsible `i` Top Bar & Conditional Guest Indicator**: Local toggle state (`infoBarOpen`, default `false`) collapses all in-game top-bar controls into a single **`i`** button. When `room.guests.length > 0`, displays `{N} guest(s)` cleanly beside it (and inside the expanded strip); omits it completely when `0`.
- **Dev Mode Gate**: Reads `isDevMode` (`?dev=1` URL param); hides Benchmark Lab, Bot Memory Inspector, Watch AI mode, per-seat tier overrides, Instant speed, and raw PWA file export in standard public mode while keeping every component intact in code.

### Key Matchmaking & Spectating Sequence

```text
Player A (Requester)       Server (Presence + RoomMgr)       Player B & C (Idle, Coins >= Boot)
        │                               │                                     │
        │── match:create_public ───────▶│                                     │
        │   (boot: 5H, max: 4)          │── match:invite ("A asks · 1/4") ───▶│ (B & C see popup)
        │◀─ room:state (lobby, 1/4) ────│                                     │
        │                               │◀── match:accept (Player B) ─────────│
        │◀─ room:state (lobby, 2/4) ────│── room:state (lobby, 2/4) ─────────▶│ (B joins; C popup
        │   [Start Game now active!]    │── match:invite update (2/4) ───────▶│  updates to 2/4)
        │                               │                                     │
        │── room:start_game (or B!) ───▶│ [Deducts 5H, Deals Hand, Publishes  │
        │                               │  to Ongoing Public Matches feed,    │
        │                               │  Dismisses C's pending invite]      │
        │◀─ room:state (playing) ───────│── room:state (playing) ────────────▶│
        │                               │                                     │
        │         Player D (Menu) ──────│── room:join (role: guest) ─────────▶│
        │◀─ room:state (guests: 1) ─────│── room:state (guests: 1) ──────────▶│
        │   [Top corner: "1 guest"]     │   [Top corner: "1 guest"]           │
```

### Cloudflare Pages & Custom Domain Readiness

- **Frontend on Cloudflare Pages**: The compiled Vite SPA deploys cleanly to Cloudflare Pages with a custom domain, HTTPS, and PWA offline support; **Solo vs AI** runs 100% client-side with zero backend dependency.
- **Multiplayer WebSocket Server Split (Built-In Support)**: Because Cloudflare Pages hosts static assets and stateless functions rather than persistent Node.js processes, we will make the client API/WebSocket base origin configurable via an optional environment variable (`VITE_SERVER_URL`, defaulting to same-origin) and enable clean CORS support on the server. This lets you host the frontend on Cloudflare Pages (`yourdomain.com`) while pointing live multiplayer & presence traffic at your Node WebSocket server on a custom subdomain (`api.yourdomain.com` on Cloud Run, Fly.io, Render, or Railway)—or migrate the room coordinator to **Cloudflare Workers + Durable Objects** later without changing the pure TypeScript game engine.

