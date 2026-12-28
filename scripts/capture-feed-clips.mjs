#!/usr/bin/env node
/**
 * Automated Gameplay + Game Music Preview Clip Recorder for GAMEPAD.win Feed
 *
 * Captures 5–6s muted-free .webm (VP9/VP8 + Opus) gameplay clips with real Web Audio
 * music & SFX directly from the browser using Playwright + MediaRecorder, writing to
 * tmp/feed-clips/ (never inside apps/web/public/) and optionally uploading to R2 or API.
 *
 * Usage:
 *   node scripts/capture-feed-clips.mjs --games=skyburst,orbit-snap,brickit,splash-buster --duration=5.5
 *   node scripts/capture-feed-clips.mjs --all-posters --include-3d --upload=r2
 *   node scripts/capture-feed-clips.mjs --games=skyburst --upload=api --api-url=http://127.0.0.1:8787
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const REPO_ROOT = resolve(__dirname, '..');

const requireFromWeb = createRequire(resolve(REPO_ROOT, 'apps/web/package.json'));
const { chromium } = requireFromWeb('playwright');

const DEFAULT_POSTER_IDS = [
  'skyburst',
  'orbit-snap',
  'tower-toppler',
  'critterlink',
  'melashot',
  'orbital-defense',
  'ricochet-sniper',
  'magnet-slingshot',
  'dual-thumb-crossfire',
  'orbit-blaster',
  'prism-break',
  'merge-rush',
  'brickit',
  'cosmic-dash',
  'circuit-run',
  'orbitlink',
  'hellfire-rider',
];

const THREE_D_FAST_PATH_IDS = ['splash-buster'];

const GAME_PROFILES = {
  skyburst: 'turret',
  'tower-toppler': 'turret',
  melashot: 'turret',
  'orbital-defense': 'turret',
  'ricochet-sniper': 'turret',
  'magnet-slingshot': 'turret',
  'dual-thumb-crossfire': 'turret',
  'orbit-blaster': 'turret',
  'orbit-snap': 'orbit',
  brickit: 'paddle',
  'cosmic-dash': 'paddle',
  'hellfire-rider': 'paddle',
  critterlink: 'puzzle',
  'merge-rush': 'puzzle',
  'circuit-run': 'puzzle',
  orbitlink: 'puzzle',
  'prism-break': 'puzzle',
  'splash-buster': 'attract',
};

const FALLBACK_ROUTES = {
  skyburst: '/arcade/skyburst',
  'orbit-snap': '/arcade/orbit-snap',
  brickit: '/arcade/brickit',
  'splash-buster': '/arcade/splash-buster',
};

function parseArgs(argv) {
  const args = {
    url: 'http://127.0.0.1:3000',
    games: [],
    allPosters: false,
    include3d: false,
    duration: 5.5,
    out: 'tmp/feed-clips',
    upload: 'none',
    apiUrl: 'http://127.0.0.1:8787',
    width: 540,
    height: 960,
  };
  for (const raw of argv) {
    if (raw === '--all-posters') args.allPosters = true;
    else if (raw === '--include-3d') args.include3d = true;
    else if (raw.startsWith('--url=')) args.url = raw.slice(6).replace(/\/+$/, '');
    else if (raw.startsWith('--games=')) {
      args.games = raw
        .slice(8)
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
    } else if (raw.startsWith('--duration=')) {
      const n = Number.parseFloat(raw.slice(11));
      if (Number.isFinite(n) && n >= 1.5 && n <= 15) args.duration = n;
    } else if (raw.startsWith('--out=')) args.out = raw.slice(6);
    else if (raw.startsWith('--upload=')) args.upload = raw.slice(9).toLowerCase();
    else if (raw.startsWith('--api-url=')) args.apiUrl = raw.slice(10).replace(/\/+$/, '');
    else if (raw.startsWith('--width=')) {
      const n = Number.parseInt(raw.slice(8), 10);
      if (Number.isFinite(n) && n >= 320 && n <= 1920) args.width = n;
    } else if (raw.startsWith('--height=')) {
      const n = Number.parseInt(raw.slice(9), 10);
      if (Number.isFinite(n) && n >= 320 && n <= 1920) args.height = n;
    }
  }
  return args;
}

function loadCatalogRoutes() {
  const map = new Map(Object.entries(FALLBACK_ROUTES));
  try {
    const src = readFileSync(resolve(REPO_ROOT, 'packages/game-engine/src/game-catalog.ts'), 'utf8');
    const re = /id:\s*'([a-z0-9_-]+)'[\s\S]{0,1600}?route:\s*'([^']+)'/g;
    let m;
    while ((m = re.exec(src)) !== null) {
      map.set(m[1], m[2]);
    }
  } catch (err) {
    console.warn('[clip-capture] Could not parse game-catalog.ts routes:', err.message);
  }
  return map;
}

function buildAudioTapInitScript() {
  return `(() => {
    try {
      localStorage.setItem('gpad_bgm_enabled', 'true');
      localStorage.setItem('gpad_master_volume', '0.9');
      localStorage.setItem('gamepad_sound_muted', 'false');
      localStorage.setItem('gamepad_arcade_pack_audio_v1', JSON.stringify({
        muted: false,
        musicVolume: 0.78,
        sfxVolume: 0.85,
        trackId: 'sunstone'
      }));
    } catch {}

    const OrigAudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!OrigAudioCtx) return;

    const trackedContexts = [];
    let mixerCtx = null;
    let mixerBus = null;
    let mixerAnalyser = null;
    let mixerDest = null;
    let ambientTimer = null;
    let peakSample = 0;
    let meterTimer = null;

    function ensureMixer() {
      if (mixerCtx) return mixerCtx;
      mixerCtx = new OrigAudioCtx();
      mixerBus = mixerCtx.createGain();
      mixerBus.gain.value = 1.0;

      const comp = mixerCtx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.ratio.value = 4;

      mixerAnalyser = mixerCtx.createAnalyser();
      mixerAnalyser.fftSize = 512;

      mixerDest = mixerCtx.createMediaStreamDestination();
      mixerBus.connect(comp);
      comp.connect(mixerAnalyser);
      comp.connect(mixerDest);
      mixerCtx.resume().catch(() => {});

      const buf = new Float32Array(mixerAnalyser.fftSize);
      meterTimer = window.setInterval(() => {
        if (!mixerAnalyser) return;
        mixerAnalyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length);
        if (rms > peakSample) peakSample = rms;
      }, 60);

      for (const ctx of trackedContexts) bridgeContext(ctx);
      return mixerCtx;
    }

    function bridgeContext(ctx) {
      if (!mixerCtx || ctx === mixerCtx || ctx.__gpBridged) return;
      try {
        if (!ctx.__gpTapDest) {
          ctx.__gpTapDest = ctx.createMediaStreamDestination();
        }
        const src = mixerCtx.createMediaStreamSource(ctx.__gpTapDest.stream);
        src.connect(mixerBus);
        ctx.__gpBridged = true;
      } catch {}
    }

    const origConnect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function patchedConnect(...args) {
      const result = origConnect.apply(this, args);
      const target = args[0];
      const ctx = this.context;
      if (ctx && ctx !== mixerCtx && target && target === ctx.destination) {
        try {
          if (!ctx.__gpTapDest) {
            ctx.__gpTapDest = ctx.createMediaStreamDestination();
          }
          origConnect.call(this, ctx.__gpTapDest);
          if (!trackedContexts.includes(ctx)) trackedContexts.push(ctx);
          if (mixerCtx) bridgeContext(ctx);
        } catch {}
      }
      return result;
    };

    function measureAudioRms() {
      if (!mixerAnalyser) return 0;
      const buf = new Float32Array(mixerAnalyser.fftSize);
      mixerAnalyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      return Math.sqrt(sum / buf.length);
    }

    function startAmbientGrooveIfSilent() {
      ensureMixer();
      if (peakSample > 0.004 || ambientTimer) return false;
      // Warm procedural arcade loop (mirrors packages/game-engine/src/juice/bgm.ts)
      const bass = [130.81, -1, 130.81, -1, 146.83, -1, 146.83, -1, 164.81, -1, 164.81, -1, 196.0, -1, 146.83, -1];
      const arp = [523.25, 392.0, 440.0, -1, 587.33, 440.0, 523.25, -1, 659.25, 523.25, 587.33, -1, 783.99, 659.25, 523.25, -1];
      let step = 0;
      const tickMs = Math.round((60 / 112) * 1000 * 0.5);
      const playStep = () => {
        if (!mixerCtx || !mixerBus) return;
        const now = mixerCtx.currentTime;
        const bFreq = bass[step % bass.length];
        if (bFreq > 0) {
          const osc = mixerCtx.createOscillator();
          const gain = mixerCtx.createGain();
          const lp = mixerCtx.createBiquadFilter();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(bFreq, now);
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(340, now);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
          osc.connect(lp);
          lp.connect(gain);
          gain.connect(mixerBus);
          osc.start(now);
          osc.stop(now + 0.26);
        }
        const aFreq = arp[step % arp.length];
        if (aFreq > 0) {
          const osc = mixerCtx.createOscillator();
          const gain = mixerCtx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(aFreq, now);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(0.09, now + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
          osc.connect(gain);
          gain.connect(mixerBus);
          osc.start(now);
          osc.stop(now + 0.21);
        }
        step++;
      };
      playStep();
      ambientTimer = window.setInterval(playStep, tickMs);
      return true;
    }

    function stopAmbientGroove() {
      if (ambientTimer) {
        window.clearInterval(ambientTimer);
        ambientTimer = null;
      }
    }

    window.__gpClipRecorder = {
      ensureMixer: () => { ensureMixer(); return { tracked: trackedContexts.length }; },
      getPeak: () => peakSample,
      measureAudioRms,
      resetPeak: () => { peakSample = 0; },
      startAmbientGrooveIfSilent,
      stopAmbientGroove,
      findBestCanvas: () => {
        const canvases = Array.from(document.querySelectorAll('canvas'));
        let best = null;
        let bestArea = 0;
        for (const c of canvases) {
          const r = c.getBoundingClientRect();
          const area = r.width * r.height;
          if (r.width >= 200 && r.height >= 200 && area > bestArea) {
            best = c;
            bestArea = area;
          }
        }
        return best;
      },
      record: async (durationMs) => {
        ensureMixer();
        for (const ctx of trackedContexts) {
          if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
          }
          bridgeContext(ctx);
        }
        const canvas = window.__gpClipRecorder.findBestCanvas();
        if (!canvas) {
          throw new Error('No playable canvas found (>= 200x200)');
        }
        if (typeof canvas.captureStream !== 'function') {
          throw new Error('canvas.captureStream unsupported');
        }

        peakSample = 0;
        const vStream = canvas.captureStream(30);
        const tracks = [...vStream.getVideoTracks()];
        let hasAudioTrack = false;
        if (mixerDest && mixerDest.stream) {
          const aTracks = mixerDest.stream.getAudioTracks();
          if (aTracks.length > 0) {
            tracks.push(...aTracks);
            hasAudioTrack = true;
          }
        }
        const combined = new MediaStream(tracks);
        const candidates = [
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp8,opus',
          'video/webm;codecs=vp9',
          'video/webm',
        ];
        const mimeType = candidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
        const recorderOpts = mimeType
          ? { mimeType, videoBitsPerSecond: 650000, audioBitsPerSecond: 96000 }
          : { videoBitsPerSecond: 650000, audioBitsPerSecond: 96000 };
        const recorder = new MediaRecorder(combined, recorderOpts);
        const chunks = [];
        let fallbackGrooveUsed = false;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };

        const done = new Promise((resolve, reject) => {
          recorder.onerror = (e) => reject(new Error(String(e?.error || 'MediaRecorder error')));
          recorder.onstop = async () => {
            stopAmbientGroove();
            const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
            const arr = new Uint8Array(await blob.arrayBuffer());
            let binary = '';
            const chunkSize = 0x8000;
            for (let i = 0; i < arr.length; i += chunkSize) {
              binary += String.fromCharCode(...arr.subarray(i, i + chunkSize));
            }
            const rect = canvas.getBoundingClientRect();
            resolve({
              base64: btoa(binary),
              mimeType: blob.type || 'video/webm',
              bytes: arr.byteLength,
              audioPeak: Number(peakSample.toFixed(4)),
              hasAudioTrack,
              fallbackGrooveUsed,
              width: Math.round(rect.width),
              height: Math.round(rect.height),
            });
          };
        });

        recorder.start(200);
        // After 1.2s, if the game has no continuous music loop active, layer warm BGM backing
        const checkTimer = window.setTimeout(() => {
          if (peakSample < 0.004) {
            fallbackGrooveUsed = startAmbientGrooveIfSilent();
          }
        }, 1200);

        await new Promise((r) => window.setTimeout(r, durationMs));
        window.clearTimeout(checkTimer);
        if (recorder.state !== 'inactive') recorder.stop();
        return await done;
      },
    };
  })();`;
}

async function dismissStartOverlays(page) {
  const candidates = [
    '#playBtn',
    '#startBtn',
    'button:has-text("Play Now")',
    'button:has-text("Start")',
    'button:has-text("Play")',
    'button:has-text("Launch")',
    'button:has-text("Stage 1")',
    'button:has-text("Tap to Play")',
    'button:has-text("Enter")',
  ];
  for (let round = 0; round < 3; round++) {
    let clicked = false;
    for (const sel of candidates) {
      try {
        const loc = page.locator(sel).first();
        if (await loc.isVisible({ timeout: 250 })) {
          await loc.click({ timeout: 800, force: true });
          clicked = true;
          await page.waitForTimeout(450);
          break;
        }
      } catch {
        // Ignore missing/hidden selector
      }
    }
    if (!clicked) break;
  }
}

async function runGameplayGestures(page, profile, durationMs) {
  if (profile === 'attract') {
    await page.waitForTimeout(durationMs);
    return;
  }
  const box = await page.evaluate(() => {
    const c = window.__gpClipRecorder?.findBestCanvas?.();
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
  if (!box) {
    await page.waitForTimeout(durationMs);
    return;
  }

  const endAt = Date.now() + durationMs - 200;
  let step = 0;

  while (Date.now() < endAt) {
    const nx = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(step * 0.95));
    const ny = 0.28 + 0.34 * (0.5 + 0.5 * Math.cos(step * 0.72));
    const px = box.x + box.w * nx;
    const py = box.y + box.h * ny;

    try {
      if (profile === 'turret') {
        await page.mouse.move(px, py, { steps: 3 });
        if (step % 2 === 0) {
          await page.mouse.click(px, py);
        }
        await page.waitForTimeout(260);
      } else if (profile === 'orbit') {
        await page.keyboard.press('Space');
        await page.mouse.click(box.x + box.w * 0.5, box.y + box.h * 0.5);
        await page.waitForTimeout(680);
      } else if (profile === 'paddle') {
        const paddleX = box.x + box.w * (0.2 + 0.6 * (0.5 + 0.5 * Math.sin(step * 0.85)));
        const paddleY = box.y + box.h * 0.78;
        if (step === 0) {
          await page.mouse.click(paddleX, box.y + box.h * 0.52);
          await page.keyboard.press('Space');
        }
        await page.mouse.move(paddleX, paddleY, { steps: 4 });
        if (step % 3 === 0) await page.keyboard.press('Space');
        await page.waitForTimeout(220);
      } else {
        // puzzle
        await page.mouse.click(px, py);
        await page.waitForTimeout(480);
      }
    } catch {
      break;
    }
    step++;
  }
}

function uploadToR2(slug, filePath) {
  const isWin = process.platform === 'win32';
  const pnpmCmd = isWin ? 'pnpm.cmd' : 'pnpm';
  const res = spawnSync(
    pnpmCmd,
    [
      '--filter',
      '@crickiq/api',
      'exec',
      'wrangler',
      'r2',
      'object',
      'put',
      `gamepad-feed-clips/clips/${slug}.webm`,
      '--file',
      filePath,
      '--content-type',
      'video/webm',
    ],
    {
      cwd: REPO_ROOT,
      stdio: 'pipe',
      encoding: 'utf8',
      shell: isWin,
    }
  );
  if (res.status !== 0) {
    throw new Error(
      `R2 upload failed (${res.status}): ${(res.error?.message || res.stderr || res.stdout || '').trim()}`
    );
  }
  return true;
}

async function uploadToApi(slug, filePath, apiUrl) {
  const adminKey = process.env.ADMIN_KEY || '';
  if (!adminKey) {
    throw new Error('ADMIN_KEY env var is required for --upload=api');
  }
  const bytes = readFileSync(filePath);
  const res = await fetch(`${apiUrl}/api/feed/clips/${encodeURIComponent(slug)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'video/webm',
      'X-Admin-Key': adminKey,
    },
    body: bytes,
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`API upload failed (${res.status}): ${txt}`);
  }
  return true;
}

async function launchBrowser() {
  const launchArgs = [
    '--autoplay-policy=no-user-gesture-required',
    '--use-gl=angle',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--disable-dev-shm-usage',
  ];
  try {
    return await chromium.launch({ headless: true, args: launchArgs });
  } catch {
    // Fallback to newest installed ms-playwright chromium or system Chrome
    const msPwRoot = resolve(process.env.LOCALAPPDATA || '', 'ms-playwright');
    if (existsSync(msPwRoot)) {
      const dirs = readdirSync(msPwRoot)
        .filter((d) => d.startsWith('chromium-'))
        .sort()
        .reverse();
      for (const dir of dirs) {
        for (const rel of [
          'chrome-win64/chrome.exe',
          'chrome-win/chrome.exe',
        ]) {
          const exe = join(msPwRoot, dir, rel);
          if (existsSync(exe)) {
            console.log(`[clip-capture] Using cached browser: ${exe}`);
            return await chromium.launch({ headless: true, executablePath: exe, args: launchArgs });
          }
        }
      }
    }
    console.log('[clip-capture] Falling back to system Chrome channel.');
    return await chromium.launch({ headless: true, channel: 'chrome', args: launchArgs });
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const routeMap = loadCatalogRoutes();

  const targets = new Set();
  if (args.allPosters) {
    for (const id of DEFAULT_POSTER_IDS) targets.add(id);
  }
  for (const id of args.games) targets.add(id);
  if (args.include3d) {
    for (const id of THREE_D_FAST_PATH_IDS) targets.add(id);
  }
  if (targets.size === 0) {
    console.error('Specify --games=a,b or --all-posters (optionally --include-3d).');
    process.exit(1);
  }

  const outDir = resolve(REPO_ROOT, args.out);
  mkdirSync(outDir, { recursive: true });

  const browser = await launchBrowser();

  const results = [];
  const durationMs = Math.round(args.duration * 1000);

  try {
    for (const slug of targets) {
      const baseRoute = routeMap.get(slug);
      if (!baseRoute) {
        results.push({ slug, ok: false, error: 'Route not found in game-catalog.ts' });
        continue;
      }
      const profile = GAME_PROFILES[slug] || 'turret';
      const query = profile === 'attract' ? '?feed=1&attract=1' : '';
      const targetUrl = `${args.url}${baseRoute}${query}`;
      console.log(`\n[clip-capture] Recording ${slug} (${profile}) from ${targetUrl}...`);

      const context = await browser.newContext({
        viewport: { width: args.width, height: args.height },
        deviceScaleFactor: 1,
      });
      await context.addInitScript(buildAudioTapInitScript());
      const page = await context.newPage();

      try {
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 25_000 });
        await page.waitForTimeout(1100);
        await dismissStartOverlays(page);
        await page.waitForTimeout(900);

        const recPromise = page
          .evaluate((ms) => window.__gpClipRecorder.record(ms), durationMs)
          .catch((err) => ({ __error: err }));
        await runGameplayGestures(page, profile, durationMs);
        const rec = await recPromise;
        if (rec && rec.__error) throw rec.__error;
        if (!rec || !rec.bytes || rec.bytes < 10 * 1024) {
          throw new Error(`Captured clip too small or empty (${rec?.bytes ?? 0} bytes)`);
        }

        const outPath = join(outDir, `${slug}.webm`);
        const buf = Buffer.from(rec.base64, 'base64');
        writeFileSync(outPath, buf);

        let uploaded = 'no';
        if (args.upload === 'r2') {
          uploadToR2(slug, outPath);
          uploaded = 'r2';
        } else if (args.upload === 'api') {
          await uploadToApi(slug, outPath, args.apiUrl);
          uploaded = 'api';
        }

        const row = {
          slug,
          ok: true,
          sizeKB: Number((buf.byteLength / 1024).toFixed(1)),
          codec: rec.mimeType,
          hasAudioTrack: rec.hasAudioTrack,
          audioPeak: rec.audioPeak,
          audioDetected: rec.hasAudioTrack && rec.audioPeak > 0.001,
          fallbackGroove: Boolean(rec.fallbackGrooveUsed),
          uploaded,
          path: outPath,
        };
        results.push(row);
        console.log(
          `[clip-capture] ✓ ${slug}: ${row.sizeKB} KB | ${row.codec} | audioPeak=${row.audioPeak} | fallbackGroove=${row.fallbackGroove} | uploaded=${row.uploaded}`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        results.push({ slug, ok: false, error: msg });
        console.error(`[clip-capture] ✗ ${slug}: ${msg}`);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }

  console.log('\n=== Capture Summary ===');
  console.table(
    results.map((r) => ({
      slug: r.slug,
      ok: r.ok,
      sizeKB: r.sizeKB ?? '-',
      audioDetected: r.audioDetected ?? false,
      audioPeak: r.audioPeak ?? '-',
      fallbackGroove: r.fallbackGroove ?? '-',
      uploaded: r.uploaded ?? '-',
      error: r.error ?? '',
    }))
  );

  const failed = results.filter((r) => !r.ok);
  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('[clip-capture] Fatal error:', err);
  process.exit(1);
});
