#!/usr/bin/env node
/**
 * Reusable Fast-Start H.264 MP4 Clip Optimizer & R2 Uploader
 *
 * Transcodes `.webm` clips in `tmp/feed-clips/` into hardware-decoded, fast-start
 * H.264 `.mp4` clips (`480px` wide, `crf 28`, max `360k`, keyframe every 1s,
 * `-movflags +faststart`, stereo `64k` AAC) and optionally uploads them to
 * Cloudflare R2 (`gamepad-feed-clips/clips/<slug>.mp4`) with immutable caching.
 *
 * Auto-resolves a `libx264`-capable `ffmpeg` binary (and bootstraps `ffmpeg-static`
 * into `tmp/.ffmpeg-bin/` if none is installed — zero repo/global dependency bloat).
 *
 * Usage:
 *   pnpm clips:optimize                                   # transcode + upload all clips in tmp/feed-clips/
 *   node scripts/optimize-feed-clips.mjs --games=frost-bros --upload
 *   node scripts/optimize-feed-clips.mjs --games=frost-bros --upload --local
 *   node scripts/optimize-feed-clips.mjs --dir=tmp/feed-clips
 */

import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const REPO_ROOT = resolve(__dirname, '..');
const LOCAL_FFMPEG_DIR = join(REPO_ROOT, 'tmp', '.ffmpeg-bin');

function parseArgs(argv) {
  const args = {
    dir: 'tmp/feed-clips',
    ffmpeg: process.env.FFMPEG_PATH || '',
    upload: false,
    local: false,
    games: new Set(),
  };
  for (const raw of argv) {
    if (raw === '--upload') args.upload = true;
    else if (raw === '--local') args.local = true;
    else if (raw.startsWith('--dir=')) args.dir = raw.slice(6);
    else if (raw.startsWith('--ffmpeg=')) args.ffmpeg = raw.slice(9).replace(/^["']|["']$/g, '');
    else if (raw.startsWith('--games=')) {
      for (const g of raw.slice(8).split(',')) {
        const s = g.trim().toLowerCase();
        if (s) args.games.add(s);
      }
    }
  }
  return args;
}

function hasLibx264(exePath) {
  if (!exePath) return false;
  try {
    const res = spawnSync(exePath, ['-encoders'], { stdio: 'pipe', encoding: 'utf8' });
    return res.status === 0 && (res.stdout || '').includes('libx264');
  } catch {
    return false;
  }
}

export function resolveFullFfmpegPath(explicitPath = '', { autoInstall = true } = {}) {
  const binName = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  const candidates = [
    explicitPath,
    process.env.FFMPEG_PATH || '',
    join(LOCAL_FFMPEG_DIR, 'node_modules', 'ffmpeg-static', binName),
    'ffmpeg',
  ].filter(Boolean);

  for (const cand of candidates) {
    if (cand !== 'ffmpeg' && !existsSync(cand)) continue;
    if (hasLibx264(cand)) return cand;
  }

  if (!autoInstall) return null;

  console.log(`[optimize-clips] Bootstrapping ffmpeg-static into ${LOCAL_FFMPEG_DIR}...`);
  mkdirSync(LOCAL_FFMPEG_DIR, { recursive: true });
  const isWin = process.platform === 'win32';
  const install = isWin
    ? spawnSync(`npm.cmd --prefix "${LOCAL_FFMPEG_DIR}" install --no-audit --no-fund ffmpeg-static`, {
        cwd: REPO_ROOT,
        stdio: 'inherit',
        shell: true,
      })
    : spawnSync('npm', ['--prefix', LOCAL_FFMPEG_DIR, 'install', '--no-audit', '--no-fund', 'ffmpeg-static'], {
        cwd: REPO_ROOT,
        stdio: 'inherit',
      });
  if (install.status === 0) {
    const bootstrapped = join(LOCAL_FFMPEG_DIR, 'node_modules', 'ffmpeg-static', binName);
    if (existsSync(bootstrapped) && hasLibx264(bootstrapped)) {
      return bootstrapped;
    }
  }
  return null;
}

export function transcodeToFastStartMp4(ffmpegExe, srcWebmPath, outMp4Path) {
  const enc = spawnSync(
    ffmpegExe,
    [
      '-y',
      '-i',
      srcWebmPath,
      '-vf',
      'scale=480:-2',
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-profile:v',
      'main',
      '-level',
      '3.1',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '28',
      '-maxrate',
      '360k',
      '-bufsize',
      '720k',
      '-g',
      '30',
      '-movflags',
      '+faststart',
      '-c:a',
      'aac',
      '-b:a',
      '64k',
      '-ac',
      '2',
      outMp4Path,
    ],
    { stdio: 'pipe', encoding: 'utf8' }
  );

  if (enc.status !== 0 || !existsSync(outMp4Path)) {
    const errTail = (enc.stderr || '').trim().split('\n').slice(-2).join(' | ');
    throw new Error(`ffmpeg failed (${enc.status}): ${errTail}`);
  }
  const bytes = statSync(outMp4Path).size;
  if (bytes < 15 * 1024) {
    throw new Error(`Output MP4 too small (${bytes} bytes)`);
  }
  return bytes;
}

export function uploadClipToR2(slug, filePath, { ext = 'mp4', includeLocal = false } = {}) {
  const contentType = ext === 'mp4' ? 'video/mp4' : 'video/webm';
  const cacheControl = 'public, max-age=31536000, immutable';
  const isWin = process.platform === 'win32';
  const targets = includeLocal ? ['remote', 'local'] : ['remote'];
  for (const target of targets) {
    const localFlag = target === 'local' ? ' --local' : '';
    const cmd = isWin
      ? `pnpm.cmd --filter @crickiq/api exec wrangler r2 object put "gamepad-feed-clips/clips/${slug}.${ext}" --file "${filePath}" --content-type "${contentType}" --cache-control "${cacheControl}"${localFlag}`
      : 'pnpm';
    const posixArgs = [
      '--filter',
      '@crickiq/api',
      'exec',
      'wrangler',
      'r2',
      'object',
      'put',
      `gamepad-feed-clips/clips/${slug}.${ext}`,
      '--file',
      filePath,
      '--content-type',
      contentType,
      '--cache-control',
      cacheControl,
    ];
    if (target === 'local') posixArgs.push('--local');
    const res = isWin
      ? spawnSync(cmd, { cwd: REPO_ROOT, stdio: 'pipe', encoding: 'utf8', shell: true })
      : spawnSync(cmd, posixArgs, { cwd: REPO_ROOT, stdio: 'pipe', encoding: 'utf8' });
    if (res.status !== 0) {
      throw new Error(
        `R2 upload failed (${target}, ${res.status}): ${(res.stderr || res.stdout || '').trim()}`
      );
    }
  }
  return true;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const clipDir = resolve(REPO_ROOT, args.dir);
  if (!existsSync(clipDir)) {
    console.error(`[optimize-clips] Directory not found: ${clipDir}`);
    process.exit(1);
  }
  const ffmpegExe = resolveFullFfmpegPath(args.ffmpeg, { autoInstall: true });
  if (!ffmpegExe) {
    console.error('[optimize-clips] Could not find or bootstrap a libx264-capable ffmpeg binary.');
    process.exit(1);
  }
  console.log(`[optimize-clips] Using ffmpeg: ${ffmpegExe}`);
  mkdirSync(clipDir, { recursive: true });

  const files = readdirSync(clipDir)
    .filter((f) => f.toLowerCase().endsWith('.webm'))
    .filter((f) => {
      const slug = f.slice(0, -5).toLowerCase();
      return args.games.size === 0 || args.games.has(slug);
    })
    .sort();

  let beforeTotal = 0;
  let afterTotal = 0;
  let failed = 0;
  const rows = [];

  for (const file of files) {
    const slug = file.slice(0, -5);
    const srcPath = join(clipDir, file);
    const outMp4Path = join(clipDir, `${slug}.mp4`);
    const beforeBytes = statSync(srcPath).size;
    beforeTotal += beforeBytes;

    let finalBytes = beforeBytes;
    let status = 'failed';
    let uploaded = 'no';

    try {
      finalBytes = transcodeToFastStartMp4(ffmpegExe, srcPath, outMp4Path);
      status = 'mp4-ready';
      if (args.upload) {
        uploadClipToR2(slug, outMp4Path, { ext: 'mp4', includeLocal: args.local });
        uploaded = args.local ? 'r2+local' : 'r2';
      }
    } catch (err) {
      failed++;
      status = 'encode-failed';
      console.error(`  ✗ ${slug}: ${err instanceof Error ? err.message : String(err)}`);
    }

    afterTotal += finalBytes;
    rows.push({
      slug,
      webmKB: Number((beforeBytes / 1024).toFixed(1)),
      mp4KB: Number((finalBytes / 1024).toFixed(1)),
      savedPct: Number((((beforeBytes - finalBytes) / Math.max(1, beforeBytes)) * 100).toFixed(0)),
      status,
      uploaded,
    });
    console.log(
      `  ${slug}: ${(beforeBytes / 1024).toFixed(1)} KB (.webm) -> ${(finalBytes / 1024).toFixed(1)} KB (.mp4) [${status}, upload=${uploaded}]`
    );
  }

  console.log('\n=== MP4 Optimization Summary ===');
  console.table(rows);
  const count = rows.length || 1;
  console.log(
    `Total: ${(beforeTotal / 1024).toFixed(1)} KB -> ${(afterTotal / 1024).toFixed(1)} KB ` +
      `(avg ${(beforeTotal / count / 1024).toFixed(1)} KB -> ${(afterTotal / count / 1024).toFixed(1)} KB, ` +
      `saved ${(((beforeTotal - afterTotal) / Math.max(1, beforeTotal)) * 100).toFixed(1)}%)`
  );
  if (failed > 0) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main();
}
