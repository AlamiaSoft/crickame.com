# ADR-001: Zero Paid External APIs & Cloudflare Free-Tier Architecture

## Status
**Accepted**

## Context
Commercial sports data APIs (Sportradar, CricAPI, Opta) charge steep recurring monthly fees ($100–$2,000+/mo) or have strict rate limits and prohibitive commercial licensing terms. Scraping commercial sites like ESPNcricinfo or Cricbuzz carries legal and copyright liabilities. Furthermore, CrickIQ is fundamentally a daily game based on historical cricket knowledge, curated records, and social challenges—not a live ball-by-ball score platform.

## Decision
1. **Zero Paid APIs at Launch**: We explicitly prohibit any paid third-party cricket score APIs, sports telemetry feeds, or recurring AI model inference calls.
2. **Curated & Open Datasets**: All daily puzzles, player stat cards, and historical records will be authored and verified internally from open sources (Cricsheet datasets, open-licensed statistics, and verified archives).
3. **Free-Tier-First Infrastructure Stack**:
   - **Frontend**: Cloudflare Pages (free unlimited bandwidth & CDN).
   - **Backend API**: Cloudflare Workers (100,000 free requests/day).
   - **Database**: Cloudflare D1 (SQLite at the edge, 5M reads/day, 100k writes/day free tier).
   - **Scheduled Releases**: Workers Cron Triggers (free).
   - **Bot Protection**: Cloudflare Turnstile (free).
   - **Analytics**: Cloudflare Web Analytics (free, privacy-preserving).
   - **Assets**: Cloudflare R2 (10GB free tier, deferring usage until needed).

## Consequences
- **Positive**: Zero fixed operating cost at launch. Immunity from third-party API price hikes or rate-limit outages. No risk of copyright or terms-of-service violations.
- **Trade-offs**: Requires building an editorial pipeline and content curation workflow to maintain a backlog of at least 30+ verified daily puzzles. Live scores and real-time match predictions are deferred to post-MVP roadmap.
