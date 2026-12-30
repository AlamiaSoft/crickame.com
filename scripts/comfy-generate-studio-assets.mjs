#!/usr/bin/env node
/**
 * Local GPU / ComfyUI Studio Asset Pack Generator
 *
 * Talks to a local ComfyUI server (default: http://127.0.0.1:8188) to generate
 * cohesive biomes, tileable platform textures, planet anchors, and orbiter sprites,
 * writing outputs directly into apps/web/public/assets/studio-packs/ and updating
 * manifest.json so Visual Remix Studio discovers them immediately on refresh.
 *
 * Workstation local installs (see .ai/permanent/standards/04-local-ai-asset-tooling.md):
 *   - ComfyUI Portable: E:\AI-Tools\ComfyUI_windows_portable\run_nvidia_gpu.bat
 *     (installed checkpoint: dreamshaper_8.safetensors — SD 1.5; best at 768x432 or 896x512 for biomes)
 *   - Spiffy Asset Studio: E:\AI-Tools\GameAssetStudio (Start-Studio.cmd -> :8190 dashboard / :8188 ComfyUI)
 *
 * Examples:
 *   node scripts/comfy-generate-studio-assets.mjs --check
 *   node scripts/comfy-generate-studio-assets.mjs --pack biomes --checkpoint dreamshaper_8.safetensors --width 768 --height 432
 *   node scripts/comfy-generate-studio-assets.mjs --pack all --url http://127.0.0.1:8188
 *   node scripts/comfy-generate-studio-assets.mjs --category biomes --id emerald-fjord --label "Emerald Fjord" --width 768 --height 432 --prompt "stylized alpine fjord river, snow-capped peaks, bright clear sky"
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const PACKS_DIR = path.join(REPO_ROOT, 'apps', 'web', 'public', 'assets', 'studio-packs');
const MANIFEST_PATH = path.join(PACKS_DIR, 'manifest.json');

const DEFAULT_URL = (process.env.COMFYUI_URL || 'http://127.0.0.1:8188').replace(/\/+$/, '');
const NEGATIVE_PROMPT =
  'text, watermark, logo, signature, words, letters, UI, HUD, frame, border, people, person, character, animal, cat, blurry, noisy, muddy, deformed, ugly, lowres, photo, realistic photograph';

const CATEGORY_DIMS = {
  biomes: { width: 768, height: 432 },
  platforms: { width: 512, height: 256 },
  planets: { width: 512, height: 512 },
  orbiters: { width: 512, height: 512 },
};

const STARTER_PACK_SPECS = {
  biomes: [
    {
      id: 'mountain-river-valley',
      label: 'Mountain River Valley',
      prompt:
        'masterpiece digital painting, lush 2D platformer game background environment, sweeping alpine mountain valley with majestic snow-capped peaks, sunlit fluffy cumulus clouds, crisp blue sky, pine forest foothills, winding sparkling turquoise river with cascading waterfall and mossy riverbanks, vibrant studio lighting, painterly atmospheric depth, wide landscape composition, no characters',
      tags: ['nature', 'river', 'mountains', 'alpine', 'comfyui'],
      palette: {
        bgTop: '#1E6FA8',
        bgBottom: '#134E4A',
        surface: '#166534',
        primary: '#38BDF8',
        accent: '#FACC15',
        danger: '#FB7185',
        text: '#FFFFFF',
      },
    },
    {
      id: 'mario-meadow-hills',
      label: 'Sunny Brick Meadow',
      prompt:
        'masterpiece stylized 2D platformer game background, bright cerulean sky with sunlit rounded puffy clouds, vibrant emerald rolling hills, whimsical wildflowers, sparkling brook, distant sunlit storybook castle spires, rich Nintendo-inspired painterly digital art, luminous soft shading, clean composition, no characters',
      tags: ['meadow', 'classic', 'bright', 'hills', 'comfyui'],
      palette: {
        bgTop: '#2563EB',
        bgBottom: '#166534',
        surface: '#15803D',
        primary: '#F59E0B',
        accent: '#FDE047',
        danger: '#EF4444',
        text: '#FFFFFF',
      },
    },
    {
      id: 'cosmic-ring-nebula',
      label: 'Cosmic Ring Nebula',
      prompt:
        'masterpiece digital painting, sweeping outer space arcade game background, deep sapphire and indigo cosmos, glowing cyan and violet luminous nebula clouds, majestic golden ringed gas giant planet in upper corner, glittering crisp starfield, painterly sci-fi game art, vibrant rich contrast, clean open center for gameplay',
      tags: ['space', 'planets', 'nebula', 'cosmic', 'comfyui'],
      palette: {
        bgTop: '#0B1130',
        bgBottom: '#1E1B4B',
        surface: '#1E2952',
        primary: '#2BE4FF',
        accent: '#FFC96B',
        danger: '#FB7185',
        text: '#FFFFFF',
      },
    },
    {
      id: 'sunset-bamboo-ridge',
      label: 'Sunset Bamboo Ridge',
      prompt:
        'masterpiece digital painting, atmospheric 2D game background, golden amber sunset sky with warm coral clouds, layered misty mountain ridges, lush silhouetted emerald bamboo groves framing the edges, shimmering tranquil valley river reflecting the sun, painterly anime-inspired studio game art, warm glowing depth, no characters',
      tags: ['sunset', 'bamboo', 'river', 'warm', 'comfyui'],
      palette: {
        bgTop: '#7C2D12',
        bgBottom: '#1F2937',
        surface: '#3F6212',
        primary: '#FB923C',
        accent: '#FDE047',
        danger: '#F43F5E',
        text: '#FFFFFF',
      },
    },
    {
      id: 'frozen-alpine-summit',
      label: 'Frozen Alpine Summit',
      prompt:
        'masterpiece digital painting, breathtaking 2D game background environment, shimmering emerald and cyan aurora borealis dancing across a midnight arctic sky, majestic crystalline glacier peaks, sunlit snowfields, sparkling frost mist, vibrant stylized fantasy game art, clean open sky depth, no characters',
      tags: ['snow', 'ice', 'aurora', 'winter', 'comfyui'],
      palette: {
        bgTop: '#0C4A6E',
        bgBottom: '#0F172A',
        surface: '#1E3A5F',
        primary: '#7DD3FC',
        accent: '#6EE7B7',
        danger: '#FB7185',
        text: '#FFFFFF',
      },
    },
    {
      id: 'cyber-circuit-foundry',
      label: 'Cyber Circuit Foundry',
      prompt:
        'masterpiece digital painting, sleek futuristic 2D arcade game background, deep twilight sapphire skyline with luminous cyan and violet neon tower silhouettes, glowing holographic energy ribbons, atmospheric horizon mist, crisp synthwave cyberpunk game environment art, clean readable contrast, no characters',
      tags: ['cyber', 'neon', 'city', 'circuit', 'comfyui'],
      palette: {
        bgTop: '#0A0F28',
        bgBottom: '#1A103C',
        surface: '#1E293B',
        primary: '#2BE4FF',
        accent: '#C084FC',
        danger: '#FB7185',
        text: '#FFFFFF',
      },
    },
  ],
  platforms: [
    {
      id: 'comfy-mario-brick',
      label: 'Classic Brick',
      prompt:
        'flat front orthographic 2D game platform tile texture, crisp beveled warm terracotta red-orange bricks in staggered masonry rows, deep clean mortar seams, bright sunlit top bevel highlight, rich stylized painterly casual platformer art, seamless horizontal strip filling entire frame edge to edge',
      tags: ['brick', 'classic', 'comfyui'],
    },
    {
      id: 'comfy-mossy-turf',
      label: 'Meadow Turf',
      prompt:
        'flat front orthographic 2D game platform strip texture, lush bright emerald green grass turf overhanging warm stylized brown earth and rounded pebbles, crisp sunlit top rim, vibrant painterly platformer game asset texture, seamless horizontal filling entire frame edge to edge',
      tags: ['grass', 'nature', 'comfyui'],
    },
    {
      id: 'comfy-ice-slab',
      label: 'Glacier Ice',
      prompt:
        'flat front orthographic 2D game platform strip texture, glossy crystalline glacier ice block with sparkling bright cyan top snow cap, faceted light refraction, vibrant stylized casual game asset texture, seamless horizontal filling entire frame edge to edge',
      tags: ['ice', 'snow', 'comfyui'],
    },
  ],
  planets: [
    {
      id: 'comfy-gas-giant',
      label: 'Amber Gas Giant',
      prompt:
        'masterpiece game asset icon, single centered stylized banded amber orange and cream gas giant planet sphere with glowing tilted golden rings, dramatic soft rim lighting, isolated on pure solid flat black background, generous margin around planet, clean luminous 3D painterly arcade art',
      tags: ['planet', 'space', 'comfyui'],
    },
    {
      id: 'comfy-ice-moon',
      label: 'Glacier Moon',
      prompt:
        'masterpiece game asset icon, single centered stylized glowing cyan-white cratered ice moon sphere with crystalline surface detail and soft blue halo rim light, isolated on pure solid flat black background, generous margin around sphere, clean luminous 3D painterly arcade art',
      tags: ['moon', 'ice', 'comfyui'],
    },
    {
      id: 'comfy-magma-world',
      label: 'Volcanic Core',
      prompt:
        'masterpiece game asset icon, single centered stylized volcanic lava planet sphere with dark obsidian crust and glowing molten golden-orange magma cracks, dramatic warm lighting, isolated on pure solid flat black background, generous margin around sphere, clean luminous 3D painterly arcade art',
      tags: ['magma', 'fire', 'comfyui'],
    },
  ],
  orbiters: [
    {
      id: 'comfy-mini-rocket',
      label: 'Arcade Rocket',
      prompt:
        'masterpiece game asset icon, single centered stylized cute arcade mini rocket ship facing right, sleek pearlescent white hull, coral red nosecone and fins, glowing cyan round cockpit window, bright amber thruster flame, isolated on pure solid flat black background, clean luminous 3D game art',
      tags: ['rocket', 'orbiter', 'comfyui'],
    },
  ],
};

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      args[key] = true;
    } else {
      args[key] = next;
      i++;
    }
  }
  return args;
}

function printHelp() {
  console.log(`
GamePad Studio — Local ComfyUI Asset Pack Generator

Usage:
  node scripts/comfy-generate-studio-assets.mjs [options]

Options:
  --check                  Inspect local ComfyUI GPU stats and installed checkpoints
  --url <url>              ComfyUI server URL (default: ${DEFAULT_URL})
  --pack <name>            Preset pack: biomes | platforms | planets | orbiters | all
  --checkpoint <file>      Checkpoint filename (auto-picks first installed; workstation has dreamshaper_8.safetensors)
  --width <px>             Override image width (e.g. 768 or 896 for SD 1.5 biomes)
  --height <px>            Override image height (e.g. 432 or 512 for SD 1.5 biomes)
  --steps <n>              Sampling steps (default: 20)
  --cfg <n>                CFG guidance scale (default: 7)
  --seed <n>               Base seed (default: random)
  --workflow <path>        Custom ComfyUI API workflow JSON (supports {{PROMPT}}, {{NEGATIVE}}, {{WIDTH}}, {{HEIGHT}}, {{SEED}}, {{STEPS}}, {{CFG}}, {{CHECKPOINT}}, {{PREFIX}})
  --category <name>        Single asset category: biomes | platforms | planets | orbiters
  --id <slug>              Single asset ID (used with --prompt)
  --label <text>           Single asset display label
  --prompt <text>          Single asset prompt text
  --help                   Show this help message

Local Workstation Installs:
  ComfyUI Portable:    E:\\AI-Tools\\ComfyUI_windows_portable\\run_nvidia_gpu.bat
  Spiffy Asset Studio: E:\\AI-Tools\\GameAssetStudio (Start-Studio.cmd -> :8190 / :8188)
  Reference Doc:       .ai/permanent/standards/04-local-ai-asset-tooling.md
`);
}

function buildDefaultWorkflow({
  prompt,
  negativePrompt,
  width,
  height,
  seed,
  steps,
  cfg,
  checkpoint,
  prefix,
}) {
  return {
    '3': {
      class_type: 'KSampler',
      inputs: {
        seed,
        steps,
        cfg,
        sampler_name: 'dpmpp_2m',
        scheduler: 'karras',
        denoise: 1,
        model: ['4', 0],
        positive: ['6', 0],
        negative: ['7', 0],
        latent_image: ['5', 0],
      },
    },
    '4': {
      class_type: 'CheckpointLoaderSimple',
      inputs: { ckpt_name: checkpoint },
    },
    '5': {
      class_type: 'EmptyLatentImage',
      inputs: { width, height, batch_size: 1 },
    },
    '6': {
      class_type: 'CLIPTextEncode',
      inputs: { text: prompt, clip: ['4', 1] },
    },
    '7': {
      class_type: 'CLIPTextEncode',
      inputs: { text: negativePrompt, clip: ['4', 1] },
    },
    '8': {
      class_type: 'VAEDecode',
      inputs: { samples: ['3', 0], vae: ['4', 2] },
    },
    '9': {
      class_type: 'SaveImage',
      inputs: { filename_prefix: prefix, images: ['8', 0] },
    },
  };
}

function interpolateWorkflow(templateStr, vars) {
  return templateStr
    .replaceAll('{{PROMPT}}', JSON.stringify(vars.prompt).slice(1, -1))
    .replaceAll('{{NEGATIVE}}', JSON.stringify(vars.negativePrompt).slice(1, -1))
    .replaceAll('{{CHECKPOINT}}', JSON.stringify(vars.checkpoint).slice(1, -1))
    .replaceAll('{{PREFIX}}', JSON.stringify(vars.prefix).slice(1, -1))
    .replaceAll('{{WIDTH}}', String(vars.width))
    .replaceAll('{{HEIGHT}}', String(vars.height))
    .replaceAll('{{SEED}}', String(vars.seed))
    .replaceAll('{{STEPS}}', String(vars.steps))
    .replaceAll('{{CFG}}', String(vars.cfg));
}

async function fetchJson(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }
  return res.json();
}

async function detectCheckpoints(baseUrl) {
  const info = await fetchJson(`${baseUrl}/object_info/CheckpointLoaderSimple`);
  const list = info?.CheckpointLoaderSimple?.input?.required?.ckpt_name?.[0];
  return Array.isArray(list) ? list : [];
}

async function loadManifest() {
  try {
    const raw = await fs.readFile(MANIFEST_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      biomes: Array.isArray(parsed.biomes) ? parsed.biomes : [],
      platforms: Array.isArray(parsed.platforms) ? parsed.platforms : [],
      planets: Array.isArray(parsed.planets) ? parsed.planets : [],
      orbiters: Array.isArray(parsed.orbiters) ? parsed.orbiters : [],
    };
  } catch {
    return {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      biomes: [],
      platforms: [],
      planets: [],
      orbiters: [],
    };
  }
}

async function saveManifest(manifest) {
  manifest.updatedAt = new Date().toISOString();
  await fs.mkdir(PACKS_DIR, { recursive: true });
  await fs.writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
}

function upsertEntry(manifest, category, entry) {
  const list = manifest[category];
  const idx = list.findIndex((item) => item.id === entry.id);
  if (idx >= 0) list[idx] = entry;
  else list.push(entry);
}

async function waitForOutputImage(baseUrl, promptId, timeoutMs = 180_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    await new Promise((r) => setTimeout(r, 1500));
    const hist = await fetchJson(`${baseUrl}/history/${encodeURIComponent(promptId)}`);
    const record = hist?.[promptId];
    if (!record) continue;
    const outputs = record.outputs || {};
    for (const nodeOut of Object.values(outputs)) {
      const images = nodeOut?.images;
      if (Array.isArray(images) && images.length > 0) {
        return images[0];
      }
    }
    if (record.status?.status_str === 'error') {
      throw new Error(`ComfyUI prompt ${promptId} failed`);
    }
  }
  throw new Error(`Timed out waiting for ComfyUI prompt ${promptId}`);
}

async function generateOne(baseUrl, job, opts) {
  const defaultDims = CATEGORY_DIMS[job.category];
  const dims = {
    width: opts.width || defaultDims.width,
    height: opts.height || defaultDims.height,
  };
  const prefix = `gamepad_${job.category}_${job.id}`;
  const vars = {
    prompt: job.prompt,
    negativePrompt: NEGATIVE_PROMPT,
    width: dims.width,
    height: dims.height,
    seed: opts.seed,
    steps: opts.steps,
    cfg: opts.cfg,
    checkpoint: opts.checkpoint,
    prefix,
  };

  const workflow = opts.customWorkflowStr
    ? JSON.parse(interpolateWorkflow(opts.customWorkflowStr, vars))
    : buildDefaultWorkflow(vars);

  console.log(`→ Generating [${job.category}] ${job.id} (${dims.width}×${dims.height}, seed=${opts.seed})...`);
  const queued = await fetchJson(`${baseUrl}/prompt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: workflow }),
  });

  if (!queued?.prompt_id) {
    throw new Error(`ComfyUI did not return prompt_id for ${job.id}`);
  }

  const imgMeta = await waitForOutputImage(baseUrl, queued.prompt_id);
  const viewParams = new URLSearchParams({
    filename: imgMeta.filename,
    subfolder: imgMeta.subfolder || '',
    type: imgMeta.type || 'output',
  });
  const imgRes = await fetch(`${baseUrl}/view?${viewParams.toString()}`);
  if (!imgRes.ok) {
    throw new Error(`Failed to download output image for ${job.id}: HTTP ${imgRes.status}`);
  }

  const outDir = path.join(PACKS_DIR, job.category);
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, `${job.id}.png`);
  const bytes = Buffer.from(await imgRes.arrayBuffer());
  await fs.writeFile(outPath, bytes);
  console.log(`  ✓ Saved ${path.relative(REPO_ROOT, outPath)} (${Math.round(bytes.length / 1024)} KB)`);

  return {
    id: job.id,
    label: job.label,
    url: `/assets/studio-packs/${job.category}/${job.id}.png`,
    source: 'comfyui',
    tags: job.tags || ['comfyui'],
    ...(job.palette ? { palette: job.palette } : {}),
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const baseUrl = String(args.url || DEFAULT_URL).replace(/\/+$/, '');

  if (args.check) {
    const stats = await fetchJson(`${baseUrl}/system_stats`);
    const ckpts = await detectCheckpoints(baseUrl);
    console.log(`ComfyUI reachable at ${baseUrl}`);
    console.log('Devices:', JSON.stringify(stats?.devices || [], null, 2));
    console.log(`Installed checkpoints (${ckpts.length}):`);
    ckpts.forEach((c) => console.log(`  - ${c}`));
    return;
  }

  const jobs = [];
  if (args.prompt) {
    const category = String(args.category || 'biomes');
    if (!CATEGORY_DIMS[category]) {
      throw new Error(`Invalid --category "${category}". Use biomes | platforms | planets | orbiters.`);
    }
    const id = String(args.id || `custom-${Date.now()}`)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    jobs.push({
      category,
      id,
      label: String(args.label || id),
      prompt: String(args.prompt),
      tags: ['custom', 'comfyui'],
    });
  } else if (args.pack) {
    const pack = String(args.pack);
    const categories = pack === 'all' ? Object.keys(STARTER_PACK_SPECS) : [pack];
    for (const cat of categories) {
      const specs = STARTER_PACK_SPECS[cat];
      if (!specs) {
        throw new Error(`Unknown --pack "${pack}". Use biomes | platforms | planets | orbiters | all.`);
      }
      for (const spec of specs) {
        jobs.push({ category: cat, ...spec });
      }
    }
  } else {
    printHelp();
    return;
  }

  const ckpts = await detectCheckpoints(baseUrl);
  const checkpoint = args.checkpoint ? String(args.checkpoint) : ckpts[0];
  if (!checkpoint) {
    throw new Error('No ComfyUI checkpoint found. Pass --checkpoint <filename>.');
  }

  const customWorkflowStr = args.workflow
    ? await fs.readFile(path.resolve(String(args.workflow)), 'utf8')
    : null;
  const steps = Math.max(1, Number(args.steps) || 26);
  const cfg = Math.max(1, Number(args.cfg) || 7.5);
  const width = args.width ? Math.max(256, Math.round(Number(args.width) / 8) * 8) : undefined;
  const height = args.height ? Math.max(256, Math.round(Number(args.height) / 8) * 8) : undefined;
  const baseSeed = args.seed ? Number(args.seed) : Math.floor(Math.random() * 1_000_000_000);

  const manifest = await loadManifest();
  for (let i = 0; i < jobs.length; i++) {
    const entry = await generateOne(baseUrl, jobs[i], {
      checkpoint,
      steps,
      cfg,
      width,
      height,
      seed: baseSeed + i,
      customWorkflowStr,
    });
    upsertEntry(manifest, jobs[i].category, entry);
    await saveManifest(manifest);
  }
  console.log(`Done. Updated ${path.relative(REPO_ROOT, MANIFEST_PATH)}`);
}

main().catch((err) => {
  console.error('Error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
