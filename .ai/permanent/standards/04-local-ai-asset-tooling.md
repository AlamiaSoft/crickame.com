# Local AI Game-Asset Tooling (Workstation Reference)

Canonical operational guide for the local GPU and in-session tools available on this workstation to produce biomes, tileable platform textures, planets, orbiters, animated sprites, and SFX for GamePad (`play.gamepad.win` / Visual Remix Studio).

---

## 1. Standalone ComfyUI Portable (`E:\AI-Tools\ComfyUI_windows_portable`)

- **Launch:** `E:\AI-Tools\ComfyUI_windows_portable\run_nvidia_gpu.bat`
- **Default API:** `http://127.0.0.1:8188`
- **Installed Checkpoint:** `E:\AI-Tools\ComfyUI_windows_portable\ComfyUI\models\checkpoints\dreamshaper_8.safetensors`
  - Architecture: SD 1.5 (fast, stylized illustration quality; works best at `768×432` or `896×512` for 16:9 biomes, `512×256` for platform tiles, `512×512` for planets/orbiters; avoid forcing SDXL resolutions unless an SDXL checkpoint is added).
- **Repo CLI Bridge:** [comfy-generate-studio-assets.mjs](../../../scripts/comfy-generate-studio-assets.mjs)
  ```powershell
  # Inspect GPU & checkpoints (when ComfyUI is running)
  node scripts/comfy-generate-studio-assets.mjs --check

  # Generate starter biome pack using dreamshaper_8 at SD 1.5-friendly size
  node scripts/comfy-generate-studio-assets.mjs --pack biomes --checkpoint dreamshaper_8.safetensors --width 768 --height 432

  # Generate a single custom asset & register it in manifest.json
  node scripts/comfy-generate-studio-assets.mjs --category biomes --id emerald-fjord --label "Emerald Fjord" --width 768 --height 432 --prompt "stylized 2D game background illustration, alpine fjord river, snow-capped peaks, vibrant luminous lighting"
  ```

---

## 2. Spiffy Asset Studio (`E:\AI-Tools\GameAssetStudio`)

Formerly *Game Asset Studio* (Community `v1.3.2 Beta`). Full local pipeline for cutout sprites, pose kits, directional turnarounds, keyframe/video animations, seamless autotiles, parallax backdrops, 2D PBR maps, UI kits, and audio.

- **Control Scripts:**
  - First-time / guided setup: `E:\AI-Tools\GameAssetStudio\Setup Spiffy Asset Studio.cmd` *(note: `.env.studio` and `.env` are not yet present on disk; `models\` currently only contains `.gitkeep`, so Docker model download may still be pending)*
  - Start / Stop: `Start-Studio.cmd` / `Stop-Studio.cmd`
- **Local Service Endpoints (when running):**
  - Studio Dashboard: `http://127.0.0.1:8190`
  - ComfyUI Engine: `http://127.0.0.1:8188` *(avoid running alongside standalone ComfyUI on the same port)*
  - Audio Studio: `http://127.0.0.1:8192` *(Standard mode; omitted in Lite mode)*
- **Key Built-in Profiles (`E:\AI-Tools\GameAssetStudio\profiles\`, 24 total):**
  - `arcade_stage_backdrop.json` — parallax stage backdrops & biomes
  - `world_tile_texture.json` — seamless terrain / platform tile textures
  - `sideview_2d_sprite.json`, `sideview_prop_sprite.json` — side-scroller characters & props
  - `world_prop_sprite.json`, `vfx_sprite.json` — isolated props & spell/impact effects
  - `pixel_art_retro.json`, `hd2d_monster_sprite.json`, `arcade_fighter_sprite.json`
- **Workflows (`E:\AI-Tools\GameAssetStudio\workflows\`):**
  - `image_qwen_image.json`
  - `image_qwen_image_edit_2511.json`
  - `image_flux2_klein_image_edit_4b_distilled.json`
  - `video_wan2_2_14B_flf2v.json`
- **MCP Server (`127` tools full / `22` slim):**
  ```powershell
  # Full mode (default)
  python E:\AI-Tools\GameAssetStudio\studio_mcp\server.py
  # Slim mode (22 initially advertised tools + discovery)
  python E:\AI-Tools\GameAssetStudio\studio_mcp\server.py --profile slim
  ```
  - Env var: `GAME_ASSET_STUDIO_URL=http://127.0.0.1:8190`
  - Bundled agent skills: `E:\AI-Tools\GameAssetStudio\skills\` (`game-asset-studio`, `2d-game-art-direction`, etc.)

---

## 3. In-Session & Plugin Asset Tools

- **Built-in `image-generator` subagent (Nano Banana):** Zero-setup painted biomes, tileable platform strips, planets, and concept art directly inside an agent session without starting Docker or ComfyUI.
- **`gamepad-studio` MCP (`gamepad-studio_game-studio`):** Installed and active. Use for post-processing sprites/planets/orbiters (`sprite_normalize`, `sprite_slice_and_align`, `sprite_extract_palette`, `sprite_inspect`, `sprite_auto_animate`) and procedural audio (`sfx_synthesize`, `sound_presets`).

---

## 4. Visual Remix Studio Output Convention

- **Output directory:** `apps/web/public/assets/studio-packs/{biomes,platforms,planets,orbiters}/`
- **Manifest:** `apps/web/public/assets/studio-packs/manifest.json` (auto-discovered by `StudioVisualRemixEditor.tsx`; excluded from Workbox precache so `dist/sw.js` stays `<= 25` entries).
- **Recommended asset budgets:**
  - Biomes: `960×540` or `1024×576` (`768×432`–`896×512` for SD 1.5), WebP/PNG `<= 250 KB`.
  - Platform tiles: `512×256` seamless horizontal strip.
  - Planets / Orbiters: `256×256` or `512×512` transparent PNG/WebP.
- **Note:** Use `E:\AI-Tools\...` paths only for local generation workflows — never commit model weights, `.env.studio`, or generated scratch intermediates into this repo.
