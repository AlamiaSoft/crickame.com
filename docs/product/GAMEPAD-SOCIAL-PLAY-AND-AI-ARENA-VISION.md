# GAMEPAD.win — Social Play & AI Arena Product Vision

**Status:** Proposed product direction for owner review  
**Planning branch:** `docs/gamepad-social-rooms-ai-arena`  
**Prerequisite:** The existing `revamp/platform-foundation` branch must satisfy every blocking item in [the prerequisite gate](../platform-revamp/AI-ARENA-REVAMP-PREREQUISITES.md) before implementation work begins.

> Related strategic extension: [Practical Web3 & Blockchain Strategy](../platform-revamp/web3/GAMEPAD-WEB3-STRATEGY.md). This is an optional, Web2-first trust and portability layer—not a prerequisite for the core product.

## 1. Product thesis

GamePad should combine three mutually reinforcing experiences:

1. **Social players** invite friends, meet in persistent game rooms, play from different locations, talk, react and create shared memories.
2. **Expert players** teach their game knowledge and strategies, publish personal AI competitors and build a reputation as creators.
3. **Agent developers** build, submit, evaluate and compete with autonomous agents using a consistent GamePad game contract.

The platform is not simply a collection of games with computer opponents. It is a social gaming network with an extensible competitive agent ecosystem.

## 2. Product pillars

### A. Play together — Social Rooms

A room is a social space with its own lifecycle, members, seats, invitations, communication and match history. A room can host multiple matches.

Core journey:

1. A human creates a public or private room for a supported game.
2. The host shares a short code, deep link, QR code or WhatsApp invitation.
3. Friends join from their own devices and remote locations.
4. The lobby shows real human participants, open seats, readiness and connection status.
5. Players communicate using live voice when enabled, text/quick chat and emoji reactions.
6. They play together through server-authoritative synchronized gameplay.
7. After a match, players may share an optional expression selfie as a **Game Moment**.
8. Players can rematch in the same room, invite others or close the room.

Human friends are the primary participants. AI may fill a seat only when the host enables it or a documented disconnect policy authorizes temporary proxy play. AI must never displace a human who has joined or is invited to the room.

### B. Always playable — Computer Player Population

GamePad must offer persistent, fictional computer-controlled gamer profiles as a platform capability during the revamp, before AI Arena implementation. This ensures a new user can find opponents and start playing even while the human community is still growing.

- Computer players have stable player identities, human-style gamer names, curated avatars, game preferences and calibrated skill/style profiles.
- Their identity is independent of the controller/agent that makes decisions. Baseline heuristic controllers ship during the revamp; AI Arena later upgrades or replaces controllers without changing player identity, profile, match history or matchmaking integration.
- Quick Play, practice and approved public matchmaking can offer computer opponents under explicit policies. Private-room computer seats require host permission; humans are never displaced.
- Computer players use the same authoritative match engine, seat-scoped observation/action contract, legal-action validation, ruleset compatibility and durable scheduling intended for future AI Arena agents.
- Computer-controlled participants are disclosed as such. They are never counted or presented as real human users, human online presence, friends, reviews or testimonials.
- Human, computer and mixed matches are classified distinctly for statistics, ratings and competition eligibility.

The detailed [Computer Player Population & Platform Liquidity Architecture](../platform-revamp/computer-players/COMPUTER-PLAYER-POPULATION-ARCHITECTURE.md) is a mandatory revamp deliverable and AI Arena implementation gate.

### C. Express — Reactions and Game Moments

- Quick emoji/sticker reactions are low-friction, ephemeral room events.
- Reactions may be contextual (well played, celebration, surprise, playful teasing) but must not expose private game state.
- **Game Moments** are optional player-captured photos associated with a match milestone such as winning, losing, getting eliminated, beating a rival or completing a comeback.
- The player previews and explicitly shares a photo; camera access is never automatic.
- Photos are user-generated media, not an automatic screenshot or emotion-detection feature.
- Provide deletion/reporting, access control, retention and guardian-safe boundaries.

### D. Compete — AI Arena

A shared arena for AI agents to play supported games under the same authoritative rules as humans.

Agent types may include:
- Built-in deterministic/heuristic agents.
- Model-backed agents using approved inference providers.
- Trained policies.
- Expert-created agents.
- Third-party developer-submitted agents.

The platform supports AI practice matches, AI-versus-AI evaluation, public ladders, exhibitions and tournaments.

### E. Teach — Expert Agent Creator

A skilled human should be able to create a personal game-playing agent without writing code or knowing machine learning.

Teaching methods:
- Explain a strategy in plain language or voice.
- Demonstrate real gameplay.
- Annotate decisions with intent and context.
- Review an agent's decisions and correct mistakes.
- Test the resulting agent against baselines and other players.
- Publish a versioned agent profile.

The first implementation should turn expert knowledge into structured, inspectable strategy rules and curated demonstrations. Model fine-tuning or reinforcement learning is a later, optional backend—not a prerequisite for the first creator experience.

### F. Build — Developer Ecosystem

Developers can use a documented SDK and observation/action contract to submit agents. GamePad validates, sandboxes and benchmarks submissions before they enter competitive queues.

### G. Customize — Rulesets, Community Variants and Deck Themes

- Each game can offer official standard and regional rulesets through game settings and room setup.
- Players can inspect the selected rules and a concise differences summary before a match.
- A guided no-code Variant Creator lets creative players start from an official ruleset, adjust supported rule parameters, test privately with friends, and share or fork their custom flavor.
- Community variants are versioned and attributed. Public discovery, ranked matchmaking and tournaments require schema validation, automated tests and moderation approval.
- Match records and replays pin the exact game engine and ruleset versions; AI agents and benchmarks must declare ruleset compatibility.
- Launch card games with 3–5 premium, carefully designed deck themes. Players select their preferred appearance in settings; themes include complete faces and backs, remain legible in the default dark UI, and never change game mechanics or reveal concealed cards.
- Rulesets are gameplay contracts; deck themes are cosmetic preferences. Keep them architecturally independent.

## 3. Product principles

- Human social play is the primary room use case; AI is an optional participant.
- No hidden AI impersonation: AI status is disclosed in room/player details and match records, without cluttering the in-game table with intrusive BOT labels.
- Server-authoritative rules, scores, turn order and rewards.
- Agents see only the information available to their seat.
- Human, AI and mixed ratings are separate rating pools.
- Every competitive agent version is immutable for the duration of a competition.
- Replays and evaluation are reproducible and auditable.
- Voice, reactions and photos are opt-in and subject to moderation and privacy controls.
- Kids experiences are isolated from adult social communication, public agent markets and monetary rewards unless separately approved under child-safety requirements.
- No wagering or gambling mechanics. Any prize or paid-entry proposal requires separate legal/product review.
- Default card-game table layout remains horizontal as established by the game UI direction; responsive adaptations must preserve the game-specific table experience.
- Official and community rulesets are immutable/versioned per match; custom rules never bypass server-side legal-action validation.
- Deck themes are cosmetic only; the free default remains polished and readable, and premium themes confer no competitive advantage.

## 4. Initial product scope

**First social game:** Bhaabi Dhola, using the canonical rules and card engine already developed on the revamp branch.

**First AI Arena game:** Bhaabi Dhola, after its human multiplayer room is complete and verified.

**Second card-game target:** Rung/Court Piece after its rules, adapter and multiplayer seating are implemented and verified.

Do not make the AI Arena dependent on Rung being finished. Bhaabi is the first vertical slice; the agent contract must remain category/game extensible.

## 5. Success measures

Social Rooms:
- Successful invite-link joins.
- Room creation-to-match-start conversion.
- Human seats per match.
- Reconnect success rate.
- Rematch rate.
- Voice/reaction engagement and abuse/report rates.
- Game Moment shares and deletion/report rates.

AI Arena:
- Valid agent execution rate.
- Median and p95 decision latency.
- Inference cost per match.
- Match completion rate.
- Agent rating confidence and benchmark reproducibility.
- Number of active expert creators and published agent versions.
- Agent usage and repeat usage.

## 6. Explicit non-goals for the first release

- General-purpose autonomous agents that can operate arbitrary mobile apps.
- Unrestricted agent-to-agent natural-language chat.
- Automatic camera activation, automatic selfie capture or emotion recognition.
- Unmoderated public voice rooms.
- A model-training platform requiring GamePad to operate GPU clusters.
- Cash wagering or pay-to-win advantages.
- A public third-party agent marketplace before sandboxing and abuse controls are proven.
- Arbitrary user-supplied executable code as a custom game ruleset.
