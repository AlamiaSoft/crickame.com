---
name: gamepad-ui-components
description: Build GamePad.win UI from the shared component library (TopBar, HeroDaily, GameTile, DailyCard, EmptyState, BottomNav, PlayingCard, PlayerSeat). Use whenever a screen, tile, card, seat, header or empty state is created or changed, so output stays consistent, reusable and handoff-ready.
---

# GamePad UI Components

## Rules
1. Never hand-draw something that already exists as a component. Reuse it, pass props.
2. A new component is justified only when used on 2+ screens. Otherwise keep it inside the screen.
3. One file per component. Props are plain data: strings, numbers, or one `item` object. No component reads global state.
4. Every component states its fixed size in a comment (`/* 173×176 */`) and works alone on a dark (#0B1020) background.
5. Tokens only (see gamepad-game-designer). No raw colors outside the token list, except per-game cover gradients.

## Component contracts
| Component | Size | Props |
|---|---|---|
| TopBar | 390×64 | `streak`, `coins` |
| HeroDaily | 358×264 | `first` (bool: first-run vs returning) |
| GameTile | 173×176 | `item {title, meta, c1, c2, delay}` |
| DailyCard | 132×168 | `item {title, status, sc, c1, c2, delay}` |
| EmptyState | 358×164 | `title`, `body`, `cta` |
| BottomNav | 390×72 | `active` |
| PlayingCard | scales by `w` (ratio 1:1.43) | `item {rank, suit H/D/S/C, state face/playable/dim/back/ghost, w, rot, anim, delay}` |
| PlayerSeat | 84×100 | `item {name, count, color, active}` |

## Building a new component
- Name in PascalCase, props documented in a header comment.
- Include all states as variants of one prop (`state`), never as separate copies.
- Provide a loading skeleton (shimmer on surface-2) and an empty state.
- Text never truncates silently: use ellipsis plus `title` attribute.

## Implementation notes for the dev agent
- Map each component 1:1 to a React/Vue/Web Component. Props above are the public API.
- Keyframes live in one shared stylesheet (`motion.css`), not per component.
- Tokens live in one `tokens.css` as CSS variables (`--bg`, `--surface`, `--accent-puzzles`, etc.).
