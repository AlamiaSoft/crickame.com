---
name: juicekit-cartridge-import
description: Zero-deploy import and publishing pipeline for KAPLAY and JuiceKit showcase games from E:\Alamia\Alamia-JuiceKit-Pro into GAMEPAD.win (R2 cartridges, D1 registry, and broadcast-loud feed preview clips). Use when grabbing a new standalone JuiceKit demo, registering a multi-game pack child, or refreshing a cartridge version/clip without redeploying Workers.
---

# JuiceKit Cartridge Import (Zero-Deploy)

Import compiled HTML5 / KAPLAY / JuiceKit games into GAMEPAD.win via R2 (`gamepad-cartridges` + `gamepad-feed-clips`) and D1 (`game_cartridges`) with zero Worker/PWA redeploys.

## Pre-Flight

1. Confirm compiled `index.html` and `assets/` exist under `E:\Alamia\Alamia-JuiceKit-Pro\packages\templates\demos\<slug>` (if missing or stale, run the demo's build script in `E:\Alamia\Alamia-JuiceKit-Pro` first).
2. Confirm the slug is **non-Kids** (COPPA isolation blocks `piano`, `bubbles`, `kids`, `kids-zone`, `learn`).
3. Inspect the demo's `src/style.css` top bar padding for mobile engaged feed mode so the host `← Feed` pill does not overlap the game's top bar.

## Branch A — Standalone JuiceKit Game

Run one command from `e:\Alamia\crickame.com`:

```powershell
node scripts/publish-cartridge.mjs `
  --from="E:\Alamia\Alamia-JuiceKit-Pro\packages\templates\demos\<slug>" `
  --slug=<slug> `
  --name="<Display Name>" `
  --category=<arcade|puzzles|board|cards> `
  --subgenre="<Subgenre>" `
  --meta="<Short Meta>" `
  --desc="<One-sentence description>" `
  --orientation=<portrait|landscape|adaptive> `
  --gradient="#HEX1,#HEX2" `
  --glyph="<2-3 chars>" `
  --engine="KAPLAY + JuiceKit" `
  --tags="<category>,<genre-tags>,kaplay,juicekit" `
  --local `
  --capture-clip `
  --profile=<turret|paddle|stunt|puzzle|orbit|slingshot>
```

`publish-cartridge.mjs` automatically:
- Rewrites relative `../../juicekit*` and `../../tokens.css` references to `/kit/*`.
- Injects `/kit/gamepad-cartridge-bridge.js` (`feedContractVersion: "1.0"`).
- Generates `icon.svg` when absent.
- Uploads cartridge files to R2 (`gamepad-cartridges/cartridges/<slug>/v<N>/*`) and upserts D1 (`game_cartridges`).
- Captures a 5.5s broadcast-loud `viewport+mux` clip against `https://play.gamepad.win/games/<slug>/`, automatically transcodes it to fast-start H.264 `.mp4` (`480px`, `crf 28`, `maxrate 360k`, `+faststart`, AAC `64k` stereo) via `scripts/optimize-feed-clips.mjs`, and uploads it to R2 (`gamepad-feed-clips/clips/<slug>.mp4`, plus `--local` when requested). Falls back to `.webm` only if `--format=webm` is passed or `libx264` ffmpeg is unavailable.

## Branch B — Multi-Game Pack Host & Child Games

1. Publish the host pack hidden from the feed (`--featured=false`):
   ```powershell
   node scripts/publish-cartridge.mjs `
     --from="E:\Alamia\Alamia-JuiceKit-Pro\packages\templates\demos\<pack>" `
     --slug=<pack> --version=1 --featured=false --local
   ```
2. Register each child game with `--manifest-only`:
   ```powershell
   node scripts/publish-cartridge.mjs `
     --manifest-only --slug=<child-slug> --name="<Title>" `
     --route="/games/<pack>/?game=<internal-id>&feedGameId=<child-slug>" `
     --category=<cat> --subgenre="<Subgenre>" --desc="<Desc>" `
     --gradient="#HEX1,#HEX2" --glyph="<2-3>" --tags="<cat>,juicekit" --local
   ```
3. Capture and upload clips for the registered child slugs:
   ```powershell
   node scripts/capture-feed-clips.mjs --games=<child1,child2> --duration=5.5 --upload=r2 --viewport --url=https://play.gamepad.win --local
   ```

## Branch C — Refreshing an Existing Cartridge or Clip

- Bump `--version=<N+1>` (non-HTML R2 assets use `immutable` caching).
- Re-run `--capture-clip` (or `pnpm clips:capture -- --games=<slug> --upload=r2 --viewport --url=https://play.gamepad.win --local`) when gameplay or audio changes.
- To re-encode and upload existing `.webm` clips in `tmp/feed-clips/` to fast-start H.264 `.mp4`:
  - Single/subset: `node scripts/optimize-feed-clips.mjs --games=<slug1,slug2> --upload --local`
  - All clips: `pnpm clips:optimize` (auto-bootstraps `ffmpeg-static` into `tmp/.ffmpeg-bin/` if `libx264` is not on `PATH`).

## Completion Gate

Every import passes all four checks before reporting done:
1. `https://play.gamepad.win/games/<slug>/` returns HTTP `200` and includes `/kit/gamepad-cartridge-bridge.js`; `/games/<slug>/icon.svg` returns HTTP `200`.
2. `https://api.gamepad.win/api/feed/clips/<slug>.mp4` (or `.webm` fallback) with `Range: bytes=0-1023` returns HTTP `206` (and capture summary reported `audioDetected: true`).
3. `https://api.gamepad.win/api/feed?q=<slug>` returns the game with `previewMode: "video-clip"` and `previewAudioIncluded: true`.
4. Live browser check on `https://play.gamepad.win/feed.html?game=<slug>` verifies the card, hashtag chips, **Play Now** launch, visible canvas/splash, and zero console errors.

## JuiceKit 0.1.2 Runtime & Grade-S Showcase Demos

- Bundled `/kit/` assets (`juicekit.min.js`, `juicekit.esm.min.js`, `juicekit-ui.min.js`, `juicekit-ui.css`, `tokens.css`) track **JuiceKit `0.1.2`** (`pitchStep`, typed KAPLAY v3001 plugin, `role="dialog"` `SettingsDrawer`, compact docked HUD, and live `{ type: 'juicekit:theme' }` canvas sync in `gamepad-cartridge-bridge.js`).
- Latest Grade-S KAPLAY showcase demos hosted at `https://juicekit.gamepad.win/kit/demos/<slug>/index.html`:
  `sling-knight`, `crumble-climb`, `sunbeam-drift`, `neon-drift`, `blink-katana`, `pulse-sweep`, `hyper-sprint`, `cobalt-dash`.

