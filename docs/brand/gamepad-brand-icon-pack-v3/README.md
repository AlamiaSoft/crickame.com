# GamePad.win SVG Icon Pack v3 — Dark-first

This version corrects the theme mismatch: **GamePad.win is dark by default**.

## What's included
- `icons/*.svg` — default dark-mode icons (near-white structural strokes)
- `icons/dark/*.svg` — explicit dark variants
- `icons/light/*.svg` — light-theme alternatives
- `gamepad-symbol-dark.svg` and `gamepad-symbol-light.svg`
- `brand-tokens.json` — logo-derived palette and usage rules

## Dark-mode rules
- Structural outlines: near-white `#F7F7FB`
- Dark surfaces: `#090909`, `#14141B`, `#1D1D27`
- Gold `#F5B400` for rewards and `.win`-related highlights
- Cyan `#08BCEB`, blue `#1678F4`, violet `#7737E8`, magenta `#E83E9A` for restrained brand accents
- Red `#F32936` and green `#20B84A` remain functional/action colours

## Usage
```jsx
<img src="/assets/icons/gamepad/trophy.svg" alt="" aria-hidden="true" />
```

For a future light theme, use `/assets/icons/gamepad/light/trophy.svg`.

## Implementation guidance
Create one shared `GameIcon` component with a strict icon-name registry. Do not scatter emoji or hand-written one-off SVGs throughout the app. Keep game-specific illustrations distinct from utility icons, and always use the official GamePad.win logo asset for brand placement.
