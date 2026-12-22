# GamePad Monetization Strategy & Reward Economy

**Status:** Product direction locked. Commercial inputs are hypotheses to validate. Cash referral payouts and the paid referral-pass structure are not approved for launch pending legal, payment-provider and platform-policy review. Currency: PKR (Rs).

## 1. Strategic model

GamePad comprises three connected businesses:
1. **GamePad Games** — discoverable playable games across web and app distribution.
2. **GamePad Rewards** — game-specific monthly passes, loyalty benefits and reward redemption.
3. **GamePad Creator Economy** — creator tools, publishing, paid content and marketplace transactions.

Use shared identity and an entitlement/reward ledger, but keep revenue, costs and liabilities separately attributable.

## 2. Distribution and monetization

### Play Store
- Free, ad-supported games; optional paid Ad-Free Pass for the relevant game; optional user-initiated rewarded ads.
- Preserve daily free play. Do not make ordinary play coercively dependent on ads or purchases.
- `/kids` and `/learn` remain ad-free and paywall-free.
- Digital purchases must use applicable Google Play Billing and comply with current Play policies.

### GamePad web
- `gamepad.win`: brand, accounts, discovery, rewards and creator ecosystem.
- `play.gamepad.win`: game catalogue and gameplay.
- Free-to-play baseline plus optional monthly Earn Passes scoped to one specific game.
- Keep web and Play Store purchases/entitlements distinct; do not silently transfer entitlements between channels.

## 3. Monthly, game-specific Earn Passes

- Every Earn Pass belongs to **one named game**, never the whole platform.
- All passes are monthly, with an explicit 30-day validity period from activation and visible expiry.
- Each game has its own pass purchases, referral campaign, reward ledger and cap.
- A GridLock pass cannot unlock Daily Flip benefits or referral entitlements.
- Renewal creates a new monthly period; unused referral slots do not roll over.
- Upgrades, stacking and renewals must not reset or duplicate existing referral positions or earned rewards. Define proration/replacement rules before implementation.

### Illustrative pass catalogue (editable assumptions, not final commercial terms)

| Monthly price | Illustrative max direct referrals | Maximum cumulative reward face value |
|---:|---:|---:|
| Rs 500 | 2 | Rs 1,000 |
| Rs 1,000 | 3 | Rs 2,000 |
| Rs 3,000 | 4 | Rs 6,000 |
| Rs 5,000 | 5 | Rs 10,000 |

Referral counts can vary by tier. Values are starting assumptions for scenario modelling and require validation.

### Referral rules
- At least one referral level: **direct referrals only**. No downlines, second-level or multi-level commissions.
- A referral qualifies only after a genuine eligible purchase of the same game's qualifying monthly pass, subject to verification, refunds and chargebacks.
- Registration, installation, invitation, clicks or gameplay alone do not trigger rewards.
- No self-referrals, duplicate/fraudulent accounts, collusion or artificial transactions. One referred customer cannot be recycled across referrers or repeatedly counted as a new acquisition contrary to campaign terms.
- No guaranteed income, investment-return or profit claims.
- **Hard cap:** cumulative referral reward entitlement for one pass period cannot exceed 2 × that pass's purchase price. This is the maximum reward face value across all reward types combined, not a cash-only cap.
- Per-referral value is derived from the tier cap and maximum referral count; simulator default allocates it evenly.
- Rewards must be funded from an explicit acquisition/rewards budget and validated against contribution margin. New participant payments must not simply recycle to fund earlier participants' rewards.

## 4. Reward catalogue

Reward Engine supports configurable reward types with separate face value, fulfillment cost, expiry and funding source:
1. **Cash (conditional):** PKR wallet credit and approved withdrawals, subject to legal clearance, identity/fraud checks, payment-provider approval and proposed minimum eligible cash balance of Rs 10,000.
2. **Telecom:** Ufone, Jazz, Zong and Telenor bundles/top-ups, subject to provider/aggregator availability and pricing.
3. **Game-specific benefits:** one or more months Ad-Free for the game associated with the pass; premium content, cosmetics, themes and modes.
4. **Creator benefits:** GamePad Studio/Creator Studio AI credits, asset-generation credits, templates, publishing credits and creator subscriptions.
5. **Creator marketplace benefits:** promotion/placement subject to inventory and published terms.
6. **GamePad branded merchandise:** T-shirts, hoodies, caps, mugs, tumblers, bottles, notebooks, diaries, pens, mousepads, stickers and keychains. Offer standard and limited-edition game-specific collections. Redemption value is the amount deducted from the user's reward entitlement; separately record procurement, branding, packaging, shipping, handling, returns and taxes as actual fulfillment cost. Display stock, sizes, delivery regions, shipping charges, estimated delivery and return/replacement terms before redemption.\n7. **Vouchers:** food, grocery, shopping, retail and entertainment.
8. **Digital subscriptions / Alamia ecosystem:** limited subscriptions or usage credits for other Alamia products, issued as explicit product entitlements with expiry, usage limits and internal transfer pricing.

### Wallet and entitlement accounting
- Separate pending, verified, reversed, cash-eligible and non-cash entitlements.
- Non-cash face value never becomes cash-eligible balance.
- Rs 10,000 is a proposed cash withdrawal threshold, not a forfeiture rule. Verified balances remain recorded under published terms and applicable law.
- Telecom, merchandise, subscriptions and creator credits have separate fulfillment and cost records. Merchandise redemptions create a fulfillment obligation; reward face value is not the merchandise's cost of goods.
- Record source campaign, game, pass period, referral, reward type, face value, economic cost, state, expiry, fulfillment and reversal.
- Cash liabilities are recorded when earned/vested under approved terms. The threshold changes payout timing, not expense/liability recognition.
- Do not assume expiry, breakage or unclaimed balances become profit.

## 5. Creator economy

- Creators can create and publish games through GamePad Studio / Creator Studio.
- Potential transactions: paid games, paid content, cosmetics, game-specific subscriptions and other permitted creator sales.
- GamePad charges a configurable platform fee. Simulator's 10% default is illustrative, not an approved rate.
- Creator payouts, processing fees, refunds, taxes, chargebacks, moderation, IP rights, safety and support are separate costs/obligations.
- Creator credits are costed at marginal fulfillment/inference/storage cost, not automatically retail list price.
- Marketplace GMV is not GamePad revenue. Count only the platform fee and other legitimately retained amounts.

## 6. Revenue and costs

Revenue streams: Play Store and web ads (separately); game-specific Ad-Free sales; game-specific monthly Earn Passes (web, subject to approvals); creator marketplace fees; creator subscriptions/tools; sponsorships and contracted partner-funded rewards. Cross-product revenue counts only where GamePad actually receives revenue; eliminate internal Alamia transfers in consolidated group reporting.

Track: reward face-value accrual and fulfillment cost by type; cash liabilities; telecom/voucher costs; merchandise procurement, branding, packaging, shipping, returns and taxes; foregone ad contribution; Studio AI/inference/storage costs; cross-product transfer cost; payment/payout fees; refunds/chargebacks/fraud; hosting/CDN/database/third-party services; marketing; creator share; support/moderation; payroll/contractors; legal/compliance; taxes.

Report gross revenue, direct costs, contribution, operating expenses, operating profit/loss, cash requirement, reward liabilities and maximum exposure separately. Do not call delayed withdrawals or unredeemed rewards profit.

## 7. Compliance and launch gates

The paid pass + referral + cash design is **not approved for launch solely by this product decision**. Obtain Pakistani legal advice on direct-selling/referral marketing, consumer protection, tax, stored value/wallet, loyalty/prize and payment rules. Obtain written payment-provider acceptance and confirm current Google Play/other distribution policies for each purchase and reward flow. Assess the commercial substance, not just labels or the 2× cap.

The pass must provide genuine independently valuable game benefits and transparent terms. Do not use investment, guaranteed-income, passive-income, pyramid, multi-level or wagering language. Cash referral payouts remain blocked until legal, payment and platform review is complete.

## 8. Product architecture

Separate bounded contexts/services:
- Pass catalogue and subscriptions (game_id, product_id, period, price, status).
- Referral campaigns and attribution (direct-only, qualifying transaction, anti-abuse).
- Reward rules and entitlement issuance.
- Reward ledger and wallet.
- Redemption/fulfillment integrations.
- Creator marketplace and settlement.
- Product entitlement bridge for GamePad and other Alamia products.
- Finance/reporting with per-channel, per-game and per-reward-type cost attribution.

Enforce caps server-side and transactionally. Use idempotency keys, append-only ledger events, immutable source references, reversal events, audit trails and reconciliation.

## 9. Simulator

See [GamePad Reward Economics Simulator](./GAMEPAD-REWARD-ECONOMICS-SIMULATOR.html). It is a planning model, not accounting or a forecast. Defaults are illustrative and editable; replace them with actuals as evidence becomes available.

## 10. Decisions and status

| Decision | Status |
|---|---|
| Separate Play Store and GamePad web monetization | Locked |
| Daily free play preserved | Locked |
| Kids and Learn remain ad/paywall-free | Locked |
| Game-specific monthly Earn Passes | Locked |
| Direct-only referral structure (one level) | Locked |
| Maximum reward face value of 2× pass price per pass period | Locked |
| Variable maximum referrals by tier | Adopted direction; tier values configurable |
| Rs 10,000 cash withdrawal threshold | Proposed rule; legal/payment review required |
| Telecom, game benefits, vouchers, creator credits, Alamia entitlements and GamePad branded merchandise | Adopted reward categories |
| Game-specific Ad-Free months | Adopted direction |
| Creator Studio credits and subscriptions | Adopted direction |
| Creator marketplace and platform fee | Strategic direction; fee/settlement unapproved |
| Cross-product Alamia subscriptions/credits | Adopted direction; internal cost allocation required |
| Cash referral payout launch | Blocked pending legal, payment and platform review |
| Pass prices, referral counts, reward values/mix | Commercial hypotheses; validate with simulator and pilots |
