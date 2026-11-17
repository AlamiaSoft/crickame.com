# Hono Worker API Route Patterns

This document details verified routing, validation, and error patterns for `workers/api/`.

## 1. Route Modularity
Domain endpoints should live in focused sub-routers or service modules under `workers/api/src/` (e.g. `wallet.ts`, `games.ts`, `social.ts`), mounted onto the main Hono application:

```typescript
// workers/api/src/wallet.ts
import { Hono } from 'hono';
import type { Env } from './index';

export const walletRouter = new Hono<{ Bindings: Env }>();

walletRouter.post('/authorize-play', async (c) => {
  const playerId = c.req.header('X-Player-ID') || '';
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) {
    return c.json({ error: 'A valid player identity is required.' }, 400);
  }
  // ...
});
```

Mounting in `workers/api/src/index.ts`:
```typescript
app.route('/api/wallet', walletRouter);
```

## 2. Player Authentication & Identification
1. Players on GAMEPAD.win are anonymous by default or identified via Google OAuth.
2. The edge routes trust the `X-Player-ID` header supplied by `session-store.js`.
3. Validation regex: `/^[a-zA-Z0-9_-]{8,80}$/`.
4. Always call `await ensurePlayer(playerId, db)` before performing relational joins against `players(id)`.

## 3. Standard JSON Error Responses
Consistently use standard HTTP status codes:
- `400 Bad Request`: Malformed payload, invalid characters, or missing headers.
- `402 Payment Required`: Insufficient credit balance to perform requested action.
- `404 Not Found`: Unknown game slug or session ID.
- `409 Conflict`: Revision mismatch or concurrency conflict (ask client to reload).
- `422 Unprocessable Entity`: Request format is valid, but violates game rules.
- `503 Service Unavailable`: D1 binding (`c.env.DB`) unavailable.
