---
name: gamepad-motion-juice
description: Add polished motion, feedback and sound to GamePad.win games and screens. Use when making any animation, transition, win/lose effect, haptic or sound, or when a screen feels static or flat.
---

# Motion and Game Feel

## Motion budget per screen
- At most 3 simultaneous looping animations. Loops must be subtle (under 8 px movement or 10% scale).
- One-shot animations 150–500 ms. Nothing blocks input for more than 300 ms.
- Always provide `@media (prefers-reduced-motion: reduce){*{animation:none!important}}` and a "Reduce effects" setting.

## Shared keyframes (put in motion.css)
`rise` (enter: opacity 0, translateY 12 px), `drop` (card lands: translateY -34 px, scale 1.15), `flick` (streak flame, scale 1 to 1.15, rotate ±3°), `pulse` (live dot, expanding ring), `glow` (primary CTA, 2 s), `float` (hero art, ±6 px, 3 s), `ring` (progress draw-in), `count` (turn timer, stroke-dashoffset 10 s linear), `slot` (target slot border pulse), `shake` (wrong move, 2 cycles ±6 px, 200 ms).

## Easing
Enter: `cubic-bezier(.2,.8,.2,1)`. Exit: `cubic-bezier(.4,0,1,1)`. Loops: `ease-in-out`. Never `linear` except countdowns.

## Moments to animate
Deal (stagger 40–80 ms), card play (arc to pile), trick sweep (cards slide to winner, 350 ms), pile pickup (cards fly into collector), correct move (pop 1.12), wrong move (shake), score change (count up, 600 ms), streak increase (flame bursts), win (confetti under 60 particles for 1.5 s), level up (badge scale-in plus glow).

## Sound and haptics
- Off by default if the device is silent. Mute toggle on every game screen.
- 6 sounds max per game: tap, correct, wrong, win, lose, turn-alert. Under 40 KB each, preloaded.
- Haptics (`navigator.vibrate`): tap 10 ms, correct 20 ms, wrong 40 ms, win pattern [20,40,20].

## Performance
- Animate `transform` and `opacity` only. No animating `top/left/width/height`.
- Use `will-change` only during the animation, then remove.
- Target 60 fps on a mid-range Android (4 GB RAM). Confetti on `<canvas>`, not DOM nodes.
