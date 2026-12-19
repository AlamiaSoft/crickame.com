#!/usr/bin/env node
/**
 * GAMEPAD.win Local-First Visual Studio Asset Pipeline
 *
 * Designed for this workstation:
 *   - NVIDIA GeForce GTX 1080 Ti (11 GB VRAM, Pascal sm_61 -> FP16 only, NO BF16/FP8)
 *   - 32 GB System RAM, i5-12400F
 *   - Local Ollama (`qwen2.5:7b`, `qwen3.5:4b`, `qwen2.5-coder:14b`, etc.)
 *   - Optional local ComfyUI server (`http://127.0.0.1:8188`)
 *
 * Modes:
 *   --mode=probe
 *   --mode=draft-bible --concept="..." [--model=qwen2.5:7b]
 *   --mode=compile --game=critterlink --recipe=expression_strip --subject="Pip the Fox"
 *   --mode=comfy-generate --game=critterlink --recipe=expression_strip --subject="..." --out=path.png [--comfy=http://127.0.0.1:8188]
 */

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const out = {};
  for (const arg of argv.slice(2)) {
    if (!arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    if (eq === -1) out[arg.slice(2)] = 'true';
    else out[arg.slice(2, eq)] = arg.slice(eq + 1);
  }
  return out;
}

const IDENTITIES = {
  critterlink: {
    id: 'vi-critterlink',
    gameId: 'critterlink',
    title: 'Critterlink',
    artDirectionLabel: 'Stylized 3D Miniature Woodland Diorama',
    mood: 'Warm, comforting, playful, sunlit wonder',
    palette: { primary: '#6BBF7B', secondary: '#FF7E67', accent: '#FFD166', background: '#FFF7E8' },
    materials: 'Soft matte clay/vinyl miniature surfaces, velvety moss, rounded river stones',
    lighting: 'Warm diffused golden-hour daylight from top-left, gentle ambient occlusion',
    cameraAndScale: 'Friendly front/three-quarter diorama view, chunky toy proportions',
    characterLanguage: 'Adorable round chibi woodland critters with expressive eyes and cozy accessories',
    environmentLanguage: 'Floating mossy woodland islands, pastel sage clouds, miniature trees, toadstools',
    avoidList: [
      'dark cyberpunk backgrounds',
      'excessive neon glow',
      'black comic ink outlines',
      'photorealistic fur',
      'text, logos, UI boxes, gridlines',
      'shadows or gradients on chroma background',
    ],
  },
  orbitlink: {
    id: 'vi-orbitlink',
    gameId: 'orbitlink',
    title: 'OrbitLink',
    artDirectionLabel: 'Outline-Free Luminous Cosmic 3D',
    mood: 'Sleek, focused, high-tech, luminous calm',
    palette: { primary: '#2BE4FF', secondary: '#B24BF3', accent: '#FFB81C', background: '#070B1E' },
    materials: 'Glossy anodized sapphire glass, translucent plasma conduits, brushed titanium bevels',
    lighting: 'Studio cosmic top-left rim light with cyan/violet bounce',
    cameraAndScale: 'Planar 2.5D top-down with crisp tile elevation skirts',
    characterLanguage: 'Geometric energy nodes, teardrop beacon pins, crystalline relay cores',
    environmentLanguage: 'Deep sapphire, violet pulsar, emerald aurora, solar gold nebulae',
    avoidList: ['pastel woodland imagery', 'cute cartoon faces', 'thick black outlines', 'text'],
  },
};

function compilePrompt(gameId, recipe, subject) {
  const id = IDENTITIES[gameId] || IDENTITIES.critterlink;
  const isStrip = recipe === 'expression_strip' || recipe === 'pose_strip' || recipe === 'fx_strip';
  const needsChroma = recipe !== 'world_backdrop' && recipe !== 'concept_board';
  const size = recipe === 'world_backdrop' || recipe === 'concept_board'
    ? { width: 1280, height: 720 }
    : isStrip
      ? { width: 1280, height: 512 }
      : { width: 1024, height: 1024 };

  const layout =
    recipe === 'expression_strip'
      ? 'Horizontal 4-frame expression sprite sheet left-to-right with clear spacing (stranded/worried, peeking/hopeful, waving/excited, jumping/celebrating).'
      : recipe === 'world_backdrop'
        ? 'Widescreen 16:9 game backdrop placing detailed scenery around outer edges and leaving center 60% calm and uncluttered.'
        : `Centered isolated ${recipe} asset with clear silhouette.`;

  const positive = [
    layout,
    `Subject: ${subject}.`,
    `Art direction: ${id.artDirectionLabel}.`,
    `Mood: ${id.mood}.`,
    `Palette: ${id.palette.primary}, ${id.palette.secondary}, ${id.palette.accent}, ${id.palette.background}.`,
    `Materials: ${id.materials}.`,
    `Lighting: ${id.lighting}.`,
    recipe === 'world_backdrop' ? `Environment: ${id.environmentLanguage}.` : `Design: ${id.characterLanguage}.`,
    needsChroma ? 'CRITICAL: solid uniform flat pure magenta #FF00FF chroma background, zero shadows.' : '',
  ].filter(Boolean).join(' ');

  const negative = [...id.avoidList, 'overlapping frames', 'blurry', 'watermark', 'signature'].join(', ');

  return {
    gameId: id.gameId,
    recipe,
    subject,
    positivePrompt: positive,
    negativePrompt: negative,
    recommendedSize: size,
    comfySettings: {
      gpu: 'GTX 1080 Ti (11 GB Pascal sm_61)',
      precision: 'fp16',
      avoidFlags: ['--fp8', '--bf16', '--nvfp4'],
      sampler: 'dpmpp_2m_sde',
      scheduler: 'karras',
      steps: 24,
      cfg: 6.5,
      width: size.width,
      height: size.height,
    },
  };
}

function buildSdxlWorkflow(compiled, checkpoint = 'sd_xl_base_1.0.safetensors') {
  return {
    '1': { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: checkpoint } },
    '2': { class_type: 'CLIPTextEncode', inputs: { text: compiled.positivePrompt, clip: ['1', 1] } },
    '3': { class_type: 'CLIPTextEncode', inputs: { text: compiled.negativePrompt, clip: ['1', 1] } },
    '4': {
      class_type: 'EmptyLatentImage',
      inputs: {
        width: compiled.recommendedSize.width,
        height: compiled.recommendedSize.height,
        batch_size: 1,
      },
    },
    '5': {
      class_type: 'KSampler',
      inputs: {
        seed: Math.floor(Math.random() * 1e9),
        steps: compiled.comfySettings.steps,
        cfg: compiled.comfySettings.cfg,
        sampler_name: compiled.comfySettings.sampler,
        scheduler: compiled.comfySettings.scheduler,
        denoise: 1.0,
        model: ['1', 0],
        positive: ['2', 0],
        negative: ['3', 0],
        latent_image: ['4', 0],
      },
    },
    '6': { class_type: 'VAEDecode', inputs: { samples: ['5', 0], vae: ['1', 2] } },
    '7': { class_type: 'SaveImage', inputs: { filename_prefix: `gamepad_${compiled.gameId}_${compiled.recipe}`, images: ['6', 0] } },
  };
}

async function probeLocalEnvironment() {
  const report = { gpu: null, ollama: { reachable: false, models: [] }, comfyui: { reachable: false, url: 'http://127.0.0.1:8188' } };
  try {
    report.gpu = execSync('nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader', { encoding: 'utf8' }).trim();
  } catch {
    report.gpu = null;
  }
  try {
    const res = await fetch('http://127.0.0.1:11434/api/tags', { signal: AbortSignal.timeout(2500) });
    if (res.ok) {
      const data = await res.json();
      report.ollama = { reachable: true, models: (data.models || []).map((m) => m.name) };
    }
  } catch {}
  try {
    const res = await fetch('http://127.0.0.1:8188/system_stats', { signal: AbortSignal.timeout(2000) });
    if (res.ok) {
      report.comfyui.reachable = true;
    }
  } catch {}
  return report;
}

async function main() {
  const args = parseArgs(process.argv);
  const mode = args.mode || 'probe';

  if (mode === 'probe') {
    const report = await probeLocalEnvironment();
    console.log(JSON.stringify({
      ...report,
      recommendations: {
        pascalSafeFlags: 'python main.py --force-fp16 --fp16-vae --reserve-vram 1.0 (avoid --fp8/--bf16 on GTX 1080 Ti)',
        artBibleOllamaModel: report.ollama.models.includes('qwen2.5:7b')
          ? 'qwen2.5:7b'
          : report.ollama.models[0] || 'qwen3.5:4b',
      },
    }, null, 2));
    return;
  }

  if (mode === 'draft-bible') {
    const concept = args.concept || 'Cozy woodland creature connection puzzle';
    const model = args.model || 'qwen2.5:7b';
    const prompt = `Return ONLY valid JSON matching GameVisualIdentitySpec with fields: title, tagline, genre, artDirectionLabel, mood, palette (primary, secondary, accent, background, surface, ink hexes), materials, lighting, cameraAndScale, characterLanguage, environmentLanguage, uiLanguage, consistencyRules (array), avoidList (array). Game concept: ${concept}`;
    const res = await fetch('http://127.0.0.1:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt, format: 'json', stream: false }),
    });
    if (!res.ok) {
      console.error(`Ollama request failed: HTTP ${res.status}`);
      process.exit(1);
    }
    const data = await res.json();
    console.log(data.response);
    return;
  }

  if (mode === 'compile') {
    const compiled = compilePrompt(args.game || 'critterlink', args.recipe || 'expression_strip', args.subject || 'woodland fox');
    console.log(JSON.stringify({ compiled, comfyWorkflow: buildSdxlWorkflow(compiled, args.checkpoint) }, null, 2));
    return;
  }

  if (mode === 'comfy-generate') {
    const comfyUrl = (args.comfy || 'http://127.0.0.1:8188').replace(/\/+$/, '');
    const compiled = compilePrompt(args.game || 'critterlink', args.recipe || 'expression_strip', args.subject || 'woodland fox');
    const workflow = buildSdxlWorkflow(compiled, args.checkpoint);
    const outPath = path.resolve(args.out || `tmp/local-gpu-${compiled.gameId}-${compiled.recipe}.png`);

    try {
      const statsRes = await fetch(`${comfyUrl}/system_stats`, { signal: AbortSignal.timeout(2500) });
      if (!statsRes.ok) throw new Error(`HTTP ${statsRes.status}`);
    } catch {
      console.error(JSON.stringify({
        ok: false,
        reason: `Local ComfyUI not reachable at ${comfyUrl}`,
        setupTip: 'Start ComfyUI on your GTX 1080 Ti (11 GB) with: python main.py --force-fp16 --fp16-vae --listen 127.0.0.1 --port 8188',
        compiled,
      }, null, 2));
      process.exit(1);
    }

    const qRes = await fetch(`${comfyUrl}/prompt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: workflow }),
    });
    if (!qRes.ok) {
      throw new Error(`ComfyUI /prompt failed: HTTP ${qRes.status}`);
    }
    const queued = await qRes.json();
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(`${outPath}.meta.json`, JSON.stringify({ prompt_id: queued.prompt_id, compiled }, null, 2));
    console.log(JSON.stringify({ ok: true, promptId: queued.prompt_id, metaFile: `${outPath}.meta.json`, targetOut: outPath }, null, 2));
    return;
  }

  console.error(`Unknown --mode=${mode}`);
  process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
