# ADR-005: Sponsored Daily Puzzles & Weekly Prize Competition Model

## Status
**Accepted** (Ref: `docs/rnd/feature-01-spnsored-puzzles-prizes.md`)

## Context
To achieve long-term sustainability while respecting ADR-001 (Zero Paid APIs & Free-Tier First), CrickIQ requires a clean, non-intrusive monetization model that does not introduce pay-to-win mechanics or mandatory subscriptions for casual players. Furthermore, weekly prize competitions dramatically boost player retention, daily return rates, and organic WhatsApp sharing.

## Decision
1. **Sponsored Daily Puzzles**:
   - Puzzles may be linked to an admin-managed sponsorship campaign (`sponsors`, `sponsorship_campaigns`).
   - Maximum of 1 primary sponsor per daily puzzle.
   - **Zero Gameplay Impact**: Sponsorship branding appears strictly on the Home Screen (`Today's Daily Wicket, powered by [Sponsor]`) and Results Screen (`Today's challenge was brought to you by [Sponsor]`).
   - The gameplay board remains 100% clean, distraction-free, and editorially independent.
2. **Weekly Competition & Rewards Engine**:
   - Free, fair weekly competition (Monday 00:00 UTC through Sunday 23:59 UTC).
   - Baseline prize pool: PKR 8,000 (1st: PKR 5,000, 2nd: PKR 2,000, 3rd: PKR 1,000) funded via sponsorships.
   - Transparent, server-computed weekly scoring:
     - 1st attempt: 100 pts
     - 2nd attempt: 90 pts
     - 3rd attempt: 80 pts
     - 4th attempt: 70 pts
     - 5th attempt: 60 pts
     - 6th attempt: 50 pts
     - Unsolved: 0 pts
   - Deterministic tie-breakers: (1) More puzzles solved, (2) Fewer total attempts across solved puzzles, (3) Earlier server timestamp.
   - Fraud prevention and audit trail: automated rate limiting with admin oversight review before prize distribution.

## Consequences
- **Positive**: Directly generates revenue through brand sponsorships while preserving pure gameplay integrity. Increases weekly retention.
- **Trade-offs**: Requires D1 schema extensions and admin review workflows to confirm weekly winners before prize fulfillment.
