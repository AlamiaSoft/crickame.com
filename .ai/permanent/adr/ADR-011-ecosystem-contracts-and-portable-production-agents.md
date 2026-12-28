# ADR-011: Ecosystem Commercial Gating, Engine-Agnostic Contracts & Portable Production Agents

- **Status:** Accepted
- **Date:** 2026-12-28
- **Decision Makers:** Product Owner / Architecture
- **Source:** `C:\Users\ali\Downloads\ChatGPT_GamePad-Strategy-Advice_20261228-1808.md`
- **Related Docs:**
  - [GAMEPAD-ECOSYSTEM-MASTER-ROADMAP.md](../../../docs/product/GAMEPAD-ECOSYSTEM-MASTER-ROADMAP.md)
  - [GAMEPAD-AI-PRODUCTION-FRAMEWORK-PRD.md](../../../docs/product/GAMEPAD-AI-PRODUCTION-FRAMEWORK-PRD.md)
  - [ADR-010](./ADR-010-creator-studio-v2-sprite-pipeline-and-dual-tier-mcp.md)

## Context

GAMEPAD.win now operates a live 84-game vertical instant-play feed, unified discovery (search, 9:16 results grid, hashtags, saved/creator grids), zero-deploy R2 cartridges, Creator Studio V2, D1 wallets/passes, and live Paddle integration on `juicekit.gamepad.win`. Two strategic tensions emerged:
1. Building every platform ambition simultaneously (Creator Studio polish, multi-portal exports to Poki/CrazyGames/Android, UGC economy, B2B portals) delays initial revenue needed to cover OPEX.
2. Directing Google Antigravity and AI Studio ad-hoc across art, UX, gameplay, engineering, and QA causes repetitive manual prompting — yet building bespoke Creator Studio agents separately would duplicate expertise and risk framework lock-in.

## Decisions

### 1. Ecosystem Positioning with Revenue-First Commercial Gates (`CM-1` → `CM-4`)
- Position GAMEPAD.win as a single four-capability ecosystem (**Discover**, **Studio**, **Creators**, **Network**) with JuiceKit and the AI Production Framework as Alamia technology assets.
- Gate investment sequentially:
  - **`CM-1` (Immediate):** Monetize JuiceKit OSS/Pro via Paddle, close core gameplay/feed quality gaps (cartridge score persistence, remaining 26 clips), ship **Daily Gaming Challenges** (retention + sponsorship wedge), and stand up funnel/OPEX dashboards.
  - **`CM-2`:** Engine-agnostic Creator Studio MVP (self-serve publish to GamePad) + 5-agent Antigravity plugin POC.
  - **`CM-3`:** External distribution adapters (**Poki**, **CrazyGames**, **Android/TWA**) — explicitly **deferred** until `CM-1` and `CM-2` stabilize.
  - **`CM-4`:** Creator economy, remix rev-share, developer analytics SaaS, B2B white-label portals, and Studio natural-language agent team.

### 2. Five Protected Engine-Agnostic Creator Studio Contracts
Separate concerns through five explicit contracts so JuiceKit is the deepest integration without locking Studio to a single engine:
1. **Game Project Contract** (manifest, engine declaration, assets, version)
2. **Runtime Contract** (common lifecycle baseline + optional engine extensions for JuiceKit / KAPLAY / Three.js)
3. **Export Contract** (destination adapters & capability matrix; GamePad native default)
4. **Publishing Contract** (versioning, releases, rollbacks, review state)
5. **Monetization Contract** (strict isolation between JuiceKit OSS, JuiceKit Pro, Creator Studio tiers, GamePad player wallets, and external portal revenue)

### 3. Portable GamePad Game Production Intelligence + Hybrid Model Routing
- Define reusable agent contracts, `SKILL.md` modules, quality gates, and rules **independently** of any host or orchestration library.
- Start with a **5-agent native Antigravity plugin** (`Game Director`, `Game Experience / UX Director`, `Art Director`, `Game Engineer`, `QA & Playtesting Agent`) before building backend orchestration.
- Benchmark **LangGraph**, **Agno**, **CrewAI**, and **OpenHands** on **one real KAPLAY game** against the single-agent baseline before committing to a Studio orchestration backend; adopt one orchestration core rather than stacking multiple frameworks.
- Route tasks across **local quantized models (Ollama)** for lightweight work (docs, tagging, initial triage/review) and **cloud APIs** for reasoning, engineering, image generation, and escalated defects — respecting local hardware limits (`GTX 1080 Ti`, `11 GB VRAM`, `32 GB RAM`).

## Invariants & Guardrails
- Never collapse `implemented`, `tested`, `verified`, and `production-ready`.
- QA retains veto power; Game Director cannot override failed safety, COPPA, or critical defect checks.
- Creator Studio agents execute inside user-workspace sandboxes only — zero access to platform repos or infrastructure.
- Never violate external portal policies/exclusivity rules with unauthorized promotional redirects.
- Kids Safe Play (`/kids`, `/piano`, `/bubbles`, `/learn`) remains strictly COPPA-isolated (zero ads, paywalls, comments, or feed leakage).

## Tradeoffs & Failure Modes
- **Tradeoff:** Deferring Poki/CrazyGames export adapters slows multi-portal acquisition slightly, but prevents premature maintenance overhead before GamePad's own publishing contract and revenue loop are validated.
- **Failure Mode — Giving away Pro value:** Allowing free Creator Studio workflows to replace JuiceKit Pro commercial features erodes immediate Paddle revenue; enforce clear tier separation.
- **Failure Mode — Multi-agent sprawl:** Activating all specialists on every prompt explodes token cost and latency; activate conditionally and run independent design agents in parallel against one approved brief.
- **Failure Mode — Local VRAM contention:** Running multiple large coding agents on 11 GB VRAM stalls iteration; restrict local inference to lightweight sequential tasks.
