# GamePad Platform Revamp — State Machine & Reducer Architecture

**Governing DAG Task:** P2-07  
**Status:** Validated Technical Architecture  
**Governing ADRs:** [GP-ADR-004](file:///e:/Alamia/crickame.com/docs/platform-revamp/architecture-decisions.md#gp-adr-004--gamepad-owned-base-engine) & [GP-ADR-008](file:///e:/Alamia/crickame.com/docs/platform-revamp/architecture-decisions.md#gp-adr-008--no-baseline-pixijs-or-boardgameio-dependency)  

---

## 1. Executive Summary

This document establishes the state machine, command transition, and reducer specifications for the **GamePad Base Engine** and **Category Engines**. 

Per GP-ADR-008, external runtime state frameworks such as `boardgame.io` are NOT adopted. GamePad owns its state reducers, action validators, event envelopes, and replay proofs, ensuring zero external vendor lock-in, minimal bundle sizes, and native execution within Cloudflare Workers and Durable Objects.

---

## 2. Core State Machine Interface

Every GamePad game implements a pure deterministic transition reducer:

$$\text{Command} \times \text{GameState}_t \times \text{GameConfig} \times \text{Context} \longrightarrow \text{GameTransition}(\text{GameState}_{t+1})$$

```typescript
export interface GameTransition<TState> {
  accepted: boolean;
  state: TState;
  complete: boolean;
  events?: GameEvent[];
  reason?: string;
}

export interface GameEngineReducer<TConfig, TState, TCommand> {
  createInitialState(config: TConfig, context: GameContext): TState;
  applyCommand(state: TState, command: TCommand, config: TConfig, context: GameContext): GameTransition<TState>;
  validateState(state: TState, config: TConfig): boolean;
  toPublicProjection(state: TState, viewingPlayerId: string): Partial<TState>;
}
```

---

## 3. Key Invariants & Lessons from boardgame.io Patterns

While rejecting boardgame.io as a runtime dependency, we incorporate proven state machine design concepts:

1. **Pure Reducers (Zero Side-Effects):**
   - Reducers must NEVER read system wall clocks, generate random numbers via `Math.random()`, access browser globals (`window`, `localStorage`), or trigger HTTP requests.
   - Any time values come exclusively from `context.now`.
   - Any pseudorandomness is derived deterministically from `context.seed` using `prng.ts`.
2. **Phase & Turn Structure:**
   - Multi-phase games (e.g. Dealing $\rightarrow$ Trump Selection $\rightarrow$ Trick Play $\rightarrow$ Scoring) declare explicit phase boundaries.
   - Illegal moves in a phase are rejected with `accepted: false` and a typed failure reason without mutating the state.
3. **Player Projections (Secret State Isolation):**
   - In multiplayer games with private information (Bhaabi card hands, Mastermind codes), the server maintains canonical full state.
   - Clients only receive a public projection via `toPublicProjection(state, playerId)`. Opponent card hands are projected strictly as `{ cardCount: N }` with zero suit/rank leakage.
4. **Append-Only Event Envelopes:**
   - Every accepted transition appends to an immutable event log for replay verification, dispute resolution, and bot training.
