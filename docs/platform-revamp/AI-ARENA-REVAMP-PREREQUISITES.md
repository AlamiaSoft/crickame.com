# AI Arena Implementation Gate — Revamp Prerequisites Checklist

**Purpose:** This is the mandatory go/no-go checklist for starting implementation of the AI Arena and Expert Agent Creator work.  
**Source branch:** `revamp/platform-foundation`  
**Planning branch:** `docs/gamepad-social-rooms-ai-arena`  
**Rule:** The planning/documentation branch may exist before the gate passes. The AI Arena implementation branch must NOT be created or started until every blocking item below is verified on the revamp branch and its staging deployment.

A feature being documented, a unit test passing, or a Durable Object spike existing does not count as production readiness. Each item requires implementation evidence, automated tests and staging proof.

## Gate 0 — Branch, product and architecture integrity

- [ ] The revamp branch is the agreed source of truth and is up to date with the intended base commit.
- [ ] Product direction documents are reconciled; archived cricket content and legacy product language do not leak into current GamePad UI.
- [ ] Current game registry is audited; active, draft, disabled and archived games are distinguished.
- [ ] GamePad base/category engine contracts are stable and versioned.
- [ ] Project feature DAG and implementation backlog identify all remaining room, communication and game-engine dependencies.
- [ ] No unresolved security-critical or data-integrity defect is accepted into the AI Arena foundation.
- [ ] Staging and production resources are isolated; all migrations and tests target the correct environment.
- [ ] Existing game UI direction is preserved, including horizontal default card-table layout and responsive behavior.
- [ ] Card rendering supports theme manifests and cosmetic deck selection without coupling deck artwork to rules or card-state logic; default theme fallback is defined.

## Gate 1 — Human identity, authorization and player continuity

- [ ] Canonical internal player ID is stable and is the primary key for seats, matches, rooms and records.
- [ ] Guest-to-account linking and cross-device recovery preserve player history without duplicate identities.
- [ ] Authentication/session tokens are validated on all room, invite, chat, voice and media endpoints.
- [ ] Multiplayer authorization policy is explicit for guest and signed-in players.
- [ ] Room membership, host role, seat ownership, spectator permissions and moderation permissions are server-enforced.
- [ ] Suspended/locked/deleted account states are enforced for room participation and communications.
- [ ] Duplicate sessions, replayed requests and unauthorized seat takeover are tested.
- [ ] Rate limits and abuse controls protect identity and room endpoints.

## Gate 2 — Game engine and authoritative multiplayer game vertical slice

- [ ] GameAdapter and category-engine contracts support authoritative server-side multiplayer execution.
- [ ] The first target game (Bhaabi Dhola) is registered with a stable manifest, ruleset version and capability declarations.
- [ ] Canonical Bhaabi rules are implemented and validated, including opening Ace of Spades, suit-following, Thoka, clearing and terminal condition.
- [ ] Server validates every action against the current state and acting seat.
- [ ] Client never supplies authoritative state, score, winner or private opponent data.
- [ ] Seat-specific state projection is enforced at every API/WebSocket/agent boundary.
- [ ] Hidden card information is never sent to other players or spectators.
- [ ] Match state transitions and event ordering are deterministic and tested.
- [ ] Match completion, ranking and result finalization are correct for 3–6 player supported configurations.
- [ ] Game ruleset identity/version and resolved configuration are pinned to each match and replay; server rejects mid-match rule changes.
- [ ] Official standard/regional presets supported by the first game are represented through a validated, versioned ruleset contract rather than divergent untracked client logic.
- [ ] Variant schema exposes only explicitly supported rule parameters and validates cross-setting invariants; arbitrary user-supplied executable rules are not accepted.
- [ ] AI/game adapter contracts can identify the active ruleset version so future agents, benchmarks and tournaments can be ruleset-aware.
- [ ] Rung/Court Piece is not represented as multiplayer-ready until its rules, adapter, partnerships and seating are implemented and tested. It is not a blocker for the first Bhaabi AI vertical slice.

## Gate 3 — Social room lifecycle and friend invitations (critical)

- [ ] Production room creation is backed by Cloudflare Durable Objects, not process-local/in-memory RoomService maps.
- [ ] Room lifecycle is separate from match lifecycle; one room can host multiple sequential matches.
- [ ] Public, private and invite-only access policies are implemented and tested.
- [ ] Room codes are collision-resistant, short, expiring/revocable and not sufficient to bypass authorization.
- [ ] Shareable deep links resolve to the correct game/room on mobile and desktop.
- [ ] WhatsApp share, native share and QR invitation flows work.
- [ ] Host can configure seats, invite friends, reserve seats and revoke invitations.
- [ ] Friends can join from separate devices and remote networks.
- [ ] Lobby presence, occupancy, readiness, host controls and room changes are broadcast in real time.
- [ ] Vacant seats remain available for invited humans; AI fill is opt-in and never displaces a human.
- [ ] Full-room behavior, waitlist/spectator policy and late join rules are explicit.
- [ ] Host can start only when game-specific minimum seats and readiness rules are met.
- [ ] Host can remove a disruptive participant, close the room and manage rematches.
- [ ] Room expiry, idle cleanup and room recovery are implemented with Durable Object alarms/storage.
- [ ] Multi-match room rematch works without losing room membership or corrupting match history.

## Gate 4 — Durable real-time synchronization, disconnect and recovery

- [ ] Durable Object owns active room coordination and authoritative command dispatch.
- [ ] WebSocket client integration is complete for the Bhaabi frontend; no local-only simulation is mistaken for multiplayer.
- [ ] WebSocket authentication and per-message authorization are enforced.
- [ ] Ordered event envelopes and sequence numbers support reconnect/resynchronization.
- [ ] Durable Object storage persists sufficient room/match state for hibernation and restart recovery.
- [ ] Alarms replace process-local setTimeout for production turn/grace/expiry scheduling.
- [ ] Reconnect restores the same human seat and exact authorized view.
- [ ] Disconnect grace period and AI proxy policy are explicit, tested and reversible.
- [ ] AI proxy actions are attributed to the proxy while preserving original human seat ownership and audit history.
- [ ] Reconnected human regains control under a documented turn-boundary rule.
- [ ] Duplicate, delayed, out-of-order and replayed commands are rejected safely.
- [ ] Load, reconnect-storm, hibernation and failure-recovery tests pass.

## Gate 5 — Social communication: voice, chat and reactions

- [ ] Text/quick chat is available in room context with authorization, moderation and rate limits.
- [ ] Mute, block, report, remove and room-close controls work end to end.
- [ ] Emoji/sticker reactions are real-time room events, ephemeral, ordered and rate-limited.
- [ ] Reactions cannot mutate game state, reveal hidden information or flood the room.
- [ ] Existing asynchronous voice-note flow is implemented if retained in product scope, with R2 access control and retention.
- [ ] **Live voice is implemented, not confused with voice notes.**
- [ ] GP-ADR-011 is superseded by an approved live-voice ADR selecting a managed SFU/WebRTC or self-hosted approach.
- [ ] Live voice works across supported mobile/desktop browsers and remote networks.
- [ ] Mute/unmute, device selection, voice join/leave, connection status and reconnect/fallback are tested.
- [ ] Live voice media is not transported as game-state WebSocket payloads.
- [ ] Recording is off by default; consent, moderation/reporting and retention policy are documented.
- [ ] Voice provider cost, bandwidth, TURN relay and regional latency are measured.

## Gate 6 — Game Moments / selfie reactions and user-generated media

- [ ] Game Moment capture is optional and explicitly user-initiated.
- [ ] Camera permission is requested only after user action; no automatic capture or background camera use.
- [ ] User previews and confirms every photo before sharing.
- [ ] Moments are associated with allowed match milestones without inferring emotion or analyzing faces.
- [ ] Authenticated upload to R2 uses scoped, expiring upload permissions.
- [ ] D1 metadata enforces uploader, room membership, visibility and deletion state.
- [ ] MIME type, size, dimensions and upload rate are validated.
- [ ] Retention/expiry, deletion and backup behavior are documented and tested.
- [ ] Room members cannot access photos after access is revoked or the media expires.
- [ ] Report/moderation workflow exists for user-generated images.
- [ ] Kids profiles are excluded by default; any later kids rollout has guardian/privacy/safety review.

## Gate 7 — Match persistence, replay and auditability

- [ ] Match event log is append-only, ordered and tamper-evident.
- [ ] Snapshots and replay can reconstruct match progression.
- [ ] Terminal result, participant list, final standings and duration persist in D1.
- [ ] Room and match history remain distinct.
- [ ] Replays redact opponents' hidden information according to the viewer's permissions.
- [ ] Room/communication moderation events are auditable without retaining unnecessary personal content.
- [ ] Match result finalization is idempotent and safe under retries.
- [ ] Data retention, deletion and export policies are documented.

## Gate 8 — Persistent computer-player population (mandatory before AI Arena)

- [ ] Stable participant identity supports both human and computer players without fabricating human accounts; existing human IDs/history are preserved.
- [ ] Persistent Computer Player Registry exists with stable IDs, fictional gamer profiles, curated avatars, game/ruleset compatibility, skill/style metadata and lifecycle controls.
- [ ] Computer-player identity is separate from controller/agent implementation and from temporary AI proxy control of a disconnected human seat.
- [ ] Participant, seat, match and event contracts record participant type, seat owner, action issuer and controller attribution explicitly.
- [ ] A versioned seat-scoped observation/action contract is shared by baseline heuristic controllers and future AI Arena agents; no raw unrestricted game state crosses the boundary.
- [ ] A controller-assignment layer can change the strategy/runtime behind a computer player without changing its player ID, profile or history.
- [ ] Population Orchestrator applies game/ruleset compatibility, skill matching, cooldown/repetition, concurrency caps, availability and cost budgets.
- [ ] Quick Play/practice and the agreed public matchmaking path can offer suitable computer opponents so a new user can start without inviting friends.
- [ ] Computer seats in rooms obey host/queue policy; bots never displace humans or enter private friend rooms without permission.
- [ ] Computer-player presence is not misrepresented as human online presence; no fake human chat, reviews, testimonials or social proof.
- [ ] Human-only, computer-only and mixed matches are classified explicitly; rating and competition eligibility policies are documented.
- [ ] Baseline controllers use the same authoritative engine, legal-action validation, hidden-information boundary and durable turn scheduling as future agents.
- [ ] Match records pin controller/version, game engine and ruleset metadata; participant identity and history survive restarts and controller upgrades.
- [ ] Operational controls include per-game/global kill switches, rollout controls, concurrency limits, telemetry and cost/latency budgets.
- [ ] End-to-end staging proves new-user-to-computer-opponent flow, identity continuity, human priority, privacy, recovery and load/cost limits.
- [ ] Product owner signs off computer-player population as part of revamp exit criteria.

## Gate 9 — Bot foundation cleanup (needed before agent generalization)

- [ ] Existing bot code is covered by stable tests and no longer assumes raw unrestricted game state.
- [ ] Bot identity is separate from human seat ownership and temporary proxy status.
- [ ] Remove intrusive `🤖 ... (Bot)` nickname mutation; represent proxy/AI status as metadata.
- [ ] Production turn scheduling uses Durable Object alarms, not in-memory timers.
- [ ] Legal action validation is shared by humans and AI.
- [ ] Bot timeouts, failures, illegal actions and provider outages have safe fallback behavior.
- [ ] Existing heuristic agents remain usable through the future versioned agent adapter.
- [ ] AI does not enter friend rooms unless the host enables an AI seat or a declared disconnect proxy rule applies.

## Gate 10 — Quality, operations and staging proof

- [ ] Monorepo typecheck passes.
- [ ] All existing unit/integration tests pass with no unexplained skips.
- [ ] New room lifecycle, invitation, authorization, communication, media and multiplayer tests pass.
- [ ] Playwright E2E covers host creation, remote friend join, match start, gameplay, disconnect/reconnect, rematch and room close.
- [ ] Cross-browser/device checks include iOS Safari and Android Chrome.
- [ ] Voice and Game Moments are tested on real devices/networks, not only mocked unit tests.
- [ ] Security tests cover private room access, hidden-state leakage, XSS/chat abuse, media access and command replay.
- [ ] Performance tests cover concurrent rooms, WebSocket fanout, voice capacity and Durable Object limits.
- [ ] Observability includes room lifecycle, join failures, reconnects, command latency, voice failures, media errors and cost.
- [ ] Staging uses isolated D1/R2/DO/provider credentials; no production resources are mutated.
- [ ] Staging walkthrough is completed with multiple real human devices and recorded evidence.
- [ ] Rollback, migration recovery, backup and incident procedures are documented.
- [ ] Product owner signs off the social multiplayer vertical slice.

## Gate 11 — AI Arena prerequisites

These are the final revamp outputs required before starting AI Arena implementation:

- [ ] GameAdapter/engine versions are stable and can be pinned per match.
- [ ] Seat-scoped observation projection is reusable and tested for all private-information games.
- [ ] Legal action enumeration/validation is available to agent adapters.
- [ ] Match event history is queryable and safe for agent context construction.
- [ ] Match finalizer can persist participant type and immutable version metadata.
- [ ] A stable player identity can represent an AI participant without impersonating a human.
- [ ] Durable room/match runtime can schedule autonomous turns and recover after hibernation.
- [ ] Cost/latency telemetry can be associated with a match and participant.
- [ ] Agent failures do not stall human matches.
- [ ] The first game has baseline heuristic agents and benchmark fixtures.
- [ ] No private information crosses the agent observation boundary.
- [ ] Product, security and operations approve the transition to AI Arena implementation.

## Go/no-go rule

**GO** only when every checkbox in Gates 0–11 is checked with a linked implementation/test/staging artifact and the product owner signs off.

**NO-GO** if live friend rooms, remote gameplay, durable recovery, communication safety or seat-scoped secrecy are incomplete. Do not start agent marketplace, expert training or AI tournaments to compensate for an unfinished multiplayer foundation.

The AI Arena documentation branch is a planning artifact. It does not waive or satisfy any prerequisite.
