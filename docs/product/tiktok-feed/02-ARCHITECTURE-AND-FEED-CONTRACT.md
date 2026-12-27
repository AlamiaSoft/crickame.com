# Architecture & Bidirectional `feedContractVersion: "1.0"` Specification

> **Branch:** `feat/tiktok-feed-juicekit`  
> **Upstream Alignment:** `E:\Alamia\Alamia-JuiceKit-Pro\packages\shell\src\feed-contract.ts`

## 1. System Topology

```text
Browser (play.gamepad.win / /)
  ├── Vertical Snap Feed UI (snap-y snap-mandatory)
  │     ├── Active slot (idx): Universal Sandboxed Feed Player (iframe ?feed=1 OR inline GamePackageV2)
  │     ├── Adjacent slots (idx ± 1): 3D Studio SVG Poster + warm metadata preload
  │     └── Distant slots (|i - idx| > 1): Unmounted (strict mobile RAM budget)
  ├── Social Rail & Drawers (Like, Comment, Ranks, Remix -> /studio, Share ?game=slug, Bookmark, Report)
  └── postMessage Bridge (source: 'gamepad-host' <-> 'juicekit', contractVersion: '1.0')
        │
        ▼
Cloudflare Workers API (api.gamepad.win)
  ├── GET  /api/feed?tab=for-you|following|trending&cursor=0&limit=15&game=<slug>
  ├── POST /api/feed/event                     (impression | play_start | complete)
  ├── POST /api/social/like                    (toggle)
  ├── POST /api/social/bookmark                (toggle)
  ├── POST /api/social/follow                  (toggle @creatorHandle)
  ├── GET  /api/social/comments/:gameId        (list)
  ├── POST /api/social/comments/:gameId        (sanitized, rate-limited, Kids-Safe blocked)
  └── POST /api/social/report                  (hides game for reporter + moderation queue)
        │
        ▼
Cloudflare D1 (crickiq-db)
  └── 0035_tiktok_feed_and_social.sql:
      game_likes, game_bookmarks, creator_follows, game_comments, game_reports, game_feed_events
```

## 2. Bidirectional `feedContractVersion: "1.0"` Wire Protocol

Shared definitions live in `packages/shared/src/feed-contract.ts`, matching `@alamiasoft/juicekit-shell` 1:1.

### Host → Game (`source: 'gamepad-host'`)
| Command `type` | Payload `data` | Behavior |
|---|---|---|
| `feed:engage` | `{}` | Player tapped Play — unlock input, set `touch-action: none`, unmute & resume |
| `feed:disengage` | `{}` | Player exited back to feed — set `touch-action: pan-y`, pause & mute |
| `feed:mute` | `{ muted: boolean }` | Sync global mute state |
| `feed:kids_mode` | `{ kidsSafe: boolean }` | Enforce COPPA runtime guard inside `ComplianceMonetizationBridge` |
| `feed:insets` | `{ insets: FeedInsets }` | Forward safe-area & `--j-ad-bottom` heights |
| `feed:pause` | `{}` | Pause loop (drawer open / tab hidden) |
| `feed:resume` | `{}` | Resume loop |

### Game → Host (`source: 'juicekit'`, `contractVersion: '1.0'`)
| Event `type` | Payload `data` | Behavior |
|---|---|---|
| `ready` | `{ capabilities? }` | Game booted; clears loading veil & syncs initial mute/insets |
| `feed:engaged_ack` | `{ engaged: boolean, contractVersion: '1.0' }` | Confirms gesture lock transition |
| `score` | `{ score, stage? }` | Live score telemetry / score reporter hook |
| `stage_clear` | `{ stage, stars?, score? }` | Updates feed completion metrics |
| `game_over` | `{ score, stage? }` | Records run completion & optional replay CTA |
| `pause` / `resume` | `{}` | Keeps host chrome in sync |
| `compliance:blocked` | `{ reason }` | Logged when Kids-Safe or Ad-Free pass blocks an ad/IAP request |

### Legacy Game Fallback
For existing standalone games that have not yet mounted `FeedEmbedController`:
- **Browsing state (`engaged = false`):** Click-to-engage veil sits above the poster/preview so vertical feed swipes work reliably without triggering game drag gestures.
- **Engaged state (`engaged = true`):** Renders the sandboxed iframe with a sleek floating `← Feed` pill (`top-3 left-3`, safe-area aware) so the player can always return instantly to the feed.

## 3. Ranking Formula (`/api/feed`)

All tabs strictly exclude `isKidsIsolatedGame(id)`, `category === 'kids'`, `external === true`, `comingSoon === true`, and any `gameId` reported by the viewer.

- **`trending`:** `(likes * 4) + (plays * 1.5) + (comments * 5) + (bookmarks * 3)` descending (tie-break: curated launch order).
- **`following`:** Filtered strictly to `viewer.followedHandles.has(creatorHandle)` (sorted by engagement + recency; returns empty list cleanly if following none).
- **`for-you`:** `curatedBoost (30 -> 2)` + `Math.min(40, engagement * 0.6)` + `followedCreatorBonus (+25)` + `unplayedBonus (+6)`.
- **Deep-link pinning (`?game=<slug>`):** If valid and not Kids-isolated or hidden by report, pinned at index `0`.

## 4. Security & Rate Limits

- **CORS:** `X-Kids-Safe` added to `allowHeaders`.
- **Rate Limits (`rateLimitMiddleware`):**
  - `/api/social/*` (`POST`): 40 req / 60s
  - `/api/feed/event` (`POST`): 120 req / 60s
- **Input Sanitization:** Comments strip HTML tags, collapse whitespace, enforce `1..240` chars, and block `X-Kids-Safe: 1` or Kids-isolated games with `403`.
- **Sandboxing:** Third-party / UGC HTML5 iframes run with restrictive `sandbox="allow-scripts allow-same-origin allow-pointer-lock"` (or tighter origin isolation for external UGC builds).

## 5. Multi-Target Export ("Create Once, Publish Everywhere")

Creator Studio V2 packages integrate with `@alamiasoft/juicekit-shell` targets:
- Phase 1 (active): `gamepad-win` native feed + standalone `pwa` HTML5 bundle.
- Phase 2 (Milestone 3): `poki` and `crazygames` SDK wrapper pre-flight scaffolds + `android-twa`.
- Future: Separate Luau / 3D adapter for Roblox.
