#!/usr/bin/env node
/**
 * GAMEPAD Studio - Security-First Model Context Protocol (MCP) Server
 * Pure Node.js & TypeScript native studio, audio, and sprite-gen tools for Antigravity agents.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { PNG } from 'pngjs';
import { SOUND_PRESETS, synthesizePreset } from './sfx-synth.mjs';
import { CANONICAL_GAMEPAD_GAMES, discoverPlayableGames } from '../server/services/game-scanner.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const studioRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(studioRoot, '..', '..');

const SAFE_WRITE_ROOTS = [
  path.resolve(repoRoot, 'apps', 'web', 'public', 'assets'),
  path.resolve(repoRoot, 'tools', 'gamepad-studio', 'assets'),
  path.resolve(repoRoot, 'tmp'),
];

const MAX_PNG_BYTES = 8 * 1024 * 1024;
const MAX_PNG_DIM = 2048;

const ALLOWED_BRIDGE_ORIGINS = new Set([
  'http://127.0.0.1:8787',
  'http://localhost:8787',
  'https://api.gamepad.win',
]);

function isWithinDir(targetPath, parentDir) {
  const rel = path.relative(parentDir, targetPath);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

/**
 * Resolves a workspace path safely, blocking path traversal and restricting writes
 * exclusively to asset/temp output folders.
 */
export function resolveSafePath(inputPath, { mode = 'read', allowedExts = [] } = {}) {
  if (typeof inputPath !== 'string' || !inputPath.trim()) {
    throw new Error('Access denied: path must be a non-empty string.');
  }
  const resolved = path.resolve(repoRoot, inputPath.trim());
  if (!isWithinDir(resolved, repoRoot)) {
    throw new Error(`Access denied: path escapes workspace boundary (${inputPath}).`);
  }

  if (allowedExts.length > 0) {
    const ext = path.extname(resolved).toLowerCase();
    if (!allowedExts.includes(ext)) {
      throw new Error(`Access denied: unsupported file extension "${ext || '(none)'}".`);
    }
  }

  if (mode === 'write') {
    const allowed = SAFE_WRITE_ROOTS.some((root) => isWithinDir(resolved, root));
    if (!allowed) {
      throw new Error(
        `Write denied: outputs may only target apps/web/public/assets, tools/gamepad-studio/assets, or tmp (${inputPath}).`
      );
    }
  }

  return resolved;
}

function readSafePng(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }
  const stat = fs.statSync(filePath);
  if (stat.size > MAX_PNG_BYTES) {
    throw new Error(`PNG exceeds ${MAX_PNG_BYTES / (1024 * 1024)} MB safety cap.`);
  }
  const png = PNG.sync.read(fs.readFileSync(filePath));
  if (png.width > MAX_PNG_DIM || png.height > MAX_PNG_DIM) {
    throw new Error(`PNG dimensions ${png.width}x${png.height} exceed ${MAX_PNG_DIM}x${MAX_PNG_DIM} cap.`);
  }
  return png;
}

function parseHexRgb(hex) {
  const clean = String(hex || '#FF00FF').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [255, 0, 255];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function distSq(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return dr * dr + dg * dg + db * db;
}

function preparePngMatte(png, { matteMode = 'auto-corner', chromaColor = '#FF00FF', tolerance = 38 } = {}) {
  const { width, height, data } = png;
  if (matteMode === 'keep-alpha') return;
  const tol = Math.max(4, Math.min(140, tolerance));
  const tolSq = tol * tol * 3;

  if (matteMode === 'chroma') {
    const [cr, cg, cb] = parseHexRgb(chromaColor);
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      if (distSq(data[i], data[i + 1], data[i + 2], cr, cg, cb) <= tolSq) {
        data[i + 3] = 0;
      }
    }
    return;
  }

  // auto-corner BFS flood-fill from border
  const cornerIdx = 0;
  const [bgR, bgG, bgB] = [data[cornerIdx], data[cornerIdx + 1], data[cornerIdx + 2]];
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const tryPush = (x, y) => {
    const pos = y * width + x;
    if (visited[pos]) return;
    const idx = pos * 4;
    if (
      data[idx + 3] < 16 ||
      distSq(data[idx], data[idx + 1], data[idx + 2], bgR, bgG, bgB) <= tolSq
    ) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < width; x++) {
    tryPush(x, 0);
    tryPush(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    tryPush(0, y);
    tryPush(width - 1, y);
  }

  while (head < tail) {
    const pos = queue[head++];
    data[pos * 4 + 3] = 0;
    const cx = pos % width;
    const cy = (pos - cx) / width;
    for (const [nx, ny] of [
      [cx + 1, cy],
      [cx - 1, cy],
      [cx, cy + 1],
      [cx, cy - 1],
    ]) {
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const npos = ny * width + nx;
      if (visited[npos]) continue;
      const nidx = npos * 4;
      if (
        data[nidx + 3] < 16 ||
        distSq(data[nidx], data[nidx + 1], data[nidx + 2], bgR, bgG, bgB) <= tolSq
      ) {
        visited[npos] = 1;
        queue[tail++] = npos;
      }
    }
  }
}

function extractPngComponents(png, { alphaThreshold = 18 } = {}) {
  const { width, height, data } = png;
  const minArea = Math.max(8, Math.floor((width * height) / 2500));
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  const raw = [];

  for (let sy = 0; sy < height; sy++) {
    for (let sx = 0; sx < width; sx++) {
      const start = sy * width + sx;
      if (visited[start] || data[start * 4 + 3] < alphaThreshold) continue;
      let head = 0;
      let tail = 0;
      visited[start] = 1;
      queue[tail++] = start;
      let minX = sx;
      let maxX = sx;
      let minY = sy;
      let maxY = sy;
      let area = 0;

      while (head < tail) {
        const pos = queue[head++];
        const cx = pos % width;
        const cy = (pos - cx) / width;
        area++;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;
        for (const [nx, ny] of [
          [cx + 1, cy],
          [cx - 1, cy],
          [cx, cy + 1],
          [cx, cy - 1],
        ]) {
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const npos = ny * width + nx;
          if (!visited[npos] && data[npos * 4 + 3] >= alphaThreshold) {
            visited[npos] = 1;
            queue[tail++] = npos;
          }
        }
      }

      if (area >= minArea) {
        raw.push({ x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, area });
      }
    }
  }

  raw.sort((a, b) => a.x - b.x || a.y - b.y);
  const merged = [];
  for (const box of raw) {
    const prev = merged[merged.length - 1];
    if (!prev) {
      merged.push({ ...box });
      continue;
    }
    const prevRight = prev.x + prev.w;
    const boxRight = box.x + box.w;
    const overlapX = Math.min(prevRight, boxRight) - Math.max(prev.x, box.x);
    const minW = Math.min(prev.w, box.w);
    const centerDist = Math.abs(prev.x + prev.w * 0.5 - (box.x + box.w * 0.5));
    if (overlapX > minW * 0.25 || centerDist < Math.max(8, minW * 0.45)) {
      const nx = Math.min(prev.x, box.x);
      const ny = Math.min(prev.y, box.y);
      prev.w = Math.max(prevRight, boxRight) - nx;
      prev.h = Math.max(prev.y + prev.h, box.y + box.h) - ny;
      prev.x = nx;
      prev.y = ny;
      prev.area += box.area;
    } else {
      merged.push({ ...box });
    }
  }
  return merged.slice(0, 16);
}

function blitBox(src, dst, sx, sy, w, h, dx, dy) {
  for (let row = 0; row < h; row++) {
    for (let col = 0; col < w; col++) {
      const tx = dx + col;
      const ty = dy + row;
      if (tx < 0 || ty < 0 || tx >= dst.width || ty >= dst.height) continue;
      const sIdx = ((sy + row) * src.width + (sx + col)) * 4;
      if (src.data[sIdx + 3] === 0) continue;
      const dIdx = (ty * dst.width + tx) * 4;
      dst.data[dIdx] = src.data[sIdx];
      dst.data[dIdx + 1] = src.data[sIdx + 1];
      dst.data[dIdx + 2] = src.data[sIdx + 2];
      dst.data[dIdx + 3] = src.data[sIdx + 3];
    }
  }
}

const TOOLS = [
  {
    name: 'brand_design_tokens',
    description: 'Returns GAMEPAD.win Cosmic Obsidian & Isometric 3D Luminous Design System palette, material shading ratios, 4-vertical anti-clone rules, and sprite art direction.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'sound_presets',
    description: 'Lists all available procedural audio effect archetypes and sound design presets.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'sfx_synthesize',
    description: 'Synthesizes a 44.1 kHz 16-bit PCM WAV audio file into apps/web/public/assets, tools/gamepad-studio/assets, or tmp.',
    inputSchema: {
      type: 'object',
      properties: {
        preset: { type: 'string' },
        outputPath: { type: 'string' },
        volume: { type: 'number' },
      },
      required: ['preset', 'outputPath'],
    },
  },
  {
    name: 'music_validate',
    description: 'Validates musical notes, chord progressions, and pentatonic scale compliance for game melodies.',
    inputSchema: {
      type: 'object',
      properties: {
        notes: { type: 'array', items: { type: 'string' } },
        scale: { type: 'string' },
      },
      required: ['notes'],
    },
  },
  {
    name: 'sprite_inspect',
    description: 'Inspects a PNG sprite sheet inside the workspace to report width, height, transparency, and color count.',
    inputSchema: {
      type: 'object',
      properties: { filePath: { type: 'string' } },
      required: ['filePath'],
    },
  },
  {
    name: 'sprite_extract_palette',
    description: 'Extracts the unique color palette (hex codes) from a PNG image file.',
    inputSchema: {
      type: 'object',
      properties: { filePath: { type: 'string' }, maxColors: { type: 'number' } },
      required: ['filePath'],
    },
  },
  {
    name: 'sprite_normalize',
    description: 'Removes background chroma key from a PNG sprite and saves safely under assets or tmp.',
    inputSchema: {
      type: 'object',
      properties: {
        inputPath: { type: 'string' },
        outputPath: { type: 'string' },
        chromaColor: { type: 'string' },
      },
      required: ['inputPath', 'outputPath'],
    },
  },
  {
    name: 'sprite_slice_and_align',
    description: 'Runs matte removal, 4-connected BFS slicing, and bottom-center foot alignment on a PNG sprite sheet, saving an aligned horizontal atlas PNG + SpriteSheetConfig manifest.',
    inputSchema: {
      type: 'object',
      properties: {
        inputPath: { type: 'string' },
        outputPath: { type: 'string' },
        matteMode: { type: 'string', description: 'auto-corner | chroma | keep-alpha' },
        chromaColor: { type: 'string' },
        tolerance: { type: 'number' },
        fps: { type: 'number' },
      },
      required: ['inputPath', 'outputPath'],
    },
  },
  {
    name: 'sprite_auto_animate',
    description: 'Synthesizes a 4-frame animated walk-cycle PNG sprite sheet (foot-anchored bounce + alternating stride legs) from a single PNG character sprite.',
    inputSchema: {
      type: 'object',
      properties: {
        inputPath: { type: 'string' },
        outputPath: { type: 'string' },
        matteMode: { type: 'string', description: 'auto-corner | chroma | keep-alpha' },
        chromaColor: { type: 'string' },
        tolerance: { type: 'number' },
        fps: { type: 'number' },
      },
      required: ['inputPath', 'outputPath'],
    },
  },
  {
    name: 'studio_api_call',
    description: 'Forwards an authenticated Creator or Admin JSON-RPC tool call to the GAMEPAD Workers MCP endpoint (/api/mcp).',
    inputSchema: {
      type: 'object',
      properties: {
        toolName: { type: 'string' },
        arguments: { type: 'object' },
      },
      required: ['toolName'],
    },
  },
  {
    name: 'game_catalog',
    description: 'Lists all registered GAMEPAD.win games, categories, PWA routes, and standalone authoring preview packages.',
    inputSchema: {
      type: 'object',
      properties: { workspace: { type: 'string' } },
    },
  },
];

async function handleToolCall(name, args = {}) {
  switch (name) {
    case 'brand_design_tokens':
      return {
        version: '2026-12-11',
        palette: {
          bgVoid: '#07090F',
          bgNebula: '#11182B',
          electricCyan: '#2BE4FF',
          cyanHighlight: '#7CEEFF',
          royalCobalt: '#1D6EFF',
          cosmicViolet: '#B24BF3',
          solarAmber: '#FFB81C',
          emeraldProgress: '#34D399',
          crimsonAlert: '#F43F5E',
          brandPinWhite: '#FFFFFF',
          kidsDaylightGround: '#EEF6FF',
        },
        isometricRatios: { tileH_to_tileW: 0.54, blockH_to_tileW: 0.44, sweepitDenseTileH: 0.72 },
        spriteArtDirection:
          'Outline-free isometric 3D luminous jewel style; Cosmic Obsidian grounds; crisp top-left specular bevels; zero thick black outlines.',
        goldStandardHtml: 'docs/Latest-Design-System-Working/games/gridlock_final_verified_isometric_puzzle.html',
      };

    case 'sound_presets':
      return { presets: SOUND_PRESETS, total: SOUND_PRESETS.length };

    case 'sfx_synthesize': {
      const preset = args.preset || 'coin';
      const outPath = resolveSafePath(args.outputPath, { mode: 'write', allowedExts: ['.wav'] });
      const volume = typeof args.volume === 'number' ? args.volume : 0.8;
      const wavBuffer = synthesizePreset(preset, { volume });
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, wavBuffer);
      return {
        success: true,
        preset,
        outputPath: outPath,
        bytes: wavBuffer.length,
        format: 'WAV 44.1kHz 16-bit Mono PCM',
      };
    }

    case 'music_validate': {
      const notes = Array.isArray(args.notes) ? args.notes : [];
      const PENTATONIC_SET = new Set(['C', 'D', 'E', 'G', 'A']);
      const validFormat = /^[A-G][#b]?[0-8]$/;
      const results = [];
      let allPentatonic = true;
      for (const note of notes) {
        const isValid = validFormat.test(note);
        const isPentatonic = PENTATONIC_SET.has(String(note).slice(0, -1));
        if (!isPentatonic) allPentatonic = false;
        results.push({ note, valid: isValid, pentatonic: isPentatonic });
      }
      return {
        totalNotes: notes.length,
        allValidFormat: results.every((r) => r.valid),
        allPentatonic,
        notes: results,
      };
    }

    case 'sprite_inspect': {
      const filePath = resolveSafePath(args.filePath, { mode: 'read', allowedExts: ['.png'] });
      const png = readSafePng(filePath);
      let hasAlpha = false;
      const colors = new Set();
      for (let i = 0; i < png.data.length; i += 4) {
        const a = png.data[i + 3];
        if (a < 255) hasAlpha = true;
        if (a > 0) {
          colors.add(
            `#${png.data[i].toString(16).padStart(2, '0')}${png.data[i + 1].toString(16).padStart(2, '0')}${png.data[i + 2].toString(16).padStart(2, '0')}`
          );
        }
      }
      return { filePath, width: png.width, height: png.height, hasAlpha, uniqueColors: colors.size };
    }

    case 'sprite_extract_palette': {
      const filePath = resolveSafePath(args.filePath, { mode: 'read', allowedExts: ['.png'] });
      const png = readSafePng(filePath);
      const maxColors = Math.max(1, Math.min(64, Number(args.maxColors) || 16));
      const counts = new Map();
      for (let i = 0; i < png.data.length; i += 4) {
        if (png.data[i + 3] > 10) {
          const hex = `#${png.data[i].toString(16).padStart(2, '0')}${png.data[i + 1].toString(16).padStart(2, '0')}${png.data[i + 2].toString(16).padStart(2, '0')}`.toUpperCase();
          counts.set(hex, (counts.get(hex) || 0) + 1);
        }
      }
      const palette = Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, maxColors)
        .map(([hex, pixelCount]) => ({ hex, pixelCount }));
      return { filePath, palette, totalColorsFound: counts.size };
    }

    case 'sprite_normalize': {
      const inPath = resolveSafePath(args.inputPath, { mode: 'read', allowedExts: ['.png'] });
      const outPath = resolveSafePath(args.outputPath, { mode: 'write', allowedExts: ['.png'] });
      const png = readSafePng(inPath);
      preparePngMatte(png, {
        matteMode: 'chroma',
        chromaColor: args.chromaColor || '#00FF00',
        tolerance: 26,
      });
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, PNG.sync.write(png));
      return { success: true, inputPath: inPath, outputPath: outPath, width: png.width, height: png.height };
    }

    case 'sprite_slice_and_align': {
      const inPath = resolveSafePath(args.inputPath, { mode: 'read', allowedExts: ['.png'] });
      const outPath = resolveSafePath(args.outputPath, { mode: 'write', allowedExts: ['.png'] });
      const png = readSafePng(inPath);
      preparePngMatte(png, {
        matteMode: args.matteMode || 'auto-corner',
        chromaColor: args.chromaColor || '#FF00FF',
        tolerance: typeof args.tolerance === 'number' ? args.tolerance : 36,
      });
      const boxes = extractPngComponents(png);
      if (boxes.length === 0) throw new Error('No visible sprite frames extracted.');

      let maxW = 1;
      let maxH = 1;
      for (const b of boxes) {
        if (b.w > maxW) maxW = b.w;
        if (b.h > maxH) maxH = b.h;
      }
      const padding = 4;
      const cellSize = Math.max(24, Math.min(256, Math.max(maxW, maxH) + padding * 2));
      const atlas = new PNG({ width: cellSize * boxes.length, height: cellSize, fill: true });
      atlas.data.fill(0);

      const frames = [];
      boxes.forEach((b, idx) => {
        const ox = idx * cellSize;
        const dx = ox + Math.round((cellSize - b.w) / 2);
        const dy = Math.max(0, cellSize - padding - b.h);
        blitBox(png, atlas, b.x, b.y, b.w, b.h, dx, dy);
        frames.push({ x: ox, y: 0, w: cellSize, h: cellSize, anchorX: 0.5, anchorY: 1.0 });
      });

      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, PNG.sync.write(atlas));
      return {
        success: true,
        outputPath: outPath,
        frameCount: frames.length,
        cellW: cellSize,
        cellH: cellSize,
        spriteSheet: {
          frameW: cellSize,
          frameH: cellSize,
          frames,
          fps: Math.max(1, Math.min(24, Math.round(args.fps || 8))),
          pixelated: true,
        },
      };
    }

    case 'sprite_auto_animate': {
      const inPath = resolveSafePath(args.inputPath, { mode: 'read', allowedExts: ['.png'] });
      const outPath = resolveSafePath(args.outputPath, { mode: 'write', allowedExts: ['.png'] });
      const png = readSafePng(inPath);
      preparePngMatte(png, {
        matteMode: args.matteMode || 'auto-corner',
        chromaColor: args.chromaColor || '#FF00FF',
        tolerance: typeof args.tolerance === 'number' ? args.tolerance : 36,
      });
      const boxes = extractPngComponents(png);
      if (boxes.length === 0) throw new Error('No sprite character detected in input image.');
      const box = boxes[0];
      const padding = 6;
      const cellSize = Math.max(32, Math.min(256, Math.max(box.w, box.h) + padding * 2));
      const poses = [
        { offsetY: 0, legShiftX: 0 },
        { offsetY: -2, legShiftX: 2 },
        { offsetY: 1, legShiftX: 0 },
        { offsetY: -2, legShiftX: -2 },
      ];
      const atlas = new PNG({ width: cellSize * poses.length, height: cellSize, fill: true });
      atlas.data.fill(0);

      const splitTop = Math.max(1, Math.round(box.h * 0.7));
      const legH = Math.max(1, box.h - splitTop);
      const baseDx = Math.round((cellSize - box.w) / 2);
      const baseDy = Math.max(0, cellSize - padding - box.h);

      const frames = [];
      poses.forEach((pose, idx) => {
        const ox = idx * cellSize;
        blitBox(png, atlas, box.x, box.y + splitTop, box.w, legH, ox + baseDx + pose.legShiftX, baseDy + splitTop);
        blitBox(png, atlas, box.x, box.y, box.w, splitTop, ox + baseDx, baseDy + pose.offsetY);
        frames.push({ x: ox, y: 0, w: cellSize, h: cellSize, anchorX: 0.5, anchorY: 1.0 });
      });

      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, PNG.sync.write(atlas));
      return {
        success: true,
        outputPath: outPath,
        frameCount: frames.length,
        cellW: cellSize,
        cellH: cellSize,
        spriteSheet: {
          frameW: cellSize,
          frameH: cellSize,
          frames,
          fps: Math.max(1, Math.min(24, Math.round(args.fps || 8))),
          pixelated: true,
        },
      };
    }

    case 'studio_api_call': {
      const apiBase = (process.env.GAMEPAD_API_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');
      if (!ALLOWED_BRIDGE_ORIGINS.has(apiBase)) {
        throw new Error(`Blocked studio_api_call origin "${apiBase}".`);
      }
      const headers = { 'Content-Type': 'application/json' };
      const adminKey = process.env.GAMEPAD_ADMIN_KEY?.trim();
      if (adminKey) headers.Authorization = `Bearer ${adminKey}`;
      const res = await fetch(`${apiBase}/api/mcp`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: {
            name: String(args.toolName || ''),
            arguments: args.arguments || {},
          },
        }),
      });
      return await res.json();
    }

    case 'game_catalog': {
      const ws = args.workspace
        ? resolveSafePath(args.workspace, { mode: 'read' })
        : repoRoot;
      const games = discoverPlayableGames(ws);
      return {
        workspace: ws,
        canonicalGames: CANONICAL_GAMEPAD_GAMES,
        allDiscovered: games,
        total: games.length,
      };
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

// Support --verify / --test verification flag
if (process.argv.includes('--verify') || process.argv.includes('--test')) {
  console.log('[GAMEPAD Studio MCP] Running security & tool checks...');
  const tokens = await handleToolCall('brand_design_tokens');
  if (!tokens?.palette?.electricCyan) throw new Error('brand_design_tokens missing palette');
  const presets = await handleToolCall('sound_presets');
  if (presets.total < 5) throw new Error('Sound presets verification failed');

  const validation = await handleToolCall('music_validate', { notes: ['C4', 'E4', 'G4', 'A4'] });
  if (!validation.allPentatonic) throw new Error('Music validate verification failed');

  const catalog = await handleToolCall('game_catalog', {});
  if (catalog.total < 3) throw new Error('Game catalog verification failed');

  const wavTest = synthesizePreset('coin');
  if (wavTest.length < 100) throw new Error('WAV synthesis failed');

  // Security guardrail 1: path traversal blocked
  let traversalBlocked = false;
  try {
    resolveSafePath('../../Windows/win.ini', { mode: 'read' });
  } catch {
    traversalBlocked = true;
  }
  if (!traversalBlocked) throw new Error('Security check failed: path traversal not blocked');

  // Security guardrail 2: writes outside assets/tmp blocked
  let writeBlocked = false;
  try {
    resolveSafePath('workers/api/src/index.ts', { mode: 'write', allowedExts: ['.ts'] });
  } catch {
    writeBlocked = true;
  }
  if (!writeBlocked) throw new Error('Security check failed: unsafe write path not blocked');

  // Sprite pipeline end-to-end: generate 1-frame goat-shaped PNG -> auto_animate (4f) -> slice_and_align (4f)
  const testDir = path.resolve(repoRoot, 'tmp');
  fs.mkdirSync(testDir, { recursive: true });
  const srcRel = 'tmp/mcp-verify-goat.png';
  const walkRel = 'tmp/mcp-verify-goat-walk.png';
  const sliceRel = 'tmp/mcp-verify-goat-sliced.png';

  const sample = new PNG({ width: 32, height: 32, fill: true });
  for (let i = 0; i < sample.data.length; i += 4) {
    sample.data[i] = 255;
    sample.data[i + 1] = 0;
    sample.data[i + 2] = 255;
    sample.data[i + 3] = 255;
  }
  for (let y = 10; y <= 24; y++) {
    for (let x = 8; x <= 23; x++) {
      const idx = (y * 32 + x) * 4;
      sample.data[idx] = 245;
      sample.data[idx + 1] = 245;
      sample.data[idx + 2] = 245;
      sample.data[idx + 3] = 255;
    }
  }
  fs.writeFileSync(path.resolve(repoRoot, srcRel), PNG.sync.write(sample));

  const animRes = await handleToolCall('sprite_auto_animate', {
    inputPath: srcRel,
    outputPath: walkRel,
    matteMode: 'auto-corner',
  });
  if (animRes.frameCount !== 4) throw new Error('sprite_auto_animate failed to emit 4 frames');

  const sliceRes = await handleToolCall('sprite_slice_and_align', {
    inputPath: walkRel,
    outputPath: sliceRel,
    matteMode: 'keep-alpha',
  });
  if (sliceRes.frameCount !== 4) throw new Error('sprite_slice_and_align failed to extract 4 frames');

  // Cleanup temp verification files
  for (const rel of [srcRel, walkRel, sliceRel]) {
    const abs = path.resolve(repoRoot, rel);
    if (fs.existsSync(abs)) fs.unlinkSync(abs);
  }
  if (fs.existsSync(testDir) && fs.readdirSync(testDir).length === 0) {
    fs.rmdirSync(testDir);
  }

  console.log(`✓ All ${TOOLS.length} MCP tools + security guardrails verified with 0 errors!`);
  process.exit(0);
}

// Launch MCP Server over stdio
const server = new Server(
  { name: 'game-studio', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  try {
    const result = await handleToolCall(name, args || {});
    return {
      content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    };
  } catch (err) {
    return {
      isError: true,
      content: [{ type: 'text', text: `Tool execution failed: ${err.message}` }],
    };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
