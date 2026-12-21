#!/usr/bin/env node
/**
 * Local GPU (ComfyUI Legacy cu126 · GTX 1080 Ti 11 GB · SD 1.5 FP16) Asset Generator Bridge
 *
 * Zero external npm dependencies (Node 20+ built-ins only).
 * Connects GamePad's Visual Identity Art Bibles to a local ComfyUI API (default http://127.0.0.1:8188).
 *
 * Examples:
 *   node scripts/assets/generate-local-gpu.mjs --check
 *   node scripts/assets/generate-local-gpu.mjs --game critterlink --recipe tileset_modular_platformer --subject "Mossy Woodland Cliffs" --dry-run
 *   node scripts/assets/generate-local-gpu.mjs --game critterlink --recipe environment_tile --subject "Red-spotted toadstool spring pad" --out tmp/toadstool.png
 */

import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_COMFY_URL = process.env.COMFY_URL || 'http://127.0.0.1:8188';
const DEFAULT_CHECKPOINT = process.env.COMFY_CHECKPOINT || 'dreamshaper_8.safetensors';

const GAME_ART_BIBLES = {
  critterlink: {
    artDirectionLabel: 'Stylized 3D Miniature Woodland Diorama',
    mood: 'Warm, comforting, playful, emotionally engaging, sunlit wonder',
    palette: 'primary #6BBF7B, secondary #FF7E67, accent #FFD166, background #FFF7E8',
    materials: 'Soft matte clay/vinyl miniature surfaces, velvety moss, rounded river stones, carved warm wood',
    lighting: 'Warm diffused golden-hour daylight from top-left, gentle ambient occlusion, soft sunlit rims',
    cameraAndScale: 'Friendly front/three-quarter diorama view, chunky toy proportions, crisp silhouette readability',
    characterLanguage: 'Adorable round chibi woodland critters with expressive eyes and cozy knitted scarves',
    environmentLanguage: 'Floating mossy woodland islands, pastel sage clouds, miniature trees, toadstools, wildflowers',
    avoid: [
      'dark cyberpunk backgrounds',
      'excessive neon cyan/magenta glow',
      'black comic ink outlines',
      'photorealistic fur or photography',
      'text, letters, logos, UI boxes, or gridlines',
      'shadows or gradients on chroma background',
    ],
  },
  orbitlink: {
    artDirectionLabel: 'Outline-Free Luminous Cosmic 3D',
    mood: 'Sleek, focused, high-tech, luminous calm',
    palette: 'primary #2BE4FF, secondary #B24BF3, accent #FFB81C, background #070B1E',
    materials: 'Glossy anodized sapphire glass, translucent plasma conduits, brushed titanium bevels',
    lighting: 'Studio cosmic top-left rim light with cyan/violet bounce and amber relay bloom',
    cameraAndScale: 'Planar 2.5D top-down with crisp tile elevation skirts',
    characterLanguage: 'Geometric energy nodes, teardrop beacon pins, crystalline relay cores',
    environmentLanguage: 'Deep sapphire, violet pulsar, emerald aurora, and solar gold nebulae',
    avoid: ['pastel woodland imagery', 'thick black comic outlines', 'flat low-contrast vector art', 'text or watermarks'],
  },
  brickit: {
    artDirectionLabel: 'Luminous Pixel-Crystal Arcade',
    mood: 'Energetic, crisp, nostalgic, upbeat arcade',
    palette: 'primary #2BE4FF, secondary #F472B6, accent #FACC15, background #090E26',
    materials: 'Faceted translucent crystal blocks with soft internal light scattering',
    lighting: 'Crisp studio top-left specular highlights with soft bloom bounce',
    cameraAndScale: 'Clean front-facing orthographic arcade playfield tiles',
    characterLanguage: 'Gem-cut bricks, glowing combo orbs, sleek metallic paddle',
    environmentLanguage: 'Starlit sapphire arcade grid with subtle geometric depth',
    avoid: ['blurry photorealism', 'text or watermarks', 'muddy dark tones'],
  },
  'cat-jump': {
    artDirectionLabel: 'Tactile Golden-Hour Stylized Sprite',
    mood: 'Playful, nimble, sunny, upbeat',
    palette: 'primary #F97316, secondary #38BDF8, accent #FACC15, background #1E293B',
    materials: 'Soft cel-shaded fur tufts, painted rooftop girders, breezy sky clouds',
    lighting: 'Warm sunset rim light with crisp readable jump silhouettes',
    cameraAndScale: 'Clean side-view orthographic sprite grid with foot-anchor alignment',
    characterLanguage: 'Agile orange tabby hero wearing a bright cyan bandana',
    environmentLanguage: 'Sunlit skyline tower with sliding steel-and-neon platforms',
    avoid: ['dark horror tones', 'heavy motion blur', 'inconsistent proportions', 'text or watermarks'],
  },
};

const RECIPE_SPECS = {
  concept_board: { width: 768, height: 512, cols: 1, rows: 1, chroma: false, layout: 'Cohesive game visual identity mood board showing world, palette harmony, materials, and lighting.' },
  character_reference: { width: 512, height: 512, cols: 1, rows: 1, chroma: true, layout: 'Centered single full-body master character reference pose, clear silhouette, front three-quarter view.' },
  expression_strip: { width: 768, height: 512, cols: 4, rows: 1, chroma: true, layout: 'Horizontal 4-frame character expression sprite sheet left-to-right (worried, hopeful, excited, celebrating) with generous blank gaps.' },
  pose_strip: { width: 768, height: 512, cols: 4, rows: 1, chroma: true, layout: 'Horizontal 4-frame side-profile sprite animation strip left-to-right (idle, stride left, passing, stride right/jump) with generous blank gaps.' },
  walk_directional_sheet: { width: 768, height: 576, cols: 4, rows: 3, chroma: true, layout: '3-row by 4-column directional walk-cycle sheet: Row 1 side-right (mirrored for left), Row 2 walking up/away, Row 3 walking down/toward camera, wide blank margins.' },
  tileset_modular_platformer: { width: 768, height: 512, cols: 4, rows: 2, chroma: true, layout: 'Orthographic 2D side-scroller modular platformer tileset in a clean 4-column by 2-row grid with wide blank spacing: Row 1 grass-left, grass-mid, grass-right, cliff earth fill; Row 2 wooden plank bridge, bouncy toadstool spring pad, teal water strip, wooden ferry dock pier.' },
  environment_tile: { width: 512, height: 512, cols: 1, rows: 1, chroma: true, layout: 'Single isolated orthographic game environment prop/tile centered cleanly in frame with padding around all edges.' },
  world_backdrop: { width: 768, height: 512, cols: 1, rows: 1, chroma: false, layout: 'Widescreen game world backdrop with rich scenery around the outer edges and central 60% calm and uncluttered for gameplay tiles.' },
  fx_strip: { width: 768, height: 512, cols: 4, rows: 1, chroma: true, layout: 'Horizontal 4-frame particle/effect animation strip progressing left-to-right from ignition to burst to fade.' },
  ui_badge: { width: 512, height: 512, cols: 1, rows: 1, chroma: true, layout: 'Centered tactile beveled 3D game icon/badge with generous margin and crisp silhouette.' },
};

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--help' || token === '-h') args.help = true;
    else if (token === '--check') args.check = true;
    else if (token === '--dry-run') args.dryRun = true;
    else if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        args[key] = next;
        i++;
      } else {
        args[key] = true;
      }
    } else {
      args._.push(token);
    }
  }
  return args;
}

function printHelp() {
  console.log(`
Local GPU ComfyUI Asset Generator (GTX 1080 Ti · Legacy cu126 · SD 1.5 FP16)

Usage:
  node scripts/assets/generate-local-gpu.mjs --check [--comfy-url http://127.0.0.1:8188]
  node scripts/assets/generate-local-gpu.mjs --game <id> --recipe <kind> --subject "<desc>" [options]

Options:
  --game <id>          critterlink | orbitlink | brickit | cat-jump (default: critterlink)
  --recipe <kind>      tileset_modular_platformer | pose_strip | walk_directional_sheet |
                       expression_strip | environment_tile | world_backdrop | ui_badge | fx_strip
  --subject "<text>"   Subject description
  --checkpoint <name>  SD 1.5 checkpoint filename (default: ${DEFAULT_CHECKPOINT})
  --width <px>         Override width (SD 1.5 recommended: 512 or 768)
  --height <px>        Override height (SD 1.5 recommended: 512 or 576)
  --steps <n>          Sampler steps (default: 24)
  --cfg <n>            CFG scale (default: 6.5)
  --seed <n>           Random seed (default: random)
  --prompt "<text>"    Override positive prompt
  --negative "<text>"  Override negative prompt
  --out <file.png>     Output file path (required unless --dry-run)
  --comfy-url <url>    ComfyUI server URL (default: ${DEFAULT_COMFY_URL})
  --dry-run            Print compiled prompt & ComfyUI workflow JSON without calling server
`);
}

function compilePrompt(gameId, recipe, subject, extraNotes) {
  const bible = GAME_ART_BIBLES[gameId] || GAME_ART_BIBLES.critterlink;
  const spec = RECIPE_SPECS[recipe] || RECIPE_SPECS.environment_tile;
  const posParts = [
    spec.layout,
    `Subject: ${subject}.`,
    `Art direction: ${bible.artDirectionLabel}.`,
    `Mood: ${bible.mood}.`,
    `Palette: ${bible.palette}.`,
    `Materials: ${bible.materials}.`,
    `Lighting: ${bible.lighting}.`,
    `Camera & scale: ${bible.cameraAndScale}.`,
    recipe === 'world_backdrop' || recipe === 'tileset_modular_platformer'
      ? `Environment: ${bible.environmentLanguage}.`
      : `Design language: ${bible.characterLanguage}.`,
    extraNotes ? `Extra: ${extraNotes}.` : '',
    spec.chroma
      ? 'CRITICAL BACKGROUND: solid uniform flat pure magenta #FF00FF chroma-key background, zero shadows, zero ground plane, zero gradients.'
      : '',
  ].filter(Boolean);

  const negParts = [
    ...bible.avoid,
    'overlapping frames',
    'cut-off limbs',
    'blurry low resolution',
    'watermark',
    'signature',
  ];

  return {
    spec,
    positivePrompt: posParts.join(' '),
    negativePrompt: Array.from(new Set(negParts)).join(', '),
  };
}

function buildComfyWorkflow({ checkpoint, positivePrompt, negativePrompt, width, height, steps, cfg, seed, prefix }) {
  return {
    '1': {
      class_type: 'CheckpointLoaderSimple',
      inputs: { ckpt_name: checkpoint },
    },
    '2': {
      class_type: 'CLIPTextEncode',
      inputs: { text: positivePrompt, clip: ['1', 1] },
    },
    '3': {
      class_type: 'CLIPTextEncode',
      inputs: { text: negativePrompt, clip: ['1', 1] },
    },
    '4': {
      class_type: 'EmptyLatentImage',
      inputs: { width, height, batch_size: 1 },
    },
    '5': {
      class_type: 'KSampler',
      inputs: {
        seed,
        steps,
        cfg,
        sampler_name: 'dpmpp_2m_sde',
        scheduler: 'karras',
        denoise: 1,
        model: ['1', 0],
        positive: ['2', 0],
        negative: ['3', 0],
        latent_image: ['4', 0],
      },
    },
    '6': {
      class_type: 'VAEDecode',
      inputs: { samples: ['5', 0], vae: ['1', 2] },
    },
    '7': {
      class_type: 'SaveImage',
      inputs: { filename_prefix: prefix, images: ['6', 0] },
    },
  };
}

async function checkServer(comfyUrl) {
  try {
    const statsRes = await fetch(`${comfyUrl}/system_stats`, { signal: AbortSignal.timeout(4000) });
    if (!statsRes.ok) throw new Error(`HTTP ${statsRes.status}`);
    const stats = await statsRes.json();
    let checkpoints = [];
    try {
      const ckptRes = await fetch(`${comfyUrl}/object_info/CheckpointLoaderSimple`, { signal: AbortSignal.timeout(4000) });
      if (ckptRes.ok) {
        const info = await ckptRes.json();
        checkpoints = info?.CheckpointLoaderSimple?.input?.required?.ckpt_name?.[0] || [];
      }
    } catch {
      // Ignore checkpoint lookup failure
    }
    const dev = stats?.devices?.[0] || {};
    console.log(JSON.stringify({
      ok: true,
      comfyUrl,
      gpu: dev.name || 'unknown',
      vramTotalMb: dev.vram_total ? Math.round(dev.vram_total / (1024 * 1024)) : null,
      pytorchVersion: stats?.system?.pytorch_version || 'unknown',
      checkpoints,
      hasDreamShaper8: checkpoints.some((c) => /dreamshaper.*8/i.test(c)),
    }, null, 2));
    return 0;
  } catch (err) {
    console.error(JSON.stringify({
      ok: false,
      comfyUrl,
      error: `ComfyUI not reachable (${err instanceof Error ? err.message : String(err)})`,
      hint: 'Run .\\scripts\\assets\\setup-local-gpu-tools.ps1 to install ComfyUI legacy cu126 + DreamShaper 8 for GTX 1080 Ti.',
    }, null, 2));
    return 2;
  }
}

async function runGeneration(args) {
  const comfyUrl = String(args['comfy-url'] || DEFAULT_COMFY_URL).replace(/\/+$/, '');
  const gameId = String(args.game || 'critterlink').toLowerCase();
  const recipe = String(args.recipe || 'environment_tile');
  const subject = String(args.subject || 'Woodland mossy stepping stone');
  const checkpoint = String(args.checkpoint || DEFAULT_CHECKPOINT);
  const compiled = compilePrompt(gameId, recipe, subject, args.notes ? String(args.notes) : '');
  const positivePrompt = args.prompt ? String(args.prompt) : compiled.positivePrompt;
  const negativePrompt = args.negative ? String(args.negative) : compiled.negativePrompt;
  const width = Number(args.width || compiled.spec.width);
  const height = Number(args.height || compiled.spec.height);
  const steps = Number(args.steps || 24);
  const cfg = Number(args.cfg || 6.5);
  const seed = args.seed !== undefined ? Number(args.seed) : Math.floor(Math.random() * 2147483647);
  const prefix = `gamepad_${gameId}_${recipe}`.replace(/[^a-z0-9_-]/gi, '_');

  const workflow = buildComfyWorkflow({
    checkpoint,
    positivePrompt,
    negativePrompt,
    width,
    height,
    steps,
    cfg,
    seed,
    prefix,
  });

  if (args.dryRun) {
    console.log(JSON.stringify({
      ok: true,
      mode: 'dry-run',
      comfyUrl,
      gameId,
      recipe,
      checkpoint,
      size: { width, height },
      frameGrid: { cols: compiled.spec.cols, rows: compiled.spec.rows },
      chromaBackgroundHex: compiled.spec.chroma ? '#FF00FF' : null,
      prompt: positivePrompt,
      negativePrompt,
      workflow,
    }, null, 2));
    return 0;
  }

  if (!args.out) {
    console.error('Error: --out <file.png> is required unless --dry-run is set.');
    return 1;
  }

  const queueRes = await fetch(`${comfyUrl}/prompt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: workflow }),
  });
  if (!queueRes.ok) {
    throw new Error(`Failed to queue prompt on ComfyUI: HTTP ${queueRes.status} ${await queueRes.text()}`);
  }
  const queued = await queueRes.json();
  const promptId = queued.prompt_id;
  if (!promptId) throw new Error('ComfyUI did not return a prompt_id.');

  const deadline = Date.now() + 180000;
  let imageMeta = null;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1500));
    const histRes = await fetch(`${comfyUrl}/history/${encodeURIComponent(promptId)}`);
    if (!histRes.ok) continue;
    const hist = await histRes.json();
    const outputs = hist?.[promptId]?.outputs?.['7']?.images;
    if (Array.isArray(outputs) && outputs.length > 0) {
      imageMeta = outputs[0];
      break;
    }
  }
  if (!imageMeta) throw new Error(`Timed out waiting for ComfyUI job ${promptId}.`);

  const viewUrl = `${comfyUrl}/view?filename=${encodeURIComponent(imageMeta.filename)}&subfolder=${encodeURIComponent(imageMeta.subfolder || '')}&type=${encodeURIComponent(imageMeta.type || 'output')}`;
  const imgRes = await fetch(viewUrl);
  if (!imgRes.ok) throw new Error(`Failed to download output image: HTTP ${imgRes.status}`);
  const buf = Buffer.from(await imgRes.arrayBuffer());

  const outPath = path.resolve(String(args.out));
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, buf);

  console.log(JSON.stringify({
    ok: true,
    promptId,
    checkpoint,
    seed,
    outPath,
    bytes: buf.length,
    nextStep: `Import & optimize < 150 KB: node scripts/assets/import-spiffy-pack.mjs --game ${gameId} --input "${outPath}" --recipe ${recipe} --cols ${compiled.spec.cols} --rows ${compiled.spec.rows}`,
  }, null, 2));
  return 0;
}

const args = parseArgs(process.argv.slice(2));
if (args.help) {
  printHelp();
  process.exit(0);
}
if (args.check) {
  const code = await checkServer(String(args['comfy-url'] || DEFAULT_COMFY_URL).replace(/\/+$/, ''));
  process.exit(code);
}
runGeneration(args)
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
