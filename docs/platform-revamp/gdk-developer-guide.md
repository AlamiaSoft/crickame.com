# GamePad Game Development Kit (GDK) Developer Guide (P5-16)

**Version:** 1.0.0  
**Phase:** P5 — GamePad Base Engine and Game Development Kit (GDK)  
**Status:** RATIFIED  
**Governing Standard:** [`skills/gamepad-game-authoring/SKILL.md`](../../skills/gamepad-game-authoring/SKILL.md)  

---

## 1. Executive Overview

The **GamePad Game Development Kit (GDK)** enables developers and AI agents to build original, self-contained game modules for GamePad.win across Cards, Puzzles, and Kids categories.

All games conform to a strictly decoupled architecture:
$$\text{GamePad Host (Web / Durable Object)} \longleftrightarrow \text{GDK Reducer Runner} \longleftrightarrow \text{Game Domain Reducer}$$

### Fundamental Invariants
1. **Zero Framework Inversion:** Game logic relies solely on pure TypeScript functions and objects. No DOM, Node.js, Cloudflare Worker, or database dependencies.
2. **Pure Deterministic Reducer:** Moves are executed as `(state, command, actorSeat) => { newState, emittedEvents, terminalResult }`.
3. **Monotonic Event Sequencing:** The GDK automatically wraps emitted events into sequentially numbered, timestamped envelopes (`EventEnvelope`).
4. **Rendering Decoupling:** Games render via `IRenderAdapter` (DOM/CSS/SVG default, optional canvas).

---

## 2. Core Contracts & Interfaces

### 2.1 Game Manifest
Declared in `manifest.ts` or `game.module.json`:

```typescript
export interface GameManifest {
  id: string; // Kebab-case unique identifier (e.g. 'merge-rush')
  name: string;
  category: 'cards' | 'puzzles' | 'kids';
  version: string;
  description: string;
  minPlayers: number;
  maxPlayers: number;
  defaultSeats: number;
  capabilities: GameCapability[];
  renderType: 'dom' | 'canvas' | 'hybrid';
  thumbnailUrl: string;
  enabled: boolean;
}
```

### 2.2 Reducer Contract (`IGameReducer`)
```typescript
export interface IGameReducer<TState, TCommand, TEvent> {
  getInitialState(config: GameRuntimeConfig, participants: ParticipantDescriptor[]): TState;
  validateCommand(state: TState, command: TCommand, actorSeatIndex: number): ValidationResult;
  reduce(state: TState, command: TCommand, actorSeatIndex: number): CommandResult<TState, TEvent>;
}
```

---

## 3. Reference Implementation: Token Match

Inspect `packages/game-engine/src/reference-game/index.ts` for the complete reference implementation:
- **Manifest:** `TOKEN_MATCH_MANIFEST`
- **Reducer:** `tokenMatchReducer`
- **Scoring:** `TokenMatchScoringAdapter`
- **Render Adapter:** `TokenMatchDOMRenderAdapter`

---

## 4. New Game Authoring Checklist

Before submitting a new game module for platform integration, verify:
- [ ] **Category Declaration:** Manifest explicitly sets `category` to `'cards'`, `'puzzles'`, or `'kids'`.
- [ ] **Pure State Model:** State contains zero function closures, Promises, or DOM node references.
- [ ] **Validation Guard:** Every illegal move returns `{ isValid: false, errorCode, errorMessage }`.
- [ ] **Deterministic Results:** Terminal conditions yield exact scores and summary objects.
- [ ] **Unit Test Coverage:** Independent test suite verifies valid moves, invalid moves, and terminal victory/loss conditions.
- [ ] **DOM First:** Board or card UI renders using DOM/CSS/SVG by default.
- [ ] **Focus Mode Integration:** Game does not render custom headers or tab bars; slots into `<gamepad-focus-shell>`, listens for `gamepad:pause`/`resume`/`restart`, and calls `showCompletion()`.

---

## 5. Focus Mode & Gameplay Arena Shell Integration (GP-ADR-014)

During active play, the platform automatically activates **Focus Mode** (`<gamepad-focus-shell>`). This provides a distraction-free viewport, discreet controls, pause overlays, exit confirmation gates, and victory celebrations.

### Shell Lifecycle & Event Binding

```typescript
// 1. Update live HUD metrics as moves occur
const shell = document.querySelector('gamepad-focus-shell');
shell?.updateMetrics({ score: currentScore, label: 'Moves', value: moveCount });

// 2. Listen to shell pause/resume/restart events
window.addEventListener('gamepad:pause', () => {
  timer.pause();
});

window.addEventListener('gamepad:resume', () => {
  timer.resume();
});

window.addEventListener('gamepad:restart', () => {
  gameController.reset();
});

window.addEventListener('gamepad:sound-toggle', (e: CustomEvent) => {
  audioController.setEnabled(e.detail.enabled);
});

// 3. Trigger celebration on terminal game outcome
shell?.showCompletion({
  score: finalScore,
  moves: totalMoves,
  durationSeconds: elapsedTime,
  isWin: true,
  message: 'Daily Puzzle Solved!',
  nextGameUrl: '/daily-flip.html',
  nextGameTitle: 'Daily Flip'
});
```

