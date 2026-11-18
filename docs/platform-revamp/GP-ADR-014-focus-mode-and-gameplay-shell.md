# GP-ADR-014 — Dedicated Gameplay Focus Mode & Shared Arena Shell

## Status
**Accepted** — 18 November 2026

## Context & Problem Statement
On mobile, tablet, and desktop browser environments, screen real estate during active gameplay is sacred. 
Having persistent platform discovery navigation (top logo headers, global streak chips, bottom 5-tab bars, and slide-out menus) visible while a player is solving a fast-paced board puzzle (e.g. Merge Rush, Target Six, Daily Flip) or playing a 4-player card trick game (Bhaabi Dhola):
1. Steals vertical pixels and triggers accidental bottom-tab taps during intensive gameplay.
2. Breaks immersion and psychological focus.
3. Leaves active game sessions vulnerable: tapping the browser back button or an adjacent tab accidentally aborts an in-progress game and destroys the player's run.
4. Conversely, hiding navigation across the entire website breaks discovery when browsing the game catalog, checking leaderboards, or viewing profile stats.

## Decision
GamePad strictly separates the user experience into two distinct modes governed by the shared platform shell:
$$\text{Discovery Mode (Browse, Lobby, Profile)} \quad \longleftrightarrow \quad \text{Gameplay Focus Mode (Universal Arena)}$$

### 1. Dual Shell States

1. **Discovery Mode (Hub, Catalog, Ranks, Stats, Rules, Duels)**:
   - Full platform navigation is active:
     - Universal top bar (`<gamepad-header variant="hub">`) with brand identity, live daily streak badge, wallet pill, and profile avatar.
     - Universal bottom navigation bar (`<gamepad-bottom-nav active="home|cards|puzzles|kids|ranks">`).
     - Universal slide-out drawer (`<gamepad-drawer>`).

2. **Gameplay Focus Mode (Universal Game Arena)**:
   - When active gameplay begins, the shared platform shell activates Focus Mode via `<gamepad-focus-shell>` (or `<gamepad-arena-shell>`):
     - The global header and bottom navigation are completely hidden (`body.gamepad-focus-mode`).
     - The game receives 100% of the available viewport (`100dvh` / `100vw`) without vertical or horizontal dead space.
     - **Top-Left Discreet Exit Control**: A subtle back button (`arrow_back`). If gameplay is active, tapping back prompts an **Exit Confirmation Dialog** ("Game in progress! Progress will be paused. Exit to Hub? [Cancel] [Exit to Hub]") preventing accidental progress loss.
     - **Top-Center Title**: Subtle game and category badge.
     - **Top-Right Discreet Controls**: Live score, moves/time counter, audio toggle, and pause button.
     - **Auto-Hide Capability**: An optional `auto-hide="true"` mode fades the discreet top HUD after 3.5 seconds of in-game inactivity, reappearing instantly on touch or pointer motion.

### 2. Pause Overlay & Session Preservation
1. Tapping Pause (or pressing `Escape`, `P`, or switching browser tabs via `visibilitychange`) enters the `paused` state.
2. The game timer and event loop freeze.
3. The shell displays a compact, accessible modal overlay:
   - Snapshot of current score and steps/moves preserved.
   - Three clear actions:
     - **Resume Game** (`play_arrow`) — unpauses timer and resumes loop.
     - **Restart Puzzle** (`restart_alt`) — prompts confirmation and dispatches `gamepad:restart`.
     - **Exit to Hub** (`home`) — routes safely to `/`.
4. **Session Durability**: Game state is saved into memory and `sessionStorage`/`localStorage` so in-flight scores are never destroyed by interruptions.

### 3. Completion & Progression Flow
1. When game victory or terminal defeat occurs, the game triggers `shell.showCompletion({ score, moves, durationSeconds, isWin, message, nextGameUrl, nextGameTitle })`.
2. The shell presents a unified celebration modal:
   - Verified final score & efficiency stats.
   - **Next Daily Game →** (seamless cross-category daily progression, e.g. Merge Rush $\to$ Daily Flip $\to$ Bhaabi).
   - **Replay / Practice** action.
   - **Leaderboard / Podium** shortcut.
   - **Return to Hub** action.

### 4. Implementation Invariant
This architecture is implemented in the **shared platform shell** (`apps/web/src/components/shell/focus-shell.ts`), NOT separately re-invented inside individual games. Games conform to standard lifecycle events (`gamepad:pause`, `gamepad:resume`, `gamepad:restart`, `gamepad:sound-toggle`).

## Consequences & Benefits
- **Maximum Immersion**: Eliminates UI clutter and maximizes game board surface area across all viewports.
- **Accidental Loss Elimination**: Confirmation gates protect players from losing daily streaks or tournament progress.
- **Unified Player UX**: All games share identical, intuitive pause, restart, and completion ergonomics.
- **Clean Architecture**: Individual game authors focus purely on game mechanics, leaving viewport state, modal management, and navigation routing to the platform shell.
