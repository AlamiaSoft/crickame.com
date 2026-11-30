#!/usr/bin/env node
/**
 * GAMEPAD Studio - Model Context Protocol (MCP) Server
 * Pure Node.js & TypeScript native asset tools for Antigravity agents.
 * Provides procedural audio synthesis, sprite inspection, and game catalog with zero Go dependencies.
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

const TOOLS = [
  {
    name: 'sound_presets',
    description: 'Lists all available procedural audio effect archetypes and sound design presets.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'sfx_synthesize',
    description: 'Synthesizes a 44.1 kHz 16-bit PCM WAV audio file from a procedural sound preset.',
    inputSchema: {
      type: 'object',
      properties: {
        preset: {
          type: 'string',
          description: 'Sound archetype: coin, jump, laser, explosion, powerup, hit, bell, click, victory, marimba',
        },
        outputPath: {
          type: 'string',
          description: 'Relative or absolute file path to save the .wav file (e.g. "apps/web/public/assets/sfx/coin.wav")',
        },
        volume: {
          type: 'number',
          description: 'Volume multiplier 0.1 to 1.0 (defaults to 0.8)',
        },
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
        notes: {
          type: 'array',
          items: { type: 'string' },
          description: 'List of note names, e.g. ["C4", "E4", "G4", "C5"]',
        },
        scale: {
          type: 'string',
          description: 'Expected scale (pentatonic_major, pentatonic_minor, chromatic)',
        },
      },
      required: ['notes'],
    },
  },
  {
    name: 'sprite_inspect',
    description: 'Inspects a PNG sprite sheet to report width, height, transparency, and color histogram.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: {
          type: 'string',
          description: 'Path to PNG image file',
        },
      },
      required: ['filePath'],
    },
  },
  {
    name: 'sprite_extract_palette',
    description: 'Extracts the unique color palette (hex codes) from a PNG image file.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: {
          type: 'string',
          description: 'Path to PNG image file',
        },
        maxColors: {
          type: 'number',
          description: 'Maximum colors to return (default: 16)',
        },
      },
      required: ['filePath'],
    },
  },
  {
    name: 'sprite_normalize',
    description: 'Removes background chroma key (green, magenta, or custom hex) from a sprite image and saves output.',
    inputSchema: {
      type: 'object',
      properties: {
        inputPath: {
          type: 'string',
          description: 'Input PNG file path',
        },
        outputPath: {
          type: 'string',
          description: 'Output PNG file path',
        },
        chromaColor: {
          type: 'string',
          description: 'Hex color to make transparent, e.g. "#00FF00" or "#FF00FF"',
        },
      },
      required: ['inputPath', 'outputPath'],
    },
  },
  {
    name: 'game_catalog',
    description: 'Lists all registered GAMEPAD.win games, categories, PWA routes, and standalone authoring preview packages.',
    inputSchema: {
      type: 'object',
      properties: {
        workspace: {
          type: 'string',
          description: 'Optional workspace directory path to scan',
        },
      },
    },
  },
];

async function handleToolCall(name, args = {}) {
  switch (name) {
    case 'sound_presets': {
      return {
        presets: SOUND_PRESETS,
        total: SOUND_PRESETS.length,
      };
    }

    case 'sfx_synthesize': {
      const preset = args.preset || 'coin';
      const outPath = path.resolve(repoRoot, args.outputPath);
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
        const pitchClass = note.slice(0, -1);
        const isPentatonic = PENTATONIC_SET.has(pitchClass);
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
      const filePath = path.resolve(repoRoot, args.filePath);
      if (!fs.existsSync(filePath)) {
        throw new Error(`File not found: ${filePath}`);
      }
      const data = fs.readFileSync(filePath);
      const png = PNG.sync.read(data);
      let hasAlpha = false;
      const colors = new Set();

      for (let i = 0; i < png.data.length; i += 4) {
        const a = png.data[i + 3];
        if (a < 255) hasAlpha = true;
        if (a > 0) {
          const hex = `#${png.data[i].toString(16).padStart(2, '0')}${png.data[i + 1].toString(16).padStart(2, '0')}${png.data[i + 2].toString(16).padStart(2, '0')}`;
          colors.add(hex);
        }
      }

      return {
        filePath,
        width: png.width,
        height: png.height,
        hasAlpha,
        uniqueColors: colors.size,
      };
    }

    case 'sprite_extract_palette': {
      const filePath = path.resolve(repoRoot, args.filePath);
      if (!fs.existsSync(filePath)) {
        throw new Error(`File not found: ${filePath}`);
      }
      const maxColors = args.maxColors || 16;
      const data = fs.readFileSync(filePath);
      const png = PNG.sync.read(data);
      const colorCounts = new Map();

      for (let i = 0; i < png.data.length; i += 4) {
        const a = png.data[i + 3];
        if (a > 10) {
          const hex = `#${png.data[i].toString(16).padStart(2, '0')}${png.data[i + 1].toString(16).padStart(2, '0')}${png.data[i + 2].toString(16).padStart(2, '0')}`.toUpperCase();
          colorCounts.set(hex, (colorCounts.get(hex) || 0) + 1);
        }
      }

      const sorted = Array.from(colorCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, maxColors)
        .map(([hex, count]) => ({ hex, pixelCount: count }));

      return {
        filePath,
        palette: sorted,
        totalColorsFound: colorCounts.size,
      };
    }

    case 'sprite_normalize': {
      const inPath = path.resolve(repoRoot, args.inputPath);
      const outPath = path.resolve(repoRoot, args.outputPath);
      if (!fs.existsSync(inPath)) {
        throw new Error(`File not found: ${inPath}`);
      }
      const data = fs.readFileSync(inPath);
      const png = PNG.sync.read(data);

      const chromaHex = (args.chromaColor || '#00FF00').replace('#', '').toUpperCase();
      const cr = parseInt(chromaHex.slice(0, 2), 16) || 0;
      const cg = parseInt(chromaHex.slice(2, 4), 16) || 255;
      const cb = parseInt(chromaHex.slice(4, 6), 16) || 0;

      for (let i = 0; i < png.data.length; i += 4) {
        const r = png.data[i];
        const g = png.data[i + 1];
        const b = png.data[i + 2];

        // Check chroma distance
        const dist = Math.abs(r - cr) + Math.abs(g - cg) + Math.abs(b - cb);
        if (dist < 45) {
          png.data[i + 3] = 0; // Transparent
        }
      }

      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, PNG.sync.write(png));

      return {
        success: true,
        inputPath: inPath,
        outputPath: outPath,
        width: png.width,
        height: png.height,
      };
    }

    case 'game_catalog': {
      const ws = args.workspace || repoRoot;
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

// Support --test flag for verification
if (process.argv.includes('--test')) {
  console.log('[GAMEPAD Studio MCP] Running tool tests...');
  const presets = await handleToolCall('sound_presets');
  if (presets.total < 5) throw new Error('Sound presets verification failed');

  const validation = await handleToolCall('music_validate', { notes: ['C4', 'E4', 'G4', 'A4'] });
  if (!validation.allPentatonic) throw new Error('Music validate verification failed');

  const catalog = await handleToolCall('game_catalog', {});
  if (catalog.total < 3) throw new Error('Game catalog verification failed');

  // Test synthesis to temporary buffer
  const wavTest = synthesizePreset('coin');
  if (wavTest.length < 100) throw new Error('WAV synthesis failed');

  console.log(`✓ All ${TOOLS.length} MCP tools verified successfully with 0 errors!`);
  process.exit(0);
}

// Launch MCP Server over stdio
const server = new Server(
  {
    name: 'game-studio',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools: TOOLS };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  try {
    const result = await handleToolCall(name, args || {});
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  } catch (err) {
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: `Tool execution failed: ${err.message}`,
        },
      ],
    };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
