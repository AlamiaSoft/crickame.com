# GamePad Base Engine and Game Development Kit (GDK) Specification (P5-01)

**Version:** 1.0.0  
**Phase:** P5 — GamePad Base Engine and Game Development Kit (GDK)  
**Status:** APPROVED  
**Governing Specs:** [`specs/001-platform-vision-and-shell/spec.md`](../specs/001-platform-vision-and-shell/spec.md), [`specs/002-category-catalogues-and-experiences/spec.md`](../specs/002-category-catalogues-and-experiences/spec.md)  

---

## 1. Package Mission & Boundaries

The **GamePad Base Engine (`@crickiq/game-engine` or `@crickiq/base-engine`)** is the foundational game runtime for all games on GamePad.win. It is category-agnostic and platform-neutral:
- **Zero DOM / Window dependencies** in core simulation (DOM exists only behind `IRenderAdapter`).
- **Zero Network / Socket dependencies** (Transport envelopes wrap engine commands/events).
- **Zero Database dependencies** (State is pure in-memory; snapshots flush via host listeners).

```mermaid
flowchart TD
    subgraph HostSurfaces ["Host Surfaces"]
        DurableObject["Durable Object Room (Multiplayer Host)"]
        BrowserTab["Browser PWA Tab (Single Player / Solo Host)"]
    end

    subgraph BaseEngineRuntime ["GamePad Base Engine (Pure Deterministic Core)"]
        Registry["Manifest & Game Registry"]
        Lifecycle["Engine Lifecycle (Init -> Ready -> Running -> Finished)"]
        ReducerRunner["Deterministic Command Reducer"]
        EventBus["Synchronous Event Dispatcher"]
        TestHarness["Test Harness (Fake Clock & Seeded PRNG)"]
    end

    subgraph PluggableAdapters ["Pluggable Adapters"]
        DOMAdapter["DOM/CSS/SVG Render Adapter (Default)"]
        CanvasAdapter["Phaser 4 / Canvas Adapter (Optional)"]
        ScoringAdapter["Result & Reward Adapter"]
    end

    HostSurfaces --> Lifecycle
    HostSurfaces --> ReducerRunner
    ReducerRunner --> EventBus
    EventBus --> PluggableAdapters
```

---

## 2. Public API Surface

### 2.1 Core Modules & Exports
1. `GameRegistry`: Thread-safe, allow-listed registry for game manifests and reducer definitions.
2. `CapabilityValidator`: Verifies declared capabilities (`dom_render`, `bot_ai`, `multiplayer_turn_based`, etc.) against runtime environments.
3. `BaseLifecycleController`: Implements the 6-state lifecycle (`uninitialized` -> `ready` -> `running` -> `paused` -> `finished` -> `disposed`).
4. `ReducerRunner`: Orchestrates command validation, monotonic event sequencing, and pure state transitions.
5. `EngineEventEmitter`: Synchronous, strongly-typed publish/subscribe bus for engine events.
6. `SeatManager`: Category-neutral seating model managing participant slots (`0` to `N-1`), bot proxy assignments, and grace timeouts.
7. `DOMRenderAdapter` & `CanvasRenderAdapter`: Standard host interfaces decoupling game logic from UI rendering.
8. `EngineTestHarness`: Provides deterministic execution with mock time (`tick(ms)`) and seeded pseudo-random number generator (`prng(seed)`).

---

## 3. Reference Implementation: Counter Rush
To prove complete decoupling, P5 includes a fully functional, self-contained reference game (`packages/game-engine/src/reference-game/`) demonstrating registration, lifecycle, pure reducer logic, DOM rendering, and test harness execution.
