#!/usr/bin/env node
/**
 * GAMEPAD.win 1-Command Zero-Deploy Cartridge Publisher (Option B)
 *
 * Publishes any compiled HTML5 game folder (or single HTML file) OR registers a child game
 * inside a multi-game pack directly into:
 *   - Cloudflare R2 bucket `gamepad-cartridges` under `cartridges/<slug>/v<version>/*`
 *   - Cloudflare D1 table `game_cartridges` (status = 'published', active_version = <version>)
 *
 * Zero Worker/PWA redeploys required — games appear instantly at `/games/<slug>/` and `/api/feed`.
 *
 * Usage:
 *   node scripts/publish-cartridge.mjs --from="E:\path\to\dist" --slug=arcade-pack --version=1 --featured=false --local
 *   node scripts/publish-cartridge.mjs --manifest-only --slug=blink-katana --name="Blink Katana" \
 *     --route="/games/arcade-pack/?game=blink-katana&feedGameId=blink-katana" --glyph="BK" --local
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
import { basename, extname, join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import os from 'node:os';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const REPO_ROOT = resolve(__dirname, '..');

const SKIP_NAMES = new Set(['node_modules', '.git', '.DS_Store', 'Thumbs.db']);
const KIT_FILES = [
  'tokens.css',
  'juicekit-ui.css',
  'juicekit.min.js',
  'juicekit.esm.min.js',
  'juicekit-ui.min.js',
];
const KIDS_BLOCKED = new Set(['piano', 'bubbles', 'kids', 'kids-zone', 'learn']);

function parseArgs(argv) {
  const args = {
    from: '',
    slug: '',
    version: 1,
    mode: 'wrangler',
    apiUrl: 'https://api.gamepad.win',
    local: false,
    captureClip: false,
    manifestOnly: false,
    featured: true,
    route: '',
    iconPath: '',
    glyph: '',
    name: '',
    category: 'arcade',
    subgenre: 'Showcase',
    meta: 'Instant Play',
    desc: '',
    orientation: 'adaptive',
    gradient: '#0EA5E9,#6366F1',
    engine: 'HTML5 + JuiceKit',
    profile: '',
    tags: [],
  };
  for (const raw of argv) {
    if (raw === '--local') args.local = true;
    else if (raw === '--capture-clip') args.captureClip = true;
    else if (raw === '--manifest-only') args.manifestOnly = true;
    else if (raw.startsWith('--featured=')) args.featured = raw.slice(11).toLowerCase() !== 'false';
    else if (raw.startsWith('--from=')) args.from = raw.slice(7);
    else if (raw.startsWith('--slug=')) args.slug = raw.slice(7).trim().toLowerCase();
    else if (raw.startsWith('--route=')) args.route = raw.slice(8).trim();
    else if (raw.startsWith('--icon-path=')) args.iconPath = raw.slice(12).trim();
    else if (raw.startsWith('--glyph=')) args.glyph = raw.slice(8).trim();
    else if (raw.startsWith('--version=')) {
      const v = Number.parseInt(raw.slice(10), 10);
      if (Number.isFinite(v) && v >= 1) args.version = v;
    } else if (raw.startsWith('--mode=')) args.mode = raw.slice(7).trim().toLowerCase();
    else if (raw.startsWith('--api-url=')) args.apiUrl = raw.slice(10).replace(/\/+$/, '');
    else if (raw.startsWith('--name=')) args.name = raw.slice(7).trim();
    else if (raw.startsWith('--category=')) args.category = raw.slice(11).trim().toLowerCase();
    else if (raw.startsWith('--subgenre=')) args.subgenre = raw.slice(11).trim();
    else if (raw.startsWith('--meta=')) args.meta = raw.slice(7).trim();
    else if (raw.startsWith('--desc=')) args.desc = raw.slice(7).trim();
    else if (raw.startsWith('--orientation=')) args.orientation = raw.slice(14).trim().toLowerCase();
    else if (raw.startsWith('--gradient=')) args.gradient = raw.slice(11).trim();
    else if (raw.startsWith('--engine=')) args.engine = raw.slice(9).trim();
    else if (raw.startsWith('--profile=')) args.profile = raw.slice(10).trim().toLowerCase();
    else if (raw.startsWith('--tags=')) {
      args.tags = raw.slice(7).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    }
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

function escapeXml(str) {
  return String(str).replace(/[&<>'"]/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&apos;',
    '"': '&quot;',
  }[ch] || ch));
}

function initialsOf(name) {
  const words = String(name).split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return String(name).slice(0, 2).toUpperCase();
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

function guessContentType(relPath) {
  const ext = relPath.split('.').pop()?.toLowerCase() || '';
  return (
    {
      html: 'text/html; charset=utf-8',
      js: 'application/javascript; charset=utf-8',
      mjs: 'application/javascript; charset=utf-8',
      css: 'text/css; charset=utf-8',
      json: 'application/json; charset=utf-8',
      svg: 'image/svg+xml',
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
      gif: 'image/gif',
      ico: 'image/x-icon',
      mp3: 'audio/mpeg',
      ogg: 'audio/ogg',
      wav: 'audio/wav',
      webm: 'video/webm',
      mp4: 'video/mp4',
      woff2: 'font/woff2',
      woff: 'font/woff',
      wasm: 'application/wasm',
      txt: 'text/plain; charset=utf-8',
    }[ext] || 'application/octet-stream'
  );
}

function copyDir(src, dst) {
  mkdirSync(dst, { recursive: true });
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    if (SKIP_NAMES.has(entry.name) || entry.name.endsWith('.map')) continue;
    const sp = join(src, entry.name);
    const dp = join(dst, entry.name);
    if (entry.isDirectory()) copyDir(sp, dp);
    else copyFileSync(sp, dp);
  }
}

function walkFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(p));
    else out.push(p);
  }
  return out;
}

function patchHtml(html, slug) {
  let out = html;
  for (const f of KIT_FILES) {
    out = out.replace(new RegExp(`(?:\\.\\./)+${f.replace(/\./g, '\\.')}`, 'g'), `/kit/${f}`);
  }
  if (!out.includes('gamepad-cartridge-bridge.js')) {
    const tag = `  <script src="/kit/gamepad-cartridge-bridge.js" data-game-id="${slug}"></script>\n`;
    out = out.includes('</head>') ? out.replace('</head>', `${tag}</head>`) : `${out}\n${tag}`;
  }
  return out;
}

function sqlQuote(str) {
  return `'${String(str ?? '').replace(/'/g, "''")}'`;
}

function runWrangler(cmdArgs) {
  const isWin = process.platform === 'win32';
  const joined = `pnpm.cmd --filter @crickiq/api exec wrangler ${cmdArgs}`;
  const res = isWin
    ? spawnSync(joined, { cwd: REPO_ROOT, stdio: 'pipe', encoding: 'utf8', shell: true })
    : spawnSync('pnpm', ['--filter', '@crickiq/api', 'exec', 'wrangler', ...cmdArgs.split(' ')], {
        cwd: REPO_ROOT,
        stdio: 'pipe',
        encoding: 'utf8',
      });
  if (res.status !== 0) {
    throw new Error(`wrangler failed (${res.status}): ${(res.stderr || res.stdout || '').trim()}`);
  }
  return res.stdout || '';
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.manifestOnly && !args.from) {
    console.error('Usage: node scripts/publish-cartridge.mjs --from=<dir-or-html> [--slug=...] OR --manifest-only --slug=... --route=...');
    process.exit(1);
  }

  const slug = slugify(args.slug || (args.from ? basename(resolve(args.from)) : ''));
  if (!slug || KIDS_BLOCKED.has(slug) || args.category === 'kids') {
    console.error(`[publish-cartridge] Invalid or Kids-blocked slug: ${slug}`);
    process.exit(1);
  }

  const stageDir = join(os.tmpdir(), `gp-cartridge-${slug}-v${args.version}-${Date.now()}`);
  mkdirSync(stageDir, { recursive: true });

  try {
    const [g1, g2] = args.gradient.split(',').map((s) => s.trim());
    const name = args.name || slug;
    const hostMatch = args.route ? /^\/games\/([a-z0-9_-]+)\//i.exec(args.route) : null;
    const iconHostSlug = hostMatch ? hostMatch[1].toLowerCase() : slug;
    const defaultIconPath = hostMatch ? `/games/${iconHostSlug}/icons/${slug}.svg` : `/games/${slug}/icon.svg`;

    let manifest = {
      manifestVersion: '1.0',
      id: slug,
      name,
      category: args.category,
      subgenre: args.subgenre,
      metaLabel: args.meta,
      shortDescription: args.desc || `Play ${name} instantly on GAMEPAD.win.`,
      howToPlay: ['Tap Play to launch immediately.'],
      gradient: [g1 || '#0EA5E9', g2 || '#6366F1'],
      orientationPolicy: args.orientation,
      engine: args.engine,
      route: args.route || undefined,
      creatorHandle: '@gamepad',
      creatorName: 'GAMEPAD Studio',
      iconPath: args.iconPath || defaultIconPath,
      version: args.version,
      featuredInFeed: args.featured,
      tags: args.tags.length > 0 ? args.tags : [args.category, 'cartridge', 'juicekit'],
    };

    const targets = args.local ? ['remote', 'local'] : ['remote'];
    let fileCount = 1;
    let totalBytes = 0;

    if (args.manifestOnly) {
      // Upload auto-generated icon SVG into host pack R2 path
      const iconSvg = generateIconSvg(name, manifest.gradient[0], manifest.gradient[1], args.glyph);
      const iconFile = join(stageDir, `${slug}.svg`);
      writeFileSync(iconFile, iconSvg, 'utf8');
      totalBytes = statSync(iconFile).size;
      const r2IconRel = hostMatch ? `icons/${slug}.svg` : 'icon.svg';
      const iconKey = `gamepad-cartridges/cartridges/${iconHostSlug}/v${args.version}/${r2IconRel}`;
      for (const t of targets) {
        const flag = t === 'local' ? ' --local' : '';
        runWrangler(
          `r2 object put "${iconKey}" --file "${iconFile}" --content-type "image/svg+xml" --cache-control "public, max-age=31536000, immutable"${flag}`
        );
      }
      console.log(`[publish-cartridge] Registered pack child '${name}' -> ${manifest.route || `/games/${slug}/`} (icon: ${manifest.iconPath})`);
    } else {
      const srcPath = resolve(args.from);
      if (!existsSync(srcPath)) throw new Error(`Source not found: ${srcPath}`);
      if (statSync(srcPath).isDirectory()) copyDir(srcPath, stageDir);
      else if (extname(srcPath).toLowerCase() === '.html') copyFileSync(srcPath, join(stageDir, 'index.html'));
      else throw new Error('--from must be a directory or .html file');

      const indexPath = join(stageDir, 'index.html');
      if (!existsSync(indexPath)) throw new Error('Cartridge is missing index.html');
      writeFileSync(indexPath, patchHtml(readFileSync(indexPath, 'utf8'), slug), 'utf8');

      const manifestPath = join(stageDir, 'gamepad.manifest.json');
      if (existsSync(manifestPath)) {
        manifest = { ...manifest, ...JSON.parse(readFileSync(manifestPath, 'utf8')) };
        if (argvHasFeaturedFlag()) manifest.featuredInFeed = args.featured;
        if (args.route) manifest.route = args.route;
      } else {
        writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
      }
      manifest.id = slug;
      manifest.version = args.version;

      // Auto-generate icon.svg when importing a standalone cartridge without one
      if (!args.iconPath && !existsSync(join(stageDir, 'icon.svg'))) {
        const mgIcon = Array.isArray(manifest.gradient) ? manifest.gradient : ['#0EA5E9', '#6366F1'];
        writeFileSync(
          join(stageDir, 'icon.svg'),
          generateIconSvg(manifest.name || name, mgIcon[0] || '#0EA5E9', mgIcon[1] || '#6366F1', args.glyph),
          'utf8'
        );
      }

      const files = walkFiles(stageDir);
      fileCount = files.length;
      totalBytes = files.reduce((sum, f) => sum + statSync(f).size, 0);
      console.log(`[publish-cartridge] Publishing ${slug} v${args.version} (${files.length} files, ${(totalBytes / 1024).toFixed(1)} KB) via ${args.mode}...`);

      if (args.mode === 'api') {
        const adminKey = process.env.ADMIN_KEY || '';
        if (!adminKey) throw new Error('ADMIN_KEY env var required for --mode=api');
        for (const file of files) {
          const rel = relative(stageDir, file).replace(/\\/g, '/');
          const res = await fetch(`${args.apiUrl}/api/cartridges/${encodeURIComponent(slug)}/v/${args.version}/${rel}`, {
            method: 'PUT',
            headers: { 'Content-Type': guessContentType(rel), 'X-Admin-Key': adminKey },
            body: readFileSync(file),
          });
          if (!res.ok) throw new Error(`Upload failed for ${rel} (${res.status}): ${await res.text()}`);
        }
        const pubRes = await fetch(`${args.apiUrl}/api/cartridges/${encodeURIComponent(slug)}/publish`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Key': adminKey },
          body: JSON.stringify({ version: args.version, manifest, fileCount, totalBytes }),
        });
        if (!pubRes.ok) throw new Error(`Publish failed (${pubRes.status}): ${await pubRes.text()}`);
        console.log(`[publish-cartridge] ✓ Published via API: ${await pubRes.text()}`);
        return;
      }

      for (const file of files) {
        const rel = relative(stageDir, file).replace(/\\/g, '/');
        const ct = guessContentType(rel);
        const cc = rel.toLowerCase().endsWith('.html')
          ? 'public, max-age=60'
          : 'public, max-age=31536000, immutable';
        const key = `gamepad-cartridges/cartridges/${slug}/v${args.version}/${rel}`;
        for (const t of targets) {
          const flag = t === 'local' ? ' --local' : '';
          runWrangler(`r2 object put "${key}" --file "${file}" --content-type "${ct}" --cache-control "${cc}"${flag}`);
        }
        console.log(`  ↑ ${rel} (${(statSync(file).size / 1024).toFixed(1)} KB)`);
      }
    }

    // D1 upsert via temp SQL file
    const mg = Array.isArray(manifest.gradient) ? manifest.gradient : ['#0EA5E9', '#6366F1'];
    const nowIso = new Date().toISOString();
    const sqlFile = join(stageDir, '_upsert.sql');
    const sql = `INSERT INTO game_cartridges (
  id, active_version, status, name, category, subgenre, meta_label, short_description,
  orientation_policy, gradient_start, gradient_end, icon_path, creator_handle, creator_name,
  engine, manifest_json, file_count, total_bytes, updated_at
) VALUES (
  ${sqlQuote(slug)}, ${args.version}, 'published', ${sqlQuote(manifest.name || slug)},
  ${sqlQuote(manifest.category || 'arcade')}, ${sqlQuote(manifest.subgenre || 'Showcase')},
  ${sqlQuote(manifest.metaLabel || 'Instant Play')}, ${sqlQuote(manifest.shortDescription || '')},
  ${sqlQuote(manifest.orientationPolicy || 'adaptive')}, ${sqlQuote(mg[0] || '#0EA5E9')}, ${sqlQuote(mg[1] || '#6366F1')},
  ${sqlQuote(manifest.iconPath || defaultIconPath)}, ${sqlQuote(manifest.creatorHandle || '@gamepad')},
  ${sqlQuote(manifest.creatorName || 'GAMEPAD Studio')}, ${sqlQuote(manifest.engine || '')},
  ${sqlQuote(JSON.stringify(manifest))}, ${fileCount}, ${totalBytes}, ${sqlQuote(nowIso)}
)
ON CONFLICT(id) DO UPDATE SET
  active_version = excluded.active_version,
  status = 'published',
  name = excluded.name,
  category = excluded.category,
  subgenre = excluded.subgenre,
  meta_label = excluded.meta_label,
  short_description = excluded.short_description,
  orientation_policy = excluded.orientation_policy,
  gradient_start = excluded.gradient_start,
  gradient_end = excluded.gradient_end,
  icon_path = excluded.icon_path,
  creator_handle = excluded.creator_handle,
  creator_name = excluded.creator_name,
  engine = excluded.engine,
  manifest_json = excluded.manifest_json,
  file_count = excluded.file_count,
  total_bytes = excluded.total_bytes,
  updated_at = excluded.updated_at;
`;
    writeFileSync(sqlFile, sql, 'utf8');
    for (const t of targets) {
      const flag = t === 'local' ? '--local' : '--remote';
      runWrangler(`d1 execute crickiq-db ${flag} --file "${sqlFile}"`);
    }
    console.log(`[publish-cartridge] ✓ Live zero-deploy URL: https://play.gamepad.win${manifest.route || `/games/${slug}/`} (v${args.version})`);

    if (args.captureClip) {
      const clipArgs = [
        join(REPO_ROOT, 'scripts/capture-feed-clips.mjs'),
        `--games=${slug}`,
        '--duration=5.5',
        '--upload=r2',
        '--viewport',
        '--url=https://play.gamepad.win',
        `--api-url=${args.apiUrl}`,
      ];
      if (args.local) clipArgs.push('--local');
      if (args.profile) clipArgs.push(`--profile=${args.profile}`);
      const res = spawnSync(process.execPath, clipArgs, { cwd: REPO_ROOT, stdio: 'inherit' });
      if (res.status !== 0) throw new Error(`Clip capture failed (${res.status})`);
    }
  } finally {
    rmSync(stageDir, { recursive: true, force: true });
  }
}

function argvHasFeaturedFlag() {
  return process.argv.slice(2).some((a) => a.startsWith('--featured='));
}

main().catch((err) => {
  console.error('[publish-cartridge] Error:', err.message);
  process.exit(1);
});
