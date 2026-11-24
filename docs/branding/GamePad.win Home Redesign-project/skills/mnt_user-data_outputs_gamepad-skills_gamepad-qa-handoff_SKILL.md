---
name: gamepad-qa-handoff
description: Quality-check GamePad.win designs and games and package them for the dev agent. Use before delivering any screen, component or game, and when writing handoff notes.
---

# QA and Handoff

## Pre-delivery checks
**Visual:** only tokens used; fits 360, 390 and 430 px widths (portrait) and 667×360 to 932×430 (landscape); no clipped text; no horizontal scroll; every list item has an empty and loading state.
**Interaction:** every tap target 44 px or more; pressed state on every button; no hover-only behavior; keyboard support on desktop.
**Accessibility:** text contrast 4.5:1 or better (3:1 for 24 px and over); focus ring on all controls; `aria-label` on icon buttons; `aria-live` for game events; colors never the sole signal.
**Motion:** reduced-motion respected; max 3 loops; transform and opacity only.
**Performance:** first interaction under 2 s on 4G; game file under 150 KB; no layout shift on load.
**Content:** no lorem ipsum, no invented statistics, no copyrighted characters or music, no real-money language.

## Handoff package (always include)
1. Component list with props and sizes (table).
2. Screen list with states: default, loading, empty, first-run, error, offline.
3. Design tokens as CSS variables.
4. Motion spec: animation name, duration, easing, trigger.
5. Rules and edge cases (written, not implied by the picture).
6. Open questions and assumptions, clearly labeled.
7. What is placeholder (sample data, gradient covers) versus final.

## Report format
Keep it to one page: what was built, what is assumed, what is missing, what to check first. Never claim something was tested if it was not rendered or run.
