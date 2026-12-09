# Lesson 02 — Signed Session Auth, Reward Nonces & Rate Limiting (`AUD-02`, `AUD-03`, `AUD-05`)

- **Date:** 2026-12-09
- **Resolved In:** Sprint 13 / `T1.2`–`T1.4` (`ADR-008`)
- **Root Causes:**
  1. Mutating routes trusted raw `X-Player-ID` headers without cryptographic session binding.
  2. Plaintext `ADMIN_KEY` strings lived in committed `wrangler.toml` / `wrangler.jsonc` files.
  3. `/api/wallet/reward-drop` lacked an issued challenge nonce, and write endpoints had no sliding-window throttle.
- **Invariants Enforced:**
  1. `workers/api/src/session-auth.ts` issues `gp1.` HMAC-SHA256 tokens (`gp_session` `HttpOnly` cookie + `X-Session-Token` header) and blocks unsigned/mismatched `X-Player-ID` writes (`401`).
  2. `GET /api/session` never mints a token or sets cookies when a request targets a Google-linked account without a valid Google session token.
  3. `/api/wallet/reward-drop` requires a signed, player-bound, single-use `gpn1.` nonce from `/api/wallet/reward-drop/start`.
  4. `workers/api/src/rate-limit.ts` throttles high-risk `POST` routes (`429` + `Retry-After`).
- **Verification Rule:** `workers/api/tests/security.test.ts` permanently validates config secret hygiene, anti-impersonation `401` rejections, single-use nonce replay rejection (`409`), and burst rate limits (`429`).
