# GamePad — Game Variants, Custom Rulesets & Premium Deck Themes

**Status:** Proposed product and technical specification  
**Planning branch:** `docs/gamepad-social-rooms-ai-arena`  
**First vertical slice:** Bhaabi Dhola  
**Relationship:** Extends the product vision and game-engine contracts; does not authorize implementation ahead of the revamp plan.

## 1. Product intent

A game title is not always one fixed ruleset. Card games in particular have standard rules, regional traditions, house rules and locally popular variants. GamePad should make those differences first-class, configurable and understandable.

Players should be able to:
1. Select an official ruleset (for example, Standard or a named regional variant) in game settings or room setup.
2. See a concise explanation of what changes before a match begins.
3. Create a private custom variant by adjusting supported rule options.
4. Share that variant with friends and use it in private rooms.
5. Eventually publish, discover, rate and fork community-created variants under a controlled publishing process.

Separately, players should be able to personalize the visual appearance of their playing cards. Launch with **3–5 carefully designed premium deck themes**, selectable by each player.

Rules and visual themes are independent systems: changing a deck design must never change game mechanics; changing a ruleset must not unexpectedly change card appearance.

## 2. Official rulesets and regional variants

### 2.1 Game settings and room configuration

Each game exposes a **Rules & Variant** settings section. It presents:
- Official/default ruleset.
- Supported standard and regional variants.
- A short description and a human-readable differences summary.
- Optional rule settings that are safe to configure.
- A clear indication of whether the selected ruleset is official, community-published or private/custom.

For a friend room, the host selects the ruleset before the match. The room lobby displays the selected ruleset and a compact summary to every participant. Players must acknowledge the selected ruleset before the host starts the match, or at minimum have a clear opportunity to inspect it.

Public matchmaking and ranked competitions use only approved, explicitly identified rulesets. Do not silently mix regional rules in one matchmaking pool.

### 2.2 Ruleset definition

A ruleset is a versioned, validated configuration for a specific game and engine compatibility range. It should include:
- Stable `ruleset_id`, semantic version and display name.
- Game ID and compatible engine/adapter versions.
- Classification: official-standard, official-regional, community-published or private-custom.
- Region/tradition label where appropriate, without implying one region has a single universal rule.
- Declarative rule parameters with defaults, allowed values and constraints.
- Human-readable explanation of each changed rule.
- Author/source, attribution, publication status and timestamps.
- Compatibility, deprecation and migration metadata.

Do not encode every regional variant as a forked game implementation. The engine should evaluate a validated ruleset configuration through shared rule modules and explicit extension points. If a rule genuinely changes turn structure or game semantics beyond the supported configuration model, it requires a deliberate game-adapter capability rather than arbitrary executable code.

### 2.3 Match integrity

At match creation, the server pins:
- Game ID and engine/adapter version.
- Ruleset ID and immutable version.
- Fully resolved effective rule configuration (including defaults).
- Any randomization/seed metadata required for reproducibility.

The server is authoritative. Client settings are untrusted input and cannot change a ruleset after a match starts. Match history, replays, result verification, AI evaluation and tournament records must retain the exact ruleset version used.

## 3. Player-created custom variants

### 3.1 Variant Creator

Provide a guided, no-code **Create a Variant** experience. A creative player should be able to make a distinctive flavor of a familiar game without programming.

Initial authoring tools:
- Start from an official ruleset or duplicate an existing community variant.
- Change only rule parameters exposed by the game's variant schema.
- Use plain-language labels and explanations, not raw JSON.
- Show a live summary of the resulting rules.
- Validate the configuration and explain conflicts or unsupported combinations.
- Save as private/draft and test with friends in a private room.
- Share a read-only variant link/code; recipients can inspect the rules and copy/fork it.

The first release should be configuration-driven. Do not allow arbitrary user-supplied JavaScript, WASM, plugins or executable rules in the game server.

### 3.2 Variant lifecycle and publishing

Suggested lifecycle:
`DRAFT -> PRIVATE_TESTING -> SUBMITTED -> APPROVED/PUBLISHED -> DEPRECATED`

- Private variants can be used in private rooms by their owner and invited players.
- Public discovery requires review against the game's allowed rule schema, fairness constraints, content policy and automated test suite.
- Ranked play/tournaments require explicit approval and a stable published version.
- Variant authors retain attribution; forks preserve lineage and licence information.
- Players can report variants, and moderators can unpublish or deprecate unsafe/broken content.
- Updates create a new immutable version. Existing matches and replays remain pinned to their original version.

Community variants should show author, version, popularity/usage, rating and compatibility where available. Do not let popularity substitute for a rules/fairness review.

### 3.3 Game-specific capabilities and guardrails

Each game's adapter publishes a variant schema describing:
- Exposed parameters and allowed values.
- Valid combinations and invariants.
- Which rule modules can be enabled/disabled.
- Whether a setting affects scoring, turn order, deck composition, player count or match termination.
- Whether a variant is eligible for public matchmaking, ranked play or AI evaluation.

The schema must reject invalid combinations and protect core invariants. Examples of possible configurable dimensions (only when supported by the specific game) include scoring thresholds, opening/leading rules, penalty conditions, hand sizes, turn order, team/partnership mode and match length. These are illustrative categories, not assumptions that every game permits them.

A custom variant must not:
- Grant a player hidden information or unauthorized actions.
- Bypass legal-action validation or server authority.
- Change rules mid-match.
- Introduce wagering, gambling or pay-to-win mechanics.
- Claim official regional status without a documented source/review.

## 4. Deck themes and card appearance

### 4.1 Launch catalogue

Launch with **3–5 premium deck designs** that are visibly distinct and polished. Treat them as a curated design collection, not a large low-quality skin catalogue.

Each theme should include:
- Card face design with clear rank and suit hierarchy.
- Card back artwork.
- Suit symbols and color treatment that remain instantly distinguishable.
- Selected states, hover/focus and motion behavior where applicable.
- Light/dark table compatibility (GamePad currently defaults to dark presentation).
- Responsive rendering and high-DPI assets.
- Accessibility checks for contrast, color-blind distinguishability and small-screen legibility.

Possible art directions can vary (for example, refined classic, contemporary minimal, ornate heritage, playful illustrated, or premium dark metallic), but final designs must fit the GamePad visual identity and be validated in actual in-game tables.

### 4.2 Selection and visibility

- Players choose a preferred deck theme in their personal game settings or profile.
- The selected theme is applied consistently in supported card games.
- Each player may see their own card faces using their chosen face theme; opponents see the selected card back when a card is concealed. Never reveal card faces through theme selection.
- If a table-wide theme is offered later, it must be an explicit room preference and must not override a player's accessibility settings.
- Unsupported clients fall back gracefully to the default deck without changing gameplay.
- Theme selection is cosmetic and never affects card values, hit targets, shuffling, sorting, dealing or game logic.

### 4.3 Premium access model

Deck themes may be premium cosmetics, but the default deck remains attractive, readable and free. Premium themes can be purchased or unlocked through clearly disclosed, non-random methods. Avoid loot boxes, pay-to-win advantages or gameplay-affecting perks.

Ownership/unlock state is associated with the player's account and is checked server-side where purchases are involved. A future Web3 collectible integration is optional and must not be required to use or own a deck theme.

### 4.4 Asset and UI requirements

- Supply complete theme assets for every supported card rank/suit, back, selected/highlighted state and any required animation.
- Validate the actual gameplay UI—not just catalogue thumbnails—against each theme.
- Use shared design tokens and a theme manifest; do not fork card-game components for each deck.
- Optimize image/vector assets and loading; preload the selected theme and lazy-load previews.
- Ensure theme changes do not shift card geometry or affect interaction hit areas.
- Include a neutral default fallback if a theme asset fails to load.

## 5. Suggested domain model

- `GameVariant`: stable identity, game, owner, visibility and lifecycle.
- `GameVariantVersion`: immutable schema version, effective config, compatibility and content digest.
- `GameRuleSchema`: game-authored allowlist of supported parameters, constraints and descriptions.
- `MatchRulesetSnapshot`: resolved, immutable ruleset and engine version pinned to a match.
- `DeckTheme`: theme metadata, asset manifest, compatibility and default/free/premium classification.
- `PlayerCosmeticPreference`: selected theme per player and game/category.
- `PlayerEntitlement`: account entitlement for premium themes, with audit trail.

Keep variants and deck themes separate from each other and from core game identity. A deck theme is a cosmetic preference; a ruleset is a competitive/gameplay contract.

## 6. AI Arena, tournaments and Web3 compatibility

- Agent observations must include the exact ruleset ID/version and resolved configuration.
- Agent benchmarks and ratings must be partitioned by ruleset where rule differences materially affect outcomes.
- Agent creators may publish strategies compatible with one or more declared ruleset versions.
- Tournament entries pin game, engine, ruleset and agent versions.
- Match receipts/proofs may later commit to the ruleset snapshot hash for independent verification.
- Community authorship/provenance may be recorded in the creator system; blockchain is optional and must not be a prerequisite for creating or using variants.

## 7. Delivery sequence

**Phase 1 — Official ruleset support**
- Audit Bhaabi Dhola rules and identify the actual standard/regional differences from reliable game knowledge and product-owner confirmation.
- Define the rules schema and separate rule logic from presentation.
- Implement at least the confirmed official presets and ruleset selection in private room setup.
- Pin ruleset versions to matches and replays.

**Phase 2 — Private custom variants**
- Build the no-code configuration editor for supported parameters.
- Add validation, preview, private saving, share/fork and friend-room testing.
- Keep arbitrary executable rules out of scope.

**Phase 3 — Community publishing**
- Add submission, review, discovery, attribution, versioning, reporting and moderation.
- Approve selected variants for public matchmaking/ranked play only after fairness and compatibility tests.

**Phase 4 — Premium deck collection**
- Design and implement 3–5 complete premium deck themes.
- Integrate personal theme selection and account entitlements.
- Test all assets in the real dark-mode game table, with accessibility and fallback checks.

The phases may be sequenced independently where practical, but ruleset identity/versioning should be established before broad AI evaluation or tournament expansion.

## 8. Acceptance criteria

### Rules and variants
1. A player can select an available official standard or regional ruleset before creating/starting a match.
2. Every participant can inspect the selected ruleset and its differences.
3. The server enforces the selected configuration; client tampering cannot change it.
4. A match and replay identify the exact immutable ruleset and engine versions.
5. Tests prove that each supported preset produces the intended rule behavior and does not regress other presets.
6. Invalid custom configurations are rejected with actionable explanations.
7. A player can create, save and share a private variant using only supported no-code settings.
8. Friends can play that variant in a private room and see its identity/version.
9. Public variants pass schema validation, automated tests and moderation before discovery/ranked eligibility.
10. Existing matches remain reproducible after a variant is updated or deprecated.

### Deck themes
1. Three to five complete premium deck themes are available in the catalogue.
2. A player can preview and select a theme from settings.
3. The selected theme renders correctly in the actual gameplay table, not only in preview cards.
4. Card faces and backs remain legible in dark mode, on mobile and at supported screen sizes.
5. Hidden cards remain hidden; theme assets never leak card identity.
6. Theme selection does not alter card geometry, game state, rules or interaction behavior.
7. Default deck fallback works when a theme is unavailable or an asset fails.
8. Premium entitlement is clear and does not grant gameplay advantage.
