#!/usr/bin/env node
/**
 * GAMEPAD.win 1-Command Drop-In Game Cartridge Importer (Option C)
 *
 * Copies any compiled HTML5 game folder or single HTML file into apps/web/public/games/<slug>/,
 * rewrites relative JuiceKit refs to /kit/, injects /kit/gamepad-cartridge-bridge.js, generates
 * an outline-free Luminous 3D SVG icon if missing, writes gamepad.manifest.json, and regenerates
 * packages/game-engine/src/cartridge-catalog.generated.ts automatically.
 *
 * Zero manual edits to vite.config.ts, routes.ts, game-catalog.ts, feed-catalog.ts, or game-icons.ts.
 *
 * Usage:
 *   node scripts/add-game.mjs --from="E:\Alamia\Alamia-JuiceKit-Pro\packages\templates\demos\frost-bros" \
 *     --slug=frost-bros --name="Frost Bros" --category=arcade --subgenre="KAPLAY Ice Platformer" \
 *     --meta="10 Floors" --gradient="#38BDF8,#1D4ED8" --engine="KAPLAY.js + JuiceKit" \
 *     --desc="Blast frosty foes into rolling snowballs across 10 icy floors." --glyph="FB"
 *   node scripts/add-game.mjs --sync-catalog
 */

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, extname, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const REPO_ROOT = resolve(__dirname, '..');
const GAMES_ROOT = resolve(REPO_ROOT, 'apps/web/public/games');
const CATALOG_OUT = resolve(REPO_ROOT, 'packages/game-engine/src/cartridge-catalog.generated.ts');

const SKIP_NAMES = new Set(['node_modules', '.git', '.DS_Store', 'Thumbs.db']);
const KIDS_BLOCKED_SLUGS = new Set([
  'piano',
  'bubbles',
  'kids',
  'kids-zone',
  'learn',
  'piano-safari',
  'melody-bubbles',
]);

const KIT_REWRITE_FILES = [
  'tokens.css',
  'juicekit-ui.css',
  'juicekit.min.js',
  'juicekit.esm.min.js',
  'juicekit-ui.min.js',
];

function parseArgs(argv) {
  const args = {
    from: '',
    slug: '',
    name: '',
    category: 'arcade',
    subgenre: 'Arcade Showcase',
    meta: 'Instant Play',
    desc: '',
    orientation: 'adaptive',
    gradient: '#0EA5E9,#6366F1',
    engine: 'HTML5 + JuiceKit',
    glyph: '',
    creatorHandle: '@gamepad',
    creatorName: 'GAMEPAD Studio',
    howTo: [],
    tags: [],
    syncCatalog: false,
    captureClip: false,
    upload: 'none',
  };
  for (const raw of argv) {
    if (raw === '--sync-catalog') args.syncCatalog = true;
    else if (raw === '--capture-clip') args.captureClip = true;
    else if (raw.startsWith('--from=')) args.from = raw.slice(7);
    else if (raw.startsWith('--slug=')) args.slug = raw.slice(7).trim().toLowerCase();
    else if (raw.startsWith('--name=')) args.name = raw.slice(7).trim();
    else if (raw.startsWith('--category=')) args.category = raw.slice(11).trim().toLowerCase();
    else if (raw.startsWith('--subgenre=')) args.subgenre = raw.slice(11).trim();
    else if (raw.startsWith('--meta=')) args.meta = raw.slice(7).trim();
    else if (raw.startsWith('--desc=')) args.desc = raw.slice(7).trim();
    else if (raw.startsWith('--orientation=')) args.orientation = raw.slice(14).trim().toLowerCase();
    else if (raw.startsWith('--gradient=')) args.gradient = raw.slice(11).trim();
    else if (raw.startsWith('--engine=')) args.engine = raw.slice(9).trim();
    else if (raw.startsWith('--glyph=')) args.glyph = raw.slice(8).trim();
    else if (raw.startsWith('--creator=')) args.creatorHandle = raw.slice(10).trim();
    else if (raw.startsWith('--creator-name=')) args.creatorName = raw.slice(15).trim();
    else if (raw.startsWith('--how=')) {
      args.howTo = raw.slice(6).split('|').map((s) => s.trim()).filter(Boolean);
    } else if (raw.startsWith('--tags=')) {
      args.tags = raw.slice(7).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    } else if (raw.startsWith('--upload=')) args.upload = raw.slice(9).trim().toLowerCase();
  }
  return args;
}

function slugify(raw) {
  return raw
    .toLowerCase()
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function titleCase(slug) {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ');
}

function initialsOf(name) {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function copyDirRecursive(src, dst) {
  mkdirSync(dst, { recursive: true });
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    if (SKIP_NAMES.has(entry.name)) continue;
    if (entry.name.endsWith('.map')) continue;
    const srcPath = join(src, entry.name);
    const dstPath = join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, dstPath);
    } else {
      copyFileSync(srcPath, dstPath);
    }
  }
}

function escapeXml(str) {
  return String(str).replace(/[&<>'"]/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&apos;',
    '"': '&quot;',
  }[ch] || ch));
}

function generateIconSvg(name, g1, g2, glyph) {
  const label = escapeXml((glyph || initialsOf(name)).slice(0, 3));
  const id = slugify(name) || 'game';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192" fill="none">
  <defs>
    <linearGradient id="bg-${id}" x1="16" y1="16" x2="176" y2="176" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${g1}"/>
      <stop offset="100%" stop-color="${g2}"/>
    </linearGradient>
    <radialGradient id="shine-${id}" cx="35%" cy="22%" r="70%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.5"/>
      <stop offset="65%" stop-color="#FFFFFF" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#070B1E" stop-opacity="0.22"/>
    </radialGradient>
    <filter id="glow-${id}" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#070B1E" flood-opacity="0.45"/>
    </filter>
  </defs>
  <rect x="14" y="14" width="164" height="164" rx="40" fill="url(#bg-${id})" filter="url(#glow-${id})"/>
  <rect x="14" y="14" width="164" height="164" rx="40" fill="url(#shine-${id})"/>
  <ellipse cx="96" cy="48" rx="54" ry="20" fill="#FFFFFF" opacity="0.22"/>
  <circle cx="96" cy="96" r="50" fill="#070B1E" opacity="0.22"/>
  <text x="96" y="114" text-anchor="middle" fill="#F8FAFF" font-family="Plus Jakarta Sans, Segoe UI, sans-serif" font-size="52" font-weight="800" letter-spacing="-1">${label}</text>
</svg>
`;
}

function patchCartridgeHtml(html, slug) {
  let out = html;
  for (const file of KIT_REWRITE_FILES) {
    const escaped = file.replace(/\./g, '\\.');
    const re = new RegExp(`(?:\\.\\./)+${escaped}`, 'g');
    out = out.replace(re, `/kit/${file}`);
  }
  // Ensure the universal zero-config feed bridge is loaded
  if (!out.includes('gamepad-cartridge-bridge.js')) {
    const tag = `  <script src="/kit/gamepad-cartridge-bridge.js" data-game-id="${slug}"></script>\n`;
    if (out.includes('</head>')) {
      out = out.replace('</head>', `${tag}</head>`);
    } else {
      out += `\n${tag}`;
    }
  }
  return out;
}

function syncCatalogFromDisk() {
  mkdirSync(GAMES_ROOT, { recursive: true });
  const entries = [];
  const feedIds = [];

  const dirs = readdirSync(GAMES_ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  for (const dirName of dirs) {
    const manifestPath = join(GAMES_ROOT, dirName, 'gamepad.manifest.json');
    if (!existsSync(manifestPath)) continue;
    const raw = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const id = String(raw.id || dirName).trim().toLowerCase();
    if (!id || KIDS_BLOCKED_SLUGS.has(id) || raw.category === 'kids') continue;

    const category = ['arcade', 'puzzles', 'board', 'cards'].includes(raw.category)
      ? raw.category
      : 'arcade';
    const orientationPolicy = ['portrait', 'landscape', 'adaptive'].includes(raw.orientationPolicy)
      ? raw.orientationPolicy
      : 'adaptive';
    const iconKey =
      typeof raw.iconPath === 'string' && raw.iconPath.startsWith('/')
        ? raw.iconPath
        : `/games/${id}/icon.svg`;

    entries.push({
      id,
      name: String(raw.name || titleCase(id)),
      category,
      subgenre: String(raw.subgenre || 'Showcase'),
      metaLabel: String(raw.metaLabel || 'Instant Play'),
      shortDescription: String(raw.shortDescription || `Play ${raw.name || titleCase(id)} instantly on GAMEPAD.win.`),
      howToPlay: Array.isArray(raw.howToPlay) && raw.howToPlay.length > 0
        ? raw.howToPlay.map(String)
        : ['Tap Play to launch immediately.', 'Use touch or keyboard controls to score high.'],
      route: `/games/${id}/`,
      canonicalUrl: `https://play.gamepad.win/games/${id}/`,
      gradient: Array.isArray(raw.gradient) && raw.gradient.length === 2
        ? [String(raw.gradient[0]), String(raw.gradient[1])]
        : ['#0EA5E9', '#6366F1'],
      iconKey,
      showInHomeAll: true,
      leaderboardGroup: category === 'puzzles' ? 'puzzle' : 'arcade',
      orientationPolicy,
    });

    if (raw.featuredInFeed !== false) {
      feedIds.push(id);
    }
  }

  const ts = `/**
 * AUTO-GENERATED by scripts/add-game.mjs — DO NOT EDIT MANUALLY.
 * Re-run \`node scripts/add-game.mjs --sync-catalog\` after adding or updating cartridges.
 */

import type { GameCatalogEntry } from './game-catalog';

export const CARTRIDGE_GAME_CATALOG: readonly GameCatalogEntry[] = ${JSON.stringify(entries, null, 2)};

export const CARTRIDGE_FEED_LAUNCH_IDS: readonly string[] = ${JSON.stringify(feedIds, null, 2)};
`;
  writeFileSync(CATALOG_OUT, ts, 'utf8');
  console.log(`[add-game] Synced ${entries.length} cartridge(s) -> packages/game-engine/src/cartridge-catalog.generated.ts`);
}

function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.syncCatalog && !args.from) {
    syncCatalogFromDisk();
    return;
  }

  if (!args.from) {
    console.error('Usage: node scripts/add-game.mjs --from=<dir-or-html> [--slug=...] [--name=...] OR --sync-catalog');
    process.exit(1);
  }

  const srcPath = resolve(args.from);
  if (!existsSync(srcPath)) {
    console.error(`[add-game] Source not found: ${srcPath}`);
    process.exit(1);
  }

  const slug = slugify(args.slug || basename(srcPath));
  if (!slug || slug.length < 2) {
    console.error(`[add-game] Invalid slug derived from: ${args.slug || srcPath}`);
    process.exit(1);
  }
  if (KIDS_BLOCKED_SLUGS.has(slug) || args.category === 'kids') {
    console.error('[add-game] Kids-isolated games cannot be imported via the adult feed cartridge CLI.');
    process.exit(1);
  }

  const destDir = join(GAMES_ROOT, slug);
  if (existsSync(destDir)) {
    rmSync(destDir, { recursive: true, force: true });
  }
  mkdirSync(destDir, { recursive: true });

  const stat = statSync(srcPath);
  if (stat.isDirectory()) {
    copyDirRecursive(srcPath, destDir);
  } else if (extname(srcPath).toLowerCase() === '.html') {
    copyFileSync(srcPath, join(destDir, 'index.html'));
  } else {
    console.error('[add-game] --from must be a directory or an .html file.');
    process.exit(1);
  }

  const indexPath = join(destDir, 'index.html');
  if (!existsSync(indexPath)) {
    console.error(`[add-game] Imported bundle is missing index.html: ${indexPath}`);
    process.exit(1);
  }
  const patchedHtml = patchCartridgeHtml(readFileSync(indexPath, 'utf8'), slug);
  writeFileSync(indexPath, patchedHtml, 'utf8');

  const gradientParts = args.gradient.split(',').map((s) => s.trim()).filter(Boolean);
  const gradient = [gradientParts[0] || '#0EA5E9', gradientParts[1] || '#6366F1'];
  const name = args.name || titleCase(slug);
  const iconSvgPath = join(destDir, 'icon.svg');
  if (!existsSync(iconSvgPath) && !existsSync(join(destDir, 'icon.png'))) {
    writeFileSync(iconSvgPath, generateIconSvg(name, gradient[0], gradient[1], args.glyph), 'utf8');
  }

  const category = ['arcade', 'puzzles', 'board', 'cards'].includes(args.category)
    ? args.category
    : 'arcade';
  const orientationPolicy = ['portrait', 'landscape', 'adaptive'].includes(args.orientation)
    ? args.orientation
    : 'adaptive';

  const manifest = {
    manifestVersion: '1.0',
    id: slug,
    name,
    category,
    subgenre: args.subgenre,
    metaLabel: args.meta,
    shortDescription: args.desc || `Play ${name} instantly inside the GAMEPAD.win feed.`,
    howToPlay: args.howTo.length > 0
      ? args.howTo
      : ['Tap Play to launch immediately.', 'Use touch or keyboard controls to chase a high score.'],
    gradient,
    orientationPolicy,
    engine: args.engine,
    creatorHandle: args.creatorHandle,
    creatorName: args.creatorName,
    iconPath: `/games/${slug}/icon.svg`,
    version: 1,
    featuredInFeed: true,
    tags: args.tags.length > 0 ? args.tags : [category, 'showcase', 'juicekit'],
  };
  writeFileSync(join(destDir, 'gamepad.manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  syncCatalogFromDisk();
  console.log(`[add-game] ✓ Imported cartridge '${name}' -> /games/${slug}/`);

  if (args.captureClip) {
    const clipArgs = [
      join(REPO_ROOT, 'scripts/capture-feed-clips.mjs'),
      `--games=${slug}`,
      '--duration=5.5',
      `--upload=${args.upload}`,
    ];
    const res = spawnSync(process.execPath, clipArgs, { cwd: REPO_ROOT, stdio: 'inherit' });
    if (res.status !== 0) {
      console.error(`[add-game] Clip capture exited with code ${res.status}`);
      process.exit(res.status || 1);
    }
  }
}

main();
