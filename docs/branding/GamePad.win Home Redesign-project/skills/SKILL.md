---
name: gamepad-game-designer-legacy-archive
description: ARCHIVED / SUPERSEDED — Contains outdated tokens (#0B1020, Space Grotesk, Inter, single-file HTML). Do NOT use. Use skills/gamepad-game-designer/SKILL.md instead.
---

> **SUPERSEDED ARCHIVE**: This historical redesign draft contains older tokens (`#0B1020`, `Space Grotesk`, `Inter`, single-file inline HTML) that **conflict with `docs/design/VISUAL-DIRECTION.md`**.
> **Use the canonical consolidated skill instead:** [`skills/gamepad-game-designer/SKILL.md`](../../../../skills/gamepad-game-designer/SKILL.md).

# GamePad Game Designer (Legacy Archive)

Goal: every game feels like a premium, rewarding, 2-minute ritual on a phone. Quick to understand, satisfying to touch, easy to share.

## 1. Product rules
- Phone first: design at 390×844, one thumb, portrait. Touch targets at least 44×44 px.
- Time to first move under 5 seconds. No tutorial walls: teach by a 1-step hint on the first run, then get out of the way.
- Dailies: one puzzle per UTC day, same for everyone. Derive it from a seed, never from Math.random().
- Session length: Quick 2 min, Standard 4 min. Show it on the tile ("Puzzles · 4 min").
- Every game ends on a Result screen (see section 5). Never dump the player back to a blank list.
- Kids games (ages 4–12): no ads, no chat, no external links, no timers that punish, voice or icon prompts instead of dense text, exit only through the parent PIN.

## 2. Design tokens (use exactly these)
| Token | Value |
|---|---|
| bg | #0B1020 |
| surface | #141B33 |
| surface-2 | #1A2240 |
| text | #F1F4FF |
| muted | #B4BEE0 (never dimmer) |
| Cards accent | #FF5A5F |
| Puzzles accent | #4C8DFF |
| Words accent | #A78BFA |
| Kids accent | #FFA94D |
| Daily / reward gold | #FFC857 |
| Success | #8DF0B0 |

Type: Space Grotesk 600/700 for titles and numbers, Inter 400–600 for body. Minimum text 12 px; body 14–16 px. Radius: tiles 20, buttons pill, inner art 14. Spacing scale: 4, 8, 12, 16, 24.
Kids theme: background gradient #34208A → #1B1150, accent #FFD66B, minimum body 15 px, buttons at least 48 px.

Contrast: text 4.5:1 or better. Never rely on color alone (add icon, shape or label). Prefer blue/orange over red/green pairs.

## 3. Game shell contract
Each game is ONE self-contained HTML file (inline CSS and JS, fonts from Google Fonts only, no other network calls).

Required structure, top to bottom:
1. Top bar (44 px): back arrow, game title, help icon.
2. Status strip: timer or moves, plus best score. Numbers in Space Grotesk.
3. Play area: centered square or flexible board with max width 358 px.
4. Bottom action bar: undo, hint, restart as icon buttons with `aria-label`.

Expose this API on `window.GamePad` so the shell can drive it:
```js
window.GamePad = {
  id: 'gridlogic',
  start(seed),        // seed = integer from UTC date (see below)
  getState(),         // { status:'playing'|'won'|'lost', score, moves, ms }
  onFinish: null      // shell sets this; call onFinish(result) on game end
};
```

Daily seed and RNG:
```js
const d = new Date(); // UTC date to integer, e.g. 20261124
const seed = d.getUTCFullYear()*10000 + (d.getUTCMonth()+1)*100 + d.getUTCDate();
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);
  t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
```
Puzzles must be solvable. Generate from a solved state backwards, or validate with a solver before showing.

## 4. Motion (every game needs all five)
1. Entrance: board and tiles `rise` in, 12 px up and fade, 400–500 ms, staggered 40–80 ms.
2. Touch feedback: `transform: scale(.97)` on press, 80 ms.
3. Correct move: short pop (scale 1 → 1.12 → 1) plus a soft sound if audio is on.
4. Wrong move: 2-cycle horizontal shake, 200 ms, no red flash.
5. Win: confetti burst (canvas, under 60 particles, 1.5 s) and the score counts up.
Easing: ease-out for enter, ease-in-out for loops. Always honor `@media (prefers-reduced-motion: reduce)` by disabling animation. Never block input during animation longer than 300 ms.

## 5. Result screen (mandatory)
- Headline ("Solved!" or "Nice try"), score counting up, time and moves.
- Streak flame with new streak value, coins earned.
- Primary button: "Next game" (gold). Secondary: "Challenge a friend" (outline) and Share.
- Share text is spoiler-free, e.g. `GridLogic #342 · 1:42 · 0 hints` plus the game URL. Use emoji-free grids when possible; boxes drawn with text characters are allowed in share strings only.
- Lost state: encourage, offer "Try again" or "Show hint". Never punish daily streaks for the first loss of the week.

## 6. Tile / cover art
Every game ships a cover for the 173×110 tile slot (and 358×200 for the hero): a 2-stop gradient in its category accent, one simple geometric motif, no text, no photos, no copyrighted characters. Provide it as inline SVG or CSS. Title and one tag line ("Words · 3 min") sit under the art.

## 7. Empty and first-run states
- First play: show a single hint card ("Drag from 1 to 2"), dismiss on first move, remember in localStorage.
- Zero best score: show "No score yet" in muted text, never "0".
- Offline: the game must still run after first load (PWA cache). Show a small "Offline" pill, queue score submission.

## 8. Accessibility
- All controls are real `<button>` or `<a>` elements with visible focus rings (2 px #8FB4FF).
- Board cells have `aria-label` ("Row 2, column 3, number 4").
- Announce wins and errors with an `aria-live="polite"` region.
- Support keyboard for desktop: arrows to move, Enter to confirm, Z to undo.

## 9. Delivery checklist (all must be true)
- [ ] Looks right at 360, 390 and 430 px wide, no horizontal scroll
- [ ] Uses only the tokens above
- [ ] Daily seeded and solvable
- [ ] Five motions present, reduced-motion respected
- [ ] Result screen with share and challenge
- [ ] First-run hint and empty states
- [ ] Touch targets 44 px or more, contrast 4.5:1 or better
- [ ] Cover art provided
- [ ] File under 150 KB, no external assets besides fonts
- [ ] `window.GamePad` API implemented

## 10. Never
Gradient-wash backgrounds behind the board, emoji as UI icons, lorem ipsum, fake stats, more than one primary button per screen, text under 12 px, timers on kids games, anything that needs a login to play the first game.

## 11. Related skills
Load alongside this one when relevant: `gamepad-ui-components` (shared components), `gamepad-card-table` (card games, landscape), `gamepad-motion-juice` (animation, sound), `gamepad-daily-puzzle-engine` (seeded puzzles, scoring, streaks), `gamepad-multiplayer-bots` (rooms, bots, timers), `gamepad-kids-safe-play` (Kids Zone), `gamepad-qa-handoff` (checks and handoff package).
