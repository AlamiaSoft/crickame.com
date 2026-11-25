# GamePad Platform Revamp

**Program status:** Planning and architecture discovery  
**Working branch:** `revamp/platform-foundation`  
**Preserved baseline:** `archive/pre-platform-revamp-2026-11-18`  
**Product domains:** `gamepad.win` and `play.gamepad.win`

## Mission

Rebuild GamePad as a multi-category gaming platform, not as a single game or a card-game-only product. The platform must support a shared/base GamePad engine, specialized category engines, and independently implemented games.

The platform is expected to host:

- Card games: `/card-games`, including Bhaabi Dhola, Rung-style games, and future variants.
- Kids games: `/kids`, with age-aware educational and developmental experiences.
- Puzzle games: `/puzzle`, including GridLock and future logic, word, number, and matching games.
- Future categories: trivia, strategy, sports, arcade, and other suitable experiences.

The public marketing/discovery site lives at `gamepad.win`. The unified installable player application lives at `play.gamepad.win`. Category routes are experiences within the same PWA, not separate applications by default.

## Repository strategy

The existing `main` branch is preserved unchanged as the historical product baseline. The following branches were created from the same baseline commit:

- `archive/pre-platform-revamp-2026-11-18`: preservation branch for the pre-revamp implementation.
- `revamp/platform-foundation`: clean working branch for the new platform program.

Do not merge experimental revamp work into `main` until the product, architecture, migration, and release gates are explicitly approved. Do not delete old game implementations or R&D artifacts; assess them for selective reuse after the baseline audit.

The root `DAG.md` describes the earlier CrickIQ-focused execution plan. This directory contains the authoritative DAG for the new platform revamp. Keep the old tracker as historical evidence; do not silently rewrite its completion claims.

## Architecture principles

1. **Platform first, not Bhaabi first.** The shared platform foundation and base engine are independent deliverables and precede category/game implementations.
2. **Layered engine model.** GamePad Base Engine → Category Engine → Game Implementation. Reuse contracts and services; do not force unrelated mechanics into one universal engine.
3. **Composition over deep inheritance.** Share lifecycle, contracts, state/event conventions, configuration, rendering adapters, testing, and platform services through composable interfaces and plugins.
4. **Server authority.** The server validates actions, resolves outcomes, computes scores, and issues rewards. Browser state is never authoritative.
5. **Authenticated identity.** Competitive play and persistent platform data are associated with an authenticated internal GamePad user ID. Google sign-in is the primary identity provider. Keep the internal ID independent of Google email/subject values.
6. **Game-configured capabilities.** Games declare supported player counts, seating rules, room visibility, modes, timers, difficulty, scoring, AI support, and communication capabilities. The room/platform layer enforces declared constraints.
7. **Distinct room and match lifecycles.** A room can exist before a match and may host multiple matches. A match is one authoritative game session.
8. **Auditability by design.** Match actions, state transitions, scores, and outcomes are recorded in structured append-only event streams with replay/snapshot support.
9. **Privacy and safety.** Communication content, voice media, child profiles, and reward records require separate access, retention, consent, moderation, and safety policies.
10. **Responsive immersive UX.** Gameplay is focused and adaptive across phones, tablets, and desktops, with fullscreen-like presentation where supported and graceful fallback where not.
11. **Offline where appropriate.** Static assets, educational content, and supported single-player games may work offline. Competitive multiplayer, account actions, and reward settlement require online validation.
12. **Evidence before production integration.** Approved architecture decisions establish direction; focused implementation spikes, exact-version/license checks, performance measurements, and operational validation remain required before production integration.

## Product and platform requirements captured so far

- Unified platform with public marketing site and a dedicated PWA.
- Google authentication as the default/required account path for competitive identity and persistent records; no anonymous competitive identities as the system of record.
- One internal GamePad player identity across all categories and games.
- Private and public rooms, unique room codes, shareable invitation links, join-by-code/link, capacity enforcement, ready states, reconnect, host controls, and room closure.
- Fixed and configurable player counts, declared per game. Rung-style four-seat games and Bhaabi-style variable seating must both be supported when the specific game rules permit it.
- Human and server-executed AI/computer participants in the same match, visibly distinguished.
- Contextual in-game communication: text chat, voice messages, live audio, reactions, player controls, mute/block/report, subject to privacy and moderation policy.
- Structured game logs, event timelines, match replay, dispute investigation, and server-verified final results.
- Shared scoring, progression, achievements, leaderboards, social sharing, WhatsApp invitation/community flows, and referral attribution.
- Non-gambling reward economy. No wagering or paid chance-based play. Purchased play credits must not silently become cash-equivalent or withdrawable value. Any cashable promotional/skill competition reward requires legal, payment-provider, tax, fraud, and eligibility review before release.
- Dedicated kids experience with age-appropriate content, parent/guardian controls, and separation from adult wallet/referral/reward systems.
- Game-specific configuration schemas and admin-controlled settings, rather than scattered hardcoded constants.
- A game development kit (GDK) and documented contracts so new games can be added with bounded, repeatable effort.

## Spec-Driven Development

Use [GitHub Spec Kit](https://github.com/github/spec-kit) as the feature specification workflow, initialized in this repository after the agent/tooling integration is selected.

- Establish one project constitution.
- Create one bounded feature specification per major capability or cohesive vertical slice.
- Use Specify → Clarify → Plan → Checklist → Tasks → Analyze → Implement → Converge for production features.
- Keep this program DAG as the cross-feature dependency and release-order map.
- Keep Spec Kit feature artifacts as the detailed source of truth for each feature's requirements, design, contracts, and implementation tasks.
- Never create one enormous spec/task file for the entire platform.
- Task granularity target: independently verifiable tasks of approximately 1–3 hours. If a task cannot be completed and reviewed in that window, split it further.

See:
- [DAG.md](./DAG.md)
- [Approved architecture decisions](./architecture-decisions.md)
- [Creator platform, remix templates, and AI Game Studio](../product/GAMEPAD-CREATOR-PLATFORM-AND-AI-GAME-STUDIO.md)
- [OSS foundation assessment](./oss-foundation-assessment.md)
- [R&D screenshot index](https://github.com/AlamiaSoft/card-games-ui-ux-features-research)
