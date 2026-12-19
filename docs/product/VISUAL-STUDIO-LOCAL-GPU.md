# Game Visual Studio & Local GPU Asset Pipeline

**Date:** 2026-12-19  
**Branch:** `feat/visual-studio-critterlink`

---

## 1. Three-Level Visual Identity System

| Level | Scope | Owner |
| --- | --- | --- |
| **Level 1 — Platform Identity** | Navigation, HUD v2 ergonomics, accounts, polish bar | GamePad.win Shell |
| **Level 2 — Game Visual Identity** | Art Bible (`GameVisualIdentitySpec`): palette, materials, lighting, avoid list | `packages/game-engine/src/studio-registries/visual-identity.ts` |
| **Level 3 — Asset Identity** | Consistent characters, expression strips, props, backdrops, UI | `compileVisualAssetPrompt()` + Approved Reference Sheets |

**Core Rule:** Brand consistency ≠ visual sameness. **OrbitLink** stays *Outline-Free Luminous Cosmic 3D*, while **Critterlink** uses *Warm Stylized 3D Miniature Woodland Diorama*. Both belong on GamePad.

---

## 2. Workstation GPU Profile & Local-First Backends

- **GPU:** NVIDIA GeForce GTX 1080 Ti (**11 GB VRAM, Pascal `sm_61`**)
- **RAM / CPU:** 32 GB RAM, Intel Core i5-12400F
- **Local Ollama Models Available:** `qwen2.5:7b` (recommended Art Bible JSON drafter), `qwen3.5:4b`, `qwen2.5-coder:14b`, `deepseek-r1:14b`

> **Pascal (`sm_61`) Caution:** Always run local ComfyUI / SDXL in **FP16** (`--force-fp16 --fp16-vae`). Avoid `--fp8`, `--bf16`, and `--nvfp4` flags (no Tensor Cores on GTX 1080 Ti).

| Backend | Cost | Best Use |
| --- | --- | --- |
| **Local Ollama** (`qwen2.5:7b`) | Free / Local | Drafting structured `GameVisualIdentitySpec` Art Bibles & lore JSON |
| **Local ComfyUI** (GTX 1080 Ti 11 GB) | Free / Local | Batch SDXL iterations, tiles, backdrops, side-by-side comparison |
| **Nano Banana** (`image-generator`) | Built-in | High-polish multi-frame expression sheets with razor-sharp consistency |
| **Cloud Gemini / OpenAI** (`studio-ai.ts`) | API Quota | End-user Creator Studio generation on Cloudflare |

---

## 3. CLI Tool (`tools/visual-studio/asset-pipeline.mjs`)

```powershell
# 1. Probe local GPU, Ollama models & ComfyUI status
node tools/visual-studio/asset-pipeline.mjs --mode=probe

# 2. Draft a brand-new Art Bible JSON locally via Ollama (zero API cost)
node tools/visual-studio/asset-pipeline.mjs --mode=draft-bible --concept="Underwater sea creatures connecting coral bubble paths" --model=qwen2.5:7b

# 3. Compile positive/negative prompts + GTX 1080 Ti FP16 ComfyUI workflow JSON
node tools/visual-studio/asset-pipeline.mjs --mode=compile --game=critterlink --recipe=expression_strip --subject="Pip the Woodland Fox"

# 4. Dispatch directly to local ComfyUI (if running on port 8188)
node tools/visual-studio/asset-pipeline.mjs --mode=comfy-generate --game=critterlink --recipe=environment_tile --subject="mossy wooden bridge island" --out=tmp/bridge.png
```

---

## 4. API & MCP Integration

- **HTTP Endpoints (`workers/api/src/creator-studio.ts`):**
  - `GET /api/studio/visual-identities`
  - `POST /api/studio/visual-identities/compile-prompt`
- **MCP Tools (`workers/api/src/mcp.ts`):**
  - `studio_list_visual_identities`
  - `studio_compile_asset_prompt`
- **Studio UI:** Open `/studio?tab=assets` to use the **Visual Identity & Prompt Recipe Composer**.
- **Binary Upload Limit:** Raised `MAX_SPRITE_BINARY_BYTES` from `128 KiB` → `320 KiB` for HD stylized 3D sheets.

---

## 5. Pilot Benchmark: Critterlink

Critterlink (`/puzzles/critterlink`) proves the pipeline end-to-end with 4 Nano Banana generated stylized 3D diorama assets stored in `apps/web/public/assets/critterlink/`:
- `critter-fox-expressions.jpg` (*Pip the Woodland Fox*)
- `critter-owl-expressions.jpg` (*Bramble the Baby Owl*)
- `critter-bunny-expressions.jpg` (*Clover the Meadow Bunny*)
- `woodland-diorama-backdrop.jpg` (*Woodland Sanctuary Diorama Backdrop*)
