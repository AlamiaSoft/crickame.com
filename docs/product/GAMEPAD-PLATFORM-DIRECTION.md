# GAMEPAD.win — Current Product Direction

> **Status:** Owner-approved direction, 16 November 2026  
> **Audience:** Coding agents, product/design agents, and contributors  
> **Applies to:** Platform positioning, active game portfolio, typography, and candidate game roadmap  
> **Brand source:** `docs/brand/DESIGN_SYSTEM.md` and the approved master logo in `docs/brand/`

## 1. Authority and precedence

This is the latest owner-approved product direction for GAMEPAD.win. It supersedes conflicting or outdated statements in earlier rebrand notes, product descriptions, roadmaps, and design documentation about the active game portfolio or typography.

In particular:
- Cricket-related games and quizzes have been archived. They are not part of the active GAMEPAD.win experience.
- Do not restore, feature, advertise, or build navigation around archived cricket content unless the owner explicitly asks.
- The active product focus is **daily board games** and **kids games**.
- The approved typography direction is **Space Grotesk + Nunito Sans**, with **Nunito** reserved for the kids experience where it improves the child-friendly interface.

Older documents may retain historical CrickIQ references or instructions written for the earlier platform scope. Treat those as historical context, not current active-product requirements.

## 2. Product positioning

GAMEPAD.win is a welcoming destination for quick, accessible games: thoughtful board/puzzle challenges for daily play and age-appropriate games that help children play and learn.

The platform should feel:
- Playful, approachable, and contemporary.
- Easy to understand immediately, including for casual players.
- Suitable for adults, families, and children without looking like an esports portal.
- Polished and consistent across mobile, tablet, desktop, wide screens, and TV-sized displays.
- Social and shareable, without making competition, gambling, or monetized advantages the core identity.

Avoid positioning GAMEPAD.win as:
- A cricket or sports product.
- An esports/competitive gaming portal.
- A controller-required console gaming service.
- A platform exclusively for word games or exclusively for children.

Suggested product language:
- "A home for daily games, clever puzzles and playful learning."
- "Play something brilliant."
- "Quick games. Clever challenges. Fun for everyone."

These are positioning directions, not mandatory copy for every screen. Keep UI copy concise and natural.

## 3. Active product structure

The current active portfolio has two primary experiences:

### A. Daily Board Games

The daily board-game experience is the main casual-play destination. Preserve the identities and mechanics of the board games that are currently active in the repository.

Requirements:
- Keep daily challenges easy to discover and start.
- Make game boards, cells, pieces, controls, timers, scores, hints, and instructions adapt to available viewport/container space.
- Support mobile touch as well as tablet, desktop, wide-screen, and TV-sized layouts.
- Preserve game-specific mechanics and visual cues. The platform shell should be consistent, but do not force every board game into an identical visual treatment.
- Reuse shared platform capabilities where available: daily challenge state, streaks, results, personal bests, sharing, and player identity.

Do not assume that every game named in older documents is still active. Audit the current registry/configuration and distinguish active, draft, disabled, and archived games before changing discovery UI.

### B. Kids

Kids is the child-friendly play-and-learn experience.

Requirements:
- Use a warmer, friendlier visual tone within the GAMEPAD.win brand system.
- Prioritize simple navigation, clear visual hierarchy, large usable controls, and age-appropriate instructions.
- Keep text readable and concise; support non-reading/early-reading interactions where the existing game design calls for them.
- Ensure difficulty, instructions, feedback, and interaction patterns are appropriate to the intended age range of each game.
- Do not make the entire platform look like a children's product; keep the kids experience a distinct area within the broader platform.

### Archived content

Cricket-related games/quizzes have been archived by the owner. Treat them as unavailable/inactive in the current public product:
- Do not surface them in home-page sections, game directories, recommendations, daily challenge selectors, navigation, or promotional copy.
- Do not delete historical records, code, assets, analytics, or database data merely to hide archived experiences.
- Preserve stable IDs and historical data unless a separately approved migration is required.
- If an archived cricket experience appears in a registry, use the repository's established archive/disabled mechanism rather than destructive deletion.
- Do not infer that an archived game should be reactivated because an older document calls it a first-class game.

## 4. Typography system

The approved direction is friendly, modern, distinctive, and readable — not sci-fi, esports, or retro-arcade by default.

### Approved font families

| Role | Font | Usage |
|---|---|---|
| Platform identity and display | **Space Grotesk** | GAMEPAD headings, page titles, section headings, game titles, prominent scores |
| General interface and reading | **Nunito Sans** | Navigation, buttons, labels, body copy, game instructions, help text |
| Kids experience (optional dedicated family) | **Nunito** | Kids headings, labels, instructions, and child-facing UI where its rounded forms improve approachability |

Google Fonts sources:
- Space Grotesk: https://fonts.google.com/specimen/Space+Grotesk
- Nunito Sans: https://fonts.google.com/specimen/Nunito+Sans
- Nunito: https://fonts.google.com/specimen/Nunito

These are open-source Google Fonts. Before redistributing/self-hosting font files, retain and verify the corresponding upstream licence files (typically SIL Open Font License for these families). Do not introduce paid, proprietary, or unlicensed font dependencies.

### Typography rules

- Use **Space Grotesk + Nunito Sans** as the default two-family platform system.
- Use **Nunito** only in the kids experience if it adds meaningful warmth/readability; do not load it globally without need.
- Prefer variable WOFF2 files where available and compatible with the build pipeline.
- Self-host the required font files when practical; subset for the languages/scripts actually used and avoid loading unused weights.
- Define font-family, weight, line-height, letter-spacing, and fluid size tokens centrally.
- Use fluid type scales (for example `clamp()`) with sensible minimum and maximum sizes; typography should adapt continuously rather than jump only at a few breakpoints.
- Use tabular numerals for timers, scores, streak counts, and other changing numeric values where supported.
- Preserve comfortable line lengths and readable line heights. Do not shrink body text merely to fit a layout.
- Avoid using display fonts for paragraphs or long instructions.
- Do not use Orbitron, Oxanium, Rajdhani, or other sci-fi/esports display fonts as the platform's primary typography.
- Silkscreen or another pixel font may be used sparingly inside a specific retro-styled game only when that game's art direction calls for it. It is not part of the global design system.

### Suggested CSS foundation

Adapt these tokens to the repository's existing CSS architecture; do not create a second competing token system.

```css
:root {
  --font-display: "Space Grotesk", system-ui, sans-serif;
  --font-ui: "Nunito Sans", system-ui, sans-serif;
  --font-kids: "Nunito", "Nunito Sans", system-ui, sans-serif;

  --text-body: clamp(0.9375rem, 0.9rem + 0.15vw, 1.0625rem);
  --text-label: clamp(0.8125rem, 0.78rem + 0.12vw, 0.9375rem);
  --text-page-title: clamp(1.75rem, 1.35rem + 1.8vw, 3rem);
  --text-game-title: clamp(1.25rem, 1.05rem + 0.9vw, 2rem);
}

html {
  font-family: var(--font-ui);
  font-size: 100%;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
}

h1, h2, h3, .game-title, .display-score {
  font-family: var(--font-display);
}

.numeric, .score, .timer, .streak-count {
  font-variant-numeric: tabular-nums;
}
```

The values above are starting examples, not fixed design mandates. Test actual rendered typography at narrow mobile, tablet, desktop, wide-screen, and TV-sized viewports. Ensure user zoom and text scaling remain effective.

## 5. Visual identity and relationship to the brand system

Continue to use `docs/brand/DESIGN_SYSTEM.md` for the approved logo, palette, light/dark themes, semantic colors, accessibility, and component guidance.

The current typography decision above is the specific approved update to the previously generic typography guidance in that document.

- Keep the navy-first GAMEPAD.win identity and restrained cyan/blue/violet/yellow accents.
- Use friendly typography and playful game artwork to express casual/family appeal; do not compensate by flooding the UI with bright colors.
- Kids may use warmer illustration and component treatments while remaining recognizably part of GAMEPAD.win.
- Preserve distinct game identities and state colors. Platform branding must not reduce board/game readability.
- Do not change the approved logo or palette as part of typography work.

## 6. Candidate game roadmap — ideas, not commitments

The following concepts are candidates for product discovery and prioritization. They are **not approved releases**, and agents must not start implementing them without an explicit owner request or an approved issue/roadmap item.

| Candidate | Core loop | Why it may fit |
|---|---|---|
| **Group Theory** (working title) | Find four hidden categories among a set of words, pictures, or objects | Short daily puzzle, satisfying discovery, shareable result grid |
| **Pixel Reveal** | Solve a nonogram/picross-style grid to reveal a pixel image | Bridges board puzzles and kids' visual learning |
| **Merge Rush** | Merge matching values/objects to reach a target or beat a personal best | Simple rules, repeat play, score chasing |
| **Mini Crossword** | Solve a compact set of daily clues | Familiar daily ritual and broad casual appeal |
| **Spot the Difference** | Find visual differences between two illustrations under optional time pressure | Family-friendly, visual, easy to share |
| **Pattern Pop** | Complete a missing number, shape, or colour in a sequence | Scales across adult and kids difficulty levels |
| **Block Party** | Place geometric pieces on a board to clear lines or complete objectives | Immediate understanding and replayability |
| **Memory Match** | Find matching pairs with themed card sets and adjustable difficulty | Strong fit for kids and family play; avoid duplicating an existing implementation without auditing it first |

### Evaluation criteria

Before approving a candidate, assess:
1. Can a new player understand the core mechanic in under 10 seconds?
2. Is a round short enough for casual play (typically 30 seconds to 5 minutes)?
3. Does it offer meaningful replay or a daily challenge without artificial friction?
4. Can results be shared as a spoiler-safe card/grid/link?
5. Does it work well with touch, mouse, keyboard, and assistive technology as appropriate?
6. Can difficulty be tuned for the intended audience?
7. Is the mechanic and content original or appropriately licensed? Do not copy another product's branding, exact presentation, proprietary puzzle content, or assets.
8. Can it reuse the platform's existing game engine/registry and shared services without unnecessary duplication?

### Initial exploration order

For research/prototyping only, the strongest initial candidates are:
1. Group Theory
2. Pixel Reveal
3. Merge Rush
4. Spot the Difference
5. Mini Crossword

This is a hypothesis for testing, not a promise of virality. Retention, distribution, shareability, and quality of execution determine whether a game succeeds.

## 7. Platform-wide capabilities to reuse

Where supported by the existing architecture, new and existing games should integrate with shared platform capabilities rather than reimplementing them:
- Daily challenge scheduling and state.
- Personal bests, streaks, and player progress.
- Spoiler-safe share cards and share links.
- Challenge-a-friend flows (see [MATCHMAKING-AND-DUELS-ROADMAP.md](file:///e:/Alamia/crickame.com/docs/product/MATCHMAKING-AND-DUELS-ROADMAP.md) for automated online queue, ghost replay, and AI bot matchmaking backlog).
- Consistent game discovery and category metadata.
- Responsive game shell and reusable interaction patterns.
- Analytics events with stable game IDs and privacy-conscious measurement.

Monetization is now part of the product direction. Follow Section 8 below. Do not invent additional monetization mechanics or implement payment flows without an explicit implementation task.

## 8. Monetization strategy

> **Status:** Product direction approved for planning and architecture. Commercial prices and reward amounts below are hypotheses for testing, not final published offers. Payment integration and live charging require a separate implementation task and owner approval.

### 8.1 Principles

GAMEPAD.win should earn revenue from engaged players without making the core daily game experience feel pay-to-win.

- Keep the platform easy to try: players can discover games, play the daily free challenge, see leaderboards, share results through WhatsApp/social links, and invite friends without paying.
- Monetize additional convenience, practice, personalization, and optional play — not competitive advantage.
- Use one platform-wide wallet/credit balance across eligible games rather than separate game-specific currencies.
- Make prices, credit costs, rewards, expiry, and purchase confirmation explicit before a transaction.
- Never promise cash winnings, cash-out, or guaranteed rewards. Credits are virtual platform value and can be spent only on eligible gameplay/features; they are not cash, transferable money, or a financial instrument.
- Avoid gambling mechanics, paid random rewards, loot boxes, paid ranked attempts, and pay-to-win scoring.
- Do not make children the target of monetization pressure. Kids experiences must not show purchase prompts directly to children or use behavioral/targeted advertising. Any future child/family purchase must be adult/guardian-controlled, clearly separated from child gameplay, and designed with applicable child-privacy and consumer-protection requirements in mind.

### 8.2 Free-to-play baseline

The intended baseline model is:

- A defined number of free daily plays/challenges.
- Free access to the daily challenge, public leaderboard participation, WhatsApp/social sharing, and friend invitations/challenges as defined by each game's rules.
- Additional plays may be offered through credits, but paid extra attempts must be clearly separated from ranked/daily competitive attempts.
- Preserve a fair free route to every ranked daily challenge. A player must not be able to buy extra ranked attempts, improve a score through payment, or gain a leaderboard advantage by spending.
- The exact free-play allowance (N per day), reset time, and eligible modes must be configured centrally and documented before launch.

### 8.3 Shared credits wallet

A shared credits wallet is the proposed first consumable monetization mechanism.

Potential uses:
- Additional unranked/practice plays after the free allowance.
- Optional premium or extended game modes that do not affect ranked fairness.
- Cosmetic themes or personalization, where the game supports them.

Initial pricing hypotheses to test (not final commitments):
- 100 credits — US$0.99.
- 250 credits — US$1.99.
- 700 credits — US$4.99.

Initial feature-cost hypotheses:
- One additional unranked play — 5 credits.
- Premium practice/mode access — approximately 15–25 credits, depending on value and duration.

Do not hard-code these figures. Model prices and credit costs as server-controlled configuration so they can be tested and adjusted without a client release. Before choosing launch prices, validate payment-gateway fees, local payment methods, taxes, currency display, refund handling, and actual willingness to pay in target markets.

### 8.4 Earnable credits and referrals

A limited, transparent earn loop may reward engagement and organic growth:
- Completing eligible games/challenges.
- Reaching a personal best or a defined milestone.
- Maintaining a qualifying streak.
- Successful referrals or friend invitations that meet a verified activation condition.
- Occasional platform events or leaderboard milestones, where rewards are fixed and disclosed.

Rules:
- Publish the exact reward and eligibility condition before the action.
- Use fixed rewards, daily/weekly earning caps, referral qualification checks, rate limits, and anti-abuse controls.
- Do not reward spam invitations, fake accounts, repeated device/account cycling, or unverified referrals.
- Do not imply that credits can be converted to cash or redeemed outside GAMEPAD.win.
- Do not let earned or purchased credits buy ranked attempts, score multipliers, hints that compromise a competitive puzzle, or any other competitive advantage.
- Define whether credits expire before launch; disclose expiry clearly. Prefer no expiry unless there is a concrete operational reason and clear advance notice.

### 8.5 Optional subscription — later experiment

A low-cost GAMEPAD Plus subscription may be tested after the free and credit economy has evidence of repeat engagement.

Working hypothesis, not an approved public price:
- Approximately US$2.99/month.
- Around 100 monthly credits.
- Unlimited or generous unranked practice, subject to fair-use limits.
- Premium practice modes, richer personal statistics, and cosmetic themes.
- No ranked advantage, score boosts, exclusive leaderboard access, or paid competitive attempts.

Do not launch a subscription merely because it is easy to add. First measure repeat usage, conversion to credit purchases, support/refund burden, and whether players understand the value. Avoid stacking multiple overlapping paywalls.

### 8.6 Advertising

Advertising is not the first monetization priority. Do not add intrusive interstitials that interrupt active gameplay.

If ads are evaluated later:
- Start with non-intrusive placements in adult/general platform areas and measure retention impact.
- A rewarded-ad option may be tested only for optional unranked practice, never for a ranked attempt or competitive advantage.
- Do not use behavioral/targeted advertising in the Kids experience; do not expose children to ad-driven purchase prompts.
- Clearly label sponsored content and respect consent, privacy, and applicable platform/legal requirements.

### 8.7 Measurement before optimization

Instrument the product before tuning monetization. Track privacy-conscious aggregate measures such as:
- Daily/weekly active players and returning-player retention.
- Free daily challenge starts/completions.
- Practice plays per player and free-to-paid conversion.
- Credit purchase conversion, average purchase value, and repeat purchase rate.
- Credits earned, spent, outstanding, expired (if applicable), and fraud/abuse flags.
- Referral clicks, verified activations, and cost per activated referral.
- Subscription conversion, renewal, cancellation, and refund rates if Plus is tested.
- Retention and completion changes around any paywall or ad experiment.

Do not collect unnecessary personal data or expose child activity in public leaderboards by default. Define privacy, consent, retention, and child-account handling before adding analytics tied to kids profiles.

### 8.8 Implementation boundaries

For agents:
1. Treat the free daily-play baseline, fair ranked access, optional credit-based unranked plays, and share/referral loop as the intended monetization model.
2. Treat all dollar prices, exact free-play counts, credit rewards, and credit costs as configurable hypotheses until explicitly approved.
3. Do not implement payment processing, real-money purchase flows, wallet mutations, subscription billing, ads, or production reward issuance unless a separate owner-approved task explicitly requests it.
4. Before implementation, inspect the existing authentication, game-session, leaderboard, database, and payment architecture. Propose a secure server-authoritative wallet/ledger design; never trust client-supplied balances or prices.
5. Use an immutable transaction ledger with idempotency, auditability, purchase verification, refund/reversal handling, and abuse controls. Do not directly overwrite balances without corresponding ledger entries.
6. Keep monetization features behind feature flags and staged rollout. Do not alter existing game rules, daily challenge cadence, player records, or leaderboard eligibility as a side effect.

## 9. Responsive experience expectations

The product must be fluidly responsive across mobile, tablet, desktop, wide screens, and TV-sized displays.

- Typography, spacing, navigation, cards, game boards, and controls must adapt to available viewport and container dimensions.
- Board cells should grow when more board space is available and shrink when necessary, while preserving intended geometry and usability.
- A tablet in landscape may support larger cells or a side-by-side layout than the same tablet in portrait.
- Do not simply stretch desktop UI across a television or shrink it onto a phone. Compose each layout deliberately and set sensible maximum content widths.
- Test actual rendered output at representative widths, including narrow mobile, tablet, desktop, ultrawide, and TV-sized viewports. Include landscape and zoom/text scaling.
- Avoid arbitrary device-specific patches where fluid sizing, intrinsic layout, CSS Grid/Flexbox, and container queries are more appropriate.

The Alamia Fluid Design skill is the required responsive-design methodology for implementation agents. Read and apply the skill and its referenced resources before making responsive changes; do not substitute a generic responsive checklist.

## 10. Agent execution instructions

When asked to update GAMEPAD.win:

1. Read this document first.
2. Read `docs/brand/DESIGN_SYSTEM.md` and the relevant agent/project instructions.
3. Audit the current repository game registry and classify games as active, draft, disabled, or archived. Do not infer active status from older docs.
4. Keep the current active portfolio limited to daily board games and the kids experience. Cricket-related games/quizzes remain archived.
5. Apply Space Grotesk + Nunito Sans as the platform typography direction; use Nunito only where appropriate in Kids.
6. For responsive work, load and follow the Alamia Fluid Design skill, including its engine assets and validation protocol.
7. Treat the viral game list as a candidate backlog only. Do not implement or activate a candidate without explicit approval.
8. Preserve existing IDs, records, scoring, daily cadence, and API/data contracts unless a separately approved migration says otherwise.
9. Validate with actual browser rendering and report screenshots, viewport coverage, tests, and limitations. Do not claim success based only on build output or CSS inspection.

## 11. Definition of done for product-direction updates

- The public platform clearly communicates casual daily board games and kids' play-and-learn experiences.
- Archived cricket content is not surfaced as active.
- The global typography follows Space Grotesk + Nunito Sans, with any Nunito usage scoped intentionally.
- Typography and game boards adapt fluidly across supported screen sizes.
- Existing active games retain their mechanics and appropriate identities.
- Candidate games remain unimplemented until explicitly approved.
- Actual rendered validation and any remaining limitations are documented.
