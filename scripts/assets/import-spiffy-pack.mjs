#!/usr/bin/env node
/**
 * Spiffy Asset Studio & Local GPU Pack Importer for GAMEPAD.win
 *
 * Zero external npm dependencies (uses Node 20+ built-ins + Windows System.Drawing).
 * Resizes & compresses exported sprites, tilesets, and parallax layers so every asset
 * stays strictly under the 150 KB performance budget (`apps/web/tests/perf-budget.test.ts`),
 * and emits ready-to-paste `ApprovedAssetRef` entries for `visual-identity.ts`.
 *
 * Examples:
 *   node scripts/assets/import-spiffy-pack.mjs --game critterlink --input path/to/tileset.png --name woodland-tiles --recipe tileset_modular_platformer --cols 4 --rows 2
 *   node scripts/assets/import-spiffy-pack.mjs --game woodland-trail --input-dir E:\AI-Tools\exports\woodland --manifest-out tmp/woodland-manifest.json
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.bmp']);

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--help' || token === '-h') args.help = true;
    else if (token === '--dry-run') args.dryRun = true;
    else if (token === '--preserve-alpha') args.preserveAlpha = true;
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
Spiffy Asset Studio & Local GPU Pack Importer

Usage:
  node scripts/assets/import-spiffy-pack.mjs --game <id> (--input <file> | --input-dir <dir>) [options]

Options:
  --game <id>            Target game ID (default: critterlink)
  --input <file>         Single image file to import
  --input-dir <dir>      Directory of exported images to batch-import
  --out-dir <dir>        Output directory (default: apps/web/public/assets/<game>)
  --name <slug>          Output filename slug (single --input only)
  --recipe <kind>        ApprovedAssetRef recipe (default: environment_tile)
  --cols <n>             Sprite sheet columns (default: 1)
  --rows <n>             Sprite sheet rows (default: 1)
  --max-width <px>       Max width bounding box (default: 960)
  --max-height <px>      Max height bounding box (default: 540)
  --quality <1-100>      Starting JPEG quality (default: 80)
  --format <jpg|png>     Output format (default: jpg; png when --preserve-alpha)
  --preserve-alpha       Keep PNG transparency (scales down automatically if > --max-kb)
  --max-kb <n>           Strict size budget in KB (default: 145, below 150 KB CI gate)
  --manifest-out <path>  Optional JSON manifest file path
  --dry-run              Show planned imports without writing files
`);
}

function slugify(name) {
  return String(name || 'asset')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'asset';
}

function toTitle(slug) {
  return slug
    .split('-')
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
}

function psEscape(str) {
  return String(str).replace(/'/g, "''");
}

function compressWithSystemDrawing({ srcPath, dstPath, format, maxW, maxH, quality, maxBytes }) {
  const script = `
Add-Type -AssemblyName System.Drawing
$srcPath = '${psEscape(srcPath)}'
$dstPath = '${psEscape(dstPath)}'
$format = '${format}'
$maxW = ${maxW}
$maxH = ${maxH}
$startQ = ${quality}
$maxBytes = ${maxBytes}

$src = [System.Drawing.Image]::FromFile($srcPath)
try {
  $ratio = [Math]::Min([Math]::Min($maxW / [double]$src.Width, $maxH / [double]$src.Height), 1.0)
  $outW = [Math]::Max(1, [int][Math]::Round($src.Width * $ratio))
  $outH = [Math]::Max(1, [int][Math]::Round($src.Height * $ratio))

  if ($format -eq 'jpg') {
    $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
    $qualities = @($startQ, 74, 68, 60, 52) | Where-Object { $_ -le $startQ } | Select-Object -Unique
    if ($qualities.Count -eq 0) { $qualities = @($startQ) }
    $bestSize = [long]::MaxValue
    foreach ($q in $qualities) {
      $bmp = New-Object System.Drawing.Bitmap($outW, $outH)
      $g = [System.Drawing.Graphics]::FromImage($bmp)
      $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
      $g.Clear([System.Drawing.Color]::Magenta)
      $g.DrawImage($src, 0, 0, $outW, $outH)
      $ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
      $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]$q)
      $bmp.Save($dstPath, $codec, $ep)
      $ep.Dispose(); $g.Dispose(); $bmp.Dispose()
      $bestSize = (Get-Item $dstPath).Length
      if ($bestSize -le $maxBytes) { break }
    }
    Write-Output "$outW|$outH|$bestSize"
  } else {
    $scaleStep = 1.0
    $bestSize = [long]::MaxValue
    for ($attempt = 0; $attempt -lt 5; $attempt++) {
      $w = [Math]::Max(1, [int][Math]::Round($outW * $scaleStep))
      $h = [Math]::Max(1, [int][Math]::Round($outH * $scaleStep))
      $bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $g = [System.Drawing.Graphics]::FromImage($bmp)
      $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
      $g.Clear([System.Drawing.Color]::Transparent)
      $g.DrawImage($src, 0, 0, $w, $h)
      $bmp.Save($dstPath, [System.Drawing.Imaging.ImageFormat]::Png)
      $g.Dispose(); $bmp.Dispose()
      $bestSize = (Get-Item $dstPath).Length
      if ($bestSize -le $maxBytes) {
        $outW = $w; $outH = $h
        break
      }
      $scaleStep = $scaleStep * 0.8
      $outW = $w; $outH = $h
    }
    Write-Output "$outW|$outH|$bestSize"
  }
} finally {
  $src.Dispose()
}
`;

  const res = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    encoding: 'utf8',
  });
  if (res.status !== 0) {
    throw new Error(`Image compression failed for ${srcPath}: ${res.stderr || res.stdout}`);
  }
  const line = (res.stdout || '').trim().split(/\r?\n/).pop() || '';
  const [wStr, hStr, bStr] = line.split('|');
  return {
    width: Number(wStr) || 0,
    height: Number(hStr) || 0,
    bytes: Number(bStr) || fs.statSync(dstPath).size,
  };
}

const args = parseArgs(process.argv.slice(2));
if (args.help) {
  printHelp();
  process.exit(0);
}

const gameId = slugify(args.game || 'critterlink');
const recipe = String(args.recipe || 'environment_tile');
const cols = Math.max(1, Number(args.cols || 1));
const rows = Math.max(1, Number(args.rows || 1));
const maxW = Math.max(64, Number(args['max-width'] || 960));
const maxH = Math.max(64, Number(args['max-height'] || 540));
const quality = Math.max(40, Math.min(95, Number(args.quality || 80)));
const format = args.format === 'png' || args.preserveAlpha ? 'png' : 'jpg';
const maxBytes = Math.round(Number(args['max-kb'] || 145) * 1024);
const outDir = path.resolve(String(args['out-dir'] || path.join('apps', 'web', 'public', 'assets', gameId)));

const sources = [];
if (args.input) {
  sources.push(path.resolve(String(args.input)));
} else if (args['input-dir']) {
  const dir = path.resolve(String(args['input-dir']));
  if (!fs.existsSync(dir)) {
    console.error(`Input directory not found: ${dir}`);
    process.exit(1);
  }
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (fs.statSync(full).isFile() && IMAGE_EXTS.has(path.extname(entry).toLowerCase())) {
      sources.push(full);
    }
  }
} else {
  printHelp();
  process.exit(1);
}

if (sources.length === 0) {
  console.error('No supported image files (.png, .jpg, .jpeg, .bmp) found to import.');
  process.exit(1);
}

if (!args.dryRun) fs.mkdirSync(outDir, { recursive: true });

const imported = [];
for (const srcPath of sources) {
  const rawBase = sources.length === 1 && args.name ? String(args.name) : path.basename(srcPath, path.extname(srcPath));
  const slug = slugify(rawBase);
  const dstPath = path.join(outDir, `${slug}.${format}`);
  const publicUrl = `/assets/${gameId}/${slug}.${format}`;

  if (args.dryRun) {
    imported.push({
      id: `${gameId}-${slug}`,
      label: toTitle(slug),
      recipe,
      url: publicUrl,
      backend: 'local_comfyui',
      cols,
      rows,
      srcPath,
      dstPath,
      dryRun: true,
    });
    continue;
  }

  const info = compressWithSystemDrawing({
    srcPath,
    dstPath,
    format,
    maxW,
    maxH,
    quality,
    maxBytes,
  });

  imported.push({
    id: `${gameId}-${slug}`,
    label: toTitle(slug),
    recipe,
    url: publicUrl,
    backend: 'local_comfyui',
    cols,
    rows,
    width: info.width,
    height: info.height,
    bytes: info.bytes,
    withinBudget: info.bytes <= 150 * 1024,
  });
}

const summary = {
  ok: imported.every((item) => item.dryRun || item.withinBudget),
  gameId,
  outDir,
  count: imported.length,
  assets: imported,
};

if (args['manifest-out'] && !args.dryRun) {
  const manifestPath = path.resolve(String(args['manifest-out']));
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify(summary, null, 2));
}

console.log(JSON.stringify(summary, null, 2));
process.exit(summary.ok ? 0 : 2);
