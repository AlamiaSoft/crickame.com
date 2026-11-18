# GamePad Social Multiplayer Rooms — Product & Technical Specification

**Status:** Proposed target specification; implementation is a blocking prerequisite for the AI Arena implementation branch.  
**Baseline:** `specs/004-realtime-rooms-and-communication/spec.md`, GP-ADR-003, GP-ADR-010 and GP-ADR-011.  
**First game:** Bhaabi Dhola.

## 1. Purpose and scope

Finish the original room vision: real people invite friends and play together from remote locations. A room is not a bot-fill wrapper or a temporary match container. It is a persistent social lobby that may host sequential matches.

The existing revamp already contains room contracts, a Durable Object spike, invitation concepts, reactions/chat contracts and a voice-note design. These are foundations, not proof that the complete social room experience is shipped.

## 2. Primary user journeys

### 2.1 Host creates and invites
- Create a public, private or invite-only room for a game.
- Configure seats within the game's manifest constraints.
- Choose whether vacant seats may be filled by AI; default is disabled for private friend rooms unless the host opts in.
- Generate a collision-resistant short room code, deep link and QR code.
- Share through native share sheet and WhatsApp.
- Host can revoke/rotate an invite, remove a participant, close the room and control start/rematch.
- Room link must resolve to the correct game and room without losing guest/account identity.

### 2.2 Friend joins
- Join from a deep link or room code on another device/network.
- Authenticate or use the allowed guest-to-account path according to multiplayer policy.
- See the room's game, host, seats, participants, readiness and communication controls before taking a seat.
- Support waiting-list/spectator entry when all player seats are occupied, if the game allows spectators.
- Prevent duplicate seat claims and unauthorized access to private rooms.

### 2.3 Play and rematch
- Room lifecycle and match lifecycle are distinct.
- A room can host multiple sequential matches.
- Game state and turn actions are authoritative on the server.
- All clients receive ordered, validated state/event updates.
- Players can leave, reconnect and resume without corrupting match state.
- Host can start only when the game's minimum seats and readiness requirements are satisfied.
- Rematch voting/host start creates a new match ID while preserving room membership and room history.

### 2.4 Talk and react
- Live voice is an opt-in room capability with mute/unmute, device selection, connection status and leave-voice control.
- Voice must be transported by a dedicated WebRTC/SFU or managed real-time media service selected through an ADR. Do not relay audio frames through the game-state Durable Object WebSocket.
- Durable Object/WebSocket remains the authority for room presence, game events, chat metadata, reactions and signaling coordination as appropriate.
- Text chat and preset quick chat must be rate-limited and moderated.
- Emoji/sticker reactions are lightweight, ephemeral events broadcast to room members; they must not block gameplay or alter game state.
- Provide mute, block, report and host moderation controls.
- Public room discovery must not expose private room content or voice.

### 2.5 Game Moments — optional expression selfies
- At approved milestones (match won/lost, player eliminated, comeback, rematch celebration), show an optional action to capture a selfie.
- User explicitly opens camera, grants permission, takes the photo, previews it and confirms sharing.
- No automatic camera activation, background capture, face analysis, expression inference or automatic publishing.
- Photo upload uses authenticated, scoped upload to R2; metadata and access control live in D1.
- Room members can view the photo while authorized; the uploader can delete it and report controls remain available.
- Define file size, format, moderation, retention, expiry and deletion policy before production.
- Default retention should be short and configurable; do not assume indefinite storage.
- Kids profiles must not inherit this feature by default. Guardian consent and child-safety review are required before any kids rollout.

## 3. Participant model

Participant types:
- Human seated player.
- Human spectator (only where supported).
- Built-in AI agent.
- Temporary AI proxy acting for a disconnected human under an explicit policy.

A proxy is not a new human identity and does not erase the original seat owner. Preserve the human player ID, proxy state, start/end timestamps and actions in the audit trail. Reconnecting human regains control according to the defined grace/turn-boundary policy.

AI seats are opt-in in the room configuration. A vacant seat must remain open for a friend until the host chooses to fill it or the room's explicit auto-fill policy applies. AI never takes a seat reserved for an invited/joining human.

Avoid adding BOT labels to every gameplay element. AI identity must nevertheless be discoverable in room details, participant information and match records so humans are not deceived.

## 4. Room lifecycle and state

Required lifecycle:
`LOBBY -> STARTING -> IN_MATCH -> MATCH_ENDED -> LOBBY` for rematch, or `CLOSED`.

Room state must include:
- Room ID, game ID/version, host player ID and privacy/access policy.
- Seat map and reservation state.
- Human participant IDs, display profiles and connection state.
- AI agent identity/version where applicable.
- Invite lifecycle and expiry.
- Current match ID and room match history.
- Voice capability/session metadata, not raw voice media.
- Chat/reaction event cursors and moderation state.
- Created/updated/last-activity timestamps and expiry policy.

Durable Object storage and alarms must support hibernation, restart recovery, turn deadlines, disconnect grace periods and room expiry. Do not rely on in-memory maps or process-local timers for production room truth.

## 5. Realtime contracts

Define typed, versioned event envelopes for at least:
- ROOM_CREATED, ROOM_UPDATED, ROOM_CLOSED
- INVITE_CREATED, INVITE_REVOKED, PLAYER_JOINED, PLAYER_LEFT
- SEAT_RESERVED, SEAT_RELEASED, PLAYER_READY
- MATCH_STARTING, MATCH_STARTED, MATCH_ENDED, REMATCH_REQUESTED
- PLAYER_CONNECTED, PLAYER_DISCONNECTED, PLAYER_RECONNECTED
- PROXY_ASSIGNED, PROXY_RELEASED
- CHAT_MESSAGE_CREATED, REACTION_SENT
- VOICE_SESSION_JOINED, VOICE_SESSION_LEFT, VOICE_SIGNAL (if signaling is routed through the room)
- GAME_MOMENT_CREATED, GAME_MOMENT_DELETED, CONTENT_REPORTED

All client-originated commands are untrusted intents. Validate authorization, seat membership, room phase, rate limits and payload schema on the server. Sequence events and support reconnect replay/resynchronization.

## 6. Voice architecture decision required

Existing GP-ADR-011 defers live voice, while GP-ADR-010 only approves asynchronous MediaRecorder voice notes stored in R2. Those are different features.

Before implementation:
- Define target room sizes, concurrent voice participants, expected latency and supported browsers/devices.
- Compare managed SFU/WebRTC providers and self-hosted options.
- Evaluate Pakistan/South Asia and global regional latency, availability, TURN relay cost, bandwidth pricing and operational support.
- Define encryption, recording (default off), consent, abuse reporting, moderation, mute/block and retention policies.
- Decide whether the provider handles media only while GamePad retains room membership/authorization.
- Record the selection and fallback behavior in a new ADR.

Do not describe asynchronous voice notes as live voice chat.

## 7. Security, privacy and abuse controls

- Private room access requires a valid invite/access token and server-side authorization.
- Invite tokens must be scoped, expiring, revocable and non-guessable.
- Rate-limit room creation, joining, invitations, chat, reactions, voice joins and uploads.
- Prevent impersonation and unauthorized seat takeover.
- Validate all media MIME types, size and ownership; use scoped upload/download URLs.
- Provide report, mute, block, remove and room-close actions.
- Define retention/deletion for messages, voice notes and photos.
- Do not record live voice by default.
- Protect private card/game state from spectators and other players.
- Maintain audit logs for moderation and participant proxy transitions.
- Keep children out of adult voice/chat/social discovery and monetary systems by default.

## 8. UI requirements

- Mobile-first responsive lobby and table.
- Default horizontal table layout for card games; adapt to viewport without hiding hands, seats or turn state.
- Clear host controls, invite/share actions, seat occupancy and ready states.
- Voice controls must remain accessible during gameplay.
- Emoji reactions should be quick, non-blocking and visually restrained.
- Game Moments are optional post-event actions, not mandatory interruption of the match.
- Support reconnect/loading/error/permission-denied states.
- Do not put BOT text or a robot badge on every gameplay UI element; preserve transparent AI identity in player details and match metadata.

## 9. Acceptance criteria

The room feature is complete only when all are demonstrated on staging:

1. A host creates a private room for a supported game.
2. At least three remote friends can join from separate browsers/devices using a link or code.
3. Invite revocation, access control, full-room handling and duplicate-join protection work.
4. The host can start only when the configured seating/readiness rules are met.
5. All human clients see the same authoritative match progression and legal turn state.
6. Disconnect/reconnect preserves the seat and restores the correct state.
7. Room survives Durable Object hibernation/restart and restores from persisted state.
8. Match ends, result is persisted, and the same room can host a rematch.
9. Voice works across supported browsers/devices with mute/unmute and failure fallback.
10. Reactions are delivered in order, rate-limited and cannot mutate game state.
11. Chat has moderation, mute, block and report flows.
12. A user can explicitly capture, preview, share and delete a Game Moment; unauthorized users cannot access it.
13. Room, match, voice and media costs/limits are observable.
14. Automated unit, integration, browser E2E, security and staging tests pass.

## 10. Relationship to existing specification

This document extends rather than silently replaces `specs/004-realtime-rooms-and-communication/spec.md`.

The existing specification already defines room/match separation, room codes, WhatsApp invites, seating, reconnect, quick chat, emoji reactions, asynchronous voice notes and event persistence. It explicitly defers continuous live voice through GP-ADR-011. This document makes the friend-first product journey explicit and adds the missing live voice decision and Game Moments selfie requirements.
