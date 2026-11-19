# GamePad Computer Player Population & Platform Liquidity Architecture

**Status:** Proposed platform capability; implementation is a mandatory part of the platform revamp and must be complete before AI Arena implementation begins.  
**Planning branch:** `docs/gamepad-social-rooms-ai-arena`  
**Relationship:** This capability provides persistent computer-controlled player identities and participation orchestration. AI Arena later upgrades the intelligence/runtime behind those identities; it must not require replacing the identity, matchmaking or room foundations.

## 1. Purpose and product outcome

A new GamePad user should encounter a platform that is usable and lively even while the human community is still growing. They should be able to find opponents, start a game and discover recurring gamer profiles rather than facing empty lobbies or being forced to invite friends before they can play.

GamePad will maintain a configurable population of fictional, computer-controlled gamer profiles. These profiles can participate in supported games, subject to game, skill, availability, concurrency and product policies.

This is a platform-liquidity capability, not a claim that the platform already has a large human audience. Computer players must never be represented as real human users or used to fabricate human online counts, conversations, testimonials or social proof.

## 2. Terminology and identity model

Keep these concepts separate in the domain model:

- **Player identity:** A persistent participant identity recognized by rooms, seats, matches, history, ratings and progression. A player identity can be human or computer-controlled.
- **Human account:** Authentication and personal account record for a real person. A computer player has no human login/account.
- **Computer player profile:** A persistent fictional gamer persona attached to a computer player identity. It has a stable display name, avatar, profile description, supported games, style/personality metadata and lifecycle state.
- **Computer player controller:** The implementation that selects actions for a computer player. Initially this may be a deterministic heuristic or scripted strategy; later it may delegate to a versioned AI Arena agent.
- **Agent:** A reusable executable decision-making artifact registered in AI Arena. An agent is not itself a player identity.
- **Agent version:** An immutable version of an agent pinned to each match in which it participates.
- **Proxy control:** Temporary computer control of a human-owned seat after a disconnect, under a separately authorized policy. This is not a computer player and must not change seat ownership or player identity.

A computer player may use different controller/agent versions over time while retaining its stable profile identity. A single agent version may control many computer player profiles. A human player's seat must never be silently converted into a computer player's seat.

## 3. Product experience

### 3.1 Discoverable profiles

Computer player profiles should feel like recognizable recurring gamers, not anonymous "Bot 1" slots. Each profile can have:

- Stable gamer display name and unique internal ID.
- Distinct, licensed/generated avatar from a curated avatar system.
- Short fictional bio or play-style description.
- Skill band and game preferences.
- Supported games and rulesets.
- Availability state and participation eligibility.
- Historical computer-player match record and progression where appropriate.
- Clear computer-controlled disclosure in profile details and relevant lobby/match UI.

Names, avatars and biographies must not impersonate real people, use stolen identities or imply that a profile is a real human. Avoid fabricated claims such as "online now" for a profile that is merely eligible to be selected. The UI should distinguish actual human presence from computer-player availability.

### 3.2 Entry points

Computer players may be offered through:

- Quick Play / Play Now opponent matching.
- Public matchmaking queues.
- Public rooms where the host or room policy allows computer seats.
- Practice and onboarding games.
- Explicitly enabled AI seats in private rooms.
- Carefully defined fallback when no suitable human opponent is available.

They must not automatically enter private friend rooms, displace invited/queued humans, or take over human-owned seats except under the separate, disclosed disconnect-proxy policy.

### 3.3 Skill and style diversity

Support configurable cohorts, not just a single difficulty slider:

- Beginner / forgiving opponents for onboarding.
- Casual / varied opponents for relaxed play.
- Intermediate opponents for normal matchmaking.
- Advanced opponents for challenge/practice.
- Distinct play styles (cautious, aggressive, opportunistic, conservative, exploratory) where the game supports meaningful differences.

Skill labels should be calibrated from benchmark evidence, not invented profile claims. Profiles should not all make identical decisions or exhibit synchronized behaviour. Variation must remain within legal game strategy and must not depend on hidden opponent information.

## 4. Platform architecture

Introduce explicit services/contracts rather than embedding bot selection in game UI or a single game implementation.

1. **Computer Player Registry**
   - Stores stable computer player identity and profile metadata.
   - Supports draft, active, paused, retired and blocked states.
   - Defines supported games, rulesets, skill bands, tags and allowed participation contexts.
   - Supports profile/avatar versioning without changing the stable player ID.

2. **Controller / Agent Assignment**
   - Maps a computer player identity to a controller strategy or an AI Arena agent version/policy.
   - Allows controller replacement and staged rollout without changing player identity.
   - Pins the exact controller/agent/skill/ruleset compatibility metadata for each match.
   - Supports safe fallback to an approved baseline controller.

3. **Population Orchestrator**
   - Determines eligible computer players for a queue, room or practice request.
   - Applies concurrency caps, availability windows, cooldowns, fairness, game compatibility, skill matching and resource budgets.
   - Avoids selecting the same small set of profiles for every new user.
   - Can create a configurable *perceived availability* without falsifying live human presence.
   - Has global and per-game controls to pause or reduce computer-player participation.

4. **Matchmaking Integration**
   - Uses the same seat, readiness, game, ruleset, legal-action and match lifecycle contracts as human participants.
   - Prefers suitable human matches when available according to the published queue policy; computer players may fill unmet demand according to explicit latency and queue rules.
   - Never evicts or outranks a human who has already secured a seat.
   - Keeps human-only, computer-only and mixed match categories explicit for ratings, statistics and competition eligibility.

5. **Computer Player Runtime**
   - Receives the same versioned, seat-scoped observation contract planned for AI Arena.
   - Submits actions through the same legal-action validation and authoritative command path as humans.
   - Runs outside the client; clients cannot choose or forge computer-player actions.
   - Uses durable scheduling/recovery, timeouts, action budgets and safe failure handling.
   - Does not receive raw unrestricted game state or opponents' private information.

6. **Telemetry and Operations**
   - Tracks selection, queue wait, fill rate, seat occupancy, controller latency, illegal actions, failures, resource cost and human-to-computer match ratios.
   - Supports per-game/per-cohort rollout, kill switches, rate limits and cost budgets.
   - Makes it possible to tell whether the platform feels available without confusing computer participation with human engagement.

## 5. Shared contracts required before AI Arena

The revamp must establish and test the following contracts before AI Arena starts:

- A participant discriminator such as `participantType = human | computer`, independent of seat ownership and proxy-control state.
- Stable `playerId` for both human and computer participants.
- Separate `accountId` / authenticated principal fields only where a human account exists; never fabricate one for computer players.
- A controller assignment reference separate from `playerId`.
- Optional immutable agent/version/skill references for AI-controlled matches, without requiring AI Arena to exist for baseline bots.
- A seat-scoped, versioned observation/action contract shared by heuristic bots and future agent adapters.
- Match participant snapshots that preserve participant type, player identity, controller/agent version, ruleset and game engine versions.
- Event attribution that records who owns the seat, who/what issued the action, and whether control was a computer participant or a temporary human-seat proxy.
- Matchmaking eligibility and rating-pool metadata that distinguish human, computer and mixed matches.
- Durable turn scheduling and recovery for autonomous actions.
- A capability boundary that prevents controllers from accessing databases, secrets, unrestricted network or client authority.

Do not add a separate "bot match engine". The same authoritative match engine and validation path must serve human and computer participants.

## 6. Matchmaking and population policy

The product owner must define configurable policies per game and queue, including:

- Maximum wait before offering a computer opponent.
- Whether quick-play may immediately offer computer players.
- Whether a queue prefers human-only matching for a bounded interval.
- Skill-band tolerance and cohort distribution.
- Maximum computer seats per match and whether all-computer matches are allowed.
- Profile repetition/cooldown rules.
- Per-profile and global concurrent-match caps.
- Regional/time-window availability where operationally relevant.
- Host permissions for computer seats in private rooms.
- Behaviour when no eligible computer player is available.

Population size is an operational configuration, not a hardcoded product promise. Support a large registry while limiting active concurrency according to infrastructure and game quality. Do not create thousands of simultaneously "online" presences just to make a lobby look busy.

## 7. Transparency, trust and fair play

- Computer players are fictional software-controlled participants; disclose this in profile details and appropriate lobby/match surfaces.
- Never count computer players as human users, human online presence, human friends, human reviews or human testimonials.
- Do not generate fake chat, fake social activity or fabricated human endorsements to simulate community.
- Do not claim a computer profile is actively online unless it is actually assigned/available under a defined presence state.
- Computer participation is subject to the same game rules and legal-action checks as human participation.
- No hidden advantage: no access to future random outcomes, opponent private cards or server-only information.
- Human, computer and mixed match results are separately labelled and rating eligibility is explicit.
- Competitive ladders/tournaments must state whether computer participants are eligible; no computer player should silently enter a human-only competition.
- Provide reporting/disable controls for abusive, broken or misleading computer-player behaviour.

## 8. Persistence and data model direction

Names are conceptual and should be reconciled with the existing schema before implementation:

- `players`: stable participant identity with participant type.
- `human_accounts` or existing account mapping: human authentication/account association only.
- `computer_player_profiles`: profile presentation and supported-game metadata.
- `computer_player_controller_assignments`: controller strategy, rollout and version mapping.
- `computer_player_availability`: eligibility, cooldown and operational state (avoid treating this as human presence).
- `match_participants`: stable player ID, participant type, seat, controller/agent attribution and immutable match snapshot.
- `match_events`: actor/seat owner/action issuer attribution.
- `agent_registry` and version tables: introduced with AI Arena, referenced optionally by controller assignments when available.

Use migrations and backfills that preserve existing human IDs and match history. Do not create a second player identity namespace that later has to be merged.

## 9. Rollout sequence — mandatory before AI Arena

### Phase A — Architecture and contracts (revamp)

- Audit existing player, account, seat, match participant and bot contracts.
- Define participant type, stable IDs, controller assignment and proxy-control distinction.
- Define shared seat-scoped observation/action contract and versioning.
- Design registry, population orchestrator and matchmaking integration.
- Record data migration, security, privacy, observability and cost decisions in ADRs.

### Phase B — Baseline computer-player platform (revamp)

- Implement persistent computer player identities and profile registry.
- Seed an initial curated cohort of fictional gamer profiles with distinct avatars, names and calibrated skill/style metadata.
- Implement controller assignment and a baseline heuristic/scripted controller for the first supported game.
- Integrate population selection into Quick Play/practice and the agreed public matchmaking path.
- Support explicit computer seats in public/private rooms under host and queue policy.
- Persist participant/controller attribution and match history.
- Implement rate limits, concurrency controls, cost/latency telemetry, kill switches and safe fallback.

### Phase C — Verification and revamp exit gate

- Demonstrate a new user can start a match without inviting friends and encounter suitable computer opponents.
- Demonstrate stable computer identities across multiple matches and sessions.
- Demonstrate that a profile can receive a new controller assignment without changing its player ID or corrupting history.
- Demonstrate human seats are never displaced and private-room policies are respected.
- Demonstrate computer participants cannot access hidden information and all actions pass authoritative validation.
- Demonstrate human, computer and mixed match classification and rating separation.
- Demonstrate durable scheduling, restart/reconnect recovery, timeout handling and operational kill switch.
- Complete load/cost tests at the planned population and concurrency levels.

AI Arena implementation remains blocked until these phases are implemented, tested and signed off alongside the other revamp gates.

## 10. AI Arena evolution — no foundational rewrite

After the revamp gate passes, AI Arena should extend the existing contracts:

- Keep the same computer player IDs, profiles, history and matchmaking integration.
- Replace or augment baseline controller assignments with versioned AI Arena agents.
- Allow one agent version to power multiple computer player profiles while preserving each profile's persona and progression.
- Allow one profile to move between approved agent versions through explicit rollout/version assignment.
- Add expert-created agents and developer-submitted agents through the same seat-scoped runtime adapter.
- Pin agent, skill, model/provider, engine and ruleset versions per match.
- Add agent benchmarks, ladders and tournaments without changing participant identity or rewriting match persistence.
- Keep human-seat disconnect proxy control distinct from persistent computer player participation.

The target is a controller-pluggable platform, not a bot implementation that must be discarded when AI Arena arrives.

## 11. Acceptance criteria

The revamp is not ready for AI Arena unless all of the following are true:

- A persistent computer-player registry exists with stable IDs and human-style fictional profiles.
- Computer players are clearly distinct from human accounts and temporary disconnect proxies.
- A configurable cohort is available across the first supported game and its supported rulesets.
- New users can start suitable games without requiring another human to be online.
- Matchmaking can select computer players under explicit queue/host policies without displacing humans.
- Baseline controllers use the same seat-scoped observation/action contract intended for future agents.
- Server-side legal-action validation and hidden-information isolation are proven by tests.
- Identity, controller assignment and participant attribution survive reconnects, restarts and match-history queries.
- Match records pin controller and ruleset versions and classify human/computer/mixed participation.
- Population concurrency, repetition, cost and operational controls are implemented.
- AI Arena can replace controller assignments with agent versions without identity, matchmaking, schema or match-engine redesign.
- Product owner signs off the end-to-end new-user-to-computer-opponent journey.

## 12. Explicit non-goals

- Faking human online counts, friends, reviews, conversations or testimonials.
- Making computer players appear to be real human accounts.
- Automatically inserting bots into private friend rooms without host permission.
- Displacing human players to preserve a target bot population.
- Giving computer players hidden information or privileged game-engine access.
- Building the expert agent creator, agent marketplace, third-party sandbox or AI tournaments in the revamp phase.
- Creating a separate computer-player game engine or a temporary identity system that will be replaced by AI Arena.
