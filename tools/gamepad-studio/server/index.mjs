// Copyright 2026 Google LLC / GAMEPAD Team
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import {
  normalizeWorkspacePath,
  getDefaultWorkspace,
  discoverPlayableGames,
  resolveWorkspaceInfo,
  CANONICAL_GAMEPAD_GAMES,
} from './services/game-scanner.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const studioRoot = path.resolve(__dirname, '..');
const distPath = path.join(studioRoot, 'dist');
const repoRoot = path.resolve(studioRoot, '..', '..');
const appsWebDistPath = path.join(repoRoot, 'apps', 'web', 'dist');
const STARTED_AT = Date.now();

const SESSION_ID_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/;
const SEND_TO_CHAT_FILENAME_REGEX = /^[a-zA-Z0-9_\-]+\.(png|jpg|jpeg|webp|gif)$/i;
const MAX_JSON_BODY_BYTES = 2 * 1024 * 1024; // 2MB default
const MAX_CHAT_BODY_BYTES = 25 * 1024 * 1024; // 25MB for annotated screenshots / GIFs
const AGENTAPI_TIMEOUT_MS = 15_000; // 15 seconds

let activeServerPort = null;

function createHttpError(message, statusCode, extra = {}) {
  const err = new Error(message);
  err.statusCode = statusCode;
  Object.assign(err, extra);
  return err;
}

export { getDefaultWorkspace, resolveWorkspaceInfo, discoverPlayableGames };

export function handleFsList(dirInput, filter = 'all') {
  const targetDir = normalizeWorkspacePath(dirInput);
  const info = resolveWorkspaceInfo(targetDir);
  const subDirs = [];
  const files = [];

  try {
    const entries = fs.readdirSync(targetDir, { withFileTypes: true });
    for (const e of entries) {
      if (e.name.startsWith('.') || e.name === 'node_modules' || e.name === 'dist') continue;
      if (e.isDirectory()) {
        subDirs.push({ name: e.name, path: path.join(targetDir, e.name) });
      } else if (e.isFile()) {
        files.push({ name: e.name, path: path.join(targetDir, e.name) });
      }
    }
  } catch {}

  const parentDir = path.dirname(targetDir);
  return {
    dir: targetDir,
    parentDir: parentDir !== targetDir ? parentDir : null,
    directories: subDirs,
    files,
    packages: info.packages,
    defaultPkg: info.pkg,
    hasPackageJson: info.hasPackageJson,
    games: info.games,
  };
}

export function handleFsInfo() {
  const ws = getDefaultWorkspace();
  return {
    workspaceDir: ws,
    defaultDir: ws,
    commonDirs: [ws],
  };
}

export function getAppDataDir() {
  if (process.env.ANTIGRAVITY_APP_DATA_DIR) {
    const envDir = process.env.ANTIGRAVITY_APP_DATA_DIR.trim();
    if (fs.existsSync(envDir)) return path.resolve(envDir);
  }
  if (process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR) {
    const candidate = path.resolve(
      process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR,
      '..',
      '..',
      '..'
    );
    if (fs.existsSync(candidate)) return candidate;
  }
  const home = os.homedir();
  const defaultDir = path.join(home, '.gemini', 'antigravity');
  if (fs.existsSync(defaultDir)) return defaultDir;
  return home;
}

export function validateSessionId(sessionId) {
  if (typeof sessionId !== 'string' || !SESSION_ID_REGEX.test(sessionId)) {
    throw createHttpError(
      `Invalid session ID: "${sessionId}". Must be 1-128 alphanumeric characters or hyphens/underscores.`,
      400
    );
  }
  return sessionId;
}

export function resolveSessionBrainDir(sessionId) {
  const cleanId = validateSessionId(sessionId);
  const appData = getAppDataDir();
  const brainBase = path.join(appData, 'brain');
  const targetDir = path.join(brainBase, cleanId);

  try {
    fs.mkdirSync(targetDir, { recursive: true });
  } catch (err) {
    throw createHttpError(
      `Failed to create session brain directory "${targetDir}": ${err.message}`,
      500
    );
  }
  return targetDir;
}

export function getRecentSessions() {
  const appData = getAppDataDir();
  const brainBase = path.join(appData, 'brain');
  if (!fs.existsSync(brainBase)) return [];

  const sessions = [];
  try {
    const entries = fs.readdirSync(brainBase, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory() && SESSION_ID_REGEX.test(entry.name)) {
        const fullPath = path.join(brainBase, entry.name);
        try {
          const stat = fs.statSync(fullPath);
          sessions.push({
            id: entry.name,
            mtime: stat.mtimeMs,
          });
        } catch {}
      }
    }
  } catch {}

  sessions.sort((a, b) => b.mtime - a.mtime);
  return sessions.slice(0, 20).map((s) => s.id);
}

export function getActiveSessionId() {
  if (process.env.ANTIGRAVITY_CONVERSATION_ID) {
    return process.env.ANTIGRAVITY_CONVERSATION_ID.trim();
  }
  const recent = getRecentSessions();
  return recent.length > 0 ? recent[0] : 'standalone';
}

export function getConfig() {
  const port = process.env.ANTIGRAVITY_SIDECAR_WEB_PORT !== undefined
    ? String(process.env.ANTIGRAVITY_SIDECAR_WEB_PORT).trim()
    : '7789';
  return {
    port,
    host: '127.0.0.1',
    activeSessionId: getActiveSessionId(),
    defaultWorkspace: getDefaultWorkspace(),
  };
}

export function parseJsonBody(req, maxBytes = MAX_JSON_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let bytes = 0;
    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > maxBytes) {
        reject(createHttpError(`Payload too large (exceeds ${maxBytes} bytes)`, 413));
        req.destroy();
        return;
      }
      raw += chunk;
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(createHttpError(`Invalid JSON payload: ${err.message}`, 400));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

function getAgentApiExecutable() {
  if (process.env.AGENTAPI_BIN) {
    const customBin = process.env.AGENTAPI_BIN.trim();
    if (fs.existsSync(customBin)) return { file: customBin, prefixArgs: [] };
  }
  if (process.env.ANTIGRAVITY_AGENTAPI_EXE) {
    const exe = process.env.ANTIGRAVITY_AGENTAPI_EXE.trim();
    if (fs.existsSync(exe)) return { file: exe, prefixArgs: ['agentapi'] };
  }
  const binaryName = process.platform === 'win32' ? 'agentapi.exe' : 'agentapi';
  return { file: binaryName, prefixArgs: [] };
}

function spawnAgentApiSendMessage(title, sessionId, messageContent) {
  return new Promise((resolve, reject) => {
    const { file, prefixArgs } = getAgentApiExecutable();
    const args = [...prefixArgs, 'send-message', '--title', title, sessionId, messageContent];

    const child = spawn(file, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });

    const timer = setTimeout(() => {
      child.kill();
      reject(createHttpError(`agentapi send-message timed out after ${AGENTAPI_TIMEOUT_MS}ms.`, 504));
    }, AGENTAPI_TIMEOUT_MS);

    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve({ stdout });
      else reject(createHttpError(`agentapi failed (exit code ${code}): ${stderr || stdout}`, 500));
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      reject(createHttpError(`Failed to execute agentapi binary "${file}": ${err.message}`, 500));
    });
  });
}

async function deliverMessageToChat(sidecarApp, sessionId, title, messageContent) {
  if (process.env.AGENTAPI_BIN || !sidecarApp) {
    await spawnAgentApiSendMessage(title, sessionId, messageContent);
    return;
  }
  let projectId = '';
  try {
    const metaData = sidecarApp.getConversationMetadata(sessionId);
    const metaEvent = metaData?.response?.conversationMetadata || metaData?.response?.conversation_metadata;
    projectId = metaEvent?.metadata?.projectId || metaEvent?.metadata?.project_id || '';
  } catch {}

  sidecarApp.sendMessage(sessionId, messageContent, {
    title,
    ...(projectId ? { projectId } : {}),
  });
}

// Generates the DVR harness script injected into the runner page
function getRunnerHarnessScript(runnerId, captureIntervalMs, initialMuted) {
  return `
    <script>
    (function() {
      const runnerId = ${JSON.stringify(runnerId)};
      let captureIntervalMs = ${JSON.stringify(captureIntervalMs)};
      let lastCaptureTimeMs = -Infinity;
      let isMuted = ${JSON.stringify(initialMuted)};

      function postToParent(payload) {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage(
            Object.assign({ source: 'playtest-runner-child', runnerId: runnerId }, payload),
            '*'
          );
        }
      }

      window.__RUNNER_CONFIG__ = {
        runnerId: runnerId,
        postToParent: postToParent
      };

      // 1. WebGL & 2D preserveDrawingBuffer: true Shim
      const origGetContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, attrs) {
        if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') {
          attrs = Object.assign({}, attrs || {}, { preserveDrawingBuffer: true });
          window.__ACTIVE_GAME_CANVAS__ = this;
        } else if (type === '2d' && !window.__ACTIVE_GAME_CANVAS__) {
          window.__ACTIVE_GAME_CANVAS__ = this;
        }
        return origGetContext.call(this, type, attrs);
      };

      // 2. WebAudio Context Tracker for Mute & Pause Support
      const audioContexts = [];
      const OrigAudioContext = window.AudioContext || window.webkitAudioContext;
      if (OrigAudioContext) {
        const WrappedAudioContext = function(...args) {
          const ctx = new OrigAudioContext(...args);
          audioContexts.push(ctx);
          if (isMuted || window.__PLAYTEST_PAUSED__) {
            ctx.suspend().catch(function() {});
          }
          return ctx;
        };
        WrappedAudioContext.prototype = OrigAudioContext.prototype;
        window.AudioContext = WrappedAudioContext;
        if (window.webkitAudioContext) {
          window.webkitAudioContext = WrappedAudioContext;
        }
      }

      function syncAudioState() {
        const shouldSuspend = isMuted || Boolean(window.__PLAYTEST_PAUSED__);
        for (let i = 0; i < audioContexts.length; i++) {
          const ctx = audioContexts[i];
          if (ctx.state === 'closed') continue;
          if (shouldSuspend && ctx.state === 'running') {
            ctx.suspend().catch(function() {});
          } else if (!shouldSuspend && ctx.state === 'suspended') {
            ctx.resume().catch(function() {});
          }
        }
      }

      // 3. Zero-Encoding GPU Blit Ring Buffer for 10s DVR (250 frames @ 25 FPS)
      const maxDvrSlots = 250;
      const dvrSlots = new Array(maxDvrSlots);
      let dvrWritePtr = 0;
      let dvrCount = 0;

      window.__PLAYTEST_GET_DVR_FRAMES__ = function() {
        if (dvrCount === 0) return [];
        const startSlot = dvrCount < maxDvrSlots ? 0 : dvrWritePtr;
        const out = new Array(dvrCount);
        for (let i = 0; i < dvrCount; i++) {
          out[i] = dvrSlots[(startSlot + i) % maxDvrSlots];
        }
        return out;
      };

      function captureFrameSnapshot(timestampMs, force) {
        if (!force && (timestampMs - lastCaptureTimeMs < captureIntervalMs)) {
          return;
        }
        const canvas = window.__ACTIVE_GAME_CANVAS__ || document.querySelector('canvas');
        if (!canvas || canvas.width <= 0 || canvas.height <= 0) {
          return;
        }
        try {
          let slot = dvrSlots[dvrWritePtr];
          if (!slot) {
            const c = document.createElement('canvas');
            slot = {
              canvas: c,
              ctx: c.getContext('2d'),
              width: 0,
              height: 0,
              timestampMs: 0
            };
            dvrSlots[dvrWritePtr] = slot;
          }
          const maxW = 480;
          const scale = canvas.width > maxW ? maxW / canvas.width : 1;
          const targetW = Math.max(64, Math.round(canvas.width * scale));
          const targetH = Math.max(36, Math.round(canvas.height * scale));
          if (slot.width !== targetW || slot.height !== targetH) {
            slot.canvas.width = targetW;
            slot.canvas.height = targetH;
            slot.width = targetW;
            slot.height = targetH;
            if (slot.ctx) {
              slot.ctx.imageSmoothingEnabled = false;
            }
          }
          if (slot.ctx) {
            slot.ctx.clearRect(0, 0, targetW, targetH);
            slot.ctx.drawImage(canvas, 0, 0, targetW, targetH);
          }
          slot.timestampMs = timestampMs;
          dvrWritePtr = (dvrWritePtr + 1) % maxDvrSlots;
          if (dvrCount < maxDvrSlots) {
            dvrCount++;
          }
          lastCaptureTimeMs = timestampMs;
        } catch (err) {}
      }

      // 4. requestAnimationFrame Pause & DVR Hook
      window.__PLAYTEST_PAUSED__ = false;
      const pausedCallbacks = [];
      const origRAF = window.requestAnimationFrame.bind(window);

      window.requestAnimationFrame = function(callback) {
        return origRAF(function(timestamp) {
          if (window.__PLAYTEST_PAUSED__) {
            pausedCallbacks.push(callback);
            return;
          }
          callback(timestamp);
          captureFrameSnapshot(timestamp, false);
        });
      };

      // 5. Console & Runtime Error Ring Buffer Hook
      function formatArgs(args) {
        return Array.from(args).map(function(a) {
          if (typeof a === 'string') return a;
          if (a instanceof Error) return a.stack || a.message;
          try { return JSON.stringify(a); } catch (e) { return String(a); }
        }).join(' ');
      }

      const origLog = console.log.bind(console);
      const origWarn = console.warn.bind(console);
      const origError = console.error.bind(console);

      console.log = function(...args) {
        origLog(...args);
        const text = formatArgs(args);
        postToParent({ type: 'LOG', level: 'log', text: text });
      };

      console.warn = function(...args) {
        origWarn(...args);
        postToParent({ type: 'LOG', level: 'warn', text: formatArgs(args) });
      };

      console.error = function(...args) {
        origError(...args);
        const text = formatArgs(args);
        postToParent({ type: 'LOG', level: 'error', text: text });
      };

      window.addEventListener('error', function(e) {
        const msg = e.error ? (e.error.stack || e.error.message) : e.message;
        postToParent({ type: 'PANIC', message: 'Uncaught Game Error: ' + msg });
      });

      window.addEventListener('unhandledrejection', function(e) {
        const msg = e.reason ? (e.reason.stack || e.reason.message || String(e.reason)) : 'Unknown rejection';
        postToParent({ type: 'PANIC', message: 'Unhandled Promise Rejection: ' + msg });
      });

      // 6. Capture-Phase Hotkey (F8 or ~)
      window.addEventListener('keydown', function(e) {
        if (e.code === 'F8' || e.code === 'Backquote') {
          e.preventDefault();
          e.stopPropagation();
          captureFrameSnapshot(performance.now(), true);
          postToParent({ type: 'TOGGLE_PAUSE' });
        }
      }, { capture: true });

      // 7. Focus & Audio Tracking
      window.addEventListener('focus', function() {
        postToParent({ type: 'FOCUS_CHANGE', focused: true });
        syncAudioState();
      });
      window.addEventListener('blur', function() {
        postToParent({ type: 'FOCUS_CHANGE', focused: false });
      });
      window.addEventListener('pointerdown', function() {
        window.focus();
        const canvas = window.__ACTIVE_GAME_CANVAS__ || document.querySelector('canvas');
        if (canvas && typeof canvas.focus === 'function') canvas.focus();
        postToParent({ type: 'FOCUS_CHANGE', focused: true });
        syncAudioState();
      }, { capture: true });

      // 8. Parent Message Receiver
      window.addEventListener('message', function(event) {
        const msg = event.data;
        if (!msg || msg.source !== 'playtest-runner-parent' || msg.runnerId !== runnerId) return;

        if (msg.type === 'SET_PAUSED') {
          const nextPaused = Boolean(msg.paused);
          const wasPaused = Boolean(window.__PLAYTEST_PAUSED__);
          if (nextPaused && !wasPaused) captureFrameSnapshot(performance.now(), true);
          window.__PLAYTEST_PAUSED__ = nextPaused;
          syncAudioState();
          if (wasPaused && !nextPaused && pausedCallbacks.length > 0) {
            const pending = pausedCallbacks.splice(0, pausedCallbacks.length);
            origRAF(function(ts) {
              for (let i = 0; i < pending.length; i++) pending[i](ts);
              captureFrameSnapshot(ts, false);
            });
          }
          return;
        }

        if (msg.type === 'SET_MUTED') {
          isMuted = Boolean(msg.muted);
          syncAudioState();
          return;
        }

        if (msg.type === 'CAPTURE_NOW') {
          captureFrameSnapshot(performance.now(), true);
          return;
        }

        if (msg.type === 'DISPATCH_KEY') {
          const code = msg.code || 'Space';
          const key = msg.key || ' ';
          const type = msg.keyEventType || 'keydown';
          const ev = new KeyboardEvent(type, {
            code,
            key,
            bubbles: true,
            cancelable: true,
          });
          const canvas = window.__ACTIVE_GAME_CANVAS__ || document.querySelector('canvas') || window;
          canvas.dispatchEvent(ev);
          return;
        }

        if (msg.type === 'FOCUS_GAME') {
          window.focus();
          const canvas = window.__ACTIVE_GAME_CANVAS__ || document.querySelector('canvas');
          if (canvas && typeof canvas.focus === 'function') canvas.focus();
          postToParent({ type: 'FOCUS_CHANGE', focused: true });
          syncAudioState();
          return;
        }
      });

      // Signal ready once DOM is ready
      if (document.readyState === 'complete' || document.readyState === 'interactive') {
        setTimeout(() => postToParent({ type: 'READY' }), 100);
      } else {
        window.addEventListener('DOMContentLoaded', () => {
          setTimeout(() => postToParent({ type: 'READY' }), 100);
        });
      }
    })();
    </script>
  `;
}

// Builds the Calibration QA loop HTML
function getCalibrationHtml(runnerId, captureIntervalMs, initialMuted) {
  const harness = getRunnerHarnessScript(runnerId, captureIntervalMs, initialMuted);
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>GAMEPAD QA Calibration Scene</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%; height: 100%; background: #090D16; overflow: hidden;
      display: flex; align-items: center; justify-content: center; user-select: none;
    }
    canvas {
      display: block; max-width: 100%; max-height: 100%; object-fit: contain;
      image-rendering: pixelated; outline: none; border: 1px solid #1E293B; border-radius: 8px;
    }
  </style>
  ${harness}
</head>
<body tabindex="0">
  <canvas id="cal-canvas" width="640" height="360"></canvas>
  <script>
    (function() {
      const canvas = document.getElementById('cal-canvas');
      const ctx = canvas.getContext('2d');
      const keys = {};
      window.addEventListener('keydown', (e) => { keys[e.code] = true; });
      window.addEventListener('keyup', (e) => { keys[e.code] = false; });

      let playerX = 140;
      let playerY = 230;
      let velY = 0;
      let tick = 0;

      console.log('[GAMEPAD Studio QA Calibration] Ready (640x360 @ 60fps). Use WASD/Arrows + Space.');

      function step() {
        tick++;
        const speed = 3.5;
        if (keys['ArrowLeft'] || keys['KeyA']) playerX = Math.max(24, playerX - speed);
        if (keys['ArrowRight'] || keys['KeyD']) playerX = Math.min(616, playerX + speed);
        if ((keys['Space'] || keys['ArrowUp'] || keys['KeyW'] || keys['KeyZ']) && playerY >= 230) {
          velY = -9.5;
        }
        playerY += velY;
        if (playerY < 230) velY += 0.48;
        else { playerY = 230; velY = 0; }

        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, 640, 360);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
        ctx.lineWidth = 1;
        for (let x = 0; x < 640; x += 32) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 360); ctx.stroke();
        }
        for (let y = 0; y < 360; y += 32) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(640, y); ctx.stroke();
        }

        ctx.fillStyle = '#1E293B';
        ctx.fillRect(0, 262, 640, 98);
        ctx.fillStyle = '#6366F1';
        ctx.fillRect(0, 262, 640, 3);

        const obsX = 480 - ((tick * 2.4) % 420);
        ctx.fillStyle = '#F43F5E';
        ctx.fillRect(obsX, 230, 32, 32);
        ctx.strokeStyle = '#FACC15';
        ctx.strokeRect(obsX + 6, 224, 32, 32);

        ctx.fillStyle = '#10B981';
        ctx.fillRect(playerX - 16, playerY - 32, 32, 32);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(playerX + 4, playerY - 24, 6, 6);

        ctx.fillStyle = '#E2E8F0';
        ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText('GAMEPAD STUDIO QA CALIBRATION LOOP | TICK #' + tick, 16, 26);
        ctx.fillStyle = '#94A3B8';
        ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText('POS: (' + Math.round(playerX) + ', ' + Math.round(playerY) + ')  OBS_X: ' + Math.round(obsX), 16, 46);

        window.requestAnimationFrame(step);
      }
      window.requestAnimationFrame(step);
    })();
  </script>
</body>
</html>`;
}

export function buildRunnerHtml(params = {}) {
  const game = String(params.buildId || params.game || '__calibration__').trim();
  const runnerId = Number.parseInt(String(params.runnerId || '1'), 10) || 1;
  const initialMuted = params.muted === '1' || params.muted === 'true' || params.muted === true;
  const captureIntervalMs = Number.parseInt(String(params.captureIntervalMs || '40'), 10) || 40;

  if (game === '__calibration__' || params.demo) {
    return getCalibrationHtml(runnerId, captureIntervalMs, initialMuted);
  }

  // Find target game file
  let htmlFilePath = null;
  const cleanGameId = game.replace(/^module:/, '');

  // 1. Check apps/web/dist or apps/web
  const candFiles = [
    path.join(appsWebDistPath, `${cleanGameId}.html`),
    path.join(repoRoot, 'apps', 'web', `${cleanGameId}.html`),
  ];

  for (const c of candFiles) {
    if (fs.existsSync(c)) {
      htmlFilePath = c;
      break;
    }
  }

  // 2. Check standalone preview modules
  if (!htmlFilePath) {
    const previewCands = [
      path.join(repoRoot, 'skills', 'gamepad-game-authoring', 'examples', cleanGameId, 'preview', 'index.html'),
      path.join(repoRoot, 'skills', 'gamepad-game-authoring', 'examples', cleanGameId, 'preview.html'),
      path.join(repoRoot, 'packages', 'game-engine', 'src', 'games', cleanGameId, 'preview.html'),
    ];
    for (const c of previewCands) {
      if (fs.existsSync(c)) {
        htmlFilePath = c;
        break;
      }
    }
  }

  if (!htmlFilePath || !fs.existsSync(htmlFilePath)) {
    // Fallback: render calibration with a notice
    return getCalibrationHtml(runnerId, captureIntervalMs, initialMuted);
  }

  let html = fs.readFileSync(htmlFilePath, 'utf-8');
  const harness = getRunnerHarnessScript(runnerId, captureIntervalMs, initialMuted);

  // Inject harness right after <head> or at start
  if (html.includes('<head>')) {
    html = html.replace('<head>', `<head>\n${harness}`);
  } else if (html.includes('<html>')) {
    html = html.replace('<html>', `<html>\n<head>${harness}</head>`);
  } else {
    html = `${harness}\n${html}`;
  }

  return html;
}

export async function processSendToChat(body, sidecarApp = null) {
  const sessionId = body.session_id || body.sessionId || getActiveSessionId() || 'standalone';
  const { filename, note, consoleLogs, metadata, buildError, workspace, pkg } = body;
  const image = body.image ?? body.data;

  const sessionDir = resolveSessionBrainDir(sessionId);
  const realSessionDir = fs.realpathSync(sessionDir);

  if (filename !== undefined && filename !== null) {
    if (typeof filename !== 'string' || !SEND_TO_CHAT_FILENAME_REGEX.test(filename)) {
      throw createHttpError(`Invalid filename "${filename}".`, 400);
    }
  }

  // Payload (B): Build error
  if (typeof buildError === 'string' && buildError.trim().length > 0) {
    const metaObj = metadata && typeof metadata === 'object' ? metadata : {};
    const effectiveWorkspace = workspace || metaObj.workspace || getDefaultWorkspace();
    const effectivePkg = pkg || metaObj.pkg || metaObj.package || '.';

    const lines = [
      '### 🚨 GAMEPAD Studio Runtime Error',
      '',
      `**Workspace**: \`${effectiveWorkspace}\` | **Game**: \`${effectivePkg}\``,
    ];

    if (typeof note === 'string' && note.trim()) {
      lines.push('', `**Note**: ${note.trim()}`);
    }

    lines.push('', '```text', buildError.trim(), '```');
    const messageContent = lines.join('\n');

    await deliverMessageToChat(
      sidecarApp,
      sessionId,
      'GAMEPAD Studio Error',
      messageContent
    );

    return { success: true, mode: 'build-error' };
  }

  // Payload (A): Annotated / clean screenshot or GIF
  if (image !== undefined && image !== null && image !== '') {
    if (typeof image !== 'string' || !image.trim()) {
      throw createHttpError('Invalid "image" data in send-to-chat request.', 400);
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const finalFilename = filename || `playtest-bug-${timestamp}.png`;
    if (!SEND_TO_CHAT_FILENAME_REGEX.test(finalFilename)) {
      throw createHttpError(`Invalid filename "${finalFilename}".`, 400);
    }

    const resolvedPath = path.resolve(sessionDir, finalFilename);
    const rawBase64 = image.includes(',') ? image.split(',')[1] : image;
    const buffer = Buffer.from(rawBase64, 'base64');
    fs.writeFileSync(resolvedPath, buffer);

    const metaObj = metadata && typeof metadata === 'object' ? metadata : {};
    const effectiveWorkspace = metaObj.workspace || workspace || getDefaultWorkspace();
    const effectivePkg = metaObj.pkg || metaObj.package || pkg || '.';
    const effectiveFrameOffset = metaObj.frameOffset ?? metaObj.timestamp ?? metaObj.frame ?? 'live';
    const effectiveResolution =
      metaObj.resolution || (metaObj.width && metaObj.height ? `${metaObj.width}x${metaObj.height}` : 'canvas');

    const lines = [`![${finalFilename}](${resolvedPath})`];
    if (typeof note === 'string' && note.trim()) {
      lines.push('', `**Bug Note**: ${note.trim()}`);
    }

    lines.push(
      '',
      `**Workspace**: \`${effectiveWorkspace}\` | **Game**: \`${effectivePkg}\` | **Offset**: \`${effectiveFrameOffset}\` | **Resolution**: \`${effectiveResolution}\``
    );

    let formattedLogs = '';
    if (Array.isArray(consoleLogs)) {
      formattedLogs = consoleLogs.map((e) => (typeof e === 'string' ? e : JSON.stringify(e))).join('\n').trim();
    } else if (typeof consoleLogs === 'string') {
      formattedLogs = consoleLogs.trim();
    }

    if (formattedLogs.length > 0) {
      lines.push('', '### Captured Game Console Logs', '```text', formattedLogs, '```');
    }

    const messageContent = lines.join('\n');
    await deliverMessageToChat(
      sidecarApp,
      sessionId,
      `Playtest Bug: ${finalFilename}`,
      messageContent
    );

    return {
      success: true,
      mode: 'screenshot',
      filePath: resolvedPath,
      filename: finalFilename,
    };
  }

  throw createHttpError('Missing "image" or "buildError" in send-to-chat request.', 400);
}

export function configureSidecarApp(app, ResponseClass) {
  const readDistText = (name) => {
    const filePath = path.join(distPath, name);
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      throw createHttpError(`Asset "${name}" not found at "${filePath}". Run "pnpm build" first.`, 500);
    }
    return fs.readFileSync(filePath, 'utf-8');
  };

  const wrapApi = (handler) => async (data = {}) => {
    try {
      return await handler(data);
    } catch (err) {
      const status = err.statusCode || 500;
      return new ResponseClass(
        JSON.stringify({ error: err.message, statusCode: status }),
        { contentType: 'application/json; charset=utf-8', status }
      );
    }
  };

  const serveIndexPage = () =>
    new ResponseClass(readDistText('index.html'), {
      contentType: 'text/html; charset=utf-8',
      headers: { 'Cache-Control': 'no-store' },
    });

  app.page('/', serveIndexPage);
  app.page('/index.html', serveIndexPage);
  app.page('/playtest', serveIndexPage);
  app.page('/app.js', () =>
    new ResponseClass(readDistText('app.js'), {
      contentType: 'application/javascript; charset=utf-8',
      headers: { 'Cache-Control': 'no-store' },
    })
  );
  app.api('/styles.css', wrapApi(() =>
    new ResponseClass(readDistText('styles.css'), {
      contentType: 'text/css; charset=utf-8',
      headers: { 'Cache-Control': 'no-store' },
    })
  ), 'GET');

  app.api('/api/status', wrapApi(() => ({
    status: 'ok',
    studio: 'GAMEPAD Game Studio',
    node: process.version,
    platform: `${os.platform()} ${os.release()}`,
    uptimeSeconds: Math.round((Date.now() - STARTED_AT) / 1000),
    activeSessionId: getActiveSessionId(),
    defaultWorkspace: getDefaultWorkspace(),
  })), 'GET');

  app.api('/api/health', wrapApi(() => {
    const cfg = getConfig();
    return {
      status: 'ok',
      port: activeServerPort || cfg.port,
      host: cfg.host,
      activeSessionId: getActiveSessionId(),
      defaultWorkspace: getDefaultWorkspace(),
    };
  }), 'GET');

  app.api('/api/session/active', wrapApi(() => ({ sessionId: getActiveSessionId() })), 'GET');
  app.api('/api/sessions', wrapApi(() => ({ sessions: getRecentSessions() })), 'GET');
  app.api('/api/fs/info', wrapApi(() => handleFsInfo()), 'GET');
  app.api('/api/fs/list', wrapApi((data) => handleFsList(data.dir, data.filter)), 'GET');
  app.api('/api/workspace/resolve', wrapApi((data) => resolveWorkspaceInfo(data.workspaceUri || data.workspace)), 'POST');

  app.api('/api/playtest/build', wrapApi((data) => {
    const game = data.pkg || data.game || '__calibration__';
    return {
      ok: true,
      buildId: game,
      pkg: game,
      durationMs: 10,
      wasmBytes: 1024,
    };
  }), 'POST');

  app.api('/api/playtest/runner', wrapApi((data) => {
    const runnerHtml = buildRunnerHtml(data);
    return new ResponseClass(runnerHtml, {
      contentType: 'text/html; charset=utf-8',
      headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
    });
  }), 'GET');

  app.api('/api/send-to-chat', wrapApi((data) => processSendToChat(data, app)), 'POST');

  return app;
}

function applySecurityAndCorsHeaders(req, res) {
  const origin = req.headers?.origin;
  const isAllowedOrigin =
    !origin ||
    /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin) ||
    origin.startsWith('vscode-webview://') ||
    origin.startsWith('sidecar://');

  if (isAllowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    if (origin) res.setHeader('Vary', 'Origin');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

export async function handleRequest(req, res) {
  applySecurityAndCorsHeaders(req, res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const rawUrl = req.url || '/';
  const parsed = new URL(rawUrl, 'http://127.0.0.1:7789');
  const pathname = parsed.pathname;
  const searchParams = parsed.searchParams;

  try {
    if ((pathname === '/api/health' || pathname === '/api/status') && req.method === 'GET') {
      const cfg = getConfig();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        status: 'ok',
        studio: 'GAMEPAD Game Studio',
        port: activeServerPort || cfg.port,
        host: cfg.host,
        activeSessionId: getActiveSessionId(),
        defaultWorkspace: getDefaultWorkspace(),
      }));
      return;
    }

    if (pathname === '/api/session/active' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ sessionId: getActiveSessionId() }));
      return;
    }

    if (pathname === '/api/sessions' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ sessions: getRecentSessions() }));
      return;
    }

    if (pathname === '/api/fs/info' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(handleFsInfo()));
      return;
    }

    if (pathname === '/api/fs/list' && req.method === 'GET') {
      const dir = searchParams.get('dir') || '';
      const filter = searchParams.get('filter') || 'all';
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(handleFsList(dir, filter)));
      return;
    }

    if (pathname === '/api/workspace/resolve' && req.method === 'POST') {
      const body = await parseJsonBody(req);
      const info = resolveWorkspaceInfo(body.workspaceUri || body.workspace);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(info));
      return;
    }

    if (pathname === '/api/playtest/build' && req.method === 'POST') {
      const body = await parseJsonBody(req);
      const game = body.pkg || body.game || '__calibration__';
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        ok: true,
        buildId: game,
        pkg: game,
        durationMs: 10,
        wasmBytes: 1024,
      }));
      return;
    }

    if (pathname === '/api/playtest/runner' && req.method === 'GET') {
      const queryObj = Object.fromEntries(searchParams.entries());
      const runnerHtml = buildRunnerHtml(queryObj);
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
      res.end(runnerHtml);
      return;
    }

    if (pathname === '/api/send-to-chat' && req.method === 'POST') {
      const body = await parseJsonBody(req, MAX_CHAT_BODY_BYTES);
      const result = await processSendToChat(body, null);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result));
      return;
    }

    // Serve static files from apps/web/dist/assets if requested by running game
    if (pathname.startsWith('/assets/')) {
      const assetFile = path.join(appsWebDistPath, pathname.replace(/^\//, ''));
      if (fs.existsSync(assetFile) && fs.statSync(assetFile).isFile()) {
        const ext = path.extname(assetFile).toLowerCase();
        const types = {
          '.js': 'application/javascript',
          '.css': 'text/css',
          '.png': 'image/png',
          '.svg': 'image/svg+xml',
          '.json': 'application/json',
          '.webmanifest': 'application/manifest+json',
        };
        res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
        fs.createReadStream(assetFile).pipe(res);
        return;
      }
    }

    // Serve studio dist frontend
    if (pathname === '/' || pathname === '/index.html' || pathname === '/playtest') {
      const indexPath = path.join(distPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(indexPath).pipe(res);
        return;
      }
    }

    if (pathname === '/app.js') {
      const appJsPath = path.join(distPath, 'app.js');
      if (fs.existsSync(appJsPath)) {
        res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
        fs.createReadStream(appJsPath).pipe(res);
        return;
      }
    }

    if (pathname === '/styles.css') {
      const stylesPath = path.join(distPath, 'styles.css');
      if (fs.existsSync(stylesPath)) {
        res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
        fs.createReadStream(stylesPath).pipe(res);
        return;
      }
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not Found', pathname }));
  } catch (err) {
    const status = err.statusCode || 500;
    if (!res.headersSent) {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    }
    if (!res.writableEnded) {
      res.end(JSON.stringify({ error: err.message, statusCode: status }));
    }
  }
}

export function createStudioServer() {
  return http.createServer(handleRequest);
}

export function startServer(options = {}) {
  const port = options.port || Number.parseInt(getConfig().port, 10) || 7789;
  const host = options.host || '127.0.0.1';
  const server = createStudioServer();

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, host, () => {
      activeServerPort = server.address().port;
      console.log(`[GAMEPAD Studio] Listening on http://${host}:${activeServerPort}`);
      resolve(server);
    });
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const port = process.env.PORT ? Number.parseInt(process.env.PORT, 10) : 4177;
  startServer({ port }).catch((err) => {
    console.error('[GAMEPAD Studio] Failed to start:', err);
    process.exit(1);
  });
}
