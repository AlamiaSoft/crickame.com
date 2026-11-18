# Open-Source Foundation Assessment

**Status:** Initial shortlist; no engine/framework adoption is approved yet.  
**Decision rule:** Adopt the smallest set of proven components that solve concrete problems. Do not make the platform dependent on one monolithic game engine.

## Executive recommendation

Use a **DOM-first application shell** for navigation, forms, settings, chat, lobbies, cards where appropriate, accessibility, and responsive layouts. Use a canvas renderer selectively for experiences that materially benefit from scene rendering, animation, sprites, or high-frequency visual updates.

The platform should own its domain model, game contracts, category-engine boundaries, authoritative rules, room policies, reward ledger, and event format. OSS projects can provide rendering, audio, networking, or turn-based mechanics, but should not dictate the entire GamePad architecture.

The current repository already uses TypeScript, Vite, Tailwind, Workbox/PWA tooling, Cloudflare Workers/Hono, D1, and R2. Treat this as the incumbent baseline to assess, not as an immutable requirement. Cloudflare Durable Objects are a strong candidate for authoritative realtime room coordination because they support WebSockets and per-room coordination. Validate their operational and cost profile before committing.

## Candidate assessment

| Candidate | Best fit | Initial position | Important qualification |
|---|---|---|---|
| Phaser | Rich 2D scenes, card/table animations, mini-games, interactive kids games | POC candidate | Full game framework; avoid forcing DOM-heavy screens into canvas |
| PixiJS | High-fidelity custom 2D rendering and UI-heavy animated game tables | POC candidate | Renderer, not a complete multiplayer/game-domain platform |
| DOM + CSS + SVG | Lobbies, menus, settings, card hands, accessible controls, responsive interfaces | Default baseline candidate | Must validate animation and complex table performance on target devices |
| boardgame.io | Turn-based state flow, phases, bots, lobby patterns, logs/time-travel concepts | Study/adapt selectively | Evaluate current maintenance, extensibility, state model, and fit before adopting |
| Colyseus | Authoritative realtime rooms, matchmaking, state synchronization, reconnect | POC candidate / architecture alternative | Node.js server framework; compare deployment and operating model with Cloudflare Durable Objects |
| Cloudflare Durable Objects | Per-room authoritative coordination, WebSockets, reconnect/session coordination | Strong incumbent-stack candidate | Build GamePad room/game contracts above it; test persistence, hibernation, scaling, and cost |
| Howler.js | Cross-browser sound effects and audio playback | Small utility candidate | Does not provide voice chat or voice-message transport |
| Capacitor | Optional native distribution bridge for iOS/Android | Later option | Do not make native packaging a prerequisite for the PWA |
| Excalibur.js | TypeScript 2D canvas game framework | Alternative POC candidate | Check maturity/API stability and whether it offers an advantage over Phaser/Pixi |
| KAPLAY | Small arcade-style and quick mini-games | Alternative POC candidate | Not an obvious foundation for card-room infrastructure or educational platform services |
| GDevelop | Visual authoring/prototyping and rapid content creation | Optional content-tool research | Do not make a visual editor the runtime architecture without proving export, extensibility, governance, and license fit |
| Godot Web export | Richer games requiring a full editor/scene/physics workflow | Special-case option | Web build/download/runtime profile must be measured against lightweight PWA goals |

## Key architectural distinctions

### 1. Rendering engine is not the GamePad engine

Phaser or PixiJS can render a game, but neither should own GamePad identity, room authorization, game configuration governance, rewards, or authoritative match results.

GamePad Base Engine must remain our own stable contract/runtime layer. Category engines build on those contracts. Individual games implement category-specific rules and presentation.

### 2. Do not select Phaser and PixiJS as mandatory paired dependencies

They solve overlapping rendering needs. A first implementation should benchmark:
- DOM/CSS/SVG for card-game interfaces and standard responsive controls.
- Phaser for a scene-driven game with animations and touch interactions.
- PixiJS for a highly customized card table or animated board.

Choose per category/experience based on evidence. Avoid shipping two rendering engines to every player unless a clear product requirement justifies it.

### 3. Realtime networking: compare Colyseus and Durable Objects

The current Cloudflare stack makes Durable Objects an attractive candidate for room-scoped authoritative state and WebSocket connections. Cloudflare documents Durable Objects as WebSocket servers and room/chat/multiplayer coordinators, including hibernation support.

Colyseus is a strong alternative when we prefer a dedicated Node.js authoritative game-server architecture with built-in rooms, matchmaking, state synchronization, and reconnect support. Do not adopt both by default. Run a focused spike comparing:
- Authoritative state mutation and validation.
- Private room codes, invite links, capacity and reconnect.
- Turn-based and realtime traffic patterns.
- Per-room isolation and concurrency.
- Durable event persistence and recovery.
- Deployment, local testing, observability, horizontal scaling, and cost.
- Operational lock-in and exit strategy.

### 4. boardgame.io is a reference and potential component, not automatically the universal card engine

Its concepts around turn-based state, phases, bots, multiplayer, and logs are relevant. The GamePad category engines still need their own contracts and capability model, especially for variable seating, custom scoring, mixed human/AI participants, and the platform-wide event log. Evaluate whether integration is cleaner than adapting ideas.

### 5. PWA and native packaging

Keep Vite/PWA/Workbox in the candidate stack because it is already present and matches the lightweight installable web requirement. Validate offline caching by category: static kids content and selected solo games can be offline-capable, but competitive sessions and reward operations must remain server-validated. Consider Capacitor only after the PWA is mature and native APIs/store distribution create a measurable benefit.

## Required proof-of-concept work before ADR approval

Create small, isolated spikes with no production dependency commitment:

1. **Rendering benchmark:** implement the same representative responsive card table in DOM/CSS, Phaser, and PixiJS; compare initial JS transfer, memory, interaction latency, accessibility, animation quality, and mobile battery/performance.
2. **Room server benchmark:** implement a four-seat fixed-capacity room and a variable-capacity room using Durable Objects; compare against a minimal Colyseus implementation if its deployment model remains viable.
3. **Turn-based framework spike:** evaluate boardgame.io against a small GamePad-owned reducer/state-machine contract for hidden information, authoritative validation, bot moves, event logs, and replay.
4. **PWA/offline spike:** validate install, update lifecycle, asset caching, offline solo play, and online-only gates.
5. **Audio spike:** test browser audio playback, voice message recording/upload, and live WebRTC audio as three separate concerns.
6. **License and dependency audit:** record exact package versions, license identifiers, transitive dependencies, maintenance signals, and any commercial/cloud service dependencies.

## Provisional decisions

- **Accepted principle:** GamePad owns its Base Engine and category/game contracts.
- **Accepted principle:** Rendering technology is an adapter/implementation choice, not the domain model.
- **Candidate:** DOM/CSS-first responsive UI, with canvas rendering selectively.
- **Candidate:** Cloudflare Durable Objects for room-scoped WebSocket coordination.
- **Candidate:** Phaser and PixiJS for comparative rendering spikes.
- **Candidate:** boardgame.io concepts for turn-based rules, bots, and replay research.
- **Candidate:** Colyseus as the comparison architecture for authoritative multiplayer.
- **Not approved:** adopting Phaser + PixiJS + Colyseus + boardgame.io together as the default runtime.
- **Not approved:** building every game using a visual editor.
- **Not approved:** native app packaging before the web platform is validated.

## Reference links

- [Phaser](https://phaser.io/) · [Phaser MIT license](https://phaser.io/download/license)
- [PixiJS](https://pixijs.com/) · [PixiJS rendering guide](https://pixijs.com/guides/components/renderers/)
- [boardgame.io](https://boardgame.io/) · [boardgame.io repository](https://github.com/boardgameio/boardgame.io)
- [Colyseus documentation](https://docs.colyseus.io/) · [Colyseus repository](https://github.com/colyseus/colyseus)
- [Cloudflare Durable Objects WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/)
- [Howler.js](https://howlerjs.com/)
- [Excalibur](https://excaliburjs.com/)
- [KAPLAY](https://kaplayjs.com/)
- [GDevelop](https://gdevelop.io/)
- [Godot Web export documentation](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)
- [Vite PWA plugin](https://vite-pwa-org.netlify.app/)
- [Capacitor](https://capacitorjs.com/)

## Source notes

This is an initial architecture shortlist based on project goals and upstream documentation. License and compatibility checks must be repeated against exact versions at the time of adoption. Do not infer that a listed project is fully compatible with our hosting/runtime merely because it is open source.
