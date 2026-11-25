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

### C. Audience-specific destinations: General and Kids

The platform should expose two clearly differentiated experiences under the GAMEPAD.win brand:

- **General GAMEPAD:** `gamepad.win` remains the primary destination for general/adult casual players, daily board games, puzzles, and social challenges.
- **Kids:** provide a dedicated child-friendly area at `gamepad.win/kids`, with its own landing page, navigation, game catalogue, age-aware discovery, and play-and-learn experience.

Start with `/kids` as the canonical route. It reuses the existing application origin and shared services while allowing a distinct Kids experience. Keep the architecture capable of mapping `kids.gamepad.win` to the same surface later if a separate deployment, release cadence, or stronger operational boundary becomes justified. If both URLs are exposed, choose one canonical URL and redirect the other consistently.

Do not create a separate application or subdomain solely for branding. A subdomain is not a security boundary by itself; child-profile authorization, privacy, content suitability, and guardian controls must be enforced by the backend regardless of URL structure.

The general experience may link to Kids clearly. Kids must not inherit adult monetization prompts, adult social/leaderboard patterns, or general-audience content by default. Shared identity, game registry/runtime, session events, achievements, and learning services should be reused where appropriate, while navigation, catalogue configuration, age/content policies, and monetization eligibility remain audience-specific.

Use the correct domain spelling: `gamepad.win` (not `gamespad.win`).

For the implementation review, remediation sequence, and agent execution brief, see [GAMEPAD-IMPLEMENTATION-REVIEW-AND-REMEDIATION-PLAN-2026-11-17.md](./GAMEPAD-IMPLEMENTATION-REVIEW-AND-REMEDIATION-PLAN-2026-11-17.md).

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

## 7. Kids play-and-learn roadmap

> **Status:** Product direction approved for discovery and roadmap planning. The concepts below are not implementation authorization. Create a scoped issue/specification and obtain owner approval before building new learning games, changing player data, or introducing child-facing progression/reward flows.

The Kids experience should grow from a collection of entertaining games into an **age-aware play-and-learn experience**. Games should remain genuinely enjoyable, while deliberately helping children practise identifiable skills, build knowledge, and demonstrate progress.

### 7.1 Learning objectives as a first-class product concept

Do not classify an educational game only by a broad subject such as English or Mathematics. Every learning-oriented game should declare one or more specific **learning objectives** that describe the skill or knowledge it is designed to develop.

Keep these concepts distinct:

- **Game:** the interactive experience and its rules.
- **Learning objective:** the particular skill, knowledge, or practice target (for example, listening comprehension, number recognition, or visual pattern matching).
- **Activity/content:** the story, question set, puzzle, prompt, or exercise used in a game session.
- **Assessment:** the evidence collected to estimate how well the player understood or performed the target objective.
- **Progress:** the player's history and demonstrated development against objectives over time.
- **Achievement/reward:** a celebratory recognition for a defined milestone, accomplishment, or learning effort.

A game may support multiple objectives, and one objective may be practised through multiple games. This relationship should inform the future content model, game registry metadata, recommendations, and progress reporting.

For each learning game, document:
- Target age/developmental range and prerequisite knowledge, if any.
- Subject/category and specific learning objective(s).
- Intended learning outcome, expressed in observable terms.
- Core mechanic and expected session length.
- Content type and interaction modes (visual, audio, text, touch, etc.).
- Difficulty levels and how difficulty progresses.
- Assessment method and what counts as evidence of mastery.
- Feedback/explanation provided after an answer or activity.
- Accessibility, language, and reading-level considerations.

### 7.2 Example learning game concepts

These are discovery candidates, not approved releases.

| Game concept | Example activity | Learning objectives |
|---|---|---|
| **Story Quest** | Present a short illustrated story with audio narration, then ask MCQ, fill-in-the-blank, picture selection, recall, and event-ordering questions | Listening comprehension, reading comprehension, vocabulary, memory, sequencing |
| **Column & Pattern Match** | Match items in columns or complete a visual/number sequence | Classification, pattern recognition, visual discrimination, early logic |
| **Number Explorer** | Identify numbers, count illustrated objects, compare quantities, and solve age-appropriate arithmetic challenges | Number sense, counting, comparison, arithmetic |
| **Word Builder** | Assemble letters, complete words, match words to pictures, and practise spelling | Letter recognition, phonics, spelling, vocabulary |
| **Memory Garden** | Find matching pairs or remember and reproduce a sequence | Visual memory, attention, concentration, recall |
| **Science Discovery** | Explore illustrated questions, classify animals/plants/materials, or predict simple outcomes | Scientific vocabulary, observation, classification, basic scientific reasoning |
| **Everyday Problem Solver** | Choose or sequence sensible actions in familiar everyday scenarios | Practical reasoning, decision-making, safety awareness, sequencing |

Story Quest example flow:
1. Select a story appropriate to the player's age and reading/listening level.
2. Present a short, engaging illustrated story with optional or guided audio narration.
3. Let the child replay the narration or review the story where appropriate.
4. Present a small set of comprehension activities using varied question formats (MCQ, fill-in-the-blank, picture choice, recall, and sequencing).
5. Give immediate, encouraging feedback and explain the correct answer without shaming mistakes.
6. Record the session evidence against the relevant learning objectives and adapt future practice appropriately.

Do not equate a single quiz score with durable mastery. Use repeated opportunities and varied activities before making strong claims about a child's ability.

### 7.3 Age-aware design and difficulty

Age should influence content and interaction design, but it should not be the only signal used to choose difficulty. Children of the same age can have different reading levels, prior knowledge, confidence, and learning pace.

Initial content-design bands for exploration:

| Age band | Illustrative focus |
|---|---|
| **3–4** | Picture and sound recognition, colors, shapes, simple matching, sorting, counting small quantities; minimal reading |
| **5–6** | Alphabet and phonics foundations, number recognition, simple patterns, vocabulary, short spoken instructions |
| **7–8** | Short-story comprehension, spelling, arithmetic foundations, sequencing, classification, basic reasoning |
| **9–10** | Longer comprehension activities, multi-step arithmetic, applied vocabulary, science concepts, more complex logic |
| **11–13** | Deeper reading comprehension, analytical reasoning, subject knowledge, multi-step problem solving |
| **14+** | More advanced subject-specific practice, critical thinking, complex reasoning, and independent learning challenges |

These bands are starting hypotheses for content planning, not rigid developmental claims or hard-coded access restrictions. Provide configurable difficulty and, where appropriate, adapt it using demonstrated performance and the player's own progress. Avoid making age the sole basis for profiling or labelling a child's ability.

### 7.4 Player scores, progress, and learning records

Build toward a persistent player profile that can show:
- Overall platform activity and game-specific scores/personal bests.
- Games played, completed, and won, where winning is meaningful to that game.
- Learning activity history and progress grouped by learning objective.
- Recent practice, demonstrated strengths, and objectives that may benefit from more practice.
- Earned achievements and unlocked collectibles.

Keep game scoring separate from learning assessment. A high game score does not automatically mean a learning objective has been mastered, and a child should be able to make meaningful learning progress even when an activity is not competitive or does not have a winner.

Any future progress indicators should be understandable, encouraging, and evidence-based. Avoid presenting simplistic grades or definitive ability labels based on a small number of attempts.

### 7.5 Awards, trophies, and collectibles

Introduce a positive, persistent achievement collection to make milestones memorable. For example, the unicorn currently shown in a congratulations message could become a collectible that is added to the player's collection when its defined award condition is met.

Potential award triggers include:
- First completed game or first win.
- A number of games completed or won.
- Personal-best improvement or a meaningful streak.
- Completing a learning activity or a sequence of practice activities.
- Demonstrating progress across a learning objective.
- Completing a suitably challenging level.

Potential rewards include characters, badges, stars, trophies, themed collections, and profile decorations. The unicorn, golden star, and rainbow trophy are illustrative concepts only; define the actual award catalogue and unlock rules separately.

Requirements and guardrails:
- Persist each award against the correct player and record when/how it was earned.
- Show the newly earned award in the completion/congratulations moment and make the full collection accessible from the player's profile.
- Make award conditions transparent and consistent; avoid arbitrary or surprise reward rules.
- Celebrate effort, persistence, improvement, curiosity, and learning—not only winning or speed.
- Do not punish children for losing, compare their learning ability publicly, or create pressure to play excessively.
- Keep child-facing rewards non-monetary and cosmetic/celebratory. Do not introduce paid random rewards, loot boxes, cash prizes, or purchase prompts into Kids.

### 7.6 Recommendations and adaptive practice

The longer-term opportunity is to recommend a suitable next activity based on the player's interests, age-appropriate content settings, recent activity, and evidence of progress against learning objectives.

For example, if a player is practising story comprehension, the platform could suggest another short story with a similar objective, then gradually vary vocabulary, story length, or question complexity as the player demonstrates readiness.

Recommendations should:
- Explain the skill being practised in child- and parent-friendly language.
- Offer variety rather than repeatedly serving the same exercise.
- Use cautious, explainable signals; do not infer sensitive traits or make high-stakes educational decisions.
- Allow a parent/guardian to understand and manage age/content settings.
- Respect child privacy and avoid public exposure of individual learning records by default.

### 7.7 Discovery and delivery sequence

Suggested product discovery sequence (not a committed release schedule):

1. **Define the learning model:** agree the learning-objective taxonomy and the minimum metadata each learning game must declare.
2. **Audit existing Kids games:** map current mechanics (including column matching) to the skills they can genuinely practise; identify gaps and avoid duplicating existing games.
3. **Specify player progression:** document persistent player identity, game scores, personal bests, learning-session evidence, and achievement records as distinct concepts.
4. **Prototype one vertical slice:** use Story Quest or an existing matching game to validate age-aware content, interaction, feedback, assessment, and progress recording end to end.
5. **Design the awards collection:** define award catalogue, unlock conditions, persistence, and presentation in the player profile and congratulations experience.
6. **Expand the catalogue:** add games only when each has a clear learning objective, age-appropriate content, and a credible way to practise or assess that objective.
7. **Explore recommendations:** introduce adaptive practice only after sufficient reliable progress evidence exists.

Before implementation, inspect existing player identity, score, session, and game-registry models. Preserve current game IDs, historical records, and daily-game scoring contracts. Any schema changes, child-profile handling, analytics, or data retention policies require an explicit design and privacy review.

## 8. Platform-wide capabilities to reuse

Where supported by the existing architecture, new and existing games should integrate with shared platform capabilities rather than reimplementing them:
- Daily challenge scheduling and state.
- Personal bests, streaks, and player progress.
- Spoiler-safe share cards and share links.
- Challenge-a-friend flows (see [MATCHMAKING-AND-DUELS-ROADMAP.md](file:///e:/Alamia/crickame.com/docs/product/MATCHMAKING-AND-DUELS-ROADMAP.md) for automated online queue, ghost replay, and AI bot matchmaking backlog).
- Consistent game discovery and category metadata.
- Responsive game shell and reusable interaction patterns.
- Analytics events with stable game IDs and privacy-conscious measurement.

Monetization is now part of the product direction. Follow Section 8 below. Do not invent additional monetization mechanics or implement payment flows without an explicit implementation task.

## 9. Monetization strategy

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

## 10. Responsive experience expectations

The product must be fluidly responsive across mobile, tablet, desktop, wide screens, and TV-sized displays.

- Typography, spacing, navigation, cards, game boards, and controls must adapt to available viewport and container dimensions.
- Board cells should grow when more board space is available and shrink when necessary, while preserving intended geometry and usability.
- A tablet in landscape may support larger cells or a side-by-side layout than the same tablet in portrait.
- Do not simply stretch desktop UI across a television or shrink it onto a phone. Compose each layout deliberately and set sensible maximum content widths.
- Test actual rendered output at representative widths, including narrow mobile, tablet, desktop, ultrawide, and TV-sized viewports. Include landscape and zoom/text scaling.
- Avoid arbitrary device-specific patches where fluid sizing, intrinsic layout, CSS Grid/Flexbox, and container queries are more appropriate.

The Alamia Fluid Design skill is the required responsive-design methodology for implementation agents. Read and apply the skill and its referenced resources before making responsive changes; do not substitute a generic responsive checklist.

## 11. Agent execution instructions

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

## 12. Definition of done for product-direction updates

- The public platform clearly communicates casual daily board games and kids' play-and-learn experiences.
- Archived cricket content is not surfaced as active.
- The global typography follows Space Grotesk + Nunito Sans, with any Nunito usage scoped intentionally.
- Typography and game boards adapt fluidly across supported screen sizes.
- Existing active games retain their mechanics and appropriate identities.
- Candidate games remain unimplemented until explicitly approved.
- Actual rendered validation and any remaining limitations are documented.


## 7. Creator platform and AI-assisted game creation

**Owner-approved expansion — 25 November 2026.** GAMEPAD.win will support user-generated games through two complementary creation paths: (1) optional GDevelop visual/no-code authoring with remixable templates, and (2) conversational AI-assisted creation using GamePad agents, scoped tools, and reusable skills. Both paths publish into the shared GamePad catalogue. Existing GamePad Base/Category Engines remain the foundation for first-party lightweight games; GDevelop does not replace them. Phaser remains an optional engine/rendering path behind the approved adapter.

The authoritative product journeys, template provenance/licensing, creator project/version model, AI agent roles, tools/skills, sandbox/security requirements, scope boundaries, and success measures are documented in [GAMEPAD-CREATOR-PLATFORM-AND-AI-GAME-STUDIO.md](./GAMEPAD-CREATOR-PLATFORM-AND-AI-GAME-STUDIO.md). Execution is tracked as P14 in [the master platform DAG](../platform-revamp/DAG.md).


### Creator tooling and external-agent interoperability

The creator platform will also investigate a bring-your-own-agent workflow: creators should be able to work with supported local coding agents through portable project instructions, versioned skills, a scoped GamePad CLI, and the same GamePad-owned publishing pipeline. Phaser AE is a reference for this workflow and for a broad creative-tool suite (design, world, controls, characters, art, UI, 3D, music, and sound), not a required GamePad dependency. Any direct use of Phaser AE services, packs, or tools is subject to separate licensing, API, cost, and portability validation. The detailed requirements are in [the Creator Platform and AI Game Studio spec](./GAMEPAD-CREATOR-PLATFORM-AND-AI-GAME-STUDIO.md), tracked under P14.
