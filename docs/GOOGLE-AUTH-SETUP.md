# Google Auth (OAuth 2.0 / GIS) Setup Guide — GAMEPAD.win

This document is the authoritative setup and cutover guide for configuring the **Google Sign-In (Google Identity Services / OAuth 2.0)** client for **GAMEPAD.win** under the Google Cloud account **`aliairesearcher@gmail.com`**.

---

## 1. Architecture Overview (How GAMEPAD.win Uses Google Auth)

GAMEPAD.win uses **Google Identity Services (GIS)** (`https://accounts.google.com/gsi/client`) with **ID Token verification** on Cloudflare Workers:

1. Frontend loads GIS and initializes with `GOOGLE_CLIENT_ID` (`use_fedcm_for_prompt: true` + Sign-In button / One Tap).
2. Google returns a signed JWT **ID token (`credential`)** directly to the browser JS callback (`handleGoogleCredentialResponse`).
3. Frontend sends `POST https://api.gamepad.win/api/auth/google` with `{ credential, playerId }`.
4. Cloudflare Worker ([auth.ts](file:///e:/Alamia/crickame.com/workers/api/src/auth.ts)) validates the token via `https://oauth2.googleapis.com/tokeninfo`, checks:
   - `iss` is `accounts.google.com` or `https://accounts.google.com`
   - `exp` is in the future
   - `aud` matches `env.GOOGLE_CLIENT_ID`
5. Worker links or recovers the player record in Cloudflare D1 (`players.google_sub`, `is_anonymous = 0`), enabling server-side score persistence, Personal Bests, unified Coins, Weekly XP, and Leaderboards.

> **Security Note:** Because GAMEPAD.win uses the GIS ID-token flow, **no OAuth Client Secret is required** in frontend or Worker code. Never commit a Client Secret to this repository.

---

## 2. Google Cloud Console Setup (`aliairesearcher@gmail.com`)

Sign in to [Google Cloud Console](https://console.cloud.google.com/) as **`aliairesearcher@gmail.com`**.

### Step 1: Create or Select Project
- Create a dedicated project, e.g. **`GAMEPAD-win`** (or select your existing GAMEPAD.win project).

### Step 2: Configure OAuth Consent Screen (**Google Auth Platform → Branding / Audience**)
1. Navigate to **APIs & Services → OAuth consent screen** (or **Google Auth Platform → Overview**).
2. **User Type / Audience:** Select **External** → Click **Publish App** (leave in *Testing* only during private pre-launch, otherwise only manually listed test emails can sign in).
3. **App Information:**
   - **App name:** `GAMEPAD.win`
   - **User support email:** `aliairesearcher@gmail.com`
   - **App logo:** Upload `apps/web/public/assets/gamepad-logo.webp` (or PNG version, `120×120` recommended)
4. **App Domain URLs:**
   - **Application home page:** `https://play.gamepad.win`
   - **Application privacy policy link:** `https://gamepad.win/privacy`
   - **Application terms of service link:** `https://gamepad.win/terms`
5. **Authorized Domains:**
   - `gamepad.win` *(automatically covers `play.gamepad.win`, `arcade.gamepad.win`, `staging.gamepad.win`, `api.gamepad.win`, `getaway.gamepad.win`)*
6. **Developer Contact Information:**
   - `aliairesearcher@gmail.com`
7. **Data Access / Scopes:**
   - Only standard non-sensitive OpenID Connect scopes are needed (no Google verification review required):
     - `openid`
     - `.../auth/userinfo.email`
     - `.../auth/userinfo.profile`

---

## 3. Create the OAuth 2.0 Web Client ID

1. Go to **Google Auth Platform → Clients** (or **APIs & Services → Credentials → + Create Credentials → OAuth client ID**).
2. **Application type:** `Web application`
3. **Name:** `GAMEPAD.win Web Client`

### A. Authorized JavaScript Origins (Required for GIS / One Tap / FedCM)

Add **every origin below** (exact scheme + host + port, **no trailing slash**):

#### Production Origins
```text
https://play.gamepad.win
https://gamepad.win
https://arcade.gamepad.win
https://getaway.gamepad.win
```

#### Staging Origins
```text
https://staging.gamepad.win
```

#### Local Development Origins
> **Important:** Google GIS requires bare `http://localhost` **in addition to** any port-qualified `http://localhost:<port>` origins when testing locally.

```text
http://localhost
http://localhost:3000
http://localhost:4173
http://localhost:5173
http://localhost:8787
```

*(Optional: omit `http://localhost*` from a production-only client if you later decide to maintain separate Dev and Prod OAuth clients.)*

---

### B. Authorized Redirect URIs

The current GIS JS-callback flow (`ux_mode: 'popup'` / FedCM) does **not** use a server-side redirect URL, so Google allows leaving this section empty for pure GIS.

However, adding the canonical origins below ensures compatibility if GIS falls back to redirect mode or if a server-side OAuth code callback is added later:

#### Production Redirect URIs
```text
https://play.gamepad.win
https://play.gamepad.win/
https://gamepad.win
https://gamepad.win/
https://arcade.gamepad.win
https://arcade.gamepad.win/
https://api.gamepad.win/api/auth/google/callback
```

#### Staging Redirect URIs
```text
https://staging.gamepad.win
https://staging.gamepad.win/
https://staging-api.gamepad.win/api/auth/google/callback
```

#### Local Development Redirect URIs
```text
http://localhost:5173
http://localhost:4173
http://localhost:3000
http://localhost:8787/api/auth/google/callback
```

4. Click **Create** and copy the generated **Client ID** (format: `<project-number>-<random>.apps.googleusercontent.com`).

---

## 4. Centralized Configuration (Platform Admin + `.env` / Worker Secrets)

Google Auth configuration is centralized with **zero hardcoded Client IDs or secrets in source files**:

1. **Live Production Control (Recommended):** Sign in to **`https://platformadmin.gamepad.win`** → **Auth & Scoring** tab to update the **Google OAuth 2.0 Web Client ID**, toggle **Google Sign-In**, or toggle **Require Google Sign-In to Persist Scores** live in Cloudflare D1 (`platform_auth_config`). Changes propagate immediately via `GET https://api.gamepad.win/api/auth/config` with zero frontend redeploy.
2. **Encrypted Worker Secrets (Cloudflare):** Keep `GOOGLE_CLIENT_ID` (fallback) and `GOOGLE_CLIENT_SECRET` encrypted in Cloudflare Worker Secrets (`wrangler secret put GOOGLE_CLIENT_ID --env production` and `wrangler secret put GOOGLE_CLIENT_SECRET --env production`).
3. **Local Development (`.env` & `.dev.vars`, both gitignored):** Copy [`.env.example`](file:///e:/Alamia/crickame.com/.env.example) → `.env` at the repo root and [`workers/api/.dev.vars.example`](file:///e:/Alamia/crickame.com/workers/api/.dev.vars.example) → `workers/api/.dev.vars`.

> **Important:** The Worker (`workers/api`) and Frontend (`apps/web`) automatically stay in sync because the frontend fetches the active `googleClientId` from `GET /api/auth/config` at runtime. Never commit `.env`, `.dev.vars`, or any `GOCSPX-*` Client Secret to git.

---

## 5. Deployment & Verification Checklist

After updating the 3 files above:

1. **Deploy API Worker (Production):**
   ```powershell
   pnpm --filter @crickiq/api run deploy:production
   ```
2. **Build & Deploy Web App (Production):**
   ```powershell
   pnpm --filter @crickiq/web run build
   pnpm --filter @crickiq/web run deploy:production
   ```
3. **Wait 5 minutes** for Google Cloud Console origin changes to propagate (Google OAuth changes can take 5 minutes to a few hours, though usually < 5 min).
4. **Live Smoke Test on `https://play.gamepad.win`:**
   - Open https://play.gamepad.win in an incognito window.
   - Click **Sign in with Google** (either from the navigation drawer or from a finished game's score prompt).
   - Confirm:
     - Google popup/FedCM shows **GAMEPAD.win** cleanly with no `Error 400: origin_mismatch` or `redirect_uri_mismatch`.
     - `POST https://api.gamepad.win/api/auth/google` returns `200 OK` with `{ success: true, player: { googleSub, email, nickname, avatarUrl } }`.
     - Player avatar appears in the top header and scores persist to D1 leaderboards.

---

## 6. Common Troubleshooting

| Symptom | Cause | Fix |
| :--- | :--- | :--- |
| `Error 400: origin_mismatch` | Current hostname (e.g. `https://play.gamepad.win` or `http://localhost:5173`) is missing from **Authorized JavaScript origins** | Add exact origin without trailing slash in Google Cloud Console and wait ~5 minutes |
| `401 Invalid Google credential` from `/api/auth/google` | Frontend `GOOGLE_CLIENT_ID` doesn't match `GOOGLE_CLIENT_ID` in `workers/api/wrangler.toml` | Ensure all 3 files in Section 4 have the identical Client ID and redeploy both `api` and `web` |
| `Error 403: access_denied` ("App has not completed Google verification") | OAuth Consent Screen is still in **Testing** mode and the user's email isn't in **Test users** | Go to **Google Auth Platform → Audience** and click **Publish App** (since only `openid`, `email`, `profile` scopes are requested, publishing is instant with no review) |
| GIS button doesn't appear on `http://localhost:5173` | Missing bare `http://localhost` origin | Add BOTH `http://localhost` and `http://localhost:5173` under Authorized JavaScript origins |
| **Account Migration Note** | Switching to a brand-new Google Cloud project produces a **different `sub` (Google Subject ID)** per user? | Google's `sub` claim is globally unique per Google account across projects (OpenID Connect standard), so existing `players.google_sub` records remain compatible! |
