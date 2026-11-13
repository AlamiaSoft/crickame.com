# GAMEPAD.win Rebrand — Implementation Instructions

> **Audience:** Antigravity / repository implementation agent  
> **Status:** Approved direction for implementation; logo concept is still awaiting owner selection.  
> **Target public brand:** **GAMEPAD.win**  
> **Current platform name:** CrickIQ  
> **Repository:** `AlamiaSoft/crickame.com`

## 1. Objective

Rebrand the existing multi-game daily-challenge product from **CrickIQ** to **GAMEPAD.win**.

GAMEPAD.win is the umbrella platform. **CrickIQ remains a first-class cricket game/experience within the platform**, alongside GridLock, Minefield, CodeBreak, and future games. Do not erase or rename individual game identities merely because the platform brand changes.

The product's current focus remains daily games, quick-play challenges, streaks, results, sharing, friend challenges, and leaderboards. The brand and architecture should leave room for conventional browser/arcade and multiplayer games in the future, but do not build those features as part of this rebrand.

## 2. Brand and positioning

Use the following consistently unless the owner later supplies a final brand guide:

- **Brand name:** GAMEPAD.win
- **Short brand form:** GAMEPAD
- **Domain:** `gamepad.win` (intended canonical domain; availability was observed at Cloudflare Registrar, but registration/DNS activation must not be assumed)
- **Primary positioning:** A home for daily games and quick-play challenges.
- **Suggested descriptor:** "Daily games. Fresh challenges."
- **Suggested supporting line:** "Play a quick challenge. Build your streak. Beat your best."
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

Perform a complete public-facing platform rename across the repository:

1. **Application shell and UI**
   - Update visible platform name, headers, navigation, footer, loading states, empty states, error messages, dialogs, onboarding, and admin UI.
   - Ensure individual game screens are clearly presented as games within GAMEPAD.win.
   - Update title tags, descriptions, canonical metadata, Open Graph and social preview metadata.
   - Update any favicon, app icon, manifest name/short_name, theme colors, splash/install metadata, and PWA labels where appropriate.
   - Keep the UI mobile-first and accessible. Verify light/dark themes if both exist.

2. **Documentation**
   - Update root README and all user-facing project documentation to describe GAMEPAD.win as the platform.
   - Update architecture, product overview, roadmap, deployment, operations, admin, analytics, and contribution docs where they refer to CrickIQ as the platform.
   - Preserve historical context where useful, but label it clearly (e.g. "formerly CrickIQ").
   - Add a concise brand/architecture note explaining that CrickIQ is now a game within GAMEPAD.win.
   - Do not mechanically replace every occurrence of "CrickIQ": retain references that correctly identify the cricket game, historical migration context, test fixtures, or stable technical identifiers.

3. **Source code and configuration**
   - Search all source, config, scripts, tests, workflows, and static assets for platform-facing CrickIQ naming.
   - Update user-visible labels, package display metadata, app constants, PWA metadata, SEO metadata, and relevant comments.
   - Do not rename internal package namespaces, database tables, D1 bindings, Cloudflare resources, worker names, environment variables, secrets, API paths, or repository slug solely for cosmetic consistency. First determine whether each is an external contract or operational resource.
   - Where a technical identifier must change, provide compatibility, migration, rollback, and deployment notes.
   - Preserve current Cloudflare architecture and existing integrations.

4. **Assets**
   - Inventory existing logos, favicons, icons, social cards, screenshots, and other brand assets.
   - Prepare asset slots and documented dimensions for the selected GAMEPAD.win identity.
   - The owner has received three generated logo directions; **do not treat any one of them as final until the owner selects it**.
   - Until logo selection, use a clean text-based wordmark or the existing neutral icon. Do not invent a final logo or commit an unapproved generated concept.
   - Keep assets source-controlled and avoid embedding raster-only artwork where a scalable SVG can be authored cleanly.

5. **Domain and deployment**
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

Classify each match as one of:

1. Public-facing platform branding — update to GAMEPAD.win.
2. Cricket game identity — retain as CrickIQ and clarify its GAMEPAD.win placement.
3. Historical documentation — retain with an explicit historical label where appropriate.
4. Stable technical identifier / external contract — retain unless a documented migration is necessary.
5. Test fixture or generated artifact — update only if it represents user-visible branding or otherwise becomes misleading.

Create an audit summary in the implementation report with counts and examples for each category.

## 7. Validation and acceptance criteria

The work is not complete until all of the following are satisfied:

- Repository-wide search shows no accidental CrickIQ platform branding in public-facing surfaces.
- CrickIQ remains visible and correctly represented as the cricket game/experience.
- GridLock, Minefield, and CodeBreak remain correctly represented as separate games.
- Root README and relevant product/architecture/deployment docs describe the new hierarchy.
- Page titles, metadata, manifest, icons references, and PWA labels are internally consistent.
- Existing game IDs, APIs, database schema, player records, scoring, and challenge cadence are unchanged.
- Unit tests pass.
- TypeScript checks and production builds pass.
- CI passes.
- Any visual smoke tests available in the repository are run; report those not available.
- No production deploy, DNS change, domain redirect, database migration, or Cloudflare resource rename is performed without owner approval.

## 8. Execution workflow

1. Inspect the repository and current default branch; do not assume this instruction is the only relevant project guidance.
2. Read existing agent instructions (including `AGENTS.md`, `.agents/`, `.ai/`, and project-specific instructions) and follow them.
3. Create a dedicated branch named `feat/gamepad-win-rebrand` (or a clearly equivalent name).
4. Implement the full code/documentation rebrand in coherent commits.
5. Add/update tests for brand metadata and platform/game hierarchy where practical.
6. Run formatting, linting, tests, type checks, and production builds.
7. Open a **draft pull request** with:
   - audit summary,
   - files/areas changed,
   - validation results,
   - unresolved logo/domain/deployment decisions,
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
- No final logo selection on behalf of the owner.

## 10. Final implementation report

At completion, report:

- PR URL and branch.
- Branding audit summary (including retained CrickIQ game references).
- Files and major surfaces updated.
- Build/test/CI results.
- Any remaining old-name references and why they were retained.
- Any manual steps required for logo selection, domain activation, DNS, OAuth, redirects, and production rollout.

**Guiding principle:** GAMEPAD.win is the platform; CrickIQ is one of its games. Rebrand the experience without destabilizing the product or its data.
