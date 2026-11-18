# GamePad Platform Revamp — PWA Offline Caching & Update Strategy

**Governing DAG Task:** P2-11  
**Status:** Validated Architecture  
**Governing ADRs:** [GP-ADR-001 (Web Application Foundation)](file:///e:/Alamia/crickame.com/docs/platform-revamp/architecture-decisions.md#gp-adr-001--web-application-foundation)  

---

## 1. Executive Summary

This document evaluates the caching policies, service worker lifecycle, and category-specific offline boundaries using **Workbox** within `apps/web`.

---

## 2. Category-Specific Offline Boundaries

| Category / Experience | Offline Capability | Caching Strategy | Failure Mode & Recovery |
|---|---|---|---|
| **PWA App Shell & Styling** | Full Offline Support | CacheFirst / Precache (64 assets in `sw.js`) | Instant loading even on airplane mode |
| **Kids Games (`/kids`)** | Full Offline Support | CacheFirst (Audio, SVGs, game logic) | Complete standalone gameplay for children on flights/car rides |
| **Daily Puzzles (`/puzzle`)** | Partial / Cached Daily Solves | NetworkFirst with cache fallback for daily challenges | Player can solve already-downloaded daily puzzles offline; submits score upon reconnection |
| **Multiplayer Cards (`/card-games`)** | Online Required | NetworkOnly for room connections & WebSockets | Explicit "Internet Connection Required" banner when offline |
| **Session & Ledgers** | Online Required | NetworkFirst; never cache optimistic financial writes | Prevents double-spend or desynced credits |

---

## 3. Workbox Runtime Caching Rules

```typescript
// vite.config.ts Workbox configuration snippet
runtimeCaching: [
  {
    // Google Fonts & Static SVGs
    urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
    handler: 'CacheFirst',
    options: {
      cacheName: 'google-fonts',
      expiration: { maxEntries: 20, maxAgeSeconds: 365 * 24 * 60 * 60 }
    }
  },
  {
    // Category Static Content (Kids & Puzzle data)
    urlPattern: /\/content\/.*\.json$/i,
    handler: 'StaleWhileRevalidate',
    options: {
      cacheName: 'gamepad-static-content',
      expiration: { maxEntries: 50, maxAgeSeconds: 7 * 24 * 60 * 60 }
    }
  },
  {
    // Central Session API
    urlPattern: /\/api\/session$/i,
    handler: 'NetworkFirst',
    options: {
      cacheName: 'gamepad-session-cache',
      networkTimeoutSeconds: 3,
      expiration: { maxEntries: 1, maxAgeSeconds: 60 * 60 }
    }
  }
]
```

---

## 4. Update Lifecycle & Cache Invalidation

1. **Immediate Waiting Activation:** `skipWaiting: true` and `clientsClaim: true` ensure new deployments immediately control active tabs.
2. **Hash-Based Precache Invalidation:** Every Vite build computes unique content hashes for generated bundles (`index-[hash].js`), guaranteeing zero stale bundle collisions.
3. **PWA Custom Install Prompt:** Captures `beforeinstallprompt` event and surfaces an un-intrusive bottom pill after the user completes their first puzzle.
