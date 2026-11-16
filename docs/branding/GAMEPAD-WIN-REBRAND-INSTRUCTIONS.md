# GAMEPAD.win Rebrand — Implementation Instructions

> **Audience:** Antigravity / repository implementation agent  
> **Status:** Brand direction and logo option selected by owner.  
> **Target public brand:** **GAMEPAD.win**  
> **Current platform name:** GAMEPAD.win (formerly CrickIQ)  
> **Repository:** `AlamiaSoft/crickame.com`  
> **Authoritative brand assets and guidelines:** `docs/brand/`

> **Current product-direction override (16 November 2026):** Read `docs/product/GAMEPAD-PLATFORM-DIRECTION.md` before acting on this older rebrand brief. That document supersedes conflicting statements here about active games, archived cricket content, platform positioning, and typography. The active product focus is daily board games and Kids; cricket-related games/quizzes are archived and must not be surfaced or reactivated without explicit owner approval. The approved typography is Space Grotesk + Nunito Sans, with Nunito scoped to Kids where appropriate. This file remains useful for the approved logo, palette, rebrand safety, technical compatibility, and deployment constraints.

## 1. Objective

Rebrand the existing multi-game daily-challenge product from **CrickIQ** to **GAMEPAD.win**.

GAMEPAD.win is the umbrella platform. **CrickIQ remains a first-class cricket game/experience within the platform**, alongside GridLock, Minefield, CodeBreak, and future games. Do not erase or rename individual game identities merely because the platform brand changes.

The product's current focus remains daily games, quick-play challenges, streaks, results, sharing, friend challenges, and leaderboards. The brand and architecture should leave room for conventional browser/arcade and multiplayer games in the future, but do not build those features as part of this rebrand.

## 2. Approved brand direction and source of truth

The owner has selected **Logo Option 2** (the clean controller mark with the GAMEPAD.win wordmark and the "Daily Games & Quick-Play Challenges" positioning) as the approved direction.

The owner has specified **`docs/brand/gamepad-logo_resized.webp`** as the production logo asset to use. This exact file is the selected, optimized WebP logo. Treat it as the authoritative logo artwork. Use the rest of `docs/brand/` as the source for any accompanying color definitions, typography, visual rules, and brand guidance.

Before implementation:

1. Inspect every relevant file in `docs/brand/` and read its README/guidelines if present.
2. Use `docs/brand/gamepad-logo_resized.webp` as the selected Option 2 logo. Do not substitute another generated concept or an older CrickIQ logo.
3. Inspect the actual WebP dimensions, aspect ratio, transparency/background, and visual quality before integrating it. Preserve its aspect ratio; do not stretch, crop, recolor, or alter the master.
4. Use the actual documented colors, typography, spacing, and visual guidance from `docs/brand/`. Do not guess or substitute colors based only on the generated preview.
5. If an expected specification or size-specific asset is missing, document the gap and create only necessary derived assets in the app's asset directory. Keep the supplied WebP unchanged as the master. Do not assume the WebP is suitable for every favicon, maskable-icon, or social-card use without checking its dimensions and background.

If files in `docs/brand/` appear inconsistent with this instruction, the most recently owner-committed brand guide/assets in `docs/brand/` take precedence. Report any genuine ambiguity rather than silently choosing.

### Brand and positioning

- **Brand name:** GAMEPAD.win
- **Short brand form:** GAMEPAD
- **Domain:** `gamepad.win` (intended canonical domain; availability was observed at Cloudflare Registrar, but registration/DNS activation must not be assumed)
- **Primary positioning:** A home for daily games and quick-play challenges.
- **Approved supporting positioning in the selected logo:** "Daily Games & Quick-Play Challenges" (use the exact capitalization/punctuation present in the authoritative brand asset/guidelines).
- **Brand voice:** Clear, energetic, welcoming, competitive without gambling language.
- **Avoid:** Positioning the platform as cricket-only, puzzle-only, esports-only, or a controller-required gaming service.

Do not imply cash prizes, gambling, guaranteed rewards, or paid competitive advantages. Do not add monetization or credits as part of the rebrand.

## 3. Brand hierarchy

Implement this information architecture:

- **GAMEPAD.win** — platform, discovery, player identity, daily challenge system, streaks, leaderboards, sharing, analytics, and admin.
- **CrickIQ** — cricket game/experience within GAMEPAD.win. Preserve its existing gameplay and identity.
- **GridLock** — existing game identity.
- **Minefield** — existing game identity.
- **CodeBreak** — existing game identity.

Game names, game IDs, adapter IDs, challenge IDs, persisted records, analytics event identifiers, API routes, and database keys are product/data contracts. Preserve them unless a change is technically unavoidable and accompanied by a safe migration and compatibility plan.

## 4. Scope of the rebrand

Perform a complete public-facing platform rename across the repository.

1. **Application shell and UI**
   - Update visible platform name, headers, navigation, footer, loading states, empty states, error messages, dialogs, onboarding, and admin UI.
   - Ensure individual game screens are clearly presented as games within GAMEPAD.win.
   - Update title tags, descriptions, canonical metadata, Open Graph and social preview metadata.
   - Update favicon, app icon, manifest name/short_name, theme colors, splash/install metadata, and PWA labels using the approved assets and tokens from `docs/brand/`.
   - Apply the approved identity consistently across light and dark modes. Do not simply recolor every surface: preserve contrast, accessibility, semantic status colors, and clear visual hierarchy.
   - Keep the UI mobile-first and accessible.

2. **Design system and theme**
   - Audit the current theme implementation, CSS variables, design tokens, component variants, typography, spacing, shadows, borders, and light/dark modes.
   - Translate the approved brand specifications in `docs/brand/` into the application's central design-token system. Avoid scattered hard-coded brand colors.
   - Use the approved logo's palette as the foundation for platform-level brand colors, but distinguish brand colors from semantic colors (success, warning, error, info).
   - Update shared components and application shell so the whole product feels coherent with the selected logo.
   - Retain restrained neutral surfaces and readable text; do not flood the interface with accent colors.
   - Keep game-specific accents configurable and subordinate to the shared platform design system. Do not force every game to use identical accent colors if its established identity benefits from a distinct accent.
   - Add or update design documentation describing tokens, usage rules, and light/dark behavior based on the actual implementation.

3. **Documentation**
   - Update root README and all user-facing project documentation to describe GAMEPAD.win as the platform.
   - Update architecture, product overview, roadmap, deployment, operations, admin, analytics, and contribution docs where they refer to CrickIQ as the platform.
   - Preserve historical context where useful, but label it clearly (e.g. "formerly CrickIQ").
   - Add a concise brand/architecture note explaining that CrickIQ is now a game within GAMEPAD.win.
   - Reference `docs/brand/` as the source of truth for brand assets and visual guidelines.
   - Do not mechanically replace every occurrence of "CrickIQ": retain references that correctly identify the cricket game, historical migration context, test fixtures, or stable technical identifiers.

4. **Source code and configuration**
   - Search all source, config, scripts, tests, workflows, and static assets for platform-facing CrickIQ naming.
   - Update user-visible labels, package display metadata, app constants, PWA metadata, SEO metadata, and relevant comments.
   - Do not rename internal package namespaces, database tables, D1 bindings, Cloudflare resources, worker names, environment variables, secrets, API paths, or repository slug solely for cosmetic consistency. First determine whether each is an external contract or operational resource.
   - Where a technical identifier must change, provide compatibility, migration, rollback, and deployment notes.
   - Preserve current Cloudflare architecture and existing integrations.

5. **Assets**
   - Inventory existing logos, favicons, icons, social cards, screenshots, and other brand assets.
   - Use `docs/brand/gamepad-logo_resized.webp` as the production logo master supplied by the owner.
   - Use this exact WebP in the application wherever its dimensions and background are appropriate (e.g. primary header/brand display).
   - Produce only additional application-specific exports that are genuinely required (e.g. favicon, PWA icons, social preview). Derive them from the supplied master where technically appropriate; document source, dimensions, and any limitations.
   - Do not replace the supplied WebP with a newly generated logo, another concept, or an unrelated stock/vector symbol. Do not modify or overwrite the master file.
   - If a small-size icon requires a simplified mark that cannot be reliably derived from this WebP, report the limitation and propose the smallest necessary supplemental asset rather than inventing a replacement.

6. **Domain and deployment**
   - Treat `gamepad.win` as the intended canonical domain, not as a verified active domain.
   - Do not change DNS, Cloudflare custom domains, Pages/Workers routes, redirects, certificates, email settings, analytics origins, OAuth callback URLs, or production deployment configuration without explicit owner approval and confirmation that the domain has been registered and configured.
   - Prepare a deployment checklist covering custom domain attachment, redirects from the old domain, canonical URLs, OAuth allowlists, CORS, Turnstile, PWA service-worker scope, sitemap/robots, and analytics.
   - Do not break the existing production URL during this code rebrand.

## 5. Migration and compatibility rules

- Existing game IDs and persisted game data must remain valid.
- Existing player identities, sessions, streaks, scores, leaderboards, and historical analytics must remain intact.
- Do not reset, reseed, or rewrite production data for branding purposes.
- Preserve existing API contracts and client/server compatibility.
- Do not change scoring, game rules, daily UTC challenge cadence, game availability, monetization, or leaderboard eligibility.
- Do not enable draft games or change production game state as part of the rebrand.
- If any identifier migration is proposed, document why it is needed and keep it separate from the display-name migration.

## 6. Required repository audit

Before editing, search the full repository for:

- `CrickIQ`, `Crickiq`, `crickiq`, `crickiq.com`
- Existing app title, descriptions, manifest values, page titles, social metadata, favicon references, and logo assets
- Worker names, package names, environment variables, deployment URLs, OAuth callback URLs, and hard-coded origins
- Existing theme tokens, CSS variables, component themes, hard-coded color values, and light/dark mode definitions

Classify each match as one of:

1. Public-facing platform branding — update to GAMEPAD.win.
2. Cricket game identity — retain as CrickIQ and clarify its GAMEPAD.win placement.
3. Historical documentation — retain with an explicit historical label where appropriate.
4. Stable technical identifier / external contract — retain unless a documented migration is necessary.
5. Test fixture or generated artifact — update only if it represents user-visible branding or otherwise becomes misleading.
6. Existing visual theme token — map to the approved brand system where appropriate; preserve semantic colors and non-brand functional colors.

Create an audit summary in the implementation report with counts and examples for each category.

## 7. Validation and acceptance criteria

The work is not complete until all of the following are satisfied:

- Repository-wide search shows no accidental CrickIQ platform branding in public-facing surfaces.
- CrickIQ remains visible and correctly represented as the cricket game/experience.
- GridLock, Minefield, and CodeBreak remain correctly represented as separate games.
- Root README and relevant product/architecture/deployment docs describe the new hierarchy.
- Page titles, metadata, manifest, icons references, and PWA labels are internally consistent.
- Application theme tokens match the approved brand specifications in `docs/brand/`.
- Light and dark modes are coherent, readable, and accessible; contrast checks are performed for key text and controls.
- Shared components use centralized tokens rather than scattered hard-coded brand colors.
- `docs/brand/gamepad-logo_resized.webp` is used as the approved primary logo without distortion or modification.
- Any derived favicon, PWA, or social assets are suitable for their intended contexts, with source and dimensions documented; unsuitable sizes/backgrounds are called out rather than silently misused.
- Existing game IDs, APIs, database schema, player records, scoring, and challenge cadence are unchanged.
- Unit tests pass.
- TypeScript checks and production builds pass.
- CI passes.
- Visual smoke tests are run on desktop and mobile viewports; report any unavailable browser/E2E coverage.
- No production deploy, DNS change, domain redirect, database migration, or Cloudflare resource rename is performed without owner approval.

## 8. Execution workflow

1. Inspect the repository and current default branch; do not assume this instruction is the only relevant project guidance.
2. Read `docs/brand/` first and treat it as the approved identity source. Also read existing agent instructions (including `AGENTS.md`, `.agents/`, `.ai/`, and project-specific instructions) and follow them.
3. Create a dedicated branch named `feat/gamepad-win-rebrand` (or a clearly equivalent name).
4. Implement the full code, design-system, and documentation rebrand in coherent commits.
5. Add/update tests for brand metadata, design tokens, theme modes, and platform/game hierarchy where practical.
6. Run formatting, linting, tests, type checks, production builds, and available visual checks.
7. Open a **draft pull request** with:
   - audit summary,
   - brand assets/guidelines consumed from `docs/brand/`,
   - design tokens and theme changes,
   - files/areas changed,
   - validation results and visual comparisons,
   - unresolved domain/deployment decisions,
   - rollback and deployment considerations.
8. Do not merge the PR, deploy, alter DNS, or change production Cloudflare resources. Leave it for owner review.

## 9. Explicit non-goals

- No rewrite of the game engine or platform architecture.
- No new game mechanics or game releases.
- No arcade/multiplayer feature implementation.
- No repository slug rename unless separately approved.
- No domain purchase or registrar action.
- No production DNS, routing, redirect, or deployment changes.
- No production database migration or data rewrite.
- No replacement or redesign of the owner-selected Option 2 logo.
- No unrelated product redesign beyond changes required to apply the approved brand coherently.

## 10. Final implementation report

At completion, report:

- PR URL and branch.
- Branding audit summary (including retained CrickIQ game references).
- Confirmation that `docs/brand/gamepad-logo_resized.webp` was used, including its inspected dimensions/aspect ratio and any derived exports; list other `docs/brand/` inputs consumed.
- Brand tokens and light/dark theme changes made.
- Files and major UI/documentation surfaces updated.
- Build/test/CI and accessibility/visual validation results.
- Any remaining old-name references and why they were retained.
- Any manual steps required for domain activation, DNS, OAuth, redirects, and production rollout.

**Guiding principle:** GAMEPAD.win is the platform; CrickIQ is one of its games. Option 2 is the selected logo direction, with `docs/brand/gamepad-logo_resized.webp` as the specified production logo asset. Build the application theme around the actual owner-approved brand materials in `docs/brand/`, without destabilizing the product or its data.
