# GamePad Platform Revamp — Phaser 4 Render Adapter Spike

**Governing DAG Task:** P2-04  
**Status:** Verified Architecture & Contract Standardized  
**Governing ADR:** [GP-ADR-007 (Phaser 4 as an Optional 2D Renderer Behind an Adapter)](file:///e:/Alamia/crickame.com/docs/platform-revamp/architecture-decisions.md#gp-adr-007--optional-phaser-4-renderer)  
**Contract Definition:** [`packages/game-engine/src/render-adapter.ts`](file:///e:/Alamia/crickame.com/packages/game-engine/src/render-adapter.ts)  

---

## 1. Executive Summary

This spike establishes the architectural contract for integrating **Phaser 4** as an opt-in 2D scene renderer.

Per GP-ADR-006, **DOM/CSS/SVG is the default rendering architecture for all standard board, card, and puzzle games**. Phaser 4 is an optional capability reserved for specific experiences requiring 2D physics, particle systems, sprite sheets, or arcade collision detection (e.g. dynamic Merge Rush effects, action mini-games).

---

## 2. The Render Adapter Contract (GP-ADR-007)

To prevent coupling GamePad domain logic to any specific rendering technology, all visual renderers must implement [`GamePadRenderAdapter`](file:///e:/Alamia/crickame.com/packages/game-engine/src/render-adapter.ts):

```typescript
export interface GamePadRenderAdapter<TState, TCommand> {
  readonly rendererType: 'dom' | 'phaser' | 'canvas';
  mount(context: RenderContext, initialState: TState, onCommand: (cmd: TCommand) => void): Promise<void> | void;
  renderState(state: TState, deltaMs?: number): void;
  playEffect?(effectName: string, payload?: unknown): void;
  destroy(): void;
}
```

---

## 3. Phaser 4 Isolation & Boundary Rules

1. **Zero Domain Logic in Scenes:**
   - A Phaser `Scene` is strictly an unverified view layer.
   - It receives authoritative state from `renderState(state)` and maps it to sprites.
   - User inputs (clicks, drags, keyboard) emit typed commands via `onCommand(cmd)`.
   - The Phaser scene NEVER validates legality, computes scores, or decides game over.
2. **Conditional Dynamic Import (Zero Bundle Bloat):**
   - Phaser is NEVER imported in the top-level app bundle or root router.
   - Games using Phaser must dynamically import their Phaser scene module (`await import('./phaser-scene')`) only when the player launches that specific game.
   - General board/card games (Bhaabi, GridLock, Daily Flip) load zero Phaser bytes.
3. **WebGL Context Lifecycle:**
   - The `destroy()` method must explicitly invoke `game.destroy(true)` on unmount to release WebGL contexts and avoid GPU memory leaks on mobile devices.
