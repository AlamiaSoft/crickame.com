# AI Workspace Instructions (AGENTS.md)

This file contains the foundational rules for all AI agents working in this repository. It is automatically injected into the context of every new conversation.

## 1. The AI Bootstrap Sequence
If you are entering a fresh conversation and do not have full context of this project, you **MUST NOT** immediately inspect the source code or reverse engineer the repository. 

Instead, you must strictly follow this read order:
1. Read .ai/README.md (Master Index)
2. Read .ai/transient/sprint/00-current-state.md
3. Read .ai/permanent/architecture/01-system-architecture.md
4. Read .ai/indexes/repository.md to map concepts to code.
5. Only then may you inspect the source code.

## 2. Documentation Ownership (Knowledge Manager)
- The documentation in .ai/ is strictly maintained by the **Knowledge Manager** agent. 
- If you (the Developer agent) modify the architecture, database models, workflows, or APIs, you must either update the docs yourself, or delegate to the Knowledge Manager.
- Never summarize source code in documentation. Document *intent, invariants, tradeoffs, and failure modes*.

## 3. Minimal-API & Consolidated State Invariant
- When designing read APIs for multi-screen web/PWA features, **always prefer consolidated central session endpoints** (`GET /api/session`) over fragmented micro-endpoints.
- A single edge request must return the unified state (identity, streaks, career averages, today's puzzle status, leaderboard standing) in one sub-20ms D1 query batch.
- Zero client-side round-trip waterfalls. Client templates must hydrate from a single session store.

## 4. Product-Wide Audit Discipline
- When hardcoded seed numbers, dummy personas, or broken selectors are identified on a UI screen, **do NOT perform isolated source edits immediately**.
- First conduct an exhaustive cross-screen audit across all template files (`index.html`, `play.html`, `results.html`, `ranks.html`, `duels.html`, `stats.html`).
- Map all hardcoded fields to a unified domain data model, log the findings in `docs/audits/`, and establish a holistic remediation plan before altering source code.
