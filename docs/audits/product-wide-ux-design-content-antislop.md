# CrickIQ — Product-wide UX Writing & Visual Design Refinement

## Objective

Conduct and implement a comprehensive product-quality cleanup across CrickIQ using the installed open-source skills:

1. **UX Writing Skill** — for content design, UX writing, terminology, microcopy, consistency and accessibility.
2. **Impeccable** — for visual design critique, UI refinement, typography, spacing, layout, component consistency and removal of generic AI-generated design patterns.

These skills must be actively consulted and applied. Do not simply mention them in the audit report.

The objective is to make CrickIQ feel like a professionally designed cricket gaming product rather than an AI-generated collection of screens.

## 1. Initial Repository Inspection

Before making changes:

- Read project instructions, architecture documents, ADRs and existing design documentation.
- Read the installed skills and understand their commands, workflows and constraints.
- Inspect every production screen and shared component.
- Inspect the Admin dashboard separately.
- Review the existing brand identity, typography, colors, icons and component styles.
- Identify unused, duplicated and obsolete UI components.
- Inspect the deployed application and compare it with the repository where possible.

Canonical frontend: Multi-page Stitch PWA.

Do not accidentally modify the obsolete React SPA unless it is explicitly needed for cleanup.

## 2. UX Writing and Content Audit

Inspect every user-facing string across:

- Home
- Gameplay
- Results
- Leaderboard
- Friend Duels
- My Stats
- Navigation drawer
- How to Play
- Onboarding
- Empty states
- Error messages
- Loading states
- Install prompts
- Sharing messages
- Notifications
- Language selector
- Admin dashboard
- Sponsorship management screens

Identify and eliminate:

- Generic AI marketing language.
- Artificially dramatic or exaggerated wording.
- Unnecessary cricket jargon.
- Technical terminology exposed to ordinary players.
- Unexplained abbreviations.
- Repetitive descriptions and subtitles.
- Unnecessary adjectives and decorative text.
- Ambiguous labels and misleading button names.
- Fake urgency and unsupported claims.
- Generic AI-generated phrases such as "Unlock your potential", "Elevate your game", "Experience the ultimate", and similar filler.

Use simple, natural, confident English.

CrickIQ serves both casual and hardcore cricket fans, including international users who may not be native English speakers.

### Terminology consistency

Use the following as the starting vocabulary:

| Concept | Preferred wording |
|---|---|
| Daily game | Today's Challenge |
| Attempts | Guesses |
| Progressive clues | Hints |
| Personal performance | My Stats |
| Competition ranking | Leaderboard |
| Friend competition | Challenge a Friend |
| Game completion | Result |
| Daily continuity | Streak |
| Rules | How to Play |

Keep "The Daily Wicket" as the product identity.

Authentic cricket expressions such as "Clean Bowled!" may remain where they genuinely add personality.

Do not blindly replace every cricket reference.

Create a complete approved terminology dictionary and apply it consistently.

## 3. Visual Design Audit

Use Impeccable to inspect the complete product.

Look specifically for:

- Excessive cards nested inside other cards.
- Too many gradients, glows and neon effects.
- Unnecessary borders and shadows.
- Excessive badges and decorative labels.
- Arbitrary counters and statistics.
- Inconsistent typography and font weights.
- Inconsistent spacing and alignment.
- Oversized headings and promotional subtitles.
- Repeated promotional sections.
- Unnecessary visual complexity.
- Generic AI-generated dashboard layouts.
- Inconsistent icon styles.
- Poor mobile hierarchy.
- Unnecessary animations and transitions.

Preserve CrickIQ's existing dark cricket-inspired visual identity and green accent palette.

Do not redesign everything from scratch.

Refine the existing design into a coherent, distinctive and professional product.

## 4. Product-specific Design Principles

### Home
- Today's Challenge must dominate.
- Make the primary game action immediately obvious.
- Reduce secondary statistics and promotional content.
- Remove deferred features from the primary experience.
- Avoid unnecessary scrolling.

### Gameplay
- Focus attention on the question, hints and guess input.
- Make remaining guesses obvious.
- Use clear feedback after every guess.
- Avoid decorative cricket terminology that interferes with comprehension.

### Results
- Clearly communicate whether the player won or lost.
- Make the answer and explanation easy to understand.
- Give sharing one obvious primary action.
- Keep secondary statistics secondary.

### Leaderboard and Duels
- Make rankings and comparisons immediately understandable.
- Explain scoring without unnecessary terminology.
- Clearly distinguish daily and weekly competition.
- Never advertise unapproved cash prizes.

### Navigation
- Keep the drawer compact.
- Use meaningful section names.
- Remove dead links and duplicate destinations.
- Ensure mobile navigation remains accessible.

### Admin
- Prioritize operational clarity over visual decoration.
- Use clear field names, status labels, validation and action descriptions.
- Distinguish draft, scheduled, active, expired and disabled campaigns.

## 5. Design System and Documentation

Create or update these permanent project documents:

- `docs/brand/BRAND_VOICE.md`
- `docs/brand/CONTENT_STYLE_GUIDE.md`
- `docs/brand/UI_COPY_DICTIONARY.md`
- `docs/design/DESIGN_SYSTEM.md`

Document:

- Brand personality and tone.
- Approved and discouraged terminology.
- Capitalization and punctuation conventions.
- Button and action naming conventions.
- Colors and typography.
- Spacing and layout rules.
- Component patterns.
- Responsive design rules.
- Accessibility expectations.

These documents must become permanent constraints for future AI-assisted development.

Avoid creating redundant documentation if equivalent authoritative documents already exist. Update existing documents where appropriate.

## 6. Accessibility and Internationalization

Verify:

- Color contrast.
- Keyboard navigation.
- Focus visibility.
- Touch target sizes.
- Screen reader labels.
- Responsive typography.
- Reduced-motion support.
- Urdu and Arabic RTL layouts.
- Hindi and English text rendering.
- Text expansion and overflow in translated interfaces.

Do not break existing localization or RTL functionality.

## 7. Execution Strategy

Work autonomously in the following order:

**Phase A — Audit**
- Inspect the entire product.
- Apply both installed skills.
- Inventory all identified content and visual issues.
- Produce a prioritized audit report.

**Phase B — Establish standards**
- Define approved vocabulary.
- Define content style.
- Define visual design principles.
- Update permanent documentation.

**Phase C — Implementation**
- Rewrite confusing and generic UI copy.
- Refine visual hierarchy.
- Simplify components where appropriate.
- Remove redundant decorative elements.
- Normalize typography, spacing, icons and buttons.
- Fix inconsistencies across all screens.

**Phase D — Validation**
- Build the complete application.
- Run all existing tests.
- Add tests where useful.
- Verify all routes and interactions.
- Test at 360px, 390px, 430px, tablet and desktop widths.
- Test RTL layouts.
- Check browser console errors.
- Compare before-and-after screenshots.
- Ensure no gameplay or API behavior has regressed.

## 8. Strict Constraints

- Do not introduce PixiJS, Phaser or another game framework.
- Do not add new product features.
- Do not implement Google OAuth as part of this task.
- Do not change scoring, game mechanics, API contracts or database schemas.
- Do not reintroduce Match Predictor or other deferred features.
- Do not advertise unapproved cash rewards.
- Do not invent statistics, user counts or popularity claims.
- Do not replace the existing brand identity with a generic design system.
- Do not remove functionality merely to simplify the interface.
- Do not modify production deployment configuration unnecessarily.

Use focused commits on a dedicated branch:

`polish/crickiq-brand-ux-design`

Do not merge directly into production.

## 9. Final Deliverables

Produce:

1. `docs/audits/CRICKIQ_UX_WRITING_AUDIT.md`
2. `docs/audits/CRICKIQ_VISUAL_DESIGN_AUDIT.md`
3. Updated brand and design documentation.
4. Fully implemented content and visual refinements.
5. Before-and-after screenshots of all major screens.
6. Test and build results.
7. `docs/audits/CRICKIQ_PRODUCT_POLISH_REPORT.md`

The final report must distinguish:

- Issues identified.
- Issues fixed.
- Issues intentionally retained.
- Issues deferred.
- Remaining risks.

## Quality Benchmark

A new visitor should be able to:

1. Understand what CrickIQ is within a few seconds.
2. Start today's game without needing instructions.
3. Understand every hint and action.
4. Complete the game without confusion.
5. Understand the result immediately.
6. Share the result naturally.
7. Want to return tomorrow.

The finished product should feel intentional, human-written, visually coherent and unmistakably CrickIQ.

**Do not optimize for the number of changes made. Optimize for the quality and clarity of the resulting product.**