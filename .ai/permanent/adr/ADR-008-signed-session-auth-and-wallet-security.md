# ADR-008: HMAC-SHA256 Signed Session Authentication & Wallet Security

- **Status:** Accepted (Sprint 13 / `T1.3` — `AUD-02`)
- **Date:** 2026-12-09
- **Supersedes (for write mutations):** Unauthenticated raw `X-Player-ID` header trust model

## Context
Previously, mutating endpoints (`/api/wallet/*`, `/api/scores/record`, `/api/games/:slug/reviews`, `PATCH /api/players/:id`) accepted an unsigned client-supplied `X-Player-ID` header as proof of identity. Anyone knowing another player's `playerId` (for instance from public leaderboard APIs or URL parameters) could impersonate them, spend Coins, buy/equip Shop items, overwrite reviews, or submit forged scores.

## Decision
1. **HMAC-SHA256 Signed Token Format (`gp1.<payload_b64u>.<sig_b64u>`):**
   - Payload claims: `{ sub: playerId, auth: 'google' | 'guest', iat: number, exp: number }` (30-day default TTL).
   - Signed with Web Crypto HMAC-SHA256 using `env.SESSION_SECRET || env.ADMIN_KEY || env.ADMIN_TOKEN` (production **fails closed** if unset; local dev/test uses a dev-only fallback).
2. **Dual Credential Transport (Cookie + Header):**
   - **Cookie (`gp_session`):** Set on `/api/session` (guest bootstrap) and `/api/auth/google` (Google-authenticated session) with `HttpOnly; SameSite=Lax; Path=/` (plus `Secure; Domain=.gamepad.win` when `ENVIRONMENT === 'production'`).
   - **Header (`X-Session-Token`):** Supported alongside cookies so cross-origin subdomains (`cards.gamepad.win`), PWAs, and API tests authenticate deterministically without relying on third-party cookie rules.
3. **Privilege & Anti-Impersonation Invariant:**
   - `GET /api/session` may mint an `auth: 'guest'` token **only** when `playerId` is not linked to a Google account (`!isGoogleAuthenticated`). For Google-linked accounts without a valid Google session token, `GET /api/session` must never mint a token, never set `gp_session`, must scrub `email`, and must signal `sessionAuthRequired: true`.
   - **Only** `POST /api/auth/google` (following `verifyGoogleToken`) may mint an `auth: 'google'` token.
   - `resolveVerifiedPlayer` rejects requests where `session.auth !== 'google'` on a Google-linked account, or where `X-Player-ID` mismatches `session.playerId`.
4. **Wallet & Review Mutation Enforcement:**
   - All wallet mutations (`/spend`, `/purchase-pass`, `/equip`, `/claim-milestone`, `/reward-drop`, `/reward-drop/start`) require `resolveVerifiedPlayer`.
   - `POST /api/games/:slug/reviews` and persistent `POST /api/scores/record` require `auth === 'google'`; unsigned/guest attempts targeting a Google-linked `playerId` return `401`.
   - `POST /api/wallet/grant` is restricted exclusively to admin authentication (`isAdminAuthorized`).

## Consequences
- Zero-registration friction is preserved for genuine first-time guests (`GET /api/session` issues a signed `guest` session automatically).
- Google-linked accounts and their Coin wallets are protected against `X-Player-ID` spoofing across subdomains and DevTools tampering.
