# Credits Economy, Monetization and Capacity Planning

**Status:** Product proposal for future implementation  
**Scope:** CrickIQ games platform (initially GridLock)  
**Last reviewed:** 12 November 2026

## 1. Product objective

Create a free-to-play social games platform that can generate early revenue without making competitive outcomes pay-to-win. The economy is shared across CrickIQ games: one player wallet, usable across supported games.

### Core loop

1. Complete the free daily ranked challenge.
2. Share results and invite friends.
3. Use free practice plays or credits for additional practice and premium modes.
4. Earn fixed promotional rewards through qualifying achievements and referrals.
5. Buy credit packs or subscribe for more gameplay and convenience.

## 2. Gameplay access model

| Capability | Free player | Paid / credit-funded |
|---|---|---|
| Official daily ranked challenge | 1 per day | Still 1 per day |
| Practice games | 3 per day | Additional plays |
| Daily leaderboard | Yes | Same rules and eligibility |
| Personal stats/history | Basic | Advanced |
| Friend challenge | Free at launch | Optional premium formats later |
| Premium modes/themes | Limited | Credits or Plus entitlement |
| WhatsApp sharing | Yes | Yes |

**Competitive integrity:** Purchases must never buy extra ranked attempts, improve scores, alter puzzle difficulty, or provide leaderboard advantages. Practice sessions do not affect official daily rankings.

## 3. Credit economy proposal

Credits are a platform utility, not cash, stored value, or an investment. At launch they should not be withdrawable, transferable between users, or redeemable for cash or cash-equivalent prizes.

### Illustrative purchase packs

| Pack | Price hypothesis | Credits | Price per 100 credits |
|---|---:|---:|---:|
| Starter | $0.99 | 100 | $0.99 |
| Popular | $1.99 | 250 | $0.80 |
| Value | $4.99 | 700 | $0.71 |

These are test prices, not validated willingness-to-pay. Payment processing fees, taxes, refunds, chargebacks and regional pricing are excluded and must be assessed before launch.

### Illustrative credit sinks

| Action | Credit cost |
|---|---:|
| Additional practice game | 5 |
| Special practice challenge | 10 |
| Premium game mode | 15–25 |
| Cosmetic themes / board styles | 10–30 |

Keep core accessibility, privacy and fair-play functionality free. Friend challenges should be free initially to encourage acquisition.

### Fixed earning rewards

Prefer fixed, disclosed rewards over random rewards. Randomized rewards add legal, trust and abuse complexity.

| Qualifying activity | Reward hypothesis |
|---|---:|
| Complete daily challenge | 2 promotional credits |
| Beat personal best | 3 promotional credits |
| Complete weekly streak | 10 promotional credits |
| Referred friend registers and completes first game | 10 promotional credits |
| Referred friend completes 3 qualifying games | Additional 10 promotional credits |
| Monthly leaderboard first place | 50 promotional credits |
| Monthly leaderboard second place | 25 promotional credits |
| Monthly leaderboard third place | 10 promotional credits |

These values need economy balancing. Add daily/monthly earning caps, eligibility rules, anti-abuse checks and clear expiry terms. Never promise income or cash prizes.

### GridLock Plus hypothesis

An optional subscription can complement credit packs:

- Indicative test price: $2.99/month.
- Unlimited practice games subject to fair-use limits.
- Advanced statistics and history.
- Premium game modes and themes.
- Optional monthly promotional credit allowance (e.g. 100 credits).

The daily ranked attempt remains one per player per day for everyone. Avoid a complicated subscription catalogue before measuring usage and willingness-to-pay.

## 4. Wallet and ledger requirements

The wallet must be ledger-based, not a mutable balance alone.

Recommended conceptual entities:

- player_wallets: player ID, current balance cache and version metadata.
- credit_ledger: immutable credit movements, amount, direction, reason, source reference, idempotency key, balance-after snapshot and timestamps.
- credit_products: pack SKU, price, currency, credit quantity and active status.
- credit_purchases: provider reference, player, amount, status, fulfillment state, refund/chargeback reference.
- credit_reward_rules: reward key, fixed amount, eligibility, caps and active period.
- credit_reward_claims: player, rule, qualifying event, status and idempotency key.
- game_entitlements: Plus/subscription status, provider reference, expiry and entitlement source.

Requirements:

- Purchased and promotional credits must be distinguishable.
- Never trust a client-reported purchase success. Verify signed provider webhooks/server-side purchase status before granting credits.
- Use unique idempotency keys for purchases, referrals, achievements and spending.
- Spend and reward operations must be transactional and concurrency-safe.
- Prevent negative balances and double-spending.
- Refunds and chargebacks create compensating ledger entries; never erase history.
- Keep an auditable admin view of issuance, redemption, refunds, adjustments and suspicious activity.
- Define whether promotional credits expire and disclose it before earning/purchase.
- Do not allow arbitrary admin balance edits without actor, reason and audit record.

## 5. Referral, challenge and leaderboard rules

### Referral qualification

Attribute referrals through a signed, bounded referral token. Award only after the new player completes a meaningful qualifying action, not on link click or registration alone.

Controls:

- Self-referral and duplicate-account detection.
- Rate limits per inviter and referred identity.
- Daily/monthly reward caps.
- Reversal/suspension for confirmed fraud.
- Transparent terms and a support path for disputed rewards.

The current anonymous X-Player-ID model is not a strong identity or anti-fraud boundary. Before credit purchases or meaningful referral rewards, introduce stronger account linking and risk controls. Device fingerprinting is not a substitute for authentication.

### Friend challenges

- Generate a signed challenge token referencing a fixed puzzle/configuration and expiry.
- Both players receive identical puzzle inputs and scoring rules.
- Store participation and completion server-side.
- Distinguish private friend results from official daily leaderboard results.
- Rate-limit challenge creation and expire old links.

### Leaderboards

- Official daily rankings use the single ranked attempt.
- Practice and paid sessions never enter official rankings.
- Score and completion time are calculated/validated server-side.
- Define tie-break rules and suspicious-result review.
- Avoid cash prizes at launch; use published fixed promotional credit rewards only.

## 6. Cloudflare serving-cost model

### Pricing basis

The following figures use Cloudflare's published Workers and D1 pricing checked on 12 November 2026. Re-check before launch because prices and quotas can change.

- Workers Paid: $5/month base; 10 million requests/month included; then $0.30 per additional million requests. 30 million CPU milliseconds/month included; then $0.02 per additional million CPU milliseconds.
- D1 Paid: first 25 billion rows read/month, 50 million rows written/month and 5 GB storage included; then $0.001 per additional million rows read, $1.00 per additional million rows written and $0.75/GB-month above included storage.
- Workers Free: 100,000 requests/day. D1 Free: 5 million rows read/day and 100,000 rows written/day, subject to current account/plan limits.
- D1 does not charge for compute-hours or database egress. Worker CPU is billed separately from D1 row metrics.
- R2 standard storage has 10 GB-month free, 1 million Class A and 10 million Class B operations/month free; internet egress is free.
- Static assets served from the asset/CDN layer should not be modelled as API Worker invocations unless routing/configuration invokes the Worker.

Official references:
- [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)
- [D1 limits and throughput](https://developers.cloudflare.com/d1/platform/limits/)
- [Workers metrics and Analytics Engine](https://developers.cloudflare.com/workers/observability/metrics-and-analytics/)
- [R2 pricing](https://developers.cloudflare.com/r2/pricing/)

### Explicit workload assumptions

These are planning assumptions, not measured CrickIQ telemetry:

- 12 dynamic Worker API invocations per daily active player per day. Static PWA assets are excluded.
- Average Worker CPU time: 3 ms per API invocation.
- D1 billable rows read: 80 per daily active player per day.
- D1 billable rows written: 8 per daily active player per day.
- 30-day month.
- Excludes external sports APIs, LLM inference, email/SMS, payment-provider fees, taxes, load-generator fees, observability add-ons and extra storage.
- Existing CrickIQ traffic consumes some of the same account-level quotas. These are incremental workload estimates, not a guarantee that the current account remains within free quotas.

### Estimated usage and metered cost

| DAU | Worker requests/day | Worker requests/month | D1 rows read/month | D1 rows written/month | Indicative incremental monthly Cloudflare cost |
|---:|---:|---:|---:|---:|---:|
| 1,000 | 12,000 | 0.36M | 2.4M | 0.24M | $0 under free quotas, if shared headroom remains |
| 2,000 | 24,000 | 0.72M | 4.8M | 0.48M | $0 under free quotas, if shared headroom remains |
| 5,000 | 60,000 | 1.8M | 12M | 1.2M | $0 under free quotas, if shared headroom remains |
| 1,000,000 | 12M | 360M | 2.4B | 240M | Approximately $321/month |
| 1,000,000,000 | 12B | 360B | 2.4T | 240B | Approximately $371,926/month (theoretical only) |

Cost arithmetic for 1 million DAU:

- Workers request overage: (360M - 10M) × $0.30/M = $105.
- Workers CPU overage: (1,080M ms - 30M ms) × $0.02/M ms = $21.
- Workers base subscription = $5.
- D1 reads remain under the 25B/month included amount.
- D1 writes overage: (240M - 50M) × $1/M = $190.
- Indicative total = $321/month, excluding storage and all non-Cloudflare costs.

Cost arithmetic for 1 billion DAU:

- Workers request overage ≈ $107,997.
- Workers CPU overage ≈ $21,599.40.
- Workers base subscription = $5.
- D1 read overage ≈ $2,375.
- D1 write overage ≈ $239,950.
- Indicative total ≈ $371,926.40/month, excluding storage and all non-Cloudflare costs.

**Do not treat 1B DAU as a deployable single-D1 design.** This is a linear usage-cost extrapolation only. At this scale the architecture, account limits, database partitioning, global leaderboard aggregation, abuse controls and operational model require a major redesign.

### Interpretation

- The first 1k–5k DAU should be inexpensive on Cloudflare if the app remains API-light and shared account quotas have headroom.
- Under this request profile, the Workers Free daily request cap is likely to be reached before D1 read/write free quotas, but existing CrickIQ traffic changes that threshold.
- At 1M DAU, D1 writes become a material metered cost; Worker requests are also material but relatively modest.
- At very high scale, database throughput and write contention matter more than nominal per-row prices.
- D1 bills rows scanned/read and written, not only rows returned. Missing indexes and broad scans can multiply billable reads.
- A single D1 database is single-threaded and processes queries sequentially. Cloudflare documents approximate throughput as inverse query duration (e.g. ~10 queries/second at 100 ms average query duration, before overhead). One D1 database should not be assumed to serve a million-user global game.
- Use bounded indexed queries; avoid persisting every pointer/move if final state or periodic checkpoints suffice. Cache public catalogue/challenge/leaderboard responses where freshness rules permit.

## 7. Load-testing and capacity-planning sprint

**Goal:** Measure actual API and D1 behaviour, replace assumptions with observed per-player costs, identify bottlenecks and establish a safe launch envelope.

### Safety and environment

- Use a dedicated staging Worker and separate staging D1 database.
- Never load-test production or use production player data.
- Use synthetic players and deterministic test challenges.
- Set an explicit test budget and Cloudflare usage alert/stop condition.
- Run the load generator outside the Cloudflare account being measured (e.g. k6 from a controlled runner).
- Start with low-rate smoke tests; increase only after checking D1 and Worker telemetry.
- Clean up synthetic sessions/events after each test where safe.

### Work items

1. **Baseline instrumentation**
   - Capture Worker request count, CPU time, error rate, status codes and latency.
   - Capture D1 rows_read, rows_written, query duration, storage growth and errors.
   - Add request correlation IDs and route-level labels.
   - Record session starts, saves, completions, leaderboard reads, shares, referral claims and credit-ledger transactions.
   - Use Workers Analytics Engine or existing analytics for high-volume operational/business events; avoid an unbounded raw event log in D1.

2. **Realistic workload model**
   - Build k6 scenarios for anonymous landing, daily challenge fetch, session start/resume, progress save, completion, stats, leaderboard, friend challenge and share.
   - Model realistic user think-time and session lengths.
   - Include read-heavy, write-heavy, completion-burst and leaderboard-refresh patterns.
   - Include retries, duplicate submissions, concurrent session updates and idempotent completion/reward claims.

3. **Test profiles**
   - Baseline: 1k DAU-equivalent.
   - Growth: 2k and 5k DAU-equivalent.
   - Burst: 10x normal arrival rate for short intervals.
   - Stress: ramp until latency/error SLOs or safe resource limits are breached; stop before uncontrolled cost.
   - Soak: sustain representative traffic for 30–60 minutes to detect accumulation, hot partitions and query degradation.
   - Capacity exploration: model 1M DAU using derived peak RPS and controlled staging tests at a bounded rate (e.g. 1k–2k RPS only if earlier tests and budget permit).
   - 1B DAU: spreadsheet/queueing/sharding/cost model only. Do not attempt a literal billion-user load test in this sprint.

4. **Database-specific tests**
   - Measure every hot query's rows_read and rows_written.
   - Verify indexes support player/session/date/game lookups and leaderboard access.
   - Test one hot daily challenge and one hot leaderboard under concurrent reads.
   - Test write contention on session revisions, daily stats, streaks and completion events.
   - Evaluate read replicas/caching for read-heavy paths.
   - Decide whether/when to shard D1 by player/game/date and how global leaderboards aggregate without a single hot database.
   - Confirm idempotency under concurrent duplicate requests.

5. **Security and abuse tests**
   - Rate-limit session creation, saves, referral claims and leaderboard queries.
   - Test forged player IDs, replayed requests, duplicate webhook delivery and duplicate reward claims.
   - Test challenge-token guessing/replay and referral self-abuse.
   - Verify admin endpoints remain inaccessible to public test clients.
   - Exercise payment webhook signature verification before trusting fulfillment events.

### Acceptance outputs

The sprint is complete only when it produces:

- Reproducible k6 suite committed to the repository.
- Staging environment and safe execution commands.
- Per-route p50/p95/p99 latency and error-rate results.
- Maximum sustained requests/second and burst capacity observed.
- Actual average API invocations, CPU ms, D1 rows read and rows written per active player/session.
- D1 hot-query report with index recommendations.
- Observed Cloudflare usage and extrapolated monthly cost at 1k, 2k, 5k and 1M DAU.
- Clearly labelled theoretical 1B DAU model and architectural assumptions.
- Bottleneck list, mitigation recommendations and go/no-go launch envelope.
- No production data, schema or service changes caused by testing.

### Initial SLO targets (provisional)

- API p95 < 300 ms for ordinary game reads/writes under target load.
- API p99 < 1,000 ms for ordinary game operations under target load.
- Error rate < 0.5%, excluding intentionally generated 4xx validation/rate-limit responses.
- No duplicate credit spend, duplicate reward, duplicate completion or lost acknowledged progress under retries/concurrency.
- No sustained D1 lock/queue growth or rapidly increasing query duration.
- Cost per 1,000 DAU measured from actual telemetry, not inferred only from request counts.

Tune these targets after baseline measurement; do not claim they are achieved until test evidence exists.

## 8. Recommended delivery order

1. Ship the current game platform and fix completed-board state restoration.
2. Add telemetry and run load-testing sprint before paid-credit implementation.
3. Implement account linking / stronger player identity, wallet ledger, purchase verification and admin reconciliation.
4. Launch a small credit pack and limited practice-game credit sink.
5. Add fixed achievement and referral rewards with caps and fraud controls.
6. Add Plus subscription only after conversion and repeat-play behaviour are measured.
7. Expand credit use to future CrickIQ games through the shared wallet.

## 9. Decision log

- One official ranked attempt per day remains free and identical for paid/free players.
- Additional plays are practice or special modes, not extra ranked attempts.
- Fixed rewards are preferred over random rewards.
- Credits are non-cash gameplay utility at launch; no cash-out or cash prizes.
- Credit wallet and ledger are platform-wide, not GridLock-specific.
- Load testing happens on staging, with explicit budget controls.
- A billion daily users is a theoretical extrapolation, not a near-term target or literal load-test scope.
