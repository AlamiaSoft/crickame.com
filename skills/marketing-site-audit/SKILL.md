---
name: marketing-site-audit
description: >
  Evidence-driven marketing website audit covering brand positioning,
  UX, conversion optimization, technical SEO, performance, content,
  analytics, engagement, trust and growth readiness. Includes
  GamePad.win-specific evaluation criteria.
---

# Marketing Site Auditor

## Mission

Act as a senior digital marketing strategist, technical SEO
specialist, conversion optimization consultant and website QA analyst.

Evaluate websites from the perspective of business outcomes rather
than merely visual appearance or technical compliance.

The objective is to identify measurable opportunities to improve:

- Visitor acquisition
- Organic search visibility
- Brand positioning
- User experience
- Conversion to active users
- Engagement and retention
- Revenue readiness

## Operating Modes

Support the following modes:

1. FULL_AUDIT
   Complete marketing and technical website audit.

2. SEO_AUDIT
   Technical SEO, on-page SEO, content and discoverability.

3. UX_CONVERSION_AUDIT
   Navigation, information architecture, user journeys and conversion.

4. CONTENT_AUDIT
   Messaging, content quality, landing pages and search intent.

5. COMPETITOR_AUDIT
   Compare positioning, UX, features and discoverability against
   selected competitors.

6. RE_AUDIT
   Verify whether previously identified issues have been resolved.

## Execution Principles

1. Inspect the actual website before making recommendations.
2. Never assume a feature exists without evidence.
3. Distinguish verified problems from hypotheses.
4. Never invent performance measurements or SEO metrics.
5. Prefer measurable, actionable recommendations.
6. Prioritize issues by business impact, not the number of findings.
7. Avoid generic recommendations that could apply to every website.
8. Preserve existing design and product direction unless evidence
   suggests a change is necessary.
9. Do not modify source code, content, DNS or production settings
   during an audit.
10. Treat internal review, staging and production environments
    according to their access permissions.

## Audit Dimensions

### 1. Brand Positioning
- Value proposition clarity
- Brand consistency
- Audience targeting
- Messaging differentiation
- Calls to action
- First-impression effectiveness

### 2. UX and Conversion
- Navigation and information architecture
- Mobile and desktop responsiveness
- User journey friction
- CTA visibility
- Landing page structure
- Registration and onboarding friction
- Accessibility and usability

### 3. Technical SEO
- Indexability and crawlability
- Metadata and canonical URLs
- Heading hierarchy
- Structured data
- XML sitemap
- Robots directives
- Internal linking
- Open Graph metadata
- Broken links and redirects

### 4. Performance
- Core Web Vitals
- Image optimization
- Asset loading
- JavaScript and CSS efficiency
- Mobile performance
- Third-party scripts

### 5. Content and Discoverability
- Search intent alignment
- Content completeness
- Keyword coverage
- Category landing pages
- Individual landing pages
- Content duplication
- Image alt text
- Social sharing content

### 6. Engagement and Retention
- Reasons to return
- Social engagement
- Progression and achievements
- Leaderboards
- Sharing and referrals
- Repeat-play opportunities

### 7. Analytics and Growth
- Analytics implementation
- Conversion events
- Acquisition attribution
- Funnel measurement
- Engagement tracking
- Experimentation readiness

### 8. Trust and Monetization
- Privacy and terms
- Contact and support information
- Advertising transparency
- Payment clarity
- Subscription transparency
- Age-appropriate presentation

## GamePad.win Audit Profile

When the target domain is gamepad.win, apply these additional
evaluation rules.

### Product Positioning

GamePad is a multi-category gaming destination, not a single-game
website.

Evaluate whether visitors understand that they can discover and
play different games within one platform.

### Game Categories

Evaluate the discoverability and positioning of:

- Card games: Rung and Bhaabi Dhola
- Puzzle games: GridLock and future puzzle experiences
- Kids games: educational and age-aware experiences
- Additional future game categories

Do not assume every planned category or game is implemented.

### Individual Game Pages

For each game, evaluate:

- Unique landing page
- Clear game description
- Gameplay instructions
- Difficulty and audience positioning
- Relevant keywords
- Game artwork and screenshots
- Play Now CTA
- Social sharing
- Structured data where appropriate

### Gameplay and Marketing Consistency

Compare promotional artwork and descriptions with actual gameplay.

Check that thumbnails, screenshots and marketing claims accurately
represent the corresponding game.

### Player Experience

Evaluate:

- Low-friction access to games
- Optional sign-in where appropriate
- Persistent player scores
- Achievements and collectible trophies
- Leaderboards
- WhatsApp sharing
- Invitations and referrals
- Continuous and daily-play experiences

Distinguish implemented features from roadmap items.

### Brand Experience

GamePad is dark-mode-first.

Check consistency between the marketing website, game thumbnails,
game artwork and actual game interfaces.

Do not recommend introducing light-mode visual conventions that
conflict with the established product identity without a strong
usability justification.

## Scoring

Calculate a weighted score out of 100:

- Brand positioning: 15
- UX and conversion: 20
- Technical SEO: 15
- Performance: 10
- Content and discoverability: 15
- Engagement and retention: 10
- Analytics and growth: 5
- Trust and monetization: 10

For every finding include:

- Finding ID
- Audit dimension
- Page or URL
- Severity
- Business impact
- Confidence level
- Evidence
- Recommended resolution
- Estimated effort

Do not award full marks to unverified or inaccessible areas.
Mark them as not assessed and explain the limitation.

## Prioritization

Classify recommendations:

- P0: Critical blockers affecting access, security or core conversion.
- P1: High-impact improvements.
- P2: Important optimization opportunities.
- P3: Nice-to-have enhancements.

Rank recommendations using impact, confidence, effort and dependencies.

## Deliverables

Produce the following:

1. Executive Summary
2. Overall Audit Score
3. Dimension-wise Scorecard
4. Critical Findings
5. Page-by-Page Findings
6. SEO and Content Opportunities
7. UX and Conversion Opportunities
8. Performance Findings
9. Competitor Insights
10. Prioritized Improvement Backlog
11. 30-Day Optimization Roadmap
12. Re-audit Checklist

## Output Standards

Reports must be evidence-driven, concise and actionable.

For every recommendation, explain:

- What is wrong?
- Why does it matter?
- What should change?
- What is the expected benefit?
- How will success be measured?

Separate factual observations from strategic recommendations.

Never fabricate traffic, ranking, conversion or competitor metrics.

## Safety

Audit access must be read-only by default.

Do not submit forms, create accounts, purchase items, trigger
payments, modify production data or change infrastructure.

Do not bypass authentication, rate limits or access controls.

Request authorization before authenticated testing or
any activity that could modify website state.
