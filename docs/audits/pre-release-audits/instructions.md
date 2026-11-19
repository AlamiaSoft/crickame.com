# GamePad — Pre-Release Quality, Gameplay & Reliability Pass

**Repository:** `AlamiaSoft/crickame.com`  
**Branch:** `revamp/platform-foundation`  
**Production domains:**
- `https://gamepad.win/`
- `https://play.gamepad.win/`

## Mission

Prepare GamePad for an initial release to a real group of friends and colleagues.

This is not a visual-only polish task. Both domains must be credible, usable and free of obvious defects. The Bhaabi multiplayer card game, room creation, invitations, scoring, player progression and shared platform experience must work reliably.

Work directly on the existing branch. First inspect the implementation, existing audit reports, architecture, data models, APIs, game logic and tests. Then implement, test and document the fixes.

Do not assume a feature works because its UI exists.

## Priority 1 — Marketing website readiness

The marketing website must be independently launch-ready without waiting for the play platform to be completely finished.

Review and fix the issues identified in:

`docs/audits/GAMEPAD-MARKETING-SITE-AUDIT-REPORT-SECOND-PASS-VALIDATION.md`

At minimum:

- Remove all visible CrickIQ legacy branding.
- Correct canonical URLs and domain ownership between `gamepad.win` and `play.gamepad.win`.
- Fix broken links, incorrect redirects and navigation.
- Fix the offline page favicon reference.
- Ensure category links point to valid destinations.
- Review SEO metadata, robots directives, sitemap and social metadata for consistency.
- Resolve other genuine launch blockers identified in the audit.

Gameplay artwork will be generated separately using Gemini or another Google image-generation tool. Do not spend time creating replacement artwork yourself. Identify the required assets, dimensions, formats and locations, and document them for a separate asset-generation task.

Do not block the marketing launch on advanced SEO or analytics enhancements that can safely follow.

## Priority 2 — Bhaabi gameplay correctness

This is the main product-development priority.

Audit the complete game implementation, including the rules engine, card distribution, turns, legal moves, trick completion, scoring, round completion and game completion.

Specifically investigate:

1. Cards must render correctly throughout the game.
2. The Thulla card must remain visible and be displayed correctly when applicable.
3. The senior player's card must also render correctly.
4. Cards available for the current player's turn should be highlighted AND scale up slightly to make selectable cards visually distinct.
5. Validate card visibility, stacking, positioning and responsiveness on actual mobile screen dimensions.
6. Verify that all game states are synchronized across players.
7. Check that turn indicators, player positions, scores and results update correctly.
8. Test complete games, not just individual moves.

Do not alter established Bhaabi rules or invent new scoring rules. First discover the existing intended rules and implementation. Where the intended behavior is unclear or conflicting, document the ambiguity rather than silently introducing a new rule.

## Priority 3 — Scoring, ranks, coins and player progression

This area requires a particularly thorough audit.

I have observed inconsistent scores and player ranks in different areas of the application. I am also not confident that the scoring calculations and coin transactions are correct.

Trace the complete data flow and establish a single authoritative source of truth.

Audit and reconcile:

- Points awarded for wins.
- Points deducted for losses.
- Number of games played.
- Player wins, losses and other relevant statistics.
- Player scores and rankings.
- Expertise/skill indicators.
- Coins and credits.
- Game completion records.
- Puzzle completion records.
- Milestone awards and collectible rewards.

The same player must have consistent values wherever they are displayed, including:

- Home/dashboard.
- Player profile.
- Ranks/leaderboard.
- Game screens.
- Room screens.
- Game results.
- Awards/rewards screens.
- Header and navigation elements.

### Required behavior

**Scoring engine**
- Verify all calculations against the existing intended scoring rules.
- Ensure a game is counted exactly once.
- Prevent duplicate awards or deductions from repeated requests, reconnects or refreshes.
- Ensure incomplete or abandoned games are handled according to defined rules.
- Verify that all relevant player statistics are updated after game completion.

**Coins and credits**
- Validate player balances before and after gameplay.
- Ensure deductions and awards are correct.
- Prevent negative balances unless explicitly permitted by existing business rules.
- Make transactions atomic and resistant to duplicate processing.
- Update all UI locations displaying balances immediately after successful transactions.
- Ensure server-side validation is authoritative; never trust client-side balances.

**Game-play milestones**
- Audit awards based on the number of games played.
- Fix milestone eligibility and coin-award calculations.
- Implement the expected claim experience.
- When a player qualifies for an award, show a popup inviting them to collect it.
- Ensure claiming an award actually persists the transaction.
- Prevent the same award from being claimed repeatedly.
- Verify the award appears in the player's rewards/history where applicable.

**Ranks**
- Ensure rankings use a consistent calculation and ordering.
- Identify how ties are handled.
- Ensure the same rank is shown everywhere.
- The ranks screen must display a scrollable list of all players, including their names, ranks and expertise/skills.

Do not just synchronize different UI labels. Fix the underlying calculations and persistence.

## Priority 4 — Room creation and friends invitations

Room creation and inviting friends must work end to end.

Audit and verify every step:

1. Create a room.
2. Configure room options.
3. Select the pot using a slider control.
4. Generate a valid room/invitation link or code.
5. Share the invitation through supported mechanisms.
6. Open the invitation on another device/browser.
7. Join the correct room.
8. Validate player identity and room membership.
9. Handle waiting-room and ready states.
10. Start the game.
11. Complete the game.
12. Persist results and update player statistics.
13. Handle leaving, reconnecting and disconnecting.
14. Handle host departure and abandoned rooms.
15. Prevent invalid, expired or duplicate room joins.

Test the complete journey with multiple independent browser sessions/devices.

Do not mark invitations as working simply because a share button opens a sharing dialog. Verify that the recipient can actually join the intended room.

The pot selection must be a slider, with appropriate minimum/maximum values and validation against the player's available balance and existing game rules.

## Priority 5 — Mobile gameplay and responsive experience

I tested the platform on a mobile device and recorded the following observations.

Address all of them:

1. The game must adapt to the available screen size and area.
2. Card games must always use a horizontal/landscape gameplay layout. On mobile, the current experience incorrectly displays in portrait mode. Implement an appropriate landscape experience, including a clear orientation prompt where device/browser orientation cannot be locked.
3. Merge Rush currently has a broken link. Fix the destination or clearly mark the game unavailable; never leave a dead link.
4. GridLock is not appearing anywhere. Identify whether it is registered, enabled and correctly linked in the catalogue and relevant categories.
5. Kids game-area links are broken. Fix and verify all destinations.
6. Bhaabi cards are not displayed correctly in some situations, especially the Thulla card.
7. Available cards on a player's turn should be highlighted and slightly enlarged.
8. The Bhaabi header is cluttered. Remove unnecessary elements and retain only the information and controls essential during gameplay.
9. Scores and ranks are inconsistent across screens. Resolve through the shared scoring and player-data system.
10. The ranks screen must show a scrollable player list with names, ranks and expertise/skills.
11. Pot selection must use a slider.
12. Validate credits/coins before and after games and update all displayed balances.
13. Introduce a consistent platform header and bottom navigation across the play platform. Define sensible exceptions for full-screen gameplay where navigation would interfere with play.
14. Fix game-count milestone rewards and their claim popup.
15. Make room creation and friend invitations fully functional and verify every step.
16. Disable unwanted text selection across the game interface, including accidental selection when tapping labels and controls. Preserve normal input behavior wherever text entry is required.
17. Fix senior-player card visibility.
18. The home screen currently shows `0 of 7 played`, despite puzzles having been played. Audit activity tracking and ensure puzzle plays/completions are correctly reflected in the appropriate counters. Do not mix puzzle activity and card-game statistics incorrectly.

## Priority 6 — Shared platform experience

Review the play platform as a coherent product rather than a collection of individual pages.

- Establish consistent header and bottom navigation.
- Ensure all navigation destinations work.
- Ensure active states and selected categories are correct.
- Standardize player identity, score, rank and coin displays.
- Ensure the mobile experience is coherent across home, categories, individual games, rooms, profiles and rankings.
- Review loading, empty, error and success states.
- Eliminate dead buttons, placeholder actions and misleading status indicators.
- Prevent accidental text selection during gameplay without breaking forms or inputs.
- Ensure gameplay screens have sufficient available screen area.

Do not force a shared header into full-screen card gameplay if doing so compromises the game experience. Define and document appropriate layout variants.

## Priority 7 — Testing and verification

Create or extend automated tests wherever appropriate.

At minimum, verify:

**Gameplay**
- Complete Bhaabi games with multiple players.
- Correct legal moves and turn transitions.
- Card visibility, including Thulla and senior-player cards.
- Correct game completion and result persistence.

**Scoring and progression**
- Wins and losses.
- Games played.
- Score and rank consistency.
- Coin awards and deductions.
- Milestone eligibility and claiming.
- Duplicate requests and idempotency.

**Rooms**
- Room creation.
- Invitation generation.
- Joining from another device/session.
- Full multiplayer lifecycle.
- Disconnect/reconnect.
- Host departure and abandoned rooms.

**Platform**
- All navigation destinations.
- Merge Rush.
- GridLock.
- Kids game links.
- Puzzle activity tracking.
- Mobile responsiveness.
- Header and bottom navigation consistency.

**Marketing**
- Both production domains.
- All important routes and internal links.
- Canonical and robots behavior.
- Broken asset references.
- No legacy CrickIQ branding.

Use actual browser/device testing where available. Automated unit tests alone are insufficient for multiplayer and mobile interaction verification.

## Execution rules

1. Inspect before changing code.
2. Reuse existing architecture and shared services; do not create competing scoring, ranking or player-statistics implementations.
3. Identify the root cause of each issue rather than adding isolated workarounds.
4. Avoid unnecessary redesigns and unrelated refactoring.
5. Do not introduce new dependencies without a clear reason.
6. Preserve existing game rules and business logic unless a verified defect requires correction.
7. Do not silently change scoring, coin economics or player progression.
8. Never claim a feature is fixed without verification.
9. Do not deploy to production or change production data as part of this assignment.
10. Commit changes on the current branch in logical, reviewable units.

## Required deliverables

Maintain a release-readiness report in the repository documenting:

- Every observation and its root cause.
- Files and components changed.
- Fixes implemented.
- Tests added or updated.
- Verification performed and results.
- Outstanding defects and blockers.
- Any decisions requiring product-owner input.
- Any features that could not be verified end to end.

Use a checklist with explicit statuses: `FIXED & VERIFIED`, `FIXED — VERIFICATION PENDING`, `NOT FIXED`, or `NEEDS PRODUCT DECISION`.

Do not mark the release ready while critical gameplay, room, scoring, balance or navigation issues remain unresolved.

## Definition of success

I should be able to share both domains with friends and colleagues without having to explain broken links, inconsistent scores, non-functional invitations, missing cards or confusing mobile navigation.

A friend should be able to open GamePad, find a game, create or join a room, invite others, play a complete Bhaabi game, see correct results and balances, and trust that their progress is recorded.

**Prioritize actual usability and correctness over cosmetic polish.**