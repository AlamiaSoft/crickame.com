# ADR-003: Anonymous-First Player Identity & Client Storage Model

## Status
**Accepted**

## Context
Requiring email registration, OAuth, or passwords before a visitor can play a 60-second daily trivia puzzle causes massive user drop-off (typically 70%+ in casual mobile web games). For CrickIQ to achieve viral spread via WhatsApp and social shares, the barrier to play must be zero.

## Decision
1. **Immediate Play via Cryptographic UUID**:
   - On the player's first arrival, the frontend generates a UUIDv4 client token (`crypto.randomUUID()`) and saves it in `localStorage` under `crickiq_player_id`.
   - All subsequent requests send `X-Player-ID: <uuid>`.
   - The backend upserts this ID into the `players` table upon first interaction.
2. **Local & Remote State Synchronization**:
   - `localStorage` stores the active puzzle ID, current attempts, and revealed hints for instant sub-millisecond local rendering.
   - The backend remains the source of truth for validated attempts and streaks.
3. **Future Account Linking**:
   - If a player later desires cross-device sync or verified social profiles, an optional account linking endpoint (`POST /api/players/claim`) associates their anonymous UUID history with their authentication identity.

## Consequences
- **Positive**: Zero onboarding friction; immediate first-click gameplay.
- **Trade-offs**: If a user clears their browser storage before linking an account, their anonymous streak and history on that device will be detached unless recovered via an exported backup code or challenge link history.
