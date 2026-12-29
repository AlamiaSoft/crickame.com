#!/usr/bin/env node
/**
 * Automated Gameplay + Broadcast-Loud Game Music Preview Clip Recorder for GAMEPAD.win Feed
 *
 * Captures 5–6s .webm (VP9/VP8 + 128 kbps stereo Opus) gameplay clips with real Web Audio
 * music & SFX mastered through a broadcast loudness bus (low-shelf + compressor + makeup +
 * soft-clip limiter). Supports:
 *   - Fast `canvas.captureStream(30)` + Web Audio tapper for 2D/canvas games.
 *   - Viewport `recordVideo` + Web Audio `recordAudioOnly` + `ffmpeg` muxing for DOM/SVG
 *     puzzles (`merge-rush`, `circuit-run`) and Three.js WebGL games (`prism-break`, `hellfire-rider`).
 *
 * Usage:
 *   node scripts/capture-feed-clips.mjs --all-posters --include-3d --duration=5.5 --upload=r2
 *   node scripts/capture-feed-clips.mjs --games=merge-rush,circuit-run,prism-break,hellfire-rider
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import {
  resolveFullFfmpegPath,
  transcodeToFastStartMp4,
  uploadClipToR2,
} from './optimize-feed-clips.mjs';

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

// DOM/SVG, React, KAPLAY, and Three.js WebGL games that capture cleanly via Playwright viewport `recordVideo` + ffmpeg audio mux
const VIEWPORT_CAPTURE_IDS = new Set([
  'merge-rush',
  'circuit-run',
  'prism-break',
  'hellfire-rider',
  'frost-bros',
  'honeycomb-harvest',
  'picnic-march',
  'sunburst-hop',
]);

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
  'hellfire-rider': 'stunt',
  critterlink: 'puzzle',
  'merge-rush': 'dom-puzzle',
  'circuit-run': 'dom-puzzle',
  orbitlink: 'puzzle',
  'prism-break': 'slingshot',
  'splash-buster': 'attract',
  'aegis-drift': 'turret',
  'frost-bros': 'stunt',
  'honeycomb-harvest': 'puzzle',
  'juice-runner': 'stunt',
  'picnic-march': 'dom-puzzle',
  'sunburst-hop': 'stunt',
  // R2 zero-deploy arcade-pack showcase entries
  'blink-katana': 'turret',
  'void-swallower': 'paddle',
  'orb-alchemy': 'puzzle',
  'neon-drift': 'orbit',
  'slice-orbit': 'orbit',
  'stack-pulse': 'orbit',
  'ricochet-vault-jk': 'slingshot',
  'hexa-surge': 'paddle',
  'gravity-flip-dash': 'stunt',
  'sling-knight': 'slingshot',
  'crumble-climb': 'stunt',
  'vanguard-ix': 'turret',
  'sunbeam-drift': 'paddle',
};

const FALLBACK_ROUTES = {
  skyburst: '/arcade/skyburst',
  'orbit-snap': '/arcade/orbit-snap',
  brickit: '/arcade/brickit',
  'splash-buster': '/arcade/splash-buster',
  'merge-rush': '/puzzles/merge-rush',
  'circuit-run': '/puzzles/circuit-run',
  'prism-break': '/arcade/prism-break',
  'hellfire-rider': '/arcade/hellfire-rider',
};

function parseArgs(argv) {
  const args = {
    url: 'http://127.0.0.1:3000',
    games: [],
    allPosters: false,
    include3d: false,
    viewport: false,
    local: false,
    profile: '',
    format: 'mp4',
    ffmpeg: process.env.FFMPEG_PATH || '',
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
    else if (raw === '--viewport') args.viewport = true;
    else if (raw === '--local') args.local = true;
    else if (raw.startsWith('--profile=')) args.profile = raw.slice(10).trim().toLowerCase();
    else if (raw.startsWith('--format=')) args.format = raw.slice(9).trim().toLowerCase();
    else if (raw.startsWith('--ffmpeg=')) args.ffmpeg = raw.slice(9).replace(/^["']|["']$/g, '');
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
  // Auto-discover drop-in cartridges under apps/web/public/games/*/gamepad.manifest.json
  try {
    const gamesDir = resolve(REPO_ROOT, 'apps/web/public/games');
    if (existsSync(gamesDir)) {
      for (const entry of readdirSync(gamesDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const manifestPath = join(gamesDir, entry.name, 'gamepad.manifest.json');
        if (!existsSync(manifestPath)) continue;
        const raw = JSON.parse(readFileSync(manifestPath, 'utf8'));
        const id = String(raw.id || entry.name).toLowerCase();
        map.set(id, `/games/${id}/`);
      }
    }
  } catch (err) {
    console.warn('[clip-capture] Could not scan cartridge manifests:', err.message);
  }
  return map;
}

function findFfmpegPath() {
  const msPwRoot = resolve(process.env.LOCALAPPDATA || '', 'ms-playwright');
  if (existsSync(msPwRoot)) {
    const dirs = readdirSync(msPwRoot)
      .filter((d) => d.startsWith('ffmpeg-'))
      .sort()
      .reverse();
    for (const dir of dirs) {
      for (const name of ['ffmpeg-win64.exe', 'ffmpeg.exe', 'ffmpeg']) {
        const exe = join(msPwRoot, dir, name);
        if (existsSync(exe)) return exe;
      }
    }
  }
  return 'ffmpeg';
}

function buildAudioTapInitScript() {
  return `(() => {
    try {
      localStorage.setItem('gpad_bgm_enabled', 'true');
      localStorage.setItem('gpad_master_volume', '1.0');
      localStorage.setItem('gamepad_sound_muted', 'false');
      localStorage.setItem('gamepad_arcade_pack_audio_v1', JSON.stringify({
        muted: false,
        musicVolume: 1.0,
        sfxVolume: 0.95,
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

    function makeSoftClipCurve(ceiling = 0.94, drive = 1.65) {
      const n = 1024;
      const curve = new Float32Array(n);
      const norm = Math.tanh(drive);
      for (let i = 0; i < n; i++) {
        const x = (i * 2) / n - 1;
        curve[i] = (Math.tanh(x * drive) / norm) * ceiling;
      }
      return curve;
    }

    function ensureMixer() {
      if (mixerCtx) return mixerCtx;
      mixerCtx = new OrigAudioCtx();
      // Broadcast-loud mastering chain: pre-gain -> warm low-shelf -> compressor -> makeup -> soft-clip limiter
      mixerBus = mixerCtx.createGain();
      mixerBus.gain.value = 2.6;

      const lowShelf = mixerCtx.createBiquadFilter();
      lowShelf.type = 'lowshelf';
      lowShelf.frequency.value = 140;
      lowShelf.gain.value = 3.0;

      const comp = mixerCtx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 8;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.1;

      const makeup = mixerCtx.createGain();
      makeup.gain.value = 1.85;

      const limiter = mixerCtx.createWaveShaper();
      limiter.curve = makeSoftClipCurve(0.94, 1.65);
      limiter.oversample = '2x';

      mixerAnalyser = mixerCtx.createAnalyser();
      mixerAnalyser.fftSize = 512;

      mixerDest = mixerCtx.createMediaStreamDestination();
      mixerBus.connect(lowShelf);
      lowShelf.connect(comp);
      comp.connect(makeup);
      makeup.connect(limiter);
      limiter.connect(mixerAnalyser);
      limiter.connect(mixerDest);
      mixerCtx.resume().catch(() => {});

      const buf = new Float32Array(mixerAnalyser.fftSize);
      meterTimer = window.setInterval(() => {
        if (!mixerAnalyser) return;
        mixerAnalyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length);
        if (rms > peakSample) peakSample = rms;
      }, 50);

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

    function startAmbientGrooveIfSilent() {
      ensureMixer();
      if (ambientTimer) return false;
      const bass = [130.81, -1, 130.81, -1, 146.83, -1, 146.83, -1, 164.81, -1, 164.81, -1, 196.0, -1, 146.83, -1];
      const arp = [523.25, 392.0, 440.0, -1, 587.33, 440.0, 523.25, -1, 659.25, 523.25, 587.33, -1, 783.99, 659.25, 523.25, -1];
      let step = 0;
      const tickMs = Math.round((60 / 114) * 1000 * 0.5);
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
          lp.frequency.setValueAtTime(420, now);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(0.34, now + 0.014);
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
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(aFreq, now);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(0.22, now + 0.01);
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

    function encodeBlob(blob) {
      return blob.arrayBuffer().then((ab) => {
        const arr = new Uint8Array(ab);
        let binary = '';
        const chunkSize = 0x8000;
        for (let i = 0; i < arr.length; i += chunkSize) {
          binary += String.fromCharCode(...arr.subarray(i, i + chunkSize));
        }
        return { base64: btoa(binary), bytes: arr.byteLength };
      });
    }

    function wakeAllContexts() {
      ensureMixer();
      for (const ctx of trackedContexts) {
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        bridgeContext(ctx);
      }
    }

    window.__gpClipRecorder = {
      ensureMixer: () => { wakeAllContexts(); return { tracked: trackedContexts.length }; },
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
      recordAudioOnly: async (durationMs) => {
        wakeAllContexts();
        peakSample = 0;
        if (!mixerDest || !mixerDest.stream) {
          throw new Error('Web Audio mixer stream unavailable');
        }
        const candidates = ['audio/webm;codecs=opus', 'audio/webm'];
        const mimeType = candidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
        const recorder = new MediaRecorder(
          mixerDest.stream,
          mimeType
            ? { mimeType, audioBitsPerSecond: 128000 }
            : { audioBitsPerSecond: 128000 }
        );
        const chunks = [];
        let fallbackGrooveUsed = false;
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        const done = new Promise((resolve, reject) => {
          recorder.onerror = (e) => reject(new Error(String(e?.error || 'Audio MediaRecorder error')));
          recorder.onstop = async () => {
            stopAmbientGroove();
            const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
            const encoded = await encodeBlob(blob);
            resolve({
              ...encoded,
              mimeType: blob.type || 'audio/webm',
              audioPeak: Number(peakSample.toFixed(4)),
              hasAudioTrack: true,
              fallbackGrooveUsed,
            });
          };
        });
        recorder.start(150);
        const checkTimer = window.setTimeout(() => {
          if (peakSample < 0.015) {
            fallbackGrooveUsed = startAmbientGrooveIfSilent();
          }
        }, 700);
        await new Promise((r) => window.setTimeout(r, durationMs));
        window.clearTimeout(checkTimer);
        if (recorder.state !== 'inactive') recorder.stop();
        return await done;
      },
      record: async (durationMs) => {
        wakeAllContexts();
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
          ? { mimeType, videoBitsPerSecond: 650000, audioBitsPerSecond: 128000 }
          : { videoBitsPerSecond: 650000, audioBitsPerSecond: 128000 };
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
            const encoded = await encodeBlob(blob);
            const rect = canvas.getBoundingClientRect();
            resolve({
              ...encoded,
              mimeType: blob.type || 'video/webm',
              audioPeak: Number(peakSample.toFixed(4)),
              hasAudioTrack,
              fallbackGrooveUsed,
              width: Math.round(rect.width),
              height: Math.round(rect.height),
            });
          };
        });
        recorder.start(150);
        const checkTimer = window.setTimeout(() => {
          if (peakSample < 0.015) {
            fallbackGrooveUsed = startAmbientGrooveIfSilent();
          }
        }, 700);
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
    '.jui-btn-primary',
    'button:has-text("Play Now")',
    'button:has-text("Start Run")',
    'button:has-text("Start")',
    'button:has-text("Play")',
    'button:has-text("Launch")',
    'button:has-text("Break")',
    'button:has-text("Continue")',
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

async function runGameplayGestures(page, profile, durationMs, viewportSize) {
  if (profile === 'attract') {
    await page.waitForTimeout(durationMs);
    return;
  }

  let box = await page.evaluate(() => {
    const c = window.__gpClipRecorder?.findBestCanvas?.();
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
  if (!box) {
    box = { x: 0, y: 80, w: viewportSize.width, h: viewportSize.height - 160 };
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
        if (step % 2 === 0) await page.mouse.click(px, py);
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
      } else if (profile === 'stunt') {
        // Hellfire Rider: Jump (W / ArrowUp) + Hellfire Chain (Space / D)
        if (step % 2 === 0) {
          await page.keyboard.down('KeyW');
          await page.waitForTimeout(240);
          await page.keyboard.up('KeyW');
        } else {
          await page.keyboard.press('Space');
          await page.waitForTimeout(260);
        }
      } else if (profile === 'slingshot') {
        // Prism Break 3D: Pull-back slingshot drag & release
        const sx = box.x + box.w * 0.5;
        const sy = box.y + box.h * 0.72;
        const dx = (Math.sin(step * 1.1) * 0.16) * box.w;
        await page.mouse.move(sx, sy);
        await page.mouse.down();
        await page.mouse.move(sx + dx, sy + 75, { steps: 6 });
        await page.waitForTimeout(180);
        await page.mouse.up();
        await page.waitForTimeout(750);
      } else if (profile === 'dom-puzzle') {
        // Merge Rush / Circuit Run: click & drag adjacent grid cells
        const cells = await page.locator('[data-cell], [data-idx], .tile, .cell, .board-cell, .mr-tile, .cr-cell').all();
        if (cells.length >= 2) {
          const i = step % cells.length;
          const j = (step + 1) % cells.length;
          const b1 = await cells[i].boundingBox().catch(() => null);
          const b2 = await cells[j].boundingBox().catch(() => null);
          if (b1 && b2) {
            await page.mouse.move(b1.x + b1.width / 2, b1.y + b1.height / 2);
            await page.mouse.down();
            await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2, { steps: 5 });
            await page.mouse.up();
          } else if (b1) {
            await page.mouse.click(b1.x + b1.width / 2, b1.y + b1.height / 2);
          }
        } else {
          await page.mouse.move(px, py);
          await page.mouse.down();
          await page.mouse.move(px + 60, py, { steps: 4 });
          await page.mouse.up();
        }
        await page.waitForTimeout(380);
      } else {
        await page.mouse.click(px, py);
        await page.waitForTimeout(480);
      }
    } catch {
      break;
    }
    step++;
  }
}

async function launchBrowser() {
  const launchArgs = [
    '--autoplay-policy=no-user-gesture-required',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--disable-dev-shm-usage',
  ];
  try {
    return await chromium.launch({ headless: true, args: launchArgs });
  } catch {
    const msPwRoot = resolve(process.env.LOCALAPPDATA || '', 'ms-playwright');
    if (existsSync(msPwRoot)) {
      const dirs = readdirSync(msPwRoot)
        .filter((d) => d.startsWith('chromium-'))
        .sort()
        .reverse();
      for (const dir of dirs) {
        for (const rel of ['chrome-win64/chrome.exe', 'chrome-win/chrome.exe']) {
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

function uploadToR2(slug, filePath, includeLocal = false) {
  const isWin = process.platform === 'win32';
  const targets = includeLocal ? ['remote', 'local'] : ['remote'];
  for (const target of targets) {
    const localFlag = target === 'local' ? ' --local' : '';
    const cmd = isWin
      ? `pnpm.cmd --filter @crickiq/api exec wrangler r2 object put "gamepad-feed-clips/clips/${slug}.webm" --file "${filePath}" --content-type "video/webm" --cache-control "public, max-age=604800"${localFlag}`
      : 'pnpm';
    const posixArgs = [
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
      '--cache-control',
      'public, max-age=604800',
    ];
    if (target === 'local') posixArgs.push('--local');
    const res = isWin
      ? spawnSync(cmd, { cwd: REPO_ROOT, stdio: 'pipe', encoding: 'utf8', shell: true })
      : spawnSync(cmd, posixArgs, { cwd: REPO_ROOT, stdio: 'pipe', encoding: 'utf8' });
    if (res.status !== 0) {
      throw new Error(
        `R2 upload failed (${target}, ${res.status}): ${(res.error?.message || res.stderr || res.stdout || '').trim()}`
      );
    }
  }
  return true;
}

async function uploadToApi(slug, filePath, apiUrl) {
  const adminKey = process.env.ADMIN_KEY || '';
  if (!adminKey) throw new Error('ADMIN_KEY env var is required for --upload=api');
  const bytes = readFileSync(filePath);
  const res = await fetch(`${apiUrl}/api/feed/clips/${encodeURIComponent(slug)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'video/webm', 'X-Admin-Key': adminKey },
    body: bytes,
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`API upload failed (${res.status}): ${txt}`);
  }
  return true;
}

async function captureCanvasClip(browser, targetUrl, profile, args, outPath) {
  const durationMs = Math.round(args.duration * 1000);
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
    await runGameplayGestures(page, profile, durationMs, { width: args.width, height: args.height });
    const rec = await recPromise;
    if (rec && rec.__error) throw rec.__error;
    if (!rec || !rec.bytes || rec.bytes < 10 * 1024) {
      throw new Error(`Canvas clip too small (${rec?.bytes ?? 0} bytes)`);
    }

    const buf = Buffer.from(rec.base64, 'base64');
    writeFileSync(outPath, buf);
    return {
      mode: 'canvas',
      sizeKB: Number((buf.byteLength / 1024).toFixed(1)),
      codec: rec.mimeType,
      hasAudioTrack: rec.hasAudioTrack,
      audioPeak: rec.audioPeak,
      audioDetected: rec.hasAudioTrack && rec.audioPeak > 0.004,
      fallbackGroove: Boolean(rec.fallbackGrooveUsed),
    };
  } finally {
    await context.close();
  }
}

async function captureViewportMuxClip(browser, ffmpegExe, slug, targetUrl, profile, args, outPath, tmpDir) {
  const durationMs = Math.round(args.duration * 1000);
  const videoTmpDir = join(tmpDir, `${slug}-vid`);
  mkdirSync(videoTmpDir, { recursive: true });
  const rawAudioPath = join(tmpDir, `${slug}-audio.webm`);

  const contextStart = Date.now();
  const context = await browser.newContext({
    viewport: { width: args.width, height: args.height },
    deviceScaleFactor: 1,
    recordVideo: {
      dir: videoTmpDir,
      size: { width: args.width, height: args.height },
    },
  });
  await context.addInitScript(buildAudioTapInitScript());
  const page = await context.newPage();

  let rawVideoPath = null;
  let audioRec = null;

  try {
    await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 25_000 });
    await page.waitForTimeout(1400);
    await dismissStartOverlays(page);
    await page.waitForTimeout(900);

    const trimSec = Math.max(0, (Date.now() - contextStart) / 1000);
    const audioPromise = page
      .evaluate((ms) => window.__gpClipRecorder.recordAudioOnly(ms), durationMs)
      .catch((err) => ({ __error: err }));
    await runGameplayGestures(page, profile, durationMs, { width: args.width, height: args.height });
    audioRec = await audioPromise;
    if (audioRec && audioRec.__error) throw audioRec.__error;

    writeFileSync(rawAudioPath, Buffer.from(audioRec.base64, 'base64'));
    const vid = page.video();
    rawVideoPath = vid ? await vid.path() : null;
    await context.close();

    if (!rawVideoPath || !existsSync(rawVideoPath)) {
      throw new Error('Playwright recordVideo file missing');
    }

    const mux = spawnSync(
      ffmpegExe,
      [
        '-y',
        '-ss',
        trimSec.toFixed(2),
        '-i',
        rawVideoPath,
        '-i',
        rawAudioPath,
        '-map',
        '0:v:0',
        '-map',
        '1:a:0',
        '-c:v',
        'copy',
        '-c:a',
        'copy',
        '-t',
        args.duration.toFixed(2),
        '-shortest',
        outPath,
      ],
      { stdio: 'pipe', encoding: 'utf8' }
    );
    if (mux.status !== 0 || !existsSync(outPath)) {
      throw new Error(`ffmpeg mux failed (${mux.status}): ${(mux.stderr || '').slice(-400)}`);
    }
    const finalSize = statSync(outPath).size;
    if (finalSize < 15 * 1024) {
      throw new Error(`Muxed clip too small (${finalSize} bytes)`);
    }

    return {
      mode: 'viewport+mux',
      sizeKB: Number((finalSize / 1024).toFixed(1)),
      codec: `vp8+opus (mux)`,
      hasAudioTrack: true,
      audioPeak: audioRec.audioPeak,
      audioDetected: audioRec.audioPeak > 0.004,
      fallbackGroove: Boolean(audioRec.fallbackGrooveUsed),
    };
  } finally {
    try {
      await context.close();
    } catch {
      // Already closed
    }
    try {
      rmSync(videoTmpDir, { recursive: true, force: true });
      rmSync(rawAudioPath, { force: true });
    } catch {
      // Ignore temp cleanup failures
    }
  }
}

async function loadRemoteCartridgeRoutes(apiUrl, routeMap) {
  try {
    const res = await fetch(`${apiUrl}/api/cartridges`);
    if (!res.ok) return;
    const data = await res.json();
    for (const c of data.cartridges || []) {
      if (c && c.id && c.route) {
        routeMap.set(String(c.id).toLowerCase(), String(c.route));
      }
    }
  } catch {
    // Ignore when local API offline
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const routeMap = loadCatalogRoutes();
  await loadRemoteCartridgeRoutes(args.apiUrl, routeMap);
  const ffmpegExe = findFfmpegPath();
  const fullFfmpegExe =
    args.format === 'mp4' ? resolveFullFfmpegPath(args.ffmpeg, { autoInstall: true }) : null;
  if (args.format === 'mp4' && fullFfmpegExe) {
    console.log(`[clip-capture] Fast-start H.264 MP4 enabled via ${fullFfmpegExe}`);
  } else if (args.format === 'mp4') {
    console.warn('[clip-capture] Full ffmpeg unavailable; uploading .webm fallback.');
  }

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
  const tmpDir = join(outDir, '_tmp');
  mkdirSync(outDir, { recursive: true });
  mkdirSync(tmpDir, { recursive: true });

  const browser = await launchBrowser();
  const results = [];

  try {
    for (const slug of targets) {
      const baseRoute = routeMap.get(slug);
      if (!baseRoute) {
        results.push({ slug, ok: false, error: 'Route not found in game-catalog.ts' });
        continue;
      }
      const profile = args.profile || GAME_PROFILES[slug] || 'turret';
      const query = profile === 'attract' ? '?feed=1&attract=1' : '';
      const targetUrl = `${args.url}${baseRoute}${query}`;
      const outPath = join(outDir, `${slug}.webm`);
      const preferViewport = args.viewport || VIEWPORT_CAPTURE_IDS.has(slug) || baseRoute.startsWith('/games/');

      console.log(
        `\n[clip-capture] Recording ${slug} (${profile}, ${preferViewport ? 'viewport+mux' : 'canvas'}) from ${targetUrl}...`
      );

      try {
        let info;
        if (preferViewport) {
          info = await captureViewportMuxClip(browser, ffmpegExe, slug, targetUrl, profile, args, outPath, tmpDir);
        } else {
          try {
            info = await captureCanvasClip(browser, targetUrl, profile, args, outPath);
          } catch (canvasErr) {
            console.warn(`[clip-capture] canvas capture fell back for ${slug}: ${canvasErr.message}`);
            info = await captureViewportMuxClip(browser, ffmpegExe, slug, targetUrl, profile, args, outPath, tmpDir);
          }
        }

        let uploadPath = outPath;
        let uploadExt = 'webm';
        if (args.format === 'mp4' && fullFfmpegExe) {
          const mp4Path = join(outDir, `${slug}.mp4`);
          try {
            const mp4Bytes = transcodeToFastStartMp4(fullFfmpegExe, outPath, mp4Path);
            uploadPath = mp4Path;
            uploadExt = 'mp4';
            info.sizeKB = Number((mp4Bytes / 1024).toFixed(1));
            info.codec = 'h264+aac (faststart)';
          } catch (mp4Err) {
            console.warn(
              `[clip-capture] MP4 transcode skipped for ${slug}: ${mp4Err instanceof Error ? mp4Err.message : String(mp4Err)}`
            );
          }
        }

        let uploaded = 'no';
        if (args.upload === 'r2') {
          if (uploadExt === 'mp4') {
            uploadClipToR2(slug, uploadPath, { ext: 'mp4', includeLocal: args.local });
          } else {
            uploadToR2(slug, uploadPath, args.local);
          }
          uploaded = args.local ? `r2+local (${uploadExt})` : `r2 (${uploadExt})`;
        } else if (args.upload === 'api') {
          await uploadToApi(slug, uploadPath, args.apiUrl);
          uploaded = `api (${uploadExt})`;
        }

        const row = { slug, ok: true, ...info, uploaded, path: uploadPath };
        results.push(row);
        console.log(
          `[clip-capture] ✓ ${slug}: ${row.sizeKB} KB | ${row.mode} | audioPeak=${row.audioPeak} | fallbackGroove=${row.fallbackGroove} | uploaded=${row.uploaded}`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        results.push({ slug, ok: false, error: msg });
        console.error(`[clip-capture] ✗ ${slug}: ${msg}`);
      }
    }
  } finally {
    await browser.close();
    try {
      rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  }

  console.log('\n=== Capture Summary ===');
  console.table(
    results.map((r) => ({
      slug: r.slug,
      ok: r.ok,
      mode: r.mode ?? '-',
      sizeKB: r.sizeKB ?? '-',
      audioDetected: r.audioDetected ?? false,
      audioPeak: r.audioPeak ?? '-',
      fallbackGroove: r.fallbackGroove ?? '-',
      uploaded: r.uploaded ?? '-',
      error: r.error ?? '',
    }))
  );

  if (results.some((r) => !r.ok)) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('[clip-capture] Fatal error:', err);
  process.exit(1);
});
