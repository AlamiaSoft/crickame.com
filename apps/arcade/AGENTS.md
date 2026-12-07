# gamepad.win — Games Portal Architecture

Static, zero-build HTML5 games portal designed for mobile and desktop browsers (deployable directly to Cloudflare Pages or any static host).

## Directory Layout

```
.
├── index.html                  # Portal UI, bento grid, category/search filters, and iframe player modal
├── scripts/
│   └── generate-games.mjs      # Scans games/*/index.html and updates `const GAMES = [...]` in index.html
└── games/                      # Standalone MIT-licensed HTML5 games (each must have index.html)
    ├── bounceit/               # Canvas arcade game (tvanas/html5-games)
    ├── brickit/                # Canvas brick-breaker (tvanas/html5-games)
    ├── colour-pour/            # Phaser 3 water/colour-sort puzzle (sausi-7/games)
    ├── floodit/                # DOM color-flood puzzle (tvanas/html5-games)
    ├── snakeit/                # Canvas snake with mobile D-pad (tvanas/html5-games)
    └── sweepit/                # DOM minesweeper (tvanas/html5-games)
```

## How the Portal (`index.html`) Works

- **Catalog (`const GAMES = [...]`)**: Array of game objects rendered into `#gameGrid`:
  - `id` (string): Matches folder name under `games/<id>/`.
  - `title` (string): Display name.
  - `category` (string): Must match one of `CATEGORIES` (`All`, `Arcade`, `Puzzle`, `Action`, `Racing`) to appear under category filters.
  - `size` (`"normal" | "wide" | "large"`): Controls bento grid tile span (`tile-wide`, `tile-large`).
  - `badge` (optional string): Pill label (e.g. `"NEW"`, `"HOT"`).
  - `icon` (string) & `gradient` (CSS gradient): Fallback tile artwork if `img` is not provided.
  - `url` (string): Relative path `games/<id>/index.html` (works both at domain root and when opened locally).
- **Player Stage (`#playerModal`)**: Opens the selected game inside `#gameFrame` (`<iframe>` with `allow="autoplay; fullscreen; gamepad; accelerometer; gyroscope"`).
- **Recently Played**: Stored in `localStorage` under key `gp_recent` (up to 6 game IDs).

## Adding a New Game

1. Place a standalone, MIT-licensed (or commercial-friendly) HTML5 game in `games/<slug>/` with an entry point at `games/<slug>/index.html`.
2. (Optional) Add `games/<slug>/game.json` to override inferred metadata:
   ```json
   {
     "title": "My Game",
     "category": "Puzzle",
     "size": "large",
     "badge": "NEW",
     "icon": "🧩"
   }
   ```
3. Run the generator script to update `const GAMES` in `index.html` while preserving existing entries:
   ```bash
   node scripts/generate-games.mjs
   ```
   Use `--dry-run` to preview the generated array without writing `index.html`.

## Mobile & Iframe Requirements for Games

Every game under `games/<slug>/` runs inside the portal's `#gameFrame` iframe on mobile and desktop. Follow these rules when adding or updating games:

1. **Prevent outer page scroll/bounce**: Ensure the game's CSS includes:
   ```css
   html, body {
     overflow: hidden;
     touch-action: none;
   }
   ```
2. **Responsive scaling + touch coordinate mapping**:
   - Do not hardcode fixed pixel widths that overflow narrow portrait screens (`~360px` wide). Scale `<canvas>` elements with CSS (`width: 100%; height: auto; max-height: 100vh; object-fit: contain;`).
   - When a `<canvas>` is CSS-scaled, map pointer/touch coordinates from client pixels to logical canvas pixels using `getBoundingClientRect()`:
     ```js
     const rect = canvas.getBoundingClientRect();
     const x = (sensor.clientX - rect.left) * (canvas.width / rect.width);
     const y = (sensor.clientY - rect.top) * (canvas.height / rect.height);
     ```
3. **Avoid legacy mobile blockers**:
   - Do not gate gameplay behind `navigator.standalone` (always `false` inside an iframe) or deprecated `window.orientation` portrait/landscape locks.
   - Do not assume User-Agent regexes (like `Android x.y;` or `Build`) always match; use feature detection (`'ontouchstart' in window || navigator.maxTouchPoints > 0`) for touch controls.
4. **Licensing**: Keep `games/` commercial-friendly (MIT/BSD/CC0). Avoid GPLv3 titles (e.g., Hextris) unless explicitly requested.

## Current Game Notes

| Slug | Category | Engine / Input | Special Notes |
| :--- | :--- | :--- | :--- |
| `bounceit` | `Arcade` | Canvas, tap left/right/middle + keyboard | Uses `_getCanvasCoords()` for CSS-scaled canvas |
| `brickit` | `Arcade` | Canvas, touch drag (`touchSwipeHandler`) + tap thirds + mouse/keyboard | Uses `_getCanvasCoords()`; `attachTouchSwipe` enabled on touch devices |
| `colour-pour` | `Puzzle` | Phaser 3 (`Phaser.Scale.FIT`, `CENTER_BOTH`), tap/pointer | Metadata overridden via `games/colour-pour/game.json`; Phaser `arcade.debug` set to `false` |
| `floodit` | `Puzzle` | DOM grid + `touchstart` color swatches | Responsive `100%` board width |
| `snakeit` | `Arcade` | Canvas + on-screen `#dpad` on touch devices + keyboard | Touch detected via UA + `'ontouchstart' in window \|\| navigator.maxTouchPoints > 0` |
| `sweepit` | `Puzzle` | DOM grid + `touchstart`/`touchend` + mouse | Uses `net.pretopia.DEVICE` with guarded UA regexes |
