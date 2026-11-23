# Cloudflare Deployment Guide — Getaway

This document describes how to deploy **Getaway** to **Cloudflare Pages** with a custom domain (for example, `getaway.gamepad.win`), along with backend hosting options for real-time online multiplayer.

---

## 1. Architecture Overview

Getaway consists of two layers:

1. **Static Frontend (React + Vite PWA)** — built into `dist/`
   - Runs **Solo vs AI**, coin economy & win streaks (`localStorage`), audio synthesis, and offline PWA support completely in the browser with **no server required**.
   - Client API/WebSocket origin is resolved in `src/multiplayer/serverUrl.ts`:
     - When `VITE_SERVER_URL` is **unset/empty**, the app uses **same-origin** (`window.location.origin` for `/api/*` and `ws(s)://<host>/ws`).
     - When `VITE_SERVER_URL` is set (e.g., `https://api.getaway.gamepad.win`), all REST calls and WebSocket connections route to that host (`https://` → `wss://`).
2. **Multiplayer Backend (REST + WebSockets)** — currently `server.ts` + `src/server/roomManager.ts`
   - Powers live online presence, balance-gated public Auto-Matchmaking invites, Private Rooms, Guest Spectating, and server-authoritative card play.
   - Exposes:
     - `GET /api/health`
     - `GET /api/public-matches`
     - `GET /api/rooms/:code`
     - `POST /api/rooms`
     - `WS /ws`

---

## 2. Frontend Deployment on Cloudflare Pages (`getaway.gamepad.win`)

1. Connect your Git repository in the **Cloudflare Dashboard → Workers & Pages → Create → Pages**.
2. Configure the build settings:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Add Environment Variables (Production & Preview as needed):
   - `VITE_SERVER_URL`:
     - Leave **empty** if you route `/api/*` and `/ws` to a Worker on the same domain (`getaway.gamepad.win`).
     - Set to your dedicated backend origin (e.g., `https://api.getaway.gamepad.win`) if hosting the backend on a separate subdomain or Node host.
4. Attach your custom domain under **Custom domains → Set up a custom domain** (e.g., `getaway.gamepad.win`). Cloudflare automatically provisions TLS/HTTPS.
5. **SPA Routing:** Cloudflare Pages serves `index.html` automatically for unknown routes when no `404.html` exists, so invite links (`https://getaway.gamepad.win/?room=ABCD`) and dev tools (`?dev=1`) work out of the box.

> **Solo-Only Mode:** Deploying only Cloudflare Pages with no backend works immediately for Solo vs AI at **$0/month**.

---

## 3. Multiplayer Backend Options

### Option A: 100% Cloudflare (Workers + Durable Objects) — Recommended

Cloudflare Pages cannot run Node's Express + `ws` server, and stateless Workers cannot share in-memory rooms across players. **Cloudflare Durable Objects (SQLite-backed)** solve this by providing stateful, single-threaded WebSocket rooms and matchmaking on Cloudflare's edge.

#### Required Adapter Work (When Ready to Deploy on Workers)
The core game engine (`src/engine/*`) and multiplayer protocol types (`src/multiplayer/types.ts`) are pure TypeScript and run in Cloudflare Workers without changes. To run the backend natively on Cloudflare Workers:

1. **Create a Worker entrypoint** (e.g., `worker/index.ts`) that:
   - Handles CORS preflight and `/api/*` + `/ws` requests using the Web Standard `Request` / `Response` API.
   - Routes lobby presence & public match listing to a singleton **`LobbyDO`** Durable Object (or routes both lobby & rooms through a single coordinator DO initially while traffic is small, then shards per-room into **`RoomDO`** instances keyed by room code).
2. **Use Cloudflare's WebSocket Hibernation API** inside the Durable Object:
   - Accept sockets with `this.ctx.acceptWebSocket(server)` and attach metadata (`clientId`, `roomCode`, `role`, `coins`) via `ws.serializeAttachment(...)`.
   - Implement `webSocketMessage(ws, message)` and `webSocketClose(ws)` instead of holding long-lived JS event listeners.
   - Replace `setTimeout` turn timers / trick pauses with Durable Object **Alarms** (`this.ctx.storage.setAlarm(...)` + `alarm()`), persisting active room state to `this.ctx.storage` so rooms survive hibernation cleanly.
3. **Add `wrangler.toml`** with SQLite-backed Durable Object migrations:
   ```toml
   name = "getaway-server"
   main = "worker/index.ts"
   compatibility_date = "2026-01-01"
   compatibility_flags = ["nodejs_compat"]

   [durable_objects]
   bindings = [
     { name = "GETAWAY_HUB", class_name = "GetawayHubDO" }
   ]

   [[migrations]]
   tag = "v1"
   new_sqlite_classes = ["GetawayHubDO"]
   ```
4. **Route to your domain:**
   - Either map a custom subdomain (`api.getaway.gamepad.win`) to the Worker and set `VITE_SERVER_URL=https://api.getaway.gamepad.win` on Pages + `CORS_ORIGIN=https://getaway.gamepad.win` on the Worker, **or**
   - Attach Worker routes directly on `getaway.gamepad.win/api/*` and `getaway.gamepad.win/ws` (then `VITE_SERVER_URL` can stay empty for same-origin requests with zero CORS overhead).

#### Cloudflare Free-Tier Limits & Capacity Estimate

On Cloudflare's **Workers Free Plan** (SQLite-backed Durable Objects, quotas reset daily at `00:00 UTC`):

| Resource | Free Tier Quota | Billing Notes |
| --- | --- | --- |
| **Requests** | **100,000 / day** | Incoming WebSocket messages count at **20:1** (20 client messages = 1 request). Outgoing broadcasts & pings are **free**. Alarms count as 1 request each. |
| **Compute Duration** | **13,000 GB-s / day** | ~104,000 active object-seconds/day at 128 MB/object. **0 GB-s billed while hibernated.** |
| **SQLite Storage** | **5 GB** | More than enough for transient room/lobby state. |

**Estimated Getaway Capacity on Free Tier (with WebSocket Hibernation):**
- ~30–40 billed requests per full 4-player hand (card plays at 20:1 + bot/trick alarms + joins).
- **~2,000–2,500 full multiplayer hands per day**.
- Comfortably supports **50–150+ concurrent live players** at peak (~**500–1,000+ daily active players**).
- **Important:** WebSocket Hibernation is mandatory to achieve this on the Free plan—an un-hibernated object left awake 24 hours consumes ~10,800 GB-s/day on its own.
- **Upgrade Path:** **Workers Paid ($5/month)** removes the hard daily cutoff (includes 1M requests/month + 400k GB-s/month, with low pay-as-you-go overages) and scales to thousands of concurrent players.

---

### Option B: Cloudflare Pages + Managed Node/WebSocket Host (Zero Code Changes)

If you want to deploy the existing `server.ts` Express + `ws` server untouched:

1. Deploy this repository to a Node host supporting WebSockets (e.g., **Render**, **Fly.io**, **Railway**, or **Koyeb**):
   - **Build command:** `npm install && npm run build`
   - **Start command:** `npm run start` (or `NODE_ENV=production npx tsx server.ts`)
   - **Environment variables:**
     - `NODE_ENV=production`
     - `PORT=3000` *(or the host's injected `PORT`)*
     - `CORS_ORIGIN=https://getaway.gamepad.win`
2. Configure Cloudflare Pages (`getaway.gamepad.win`) with:
   - `VITE_SERVER_URL=https://api.getaway.gamepad.win` *(or your host's HTTPS URL)*

> **Note:** Free-tier Node hosts (such as Render Free) typically sleep after ~15 minutes of inactivity, introducing a ~30–50s cold-start delay on the first player's connection. Cloudflare Durable Objects wake in milliseconds.

---

## 4. Environment Variables Reference

| Variable | Where | Purpose | Example |
| --- | --- | --- | --- |
| `VITE_SERVER_URL` | Frontend (Pages build) | Backend origin for `/api/*` and `/ws`. Leave empty for same-origin. | `https://api.getaway.gamepad.win` |
| `CORS_ORIGIN` | Backend (Worker / Node) | Comma-separated allowed frontend origins for `/api/*`. Defaults to `*`. | `https://getaway.gamepad.win` |
| `PORT` | Backend (Node only) | HTTP/WebSocket listen port. Defaults to `3000`. | `3000` |
| `NODE_ENV` | Backend (Node only) | Set to `production` to serve built `dist/` instead of Vite dev middleware. | `production` |

### Developer Tools Flag (Hidden in Public UI)
Internal QA and AI diagnostics (Bot Benchmark Lab, Live Bot Memory Inspector, Watch AI Seat 0, custom per-seat AI tiers, Instant speed, and raw PWA export) are hidden from public players by default. Append `?dev=1` to any deployment URL (e.g., `https://getaway.gamepad.win/?dev=1`) to re-enable them.

---

## 5. Pre-Launch Verification Checklist

After deploying frontend and backend:
1. `GET https://<backend>/api/health` returns `{ "ok": true, "serverTime": ... }` with the expected `Access-Control-Allow-Origin` header.
2. `GET https://<backend>/api/public-matches` returns `{ "matches": [], "serverTime": ... }`.
3. Open `https://getaway.gamepad.win` in two browser windows (one normal, one incognito):
   - Verify the **Public** tab shows `2 online` (confirming `wss://.../ws` connected cleanly).
   - Start an **Auto-Match** from Window 1 and confirm Window 2 receives the Match Request popup, joins, starts the hand, and syncs plays in real time.
   - Open a third window and verify one-click **Watch** joins as a Guest and increments the in-game guest counter (`1 guest`).
4. Verify PWA installability and offline Solo vs AI play in Chrome/Safari DevTools.
