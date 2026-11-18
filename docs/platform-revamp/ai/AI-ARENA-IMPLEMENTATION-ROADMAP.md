# GamePad AI Arena — Implementation Roadmap

**Status:** Proposed; start only after [all revamp prerequisites](../AI-ARENA-REVAMP-PREREQUISITES.md) pass.

## Phase 0 — Revamp exit gate

Complete and prove the human-first social multiplayer experience:
- Durable friend rooms, invitations, real remote human play and rematches.
- Live voice selected and implemented through a dedicated media architecture.
- Chat, reactions, moderation and optional Game Moments.
- Durable room/match recovery, event persistence and replay.
- Production-grade Bhaabi multiplayer vertical slice and staging sign-off.

No AI Arena implementation starts before this gate.

## Phase 1 — Agent contract and identity

- Define AI player identity, agent registry and immutable agent versions.
- Define seat-scoped observation/action contracts.
- Separate agent, skill, model/provider, creator and player identity.
- Add participant metadata to match records.
- Add tests for hidden-state isolation and action legality.

**Exit:** Existing heuristic agents run through the new contract without raw state leakage.

## Phase 2 — Runtime and skill registry

- Refactor existing BotParticipant and strategy adapters.
- Add provider-neutral runtime interfaces.
- Add deterministic, LLM-backed and trained-policy adapters.
- Add versioned game skill packages.
- Add timeouts, retry limits, fallback, inference budgets and cost telemetry.
- Use Durable Object alarms for match turns.

**Exit:** Multiple compliant agents can complete matches with recorded versions and budgets.

## Phase 3 — Bhaabi AI benchmark and Arena

- Establish canonical seeded benchmark suites and seat balancing.
- Evaluate novice/intermediate/expert baseline agents.
- Add AI-versus-AI and human-versus-agent match types.
- Add independent AI rating pool and public agent profiles.
- Add replay, decision review and benchmark transparency.

**Exit:** A functioning Bhaabi AI ladder with reproducible ratings.

## Phase 4 — Expert Agent Creator

- Build voice/text strategy teaching and gameplay demonstration capture.
- Add strategy extraction and review.
- Build demonstration datasets with privacy/consent and seat-safe observation.
- Generate structured skill packages and draft agents.
- Add offline evaluation, expert corrections and version publishing.
- Add creator profiles, attribution and licensing.

**Exit:** A non-programmer can teach, test and publish a competitive Bhaabi agent.

## Phase 5 — Developer submission and sandbox

- Publish agent SDK and examples.
- Add external submission API and validation.
- Build isolated execution sandbox and capability tokens.
- Add quotas, resource budgets, abuse detection and kill switches.
- Add public/private agent visibility and developer profiles.

**Exit:** Independent developers can submit and compete without access to platform secrets.

## Phase 6 — Tournaments and creator economy

- Add scheduled leagues, brackets and championships.
- Freeze agent/skill/ruleset versions per event.
- Add tournament-specific ratings, standings and match history.
- Add inference metering and creator usage analytics.
- Introduce premium skills/agents and revenue sharing only after rights, tax, payment and moderation policies are approved.

**Exit:** A sustainable, auditable agent competition and creator ecosystem.

## Sequencing principles

- Bhaabi is the first complete vertical slice; do not wait for every category.
- Rung/Court Piece becomes the next card-game compatibility target after its own engine work is complete.
- Kids remains a separate safety domain and is excluded from public agent markets and adult voice/social features by default.
- Marketplace and external arbitrary-code execution come after secure sandboxing, not before.
- Provider/model choices remain replaceable; core gameplay must work with deterministic agents.
