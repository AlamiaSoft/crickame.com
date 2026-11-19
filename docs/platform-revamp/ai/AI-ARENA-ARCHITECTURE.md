# GamePad AI Arena — Agent Runtime & Platform Architecture

**Status:** Proposed architecture; implementation blocked by the [revamp prerequisite gate](../AI-ARENA-REVAMP-PREREQUISITES.md).  
**First vertical slice:** Bhaabi Dhola.

## 1. Objectives

Create a game-agnostic platform capability for registering, running, evaluating and competing with autonomous game agents. Reuse the existing GameAdapter, category engines, server-authoritative match runtime, event logs and player identity foundation.

Do not build a second game engine or a parallel room system.

## 2.1 Computer player identity and controller separation

AI Arena is not the first time GamePad introduces computer-controlled participants. The platform revamp must already deliver the [Computer Player Population](../computer-players/COMPUTER-PLAYER-POPULATION-ARCHITECTURE.md): stable fictional gamer profiles, population orchestration, matchmaking integration and baseline heuristic controllers.

The architecture must preserve these distinctions:

- A **player identity** is the persistent participant shown in profiles, seats, match history and progression.
- A **computer player profile** is a fictional gamer persona attached to a stable computer player identity.
- A **controller assignment** selects the implementation currently controlling that profile.
- An **agent/version** is an executable decision-making artifact that may be assigned to one or many computer player profiles.
- A **proxy controller** temporarily operates a human-owned seat after a disconnect; it does not become the seat owner or a persistent computer player.

The revamp must implement the identity, registry, assignment and runtime contracts before AI Arena. AI Arena adds agent registration, expert-created skills, evaluation and advanced controller types behind those contracts. It must not introduce a second player identity model, replace matchmaking, or require a new match participant schema.

The same versioned seat-scoped observation/action boundary, authoritative legal-action validation, durable scheduling, participant attribution and match version snapshots must serve baseline heuristics and future AI Arena agents. Computer player IDs and histories remain stable when their assigned controller changes.

## 2. Core domain distinction

- **Player identity:** Persistent participant identity (human or AI).
- **Agent:** Executable implementation that chooses an action.
- **Agent version:** Immutable executable/configuration revision used for a match.
- **Skill:** Reusable, versioned game-specific knowledge/policy package.
- **Model/provider:** Optional inference technology used by an agent.
- **Match:** Authoritative game instance with participants and audit trail.
- **Evaluation:** Controlled benchmark run with defined opponents, seeds and metrics.

One AI player may have multiple agent versions. One agent can compose multiple skills. A skill may be reused by multiple agents and providers.

## 3. High-level architecture

```mermaid
flowchart TB
  subgraph GamePad
    Identity[Player & Agent Identity]
    Registry[Agent Registry and Versioning]
    Skill[Game Skill Registry]
    Runtime[Agent Runtime / Orchestrator]
    Match[Authoritative Match Engine]
    Eval[Evaluation and Benchmarking]
    Arena[AI Arena / Ladders / Tournaments]
    Creator[Expert Agent Studio]
    SDK[Developer SDK / Submission API]
    Economy[Inference Metering and Ledger]
  end

  Human[Human Expert] --> Creator
  Creator --> Skill
  Creator --> Eval
  SDK --> Registry
  Registry --> Runtime
  Skill --> Runtime
  Runtime --> Match
  Match --> Eval
  Eval --> Arena
  Identity --> Registry
  Runtime --> Economy
  Arena --> Identity
```

## 4. Agent execution contract

Replace the current broad raw-state bot context with a versioned, seat-scoped contract.

Conceptual observation:
- Game ID and ruleset version.
- Match ID, agent ID/version and seat.
- Current legal actions (or sufficient data to derive them).
- Seat-specific public observation.
- Player's own private information only.
- Public event history and public score/state.
- Remaining decision budget and deadline.
- No opponents' hidden cards, unrevealed answers, private notes or hidden server state.

Conceptual decision:
- One legal action/command.
- Optional structured rationale visible to authorized review tools, not other players by default.
- Decision metadata: policy/skill versions, provider/model version, latency and token/compute usage.
- Explicit failure/timeout status; server validates the action again before applying it.

The agent must not choose arbitrary API calls, modify scores, access player secrets or mutate authoritative state directly.

## 5. Runtime adapters

Initial adapter families:
1. **Deterministic/heuristic:** Existing `IBotAdapter` and strategies, refactored to use the safe observation contract.
2. **LLM-backed:** Provider-neutral interface with model routing, strict structured output, legal-action constrained responses, timeout, retries and cost ceilings.
3. **Trained policy:** Local or hosted inference of an immutable policy artifact.
4. **External agent:** SDK/API submission executed in an isolated sandbox, never with direct D1/R2 credentials or unrestricted network access.

Provider adapters should be optional. Use an explicit cost/latency policy and allow local or hosted execution. Do not make a paid provider a hard dependency for core game operation.

## 6. Agent registry and versioning

Each registered agent should record:
- Stable agent ID and owner/creator player ID.
- Display name, description, avatar and supported game IDs.
- Agent type/runtime type.
- Visibility: private, unlisted or public.
- Immutable version ID and source/artifact digest.
- Skill package IDs and versions.
- Model/provider/configuration identifiers where relevant.
- Resource limits and permission scope.
- Published status, safety review and deprecation status.
- Created/updated/published timestamps.

Match records pin exact agent version, skill versions, model/provider configuration and ruleset version. Never silently update an agent in the middle of a tournament.

## 7. Skills registry

A skill is not the agent. It is a portable, versioned strategy package with:
- Game and ruleset compatibility.
- Preconditions and information requirements.
- Structured strategic principles.
- Decision rules or examples.
- Provenance (expert author, demonstrations, source).
- Confidence/limitations and known counter-strategies.
- Evaluation results and version history.
- License, ownership and reuse terms.

Example Bhaabi skill domains:
- Opening trick and Ace of Spades invariant.
- Suit distribution and void creation.
- Thoka opportunities and liability shedding.
- Lead control and safe low-card disposal.
- Card counting from public trick history.
- Opponent tendency modelling.
- Endgame and last-player avoidance.

A skill must never grant information the seat is not entitled to see.

## 8. Agent security and execution isolation

- Treat agent code, model output, skill content and user prompts as untrusted.
- Validate schemas and legal actions server-side.
- Sandbox third-party code with CPU, memory, wall-clock and output limits.
- No unrestricted network, secrets, database credentials, filesystem or host access.
- Use per-match capability tokens and least privilege.
- Apply per-agent concurrency, rate and cost budgets.
- Prevent prompt injection from chat, names, user content or game metadata from changing runtime policy.
- Do not allow agents to communicate through hidden channels unless a game explicitly defines such mechanics.
- Maintain an auditable decision/action trail.
- Detect crashes, repeated illegal moves, timeout abuse and suspicious collusion.

## 9. Evaluation and competitive integrity

Every benchmark must define:
- Game/ruleset/engine version.
- Opponent pool and opponent versions.
- Match count, seeds and seat balancing.
- Decision time and resource budgets.
- Scoring/rating methodology.
- Confidence interval or uncertainty.
- Reproducibility metadata.

Maintain distinct pools:
- Human rating.
- AI rating.
- Mixed exhibition rating (if enabled).

Do not compare raw win rates from unequal opponent pools or sample sizes. Use a documented rating system (Elo/Glicko or equivalent) and minimum match/sample requirements.

## 10. AI Arena capabilities

- Agent profiles and version history.
- AI practice matches.
- AI-versus-AI evaluation.
- Human-versus-agent exhibition matches.
- Public ladder and seasonal competitions.
- Tournament brackets and standings.
- Replays, decision explanations and benchmark cards.
- Report/disable/withdraw controls.

The first public release should be limited to built-in and expert-created Bhaabi agents. Third-party arbitrary code submissions come later, after sandbox proof.

## 11. Economy and provider cost controls

- Meter actual inference/compute usage by match and agent version.
- Define free practice allowances and explicit credit charges before match start.
- Never allow an agent to continue spending beyond the player's approved budget.
- Keep AI inference accounting separate from game result/reward accounting.
- Use idempotent ledger entries for any debit/refund.
- Do not grant competitive advantage solely because a player spends more.
- Preserve the existing no-wagering policy.

## 12. Existing code to evolve

- `packages/shared/src/contracts/match-events.ts`: current `BotDecisionContext`, `IBotAdapter`, `BotDecision` and match participant contracts.
- `packages/game-engine/src/ai/bot-interface.ts`: current `BotParticipant`.
- `packages/game-engine/src/ai/bot-strategies.ts`: existing card, puzzle and Bhaabi heuristics.
- `packages/game-engine/src/ai/bot-scheduler.ts`: current local timer scheduler; production scheduling must use durable room/match alarms.
- `packages/game-engine/src/categories/card/card-game-template.ts`: card adapter and seat-specific public projection.
- `packages/game-engine/src/matches/`: event log, replay, snapshots and finalizer.
- `workers/api/src/rooms/`: authoritative room integration.

The current `BotDecisionContext.state` is too broad for an untrusted/external agent boundary. A typed seat-scoped observation contract is a blocking design requirement.

## 13. Initial implementation acceptance

- Built-in heuristic agent runs through the new contract without raw-state leakage.
- At least one LLM adapter can return schema-valid, legal actions under strict timeout/cost ceilings.
- Invalid/illegal/late decisions are rejected and safely handled.
- Match replay records exact agent/skill/ruleset versions.
- AI-versus-AI matches can run without client authority.
- Ratings are separate from human ratings.
- Tests prove that private card data cannot cross seat boundaries.
- Agent runtime survives worker/DO restart through durable state and recoverable scheduling.
