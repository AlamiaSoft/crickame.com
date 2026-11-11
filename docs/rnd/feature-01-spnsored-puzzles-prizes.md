# CrickIQ — Sponsored Daily Puzzles & Weekly Rewards
**Development Handover Specification**

**Status:** Approved for implementation planning  
**Product:** CrickIQ — The Daily Wicket  
**Currency:** PKR (Pakistan launch baseline)  
**Principle:** Keep the daily game free, fair and simple. Monetize through sponsorships and use weekly prizes to encourage retention and competition.

---

## 1. Sponsored Daily Puzzles

### 1.1 Objective

Allow brands and businesses to sponsor individual daily CrickIQ puzzles in exchange for controlled brand visibility.

The sponsorship must not affect gameplay, puzzle answers, difficulty, scoring or competition fairness.

### 1.2 Player Experience

A sponsored puzzle should have the following presentation:

**Home screen**
- Display a small, unobtrusive label: `Today's Daily Wicket, powered by [Sponsor]`.
- Show the sponsor's logo where appropriate.
- Do not allow sponsor branding to dominate the puzzle interface.

**Gameplay screen**
- Keep gameplay completely unchanged.
- No advertisements, popups, forced clicks or interruptions.

**Results screen**
- Display: `Today's challenge was brought to you by [Sponsor]`.
- Optionally provide a sponsor website or campaign link.
- External links must be clearly identified as sponsored.

### 1.3 Sponsor Management

Provide an admin interface to manage sponsorship campaigns.

Each campaign should support:

- Sponsor/company name
- Sponsor logo
- Campaign title
- Optional short description
- Destination URL (optional)
- Start date and end date
- Assigned daily puzzle/date
- Campaign status: Draft, Scheduled, Active, Completed, Cancelled
- Internal notes

### 1.4 Business Rules

1. A puzzle can have a maximum of one primary sponsor.
2. Sponsorship must never influence puzzle content or answers.
3. A sponsor cannot modify an already published puzzle.
4. Only active campaigns within their scheduled dates are displayed.
5. Admins can cancel a campaign.
6. Sponsor links must be validated and opened safely.
7. Clearly label sponsored content; never disguise it as editorial content.
8. The daily puzzle remains accessible to every player, regardless of whether they interact with the sponsor.

### 1.5 Monetization Model

Initially, sponsorship is sold directly to brands.

Possible sponsors:
- Telecom operators
- Cricket equipment and apparel brands
- Sports retailers
- Food and beverage brands
- Streaming and entertainment platforms
- Cricket academies and sports organizations

Do not build a self-service advertising marketplace in the MVP. Admin-managed campaigns are sufficient.

---

## 2. Weekly CrickIQ Competition & Rewards

### 2.1 Objective

Introduce a weekly competition that gives players an additional reason to return, maintain their streaks and compete with friends and the wider CrickIQ community.

The competition must reward genuine cricket knowledge and consistent participation.

### 2.2 Initial Prize Structure

Proposed weekly prize pool:

| Position | Prize |
|---|---:|
| 1st | PKR 5,000 |
| 2nd | PKR 2,000 |
| 3rd | PKR 1,000 |
| **Total** | **PKR 8,000** |

These are proposed launch values, not guaranteed permanent commitments.

**Funding preference:** Sponsor-funded prizes. CrickIQ should avoid committing to recurring cash expenses before sponsorship revenue or a dedicated prize budget is secured.

Prizes may be cash or equivalent gift vouchers.

### 2.3 Competition Rules

- Competition runs weekly, Monday through Sunday.
- Every eligible player participates through the regular daily puzzle.
- Participation is free.
- No purchase or subscription is required.
- Every player receives the same daily puzzle.
- Only legitimate, server-verified results count.
- Weekly standings are calculated using verified performance across the competition period.
- Players must complete the required daily puzzles to qualify for the final weekly ranking.

### 2.4 Scoring

Use a transparent scoring system.

Suggested initial model:

| Daily result | Points |
|---|---:|
| Correct on attempt 1 | 100 |
| Correct on attempt 2 | 90 |
| Correct on attempt 3 | 80 |
| Correct on attempt 4 | 70 |
| Correct on attempt 5 | 60 |
| Correct on attempt 6 | 50 |
| Unsolved | 0 |

Weekly score is the sum of eligible daily scores.

Additional rules:
- Maximum one counted result per player per daily puzzle.
- No replaying a completed puzzle to improve the leaderboard score.
- No bonus points for purchasing subscriptions or interacting with sponsors.
- Tie-breakers must be deterministic and published before the competition starts.

**Suggested tie-breakers:**
1. More puzzles solved.
2. Fewer total attempts across solved puzzles.
3. Earlier achievement of the tied score, using server timestamps.

The implementation must store enough data to independently reproduce every weekly score.

### 2.5 Eligibility & Verification

Before awarding a prize:

- Require a verified account and a verified contact method.
- Enforce one eligible account per person.
- Detect duplicate accounts and suspicious registration patterns.
- Apply server-side rate limits and anti-automation controls.
- Flag suspicious score patterns for admin review.
- Require winner confirmation before prize delivery.
- Maintain an audit trail of score calculations and administrative decisions.

Do not automatically disqualify players based solely on an automated fraud signal. Suspicious cases should be reviewable by an administrator.

### 2.6 Winner Management

Admin functionality should include:

- View current weekly standings.
- View eligible and disqualified participants.
- Inspect individual daily results.
- Flag or investigate suspicious accounts.
- Confirm final winners.
- Record disqualification reasons.
- Record prize type, value and delivery status.
- Mark prizes as Pending, Approved, Delivered or Disputed.
- Publish confirmed weekly winners.

Never publish personal phone numbers, email addresses or other private information on public leaderboards.

### 2.7 Transparency

Every weekly competition must have a publicly accessible rules page containing:

- Competition dates and timezone.
- Eligibility requirements.
- Scoring methodology.
- Tie-breaker rules.
- Prize details and funding status.
- Winner verification process.
- Prize delivery timeline.
- Disqualification and dispute procedures.
- Privacy information.

Do not advertise a prize as guaranteed unless it has actually been funded and committed.

---

## 3. Wicket Points & Referral Integration

The existing CrickIQ points/referral concept may eventually support these features.

However:

- Do not make Wicket Points convertible to cash.
- Do not allow points to purchase additional competition attempts.
- Do not allow points to improve a player's leaderboard score.
- Do not give subscribers a competitive scoring advantage.
- Referral rewards must be based on verified activation, not registration alone.

Referral rewards and competition rewards must remain separate systems.

---

## 4. Required Technical Architecture

The implementation should reuse the existing CrickIQ stack and architecture.

Recommended logical components:

**Sponsorship**
- `sponsors`
- `sponsorship_campaigns`
- `puzzle_sponsorships`

**Weekly competition**
- `weekly_competitions`
- `weekly_competition_entries`
- `weekly_scores`
- `weekly_prizes`
- `weekly_winners`
- `prize_delivery_records`
- `competition_audit_logs`

These are logical entities; the agent should inspect the existing schema before creating or modifying migrations. Avoid duplicating existing player, puzzle, attempt or leaderboard data.

### Technical requirements

- Calculate all scores on the server.
- Never trust client-submitted scores.
- Use deterministic score calculation.
- Make weekly score aggregation idempotent.
- Prevent duplicate daily entries.
- Use UTC for storage and a clearly defined competition timezone for weekly boundaries.
- Maintain immutable records of published results and score changes.
- Protect admin actions through role-based authorization.
- Use scheduled jobs for competition opening, closing, score finalization and winner publication.
- Provide a manual admin override with an audit record.

### Infrastructure constraints

Maintain CrickIQ's existing free-tier-first infrastructure approach.

Do not introduce paid APIs, third-party advertising platforms or additional infrastructure dependencies merely to support these features.

---

## 5. MVP Scope & Release Strategy

### Phase A — Build the foundation

1. Implement sponsorship campaign management.
2. Display sponsored puzzle branding on Home and Results.
3. Implement weekly competition records and scoring.
4. Build public weekly leaderboard.
5. Build admin winner review and prize management.
6. Publish competition rules.

### Phase B — Launch weekly prizes

1. Start with sponsor-funded or explicitly budgeted prizes.
2. Run a controlled weekly competition.
3. Review fraud detection and dispute handling.
4. Verify prize delivery and publish winners.
5. Measure participation and retention impact.

### Phase C — Improve commercial operations

Only after the initial competition is operating reliably:

- Sponsor reporting and campaign performance.
- Sponsor inventory and booking management.
- Automated sponsor campaign scheduling.
- More advanced fraud detection.
- Gift voucher integrations, if justified.

Do not build a self-service sponsor marketplace or complex advertising network at launch.

---

## 6. Analytics & Success Metrics

Track:

**Sponsorship**
- Sponsored puzzle impressions.
- Sponsor link clicks.
- Sponsored puzzle completion rate.
- Campaign dates and delivery.

**Weekly competition**
- Weekly active participants.
- Competition qualification rate.
- Daily return rate.
- Week-over-week participant retention.
- Number of verified winners.
- Prize delivery completion rate.
- Fraud flags and confirmed abuse cases.

Do not collect unnecessary personal information for analytics.

---

## 7. Explicit Non-Goals

The following are out of scope:

- Paid entry into prize competitions.
- Betting, wagering, odds or multipliers.
- Pay-to-win advantages.
- Random cash giveaways or lotteries as the core reward mechanism.
- Cashable referral points.
- Sponsor influence over puzzle answers or scores.
- Unverified winner announcements.
- Automatic cash payouts without a verified and compliant payment process.
- Complex sponsor self-service portals.

Any future prize draw or chance-based promotion must undergo separate legal and compliance review for the target market.

---

## 8. Definition of Done

The development agent must demonstrate:

1. An administrator can create, schedule, edit and cancel a sponsorship campaign.
2. A sponsored puzzle displays correct branding without interrupting gameplay.
3. An expired or cancelled campaign is no longer displayed.
4. A weekly competition opens and closes according to its configured schedule.
5. Daily results generate reproducible server-side scores.
6. Duplicate attempts cannot inflate weekly scores.
7. The public leaderboard shows correct rankings.
8. Tie-breakers work deterministically.
9. Suspicious entries can be reviewed by an administrator.
10. Winners can be confirmed and prize delivery tracked.
11. Competition rules and prize information are publicly accessible.
12. Automated tests cover scoring, scheduling, duplicate submissions, authorization, fraud flags and winner finalization.
13. No existing daily puzzle functionality or leaderboard integrity is broken.

**Final product principle:** CrickIQ's daily puzzle remains free and fair. Sponsors fund visibility; weekly rewards create competition and retention. Neither money nor referrals can buy a better chance of winning.