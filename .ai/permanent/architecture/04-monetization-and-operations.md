# 04 - Monetization Strategy & Infrastructure Cost Model

## 1. Core Business Decision: Decoupled Monetization
Monetization is intentionally decoupled from the initial MVP release.
- **Rule**: Do not spend engineering velocity integrating payment gateways (Stripe, JazzCash, Easypaisa) before the game validates product-market fit and daily user retention.
- **First Goal**: Achieve a functioning daily cricket puzzle experience that 100+ players can play and share organically without creating an account.

---

## 2. Infrastructure Cost Strategy: Free-Tier First
The entire application is architected to run at zero operating cost within Cloudflare's generous free tiers:

| Component | Cloudflare Service | Free Tier Allowance | Launch Cost |
|---|---|---|---|
| **Frontend CDN** | Cloudflare Pages | Unlimited bandwidth, global CDN | **$0.00** |
| **Edge API** | Cloudflare Workers | 100,000 requests / day | **$0.00** |
| **Database** | Cloudflare D1 (SQLite) | 5,000,000 reads/day, 100,000 writes/day | **$0.00** |
| **Daily Release** | Cloudflare Cron Triggers | Included in Workers free tier | **$0.00** |
| **Bot Protection** | Cloudflare Turnstile | Free managed challenge | **$0.00** |
| **Web Analytics** | Cloudflare Web Analytics | Free, privacy-first analytics | **$0.00** |
| **Asset Storage** | Cloudflare R2 | 10 GB storage, free egress | **$0.00** (Optional) |

> **Cost Safeguard**: Monitor Cloudflare metrics weekly. Set spending limits and alerts to prevent unapproved paid overages.

---

## 3. Post-Traction Monetization Roadmap
Once CrickIQ demonstrates sticky 30-day retention and viral social sharing loops:

1. **Non-Intrusive Banner / Native Ad Placements**:
   - Discrete ad placement below the result modal and leaderboard (never interrupting active guess turns).
2. **Ad-Free Micro-Subscription**:
   - $2 / year ad-free premium pass.
   - Lifetime supporter badge option.
3. **Sponsored Daily Cricket Challenges**:
   - Co-branded daily puzzles during major cricket events (ICC T20 World Cup, IPL, PSL, Ashes) sponsored by cricket merchandise brands, sports platforms, or podcast networks.
4. **Subscription Entitlement Readiness**:
   - The D1 database includes `subscriptions` (`player_id`, `is_premium`, `expires_at`) to ensure zero refactoring is needed when payments are enabled.
