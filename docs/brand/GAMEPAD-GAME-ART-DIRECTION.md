# GAMEPAD.win — Game Art Direction Pack

**Branch:** `feat/gamepad-game-art-direction-pack`  
**Scope:** visual identity assets for the existing active portfolio only.  
**Status:** first-pass art direction and original vector icon assets; gameplay UI integration remains a separate implementation step.

## Source of truth

Follow `docs/product/GAMEPAD-PLATFORM-DIRECTION.md` and `docs/brand/DESIGN_SYSTEM.md`. Use the approved midnight navy foundation (`#050B2B`, `#0B1742`), raised surface (`#12224F`), cyan (`#08BCEB`), blue (`#1769F5`), violet (`#7928E8`), yellow (`#FFC21C`), orange (`#FF9417`), white (`#F8F8FF`), Space Grotesk for display and Nunito Sans for UI. Keep the cool brand gradient restrained. Do not replace the approved logo.

## Included icon artwork

| Game | Visual language | Gameplay cues that must match |
|---|---|---|
| GridLock | Cyan connected route, numbered checkpoints, blue cells, yellow finish | The live board must show a continuous orthogonal path, ordered checkpoints, visited/unvisited cells, backtracking and completion |
| Minefield | Green safe-state emphasis, navy tile matrix, red mine danger | Reveal/flag modes, clue numbers, safe/revealed/flagged/mine states; never imply a safe tile when it is not |
| CodeBreak | Violet lock, cyan/blue symbols, yellow accent | Four-symbol guesses, attempt history, exact/misplaced clue feedback; clue colors must not expose hidden positions |
| Target Six | Warm target/rings with yellow/orange emphasis | Six number tiles, four arithmetic operators, expression construction, target and distance feedback |
| Word Ladder | Cyan/blue letter rungs and directional progression | Start/target words, one-letter transitions, valid/invalid word states and step count |
| Daily Flip | Violet card backs, bright star/face motifs | Face-down, revealed, matched, mismatch and completion states; card artwork must remain identifiable at small sizes |
| Number Steps | Blue/cyan stepping stones with yellow goal | Start/current/target values, available +/- steps, path history, move count and exact-target completion |
| Play & Learn | Warm green/yellow illustrations within the navy platform frame | Picture/letter/number matching, age-appropriate prompts, gentle feedback and celebration; do not add adult competitive UI patterns |

## Asset paths

Each game has an original, scalable `icon.svg` under `apps/web/public/assets/gamepad/games/<slug>/`. These are starter marks, not replacements for the live board UI. SVGs use local vector primitives and the approved brand tokens; no external imagery, font binaries, or third-party assets are bundled.

## Required UI alignment before release

1. Use each icon's accent and motif consistently in its lobby card, game heading, board frame, interactive pieces, status states and result/celebration treatment.
2. Preserve the platform shell and shared typography. Keep game-specific colors limited to meaningful mechanic states and controlled accents.
3. Use the actual board as the primary hero artwork; thumbnails must be faithful previews, not unrelated decorative scenes.
4. Define and test default, hover/focus, selected, disabled, invalid, success, failure, and completed states. Do not rely on color alone.
5. Match mobile/tablet/desktop layouts and support keyboard, touch, visible focus, reduced motion and WCAG 2.2 AA contrast.
6. For Play & Learn, keep the warm illustration treatment scoped to Kids and maintain its existing simple, age-aware interaction model.
7. Do not change puzzle generation, rules, scoring, daily cadence, IDs, API contracts, persistence or archived-content policy as part of visual work.

## Generated visual references

The companion generated concept boards are exploratory references for composition and visual consistency. They contain mock UI and should not be treated as pixel-perfect specifications or as evidence that gameplay screens have been implemented. Before integrating any generated raster artwork, crop/export individual assets, review legibility and remove inaccurate text or invented controls.

## Acceptance checklist for the next implementation pass

- [ ] Replace emoji/glyph lobby placeholders with the matching icon assets.
- [ ] Implement game-specific board tiles, symbols and state treatments without changing rules.
- [ ] Align intro/instructions, active play, invalid feedback, success/failure and result panels.
- [ ] Ensure every displayed visual maps to a real mechanic/state in that game.
- [ ] Verify responsive layouts and accessibility in both supported themes.
- [ ] Capture fresh screenshots for all eight active experiences and compare against the art direction.
- [ ] Run the repository's relevant checks; record actual results rather than assumed passes.
