# GAMEPAD.win — Creator Platform, Remix Templates & AI Game Studio

**Status:** Owner-approved product direction — 25 November 2026  
**Repository:** `AlamiaSoft/crickame.com`  
**Working branch:** `revamp/platform-foundation`  
**Scope:** User-generated games, GDevelop authoring, curated/remixable templates, AI-assisted game creation, and publishing into the GamePad catalogue.

## 1. Product decision

GAMEPAD.win will evolve from a platform that hosts first-party games into a platform where people can **discover, play, create, remix, and publish games**.

The platform will support two complementary creation paths:

1. **Visual/no-code creation:** GDevelop as an optional creator engine for conventional 2D/3D games. Users can start from GamePad originals, properly licensed community templates/examples, or their own projects; customize them; and publish to GamePad.
2. **AI-assisted/vibe creation:** users describe a game conversationally and collaborate with GamePad AI agents to create, modify, test, and publish it. Agents use platform-approved tools, reusable skills, and engine-specific knowledge.

Both paths publish into the same GamePad catalogue, player experience, discovery system, moderation workflow, and creator identity.

This is an expansion of the existing GamePad architecture—not a replacement for the GamePad Base Engine, Card/Puzzle/Kids category engines, DOM/CSS/SVG-first rendering, or the optional Phaser rendering adapter.

## 2. Preserve the existing platform direction

The following remain authoritative:

- GamePad Base Engine and category engines remain the foundation for first-party lightweight games, card games, puzzles, daily challenges, and Kids experiences.
- GDevelop is an **optional creator engine**, not a replacement runtime for existing GamePad games.
- Phaser remains an optional rendering/game framework behind the existing GamePad adapter. It may be a target for AI-generated games where its capabilities are appropriate.
- Do not introduce PixiJS as a baseline dependency or create a second platform backend merely to support creators.
- The platform owns creator identity, project records, permissions, asset references, version history, publishing, discovery, moderation, analytics, and safety policy.
- Game engines own their respective authoring/runtime formats and mechanics. Engine-specific adapters bridge them to GamePad.
- A published game must not require the original editor to be available at play time. Publish a validated, versioned, self-contained build or runtime package.

## 3. Creator journeys

### 3.1 Start from a template

1. Browse the GamePad template gallery.
2. Inspect preview, genre, difficulty, supported devices, engine, author, license, and remix permissions.
3. Select **Use template**.
4. GamePad creates a new project derived from the selected template, preserving source attribution and provenance.
5. Open the project in its compatible editor: GamePad Remix Studio, GDevelop, or an AI-assisted workspace.
6. Customize, preview, validate, and publish.

### 3.2 Create with GDevelop

- Host or integrate a supported GDevelop web editor as an optional authoring experience.
- Support GamePad account/project handoff, project persistence, asset handling, and a controlled publish/export flow.
- Users can start from GDevelop examples/community projects only when their redistribution, modification, and asset licenses permit the intended use.
- Build original GamePad templates in GDevelop and curate external examples with explicit provenance and license metadata.
- Do not assume the GDevelop editor can be white-labelled or detached from its cloud services without engineering work. Prove the editor integration and service boundaries in a bounded spike before committing to a fork.

### 3.3 Create with an AI agent

A user describes the desired game in natural language, for example:

> Create a cozy 2D delivery game. The player rides a bicycle, collects parcels, avoids traffic, and unlocks new neighborhoods. Start with three short levels.

The agent should:
1. Clarify only material ambiguities and propose a concise game plan.
2. Select a supported engine/template and explain the choice.
3. Generate or modify structured project files and assets through scoped tools.
4. Run build, type, gameplay-rule, asset, and browser checks.
5. Launch a preview and let the user request changes conversationally.
6. Show a change summary and request confirmation before publishing.
7. Publish a versioned game to GamePad after validation and required moderation gates.

The agent must work against a real project workspace and produce inspectable changes. It must not merely return code snippets or claim a game works without executing verification.

### 3.3.1 Adaptive discovery and persistent Game Design Document

The Game Director should guide a staged, adaptive conversation before implementation—not present a long intake form.

- Ask one meaningful question at a time. Begin with the game idea, then discover audience/age where relevant, world and theme, genre, core loop/objective, player actions and controls, target devices, visual/audio direction, progression, scope, accessibility, and safety constraints.
- Adapt follow-up questions to prior answers. Skip details already supplied; accept free-form answers and offer examples or sensible choices to creators who need guidance.
- Summarize the design and ask the creator to approve or correct it before implementation. Do not keep interviewing once the brief is sufficiently clear.
- Let experienced creators skip discovery, paste an existing specification, or import a GDD. Ask for clarification only when a material ambiguity blocks safe or correct implementation.
- Persist an approved, versioned GDD as project data—not merely chat history. Keep both a human-readable brief and a structured representation containing concept, audience, world, mechanics, gameplay loop, controls, platforms, art/audio direction, levels/progression, constraints, scope, assumptions, and acceptance criteria.
- Allow decisions to be revised later. Preserve revision history, identify downstream work affected by a change, and ensure agents use the latest approved GDD rather than stale conversation context.
- Model the lifecycle explicitly, for example: `discovery → brief_draft → approval → plan → build → preview/playtest → iteration → publish_review → published`. Record material transitions and approvals.
- The Game Director owns the conversation and approval state; the Game Designer capability helps turn the brief into mechanics and acceptance criteria. These may initially be capabilities of one orchestrated agent, not separate autonomous agents.

### 3.4 Remix and publish

- Every project has an owner, source/template relationship, engine and engine version, project version, visibility, and explicit remix permissions.
- Remixing creates a distinct project and does not mutate the source project.
- Preserve attribution, license obligations, and lineage across multiple remix generations.
- Publishing creates an immutable build/version. Updating a project creates a new version; it must not silently mutate an already published build.
- A creator may publish public, unlisted, or private projects where the account and product policy permit.
- Public games enter the same GamePad catalogue and player shell as first-party games, with clear creator attribution and reporting controls.

## 4. Template ecosystem

Template sources:

1. **GamePad Originals:** first-party templates created and maintained by GamePad.
2. **Curated Community Templates:** third-party GDevelop projects/examples or other engine projects reviewed for compatibility, license, asset rights, quality, and safety.
3. **Creator Templates:** user-published projects explicitly offered for reuse/remixing.

Initial GamePad Originals should cover a small range of distinct mechanics (for example platformer, endless runner, shooter, puzzle/logic, and quiz/trivia). The initial target is 5–10 polished GDevelop templates, not a large low-quality catalogue.

A template record should eventually capture:
- Stable template/project ID and immutable source version.
- Engine, engine version, format/schema version, and required runtime adapter.
- Genre, tags, supported input modes, device requirements, and preview media.
- Author/creator attribution and source URL where relevant.
- Code, asset, font, audio, and other third-party license metadata.
- Remix/redistribution permissions and required attribution.
- Safety/content rating and moderation status.
- Required capabilities, permissions, and external network dependencies.

A project is not eligible for the public template gallery merely because it can be opened by an editor. License and asset rights must be reviewed separately.

## 5. AI agent system

The AI Game Studio should use a coordinator/orchestrator with bounded specialist capabilities. Avoid a swarm of unconstrained agents sharing unrestricted filesystem or platform access.

Initial logical roles (they may be implemented as one orchestrated agent with tools before becoming separate agents):

- **Game Director / Orchestrator:** owns conversation, requirements, plan, task routing, and user approvals.
- **Game Designer:** turns the brief into a gameplay loop, mechanics, levels, controls, progression, and acceptance criteria.
- **Engine Specialist:** selects and works within the chosen engine's project conventions and APIs.
- **Gameplay Implementer:** creates or modifies game logic and configuration.
- **Art/Asset Assistant:** prepares asset briefs, generates/organizes assets where supported, and checks dimensions/formats/license provenance.
- **QA / Playtest Agent:** runs automated checks, exercises gameplay, identifies defects, and reports evidence.
- **Release Assistant:** prepares metadata, screenshots, content labels, changelog, and publish request; cannot bypass moderation or user confirmation.

Start with one coordinator and a small number of well-defined tool-backed capabilities. Split agents only when separation improves reliability, permissions, or measurable quality.

## 6. Tools and skills

Tools are executable, permissioned operations. Skills are reusable instructions, domain knowledge, workflows, constraints, and references that teach agents how to use tools and produce quality results.

### Candidate platform tools

- `gamepad_creator_get_project`
- `gamepad_creator_create_project`
- `gamepad_creator_fork_template`
- `gamepad_creator_list_templates`
- `gamepad_creator_get_project_files`
- `gamepad_creator_apply_patch`
- `gamepad_creator_manage_assets`
- `gamepad_creator_run_build`
- `gamepad_creator_run_tests`
- `gamepad_creator_start_preview`
- `gamepad_creator_get_preview_status`
- `gamepad_creator_validate_publish`
- `gamepad_creator_request_publish`

These are conceptual names, not approved API contracts. Define typed schemas, authentication, authorization, audit events, rate limits, idempotency, and error semantics through Spec Kit before implementation.

Expose appropriate capabilities through the existing GamePad agent-native architecture (WebMCP and Remote MCP). Reuse the existing three-tier model: Base Platform tools → Category/Creator tools → Engine/game-specific tools. Do not create a competing MCP gateway or bypass existing command authorization.

### Initial skill library

- **gamepad-game-design:** gameplay loop, mechanics, pacing, difficulty, accessibility, and acceptance criteria.
- **gamepad-template-selection:** match user intent to approved templates and engine capabilities.
- **gdevelop-authoring:** GDevelop project structure, scenes, objects, events, behaviors, extensions, preview, and export conventions.
- **phaser-authoring:** Phaser project structure, scenes, assets, input, physics, lifecycle, and GamePad adapter constraints.
- **gamepad-assets:** asset specifications, import pipeline, optimization, attribution, and license checks.
- **gamepad-game-testing:** deterministic rule tests, build checks, browser playtests, responsive checks, and regression evidence.
- **gamepad-publishing:** metadata, versioning, visibility, moderation, provenance, and release checklist.
- **gamepad-kids-safety:** child-appropriate content, interaction, privacy, and prohibited capabilities for Kids projects.

Skills must be versioned, tested, engine/version-aware, and loaded according to the selected project. Do not embed credentials or grant permissions through skill text.

## 7. Execution, trust, and safety boundaries

User-created and AI-generated games are untrusted content.

- Keep creator editing/workspaces separate from production platform services.
- Run generated code/builds in disposable, resource-limited sandboxes with no production secrets and no unrestricted network access.
- Publish immutable artifacts to isolated game execution origins; never execute arbitrary creator JavaScript on the main portal origin.
- Use strict iframe sandboxing, CSP, origin separation, upload validation, malware scanning, quotas, and runtime abuse controls.
- The game iframe must not receive platform session cookies, admin credentials, or privileged API tokens.
- Expose only scoped, user-authorized platform capabilities through explicit bridges; validate every request server-side.
- Apply content moderation, user reporting, age/content suitability, and review requirements before public listing.
- Kids projects must inherit the existing Kids safety and guardian policy; no unrestricted external links, chat, purchases, or financial tools.
- AI agents may edit only the active project workspace and approved assets. Publishing, visibility changes, external integrations, and destructive operations require explicit authorization/confirmation.
- Preserve audit history of agent actions, tool calls, patches, test results, and publish approvals.
- Enforce spend/token/time quotas and per-project resource limits.

## 8. Product boundaries and non-goals

Initial scope:
- Template gallery and project forking.
- GDevelop integration proof and a small set of GamePad-owned GDevelop templates.
- A bounded AI-assisted creation prototype for one selected engine/template family.
- Shared project/version/publish contracts and public GamePad catalogue integration.

Not initial scope:
- Rebuilding all GDevelop editor functionality.
- Forking GDevelop before a successful integration spike.
- Supporting every game engine or arbitrary uploaded executable.
- Fully autonomous public publishing without user confirmation and moderation.
- An unrestricted agent swarm or arbitrary shell/network access.
- Replacing existing first-party GamePad engines or rewriting current games in GDevelop.

## 9. Success measures

- A new creator can fork a template, make a meaningful change, preview, and publish without engineering assistance.
- A user can describe a bounded game change and see the agent implement and verify it in a preview.
- Published games load through the normal GamePad play experience without requiring the editor.
- Template attribution and remix lineage remain correct across multiple generations.
- Agent changes are reviewable and reversible.
- Untrusted games cannot access the main platform origin, privileged APIs, or other creators' projects.
- Creator activation, time-to-first-preview, time-to-first-publish, successful build rate, remix rate, and published-game retention can be measured.

## 10. Related architecture and execution documents

- [GamePad Platform Revamp](../platform-revamp/README.md)
- [Master Platform DAG](../platform-revamp/DAG.md)
- [Agent-native WebMCP architecture (GP-ADR-013)](../platform-revamp/GP-ADR-013-agent-native-webmcp.md)
- [GamePad Game Authoring Contract](./GAMEPAD-GAME-AUTHORING-CONTRACT.md)
- [Current Product Direction](./GAMEPAD-PLATFORM-DIRECTION.md)

The creator-platform workstream and its dependency-ordered tasks are tracked as **P14** in the master DAG.


## 11. Phaser AE and external coding-agent interoperability

Phaser AE is a useful reference implementation for an agent-native game-creation workflow, but it must not be confused with the open-source Phaser library or treated as a required GamePad dependency.

Its public workflow demonstrates two capabilities worth adopting:

1. **Bring your own coding agent:** a creator can use an existing local agent (for example Claude Code, Codex, Cursor, Antigravity, or another supported agent) to build a game in a local project workspace. Phaser AE's CLI installs an agent-specific skill, provisions the required engine/packs, and exposes project commands.
2. **A creative production toolbox:** focused tools cover the design brief, game specification, controls, world, characters, mood board, images, sprites, vector art, textures, layers, 3D models, logos, title screens, game UI, shaders, video, music, sound effects, and synthesis. Tools can be used directly or through an agent, with outputs flowing into the game project.

### GamePad product requirements derived from this model

- Support both **GamePad-hosted AI creation** and **bring-your-own-agent (BYOA)** workflows. A creator should not have to abandon their preferred coding agent to publish on GamePad.
- Explore a GamePad CLI that can authenticate a creator, create/clone/open a GamePad project, fetch the approved brief/GDD and agent instructions, install or expose GamePad skills, sync permitted project files/assets, run local validation, upload a build, and request publication.
- Keep the local workspace creator-controlled. The CLI must use scoped, revocable credentials and explicit project permissions; it must not expose production secrets or unrestricted platform administration.
- Publish through GamePad's own build validation, immutable artifact, moderation, catalogue, identity, analytics, and runtime-isolation pipeline. An external agent or local CLI must never bypass these controls.
- Define a stable, engine-neutral project manifest and machine-readable, versioned GDD. Engine adapters may add engine-specific manifests and instructions.
- Provide a capability-based creative tools layer. Tools may be native GamePad services, local integrations, or approved third-party providers. Agents should discover available capabilities and constraints rather than assume every tool exists for every project.
- Treat image, sprite, character, world, UI, music, sound, video, shader, and 3D generation as distinct capabilities with explicit input/output schemas, usage limits, cost disclosure, asset metadata, provenance, and licensing.
- Allow a creator to use external tools and import assets where rights permit. Preserve source/provider, creator, generation/edit history where available, license/usage terms, and any required attribution.
- Make generated and imported assets first-class project resources that can be previewed, replaced, versioned, and reused across builds.
- Keep a human-readable design brief and a structured GDD in the project. The brief is the creator-facing summary; the GDD is the implementation contract consumed by agents and validators.

### Phaser AE integration boundary

Phaser AE's CLI, account authentication, engine downloads, expansion packs, hosted design tools, credits, and publishing service are external product dependencies. Do not assume that they are open source, self-hostable, API-accessible, or redistributable. Verify each capability, license, terms, API, and technical boundary before proposing direct integration.

GamePad should initially support Phaser as an optional engine target through its own adapter and build/runtime contract. A later optional Phaser AE interoperability experiment may test local agent workflows or asset import/export, but GamePad must remain fully usable without a Phaser account or Phaser AE service. Never make Phaser AE-generated assets or proprietary packs mandatory for GamePad templates.

### Agent setup and lifecycle

The GamePad BYOA experience should be designed around a small, portable project contract:
- Project root contains a GamePad manifest, approved brief/GDD, engine-specific instructions, and the game source.
- Agent instructions are provided in standard files such as `AGENTS.md` and, where useful, agent-specific skill packages.
- The CLI detects supported local agents where feasible, but does not require one particular vendor or agent runtime.
- The creator chooses which local agent to use and approves local file/network permissions.
- Local builds are untrusted until uploaded and revalidated in GamePad's controlled build environment.
- Sync conflicts, project ownership, asset uploads, build provenance, and publish approvals are explicit and auditable.

This is a product capability to validate incrementally—not a commitment to support every coding agent or engine in the first release.
