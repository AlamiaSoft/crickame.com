---
name: gamepad-browser-testing
description: Autonomous and agent-driven interactive browser testing for GamePad PWAs, game arenas, responsive layouts, and offline modes using Playwright MCP or Chrome DevTools MCP.
---

# GamePad Browser Testing Skill

## 1. Overview & Purpose
This skill provides independent AI agents and human developers with a structured, reproducible protocol for interactive browser testing of the GamePad platform across mobile, tablet, and desktop viewports.

It leverages the **Playwright MCP Server** (`@modelcontextprotocol/server-playwright`) or **Chrome DevTools MCP** to perform real DOM actions (clicks, keypresses, drag/swipe emulation, viewport resizing, console log extraction, and network diagnostics).

---

## 2. Safety & Environment Rules
1. **Staging URLs Exclusively**:
   - Web App / PWA: `https://gamepad-staging.amr-shah.workers.dev`
   - Play Arena: `https://gamepad-staging.amr-shah.workers.dev/play`
   - Marketing Site: `https://gamespad-win-staging.amr-shah.workers.dev/landing`
   - Offline Mode: `https://gamepad-staging.amr-shah.workers.dev/offline.html`
   - Local Dev: `http://localhost:3000`
2. **Production Ban**: Never run automated browser interaction against production URLs (`gamepad.win` or `gamespad-win.workers.dev`).
3. **Evidence Requirement**: All interactive verification runs must capture timestamped visual screenshots and console diagnostics into `browser_evidence/`.

---

## 3. Tool Configuration for Independent Agents
To enable the Playwright MCP server in any MCP client (Claude Code, Cursor, Windsurf, Antigravity, etc.), reference `.mcp.json` at the root of the workspace:
```json
{
  "mcpServers": {
    "playwright": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-playwright"]
    }
  }
}
```

---

## 4. Standard Testing Protocols

### Protocol A: Responsive Viewport Smoke Test
Test the app across 3 standard display form factors:
1. **Mobile Portrait**: `390 x 844` (iPhone 14 / modern smartphone).
2. **Tablet**: `768 x 1024` (iPad portrait).
3. **Desktop**: `1280 x 800` (MacBook / standard laptop).

Verify:
- Bottom navigation bar stays docked and visible on mobile; scales appropriately on desktop.
- No horizontal scrollbars or clipped interactive buttons.
- Touch target sizes meet WCAG AAA minimums ($48 \times 48\text{px}$).

### Protocol B: Interactive Game Arena Smoke Test (Merge Rush Reference)
1. **Navigate** to `/play` or `/play.html?game=merge-rush`.
2. **Focus Mode Verification (GP-ADR-014)**:
   - Check `document.body.classList.contains('gamepad-focus-mode')` is true.
   - Check global `<gamepad-bottom-nav>` and hub header are hidden.
   - Check game board has full viewport available.
3. **Initial State Verification**:
   - Check grid exists (4x4 tiles).
   - Check score is initialized to 0.
   - Check target goal pill is present.
4. **Keyboard Action Verification**:
   - Send `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`.
   - Verify tile movement, tile combination, and score increment.
5. **On-Screen D-Pad / Touch Verification**:
   - Click/tap on-screen arrow buttons and verify corresponding tile shifts.
6. **Focus Shell Controls & Pause Overlay**:
   - Click top-right pause button `#shell-btn-pause` or press `Escape`:
     - Verify `#shell-pause-overlay` is visible (not hidden).
     - Verify current score and moves are preserved and displayed in modal.
     - Click `#shell-pause-resume`: verify modal hides and game resumes.
   - Test exit protection: click top-left `#shell-btn-back`:
     - Verify `#shell-exit-confirm-overlay` prompts confirmation ("Exit Game?").
     - Click `#shell-exit-cancel`: verify player stays in game.
7. **Result & Completion Modal**:
   - Trigger game over or goal; verify `#shell-completion-modal` renders with verified score, moves, Replay, and Next Daily Game action.

### Protocol C: Universal Category Hub & Navigation Clearance Test
1. **Category Route Navigation**:
   - Navigate to `/puzzles.html`: Verify 8 puzzle cards are rendered and active tab is `puzzles`.
   - Navigate to `/cards.html`: Verify Card Lounge is rendered, room input exists, and active tab is `cards`.
   - Navigate to `/kids.html`: Verify Kids Zone is rendered and active tab is `kids`.
   - Navigate to `/ranks.html`: Verify Leaderboards are rendered and active tab is `ranks`.
   - Navigate to `/`: Verify Home Hub is rendered and active tab is `home`.
2. **Fixed Header Clearance Verification**:
   - For all category hubs, verify the first hero section or badge top edge sits with at least `+16px` to `+24px` clearance below the fixed 64px header (`gamepad-header`).
   - Main element must use `pt-[calc(64px+env(safe-area-inset-top,0px)+1.5rem)] pb-28` or `.hub-page-shell`.
3. **Bottom Navigation Invariant**:
   - Verify `<gamepad-bottom-nav>` tabs route to category hub pages (`/puzzles.html`, `/cards.html`), NEVER directly launching individual game arenas.

### Protocol D: PWA & Offline Resiliency Test
1. **Service Worker Verification**:
   - Evaluate `navigator.serviceWorker.controller` to verify active SW registration.
2. **Offline Fallback**:
   - Navigate to `/offline.html`.
   - Verify "No Internet? No Problem." hero and "PLAY MERGE RUSH OFFLINE" action button.
   - Verify online event simulation restores navigation prompt.

### Protocol E: Console & Network Health Inspection
1. Call `browser_console_messages` or inspect browser console:
   - Zero uncaught exceptions (`TypeError`, `ReferenceError`).
   - Zero unhandled promise rejections.
2. Call `browser_network_requests`:
   - Verify all static bundles (`.js`, `.css`, fonts) return HTTP 200/304.
   - Verify API health `/health` returns HTTP 200 `{"status":"ok"}`.

---

## 5. Artifacts and Reporting Format
When completing browser testing, agents should produce a structured markdown verification log containing:
- Target staging URL and timestamp.
- Viewports tested with dimensions.
- Actual interactions performed (keys pressed, buttons clicked).
- Score progression evidence.
- Console logs and HTTP response status codes.
- Embedded screenshot links.
