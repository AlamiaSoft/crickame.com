# Central Session Store & Hydration Patterns

This document details verified client-state hydration patterns in GAMEPAD.win.

## 1. Zero-Waterfall Read Architecture
Client screens (`index.html`, `how-to-play.html`, `ranks.html`, `duels.html`, etc.) must **never** make separate micro-endpoint fetches on page load.

All primary read state (identity, streaks, wallet balance, active challenges, leaderboards) is consolidated in `GET /api/session`.

## 2. Session Store Subscription Pattern
`apps/web/public/session-store.js` manages caching and broadcasting:

1. **Hydration**: On fetch completion, `session-store.js` stores the state in `sessionStorage` and dispatches events.
2. **Custom Events**:
   - `gamepad-session-updated`: Emitted when the entire session is refreshed.
   - `gamepad-wallet-updated`: Emitted when credit balance or transactions change.
3. **UI Listeners**:
   ```javascript
   window.addEventListener('gamepad-wallet-updated', (e) => {
     const wallet = e.detail;
     const pill = document.getElementById('header-credits-pill');
     if (pill && wallet) {
       pill.textContent = `${wallet.balance} Credits`;
     }
   });
   ```

## 3. Cache Invalidation
When an active mutation occurs (e.g. credits spent, challenge solved):
- Call `sessionStore.fetchSession(true)` with `forceRefresh = true` to purge `sessionStorage` and broadcast updated state to all UI listeners.
