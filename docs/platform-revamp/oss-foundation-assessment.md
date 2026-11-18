# OSS Foundation Assessment — Final Decision

**Status:** Superseded by approved architecture decisions  
**Approval date:** 18 November 2026  
**Authoritative decision record:** [GamePad Architecture Decisions](./architecture-decisions.md)

## Outcome

The OSS foundation is no longer an open-ended candidate shortlist. The product owner approved a lean baseline:

- **Web application:** TypeScript, Vite, Tailwind CSS, Workbox.
- **Application/data:** Cloudflare Workers, Hono, D1, R2.
- **Realtime rooms:** Cloudflare Durable Objects.
- **Rendering:** DOM/CSS/SVG by default; Phaser 4 as an optional renderer behind a GamePad adapter.
- **Testing:** Vitest and Playwright as defaults, after repository audit.
- **Voice messages:** browser MediaRecorder + R2.
- **Live voice:** deferred until requirements and provider evaluation exist.
- **Game-domain architecture:** GamePad-owned Base Engine, with separate Card, Puzzle, Kids, and future category engines.

## Explicit non-adoptions

- **PixiJS:** not part of the baseline. Reconsider only if a measured rendering requirement cannot be met by DOM/CSS/SVG and Phaser.
- **boardgame.io:** do not use as the platform or category engine. Study concepts only if a concrete turn/state requirement warrants it.
- **Colyseus:** not part of the baseline. Reconsider only if Durable Objects fail a measured requirement or operating-cost threshold.
- **Howler.js:** not required initially; it is not a voice transport solution.
- **Capacitor:** defer unless a validated native API or distribution requirement cannot be met by the PWA.
- **Godot, Excalibur, KAPLAY, GDevelop:** not selected for the platform foundation.

## Important implementation qualifications

Approval selects the architecture direction; it does not mean every dependency should be installed immediately. Before production integration:

1. Inventory existing packages, versions, tests, and CI.
2. Verify exact dependency versions, licenses, transitive dependencies, and runtime compatibility.
3. Build a minimal Phaser adapter spike and confirm DOM-first rendering remains the default.
4. Prototype Durable Objects room lifecycle, WebSocket behavior, reconnect, hibernation, recovery, and durable event persistence.
5. Validate Workbox caching and offline behavior by category.
6. Verify MediaRecorder upload/storage/access/retention behavior for voice messages.
7. Confirm Vitest/Playwright fit the existing repository; reuse working tooling rather than duplicating it.

These are implementation proof gates, not invitations to reopen already-approved technology choices without evidence.

## Architecture

The platform must own its identity, authorization, rooms, game manifests, category contracts, authoritative rules, match events, scoring, rewards, and results. Rendering/networking libraries are replaceable adapters.

Recommended layering:

```
GamePad Platform
  └── GamePad Base Engine
       ├── Card Category Engine
       ├── Puzzle Category Engine
       ├── Kids Category Engine
       └── Future Category Engines
            └── Individual Games

Rendering adapters:
  DOM/CSS/SVG (default) | Phaser 4 (optional)
Realtime room runtime:
  Cloudflare Durable Objects
```

See [architecture-decisions.md](./architecture-decisions.md) for the accepted decisions, rationale, consequences, and reconsideration triggers.
