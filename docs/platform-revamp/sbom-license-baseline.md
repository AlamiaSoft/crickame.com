# GamePad Platform Revamp — Software Bill of Materials & License Baseline

**Audit Date:** 18 November 2026  
**Audited Branch:** `revamp/platform-foundation`  
**Governing DAG Task:** P2-01  
**Scope:** All runtime and build dependencies across monorepo workspace packages (`apps/web`, `apps/admin`, `workers/api`, `packages/shared`, `packages/game-engine`, `packages/puzzle-engine`, `packages/content`).

---

## 1. Executive Summary

A comprehensive automated license audit (`pnpm licenses list --json`) was executed across all production and development dependencies in the monorepo.
- **100% Permissive Open Source:** All installed packages use standard, commercially permissive licenses (MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, ISC, Unlicense).
- **Zero Restrictive / Copyleft Licenses:** No GPL, AGPL, LGPL, SSPL, or proprietary commercial licenses were detected in the dependency graph.
- **Runtime Dependency Footprint:** Lean runtime profile; edge workers and client bundles contain zero unnecessary heavy packages.

---

## 2. Approved Core Dependencies & Exact Versions

| Component | Package | Exact Version | License | Role in Platform |
|---|---|---|:---:|---|
| **Language** | `typescript` | `^5.7.2` | Apache-2.0 | Monorepo-wide strict type checking |
| **Frontend Bundler** | `vite` | `^6.4.6` | MIT | Lightning-fast ESM bundler & dev server |
| **CSS Framework** | `tailwindcss` | `^3.4.17` | MIT | Design token utility styling |
| **Service Worker** | `vite-plugin-pwa` (Workbox) | `^0.21.1` | MIT | PWA offline caching & asset precaching |
| **Edge API Router** | `hono` | `^4.6.14` | MIT | Cloudflare Workers lightweight HTTP router |
| **Runtime Validation**| `zod` | `^3.24.1` | MIT | Runtime schema validation for API payloads and puzzles |
| **Edge Testing** | `vitest` | `^2.1.8` | MIT | Fast unit and integration test runner |
| **Cloudflare CLI** | `wrangler` | `3.114.17` | MIT / Apache-2.0 | Cloudflare Workers & D1 deployment CLI |

---

## 3. Explicit Non-Adoptions Verified

The following packages are confirmed **NOT INSTALLED** and barred from baseline runtime dependencies per [GP-ADR-008](file:///e:/Alamia/crickame.com/docs/platform-revamp/architecture-decisions.md#gp-adr-008--no-baseline-pixijs-or-boardgameio-dependency), [GP-ADR-009](file:///e:/Alamia/crickame.com/docs/platform-revamp/architecture-decisions.md#gp-adr-009--no-colyseus-baseline), and [GP-ADR-010](file:///e:/Alamia/crickame.com/docs/platform-revamp/architecture-decisions.md#gp-adr-010--voice-messages):

| Candidate | Status | Reason for Non-Adoption |
|---|:---:|---|
| **PixiJS** | ❌ Rejected | DOM/CSS/SVG is the default standard; Phaser 4 is the optional 2D scene adapter. Avoids duplicate WebGL rendering runtimes. |
| **boardgame.io** | ❌ Rejected | GamePad Base Engine owns game lifecycle, turns, and event streams. boardgame.io introduces unnecessary abstraction layers. |
| **Colyseus** | ❌ Rejected | Cloudflare Durable Objects are the authoritative realtime room coordination runtime. Avoids external Node.js server infrastructure. |
| **Howler.js** | ❌ Rejected | Native Web Audio API and HTML5 Audio handle sound effects; asynchronous voice messaging is managed via browser `MediaRecorder` + Cloudflare R2. |
| **Capacitor** | ❌ Deferred | PWA meets all current distribution and mobile requirements; avoid hybrid wrapper overhead until native device hardware APIs are required. |
| **Godot / Excalibur / KAPLAY / GDevelop** | ❌ Rejected | Not aligned with web-first PWA and server-authoritative room state machine. |
