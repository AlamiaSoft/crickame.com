#!/usr/bin/env node
/**
 * Reusable Android target staging script for @alamiasoft/juicekit-android.
 *
 * Modes:
 *   node scripts/stage-android-target.mjs --mode main-app
 *   node scripts/stage-android-target.mjs --mode game --game neon-drift [--out tmp-android-stage/neon-drift] [--base-url https://play.gamepad.win]
 *
 * For remote R2 cartridges (e.g., neon-drift, sling-knight, blink-katana), downloads
 * index.html + all referenced relative assets, copies local JuiceKit runtime assets
 * from apps/web/public/kit/ into <out>/kit/, and rewrites /kit/ and ../../ kit paths
 * to ./kit/ so the resulting directory is 100% self-contained and offline-ready.
 */

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const KIT_FILES = [
  'tokens.css',
  'juicekit-ui.css',
  'juicekit.min.js',
  'juicekit-ui.min.js',
  'gamepad-cartridge-bridge.js',
];

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg || !arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    if (eq >= 0) {
      out[arg.slice(2, eq)] = arg.slice(eq + 1);
    } else {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        out[key] = next;
        i += 1;
      } else {
        out[key] = 'true';
      }
    }
  }
  return out;
}

function getDirStats(dir) {
  let fileCount = 0;
  let bytes = 0;
  const walk = (d) => {
    for (const entry of readdirSync(d)) {
      const full = join(d, entry);
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else {
        fileCount += 1;
        bytes += st.size;
      }
    }
  };
  walk(dir);
  return { fileCount, bytes };
}

function extractRelativeRefs(content, isCss = false) {
  const refs = new Set();
  const patterns = isCss
    ? [/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi]
    : [
        /(?:src|href)\s*=\s*["']([^"']+)["']/gi,
        /["'](\.\/assets\/[^"']+)["']/gi,
        /["'](\.\/sprites\/[^"']+)["']/gi,
      ];

  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      const raw = (match[1] || '').trim();
      if (!raw) continue;
      if (
        raw.startsWith('#') ||
        raw.startsWith('data:') ||
        raw.startsWith('blob:') ||
        raw.startsWith('http://') ||
        raw.startsWith('https://') ||
        raw.startsWith('//') ||
        raw.startsWith('/kit/') ||
        raw.startsWith('../../') ||
        raw.startsWith('/')
      ) {
        continue;
      }
      const clean = raw.split('#')[0].split('?')[0].replace(/^\.\//, '');
      if (!clean || clean.includes('..') || clean === 'index.html') continue;
      refs.add(normalize(clean).replace(/\\/g, '/'));
    }
  }
  return [...refs];
}

function copyKitFiles(targetDir) {
  const srcKitDir = join(REPO_ROOT, 'apps', 'web', 'public', 'kit');
  const dstKitDir = join(targetDir, 'kit');
  mkdirSync(dstKitDir, { recursive: true });
  for (const file of KIT_FILES) {
    const src = join(srcKitDir, file);
    if (existsSync(src)) {
      writeFileSync(join(dstKitDir, file), readFileSync(src));
    }
  }
}

function rewriteKitPaths(html) {
  return html
    .replace(/(["'])\/kit\//g, '$1./kit/')
    .replace(/(["'])\.\.\/\.\.\/(tokens\.css|juicekit-ui\.css|juicekit\.min\.js|juicekit-ui\.min\.js)/g, '$1./kit/$2');
}

async function fetchBinary(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

function stripExternalHeadTags(html) {
  return html
    .replace(/<script\b[^>]*src=["']https?:\/\/[^"']+["'][^>]*>\s*<\/script>\s*/gi, '')
    .replace(/<link\b[^>]*href=["']https?:\/\/[^"']+["'][^>]*\/?>\s*/gi, '')
    .replace(/<script\b[^>]*src=["']\/?(?:registerSW\.js|pwa-install-prompt\.js)["'][^>]*>\s*<\/script>\s*/gi, '');
}

function stripPwaFromAllHtml(dir) {
  let cleaned = 0;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      cleaned += stripPwaFromAllHtml(full);
    } else if (entry.toLowerCase().endsWith('.html')) {
      const orig = readFileSync(full, 'utf8');
      const next = orig.replace(
        /<script\b[^>]*src=["']\/?(?:registerSW\.js|pwa-install-prompt\.js)["'][^>]*>\s*<\/script>\s*/gi,
        ''
      );
      if (next !== orig) {
        writeFileSync(full, next, 'utf8');
        cleaned += 1;
      }
    }
  }
  return cleaned;
}

async function stageMainApp(outDir) {
  const webDir = join(REPO_ROOT, 'apps', 'web', 'dist');
  const indexHtml = join(webDir, 'index.html');
  const iconPath = join(REPO_ROOT, 'apps', 'web', 'public', 'assets', 'gamepad-icon-512.png');
  if (!existsSync(indexHtml)) {
    throw new Error(`Missing built main app at ${indexHtml}. Run "pnpm --filter @crickiq/web build" first.`);
  }
  const stageDir = resolve(outDir || join(REPO_ROOT, 'tmp-android-stage', 'main-app'));
  rmSync(stageDir, { recursive: true, force: true });
  mkdirSync(stageDir, { recursive: true });
  cpSync(webDir, stageDir, { recursive: true });

  // Strip Workbox SW + PWA install prompt files & script tags across ALL HTML pages
  // so Capacitor WebView never triggers SPA fallback loops or /registerSW.js 404s.
  for (const pwaFile of ['sw.js', 'registerSW.js', 'pwa-install-prompt.js']) {
    const p = join(stageDir, pwaFile);
    if (existsSync(p)) rmSync(p, { force: true });
  }
  const strippedHtmlCount = stripPwaFromAllHtml(stageDir);

  const stagedIndex = join(stageDir, 'index.html');
  const cleanedHtml = stripExternalHeadTags(readFileSync(stagedIndex, 'utf8'));
  const remainingExternal =
    cleanedHtml.match(/<(?:script|link)\b[^>]*(?:src|href)=["']https?:\/\/[^"']+["']/gi) ?? [];
  if (remainingExternal.length > 0) {
    throw new Error(`External tag(s) still remain in ${stagedIndex}: ${remainingExternal.join(' | ')}`);
  }
  writeFileSync(stagedIndex, cleanedHtml, 'utf8');

  const stats = getDirStats(stageDir);
  console.log(
    JSON.stringify({
      mode: 'main-app',
      stageDir,
      iconPath: existsSync(iconPath) ? iconPath : null,
      strippedHtmlCount,
      ...stats,
    })
  );
}

async function stageGame(gameSlug, outDir, baseUrl) {
  if (!gameSlug || !/^[a-z0-9-]+$/i.test(gameSlug)) {
    throw new Error(`Invalid --game slug: "${gameSlug}"`);
  }
  const slug = gameSlug.toLowerCase();
  const stageDir = resolve(outDir || join(REPO_ROOT, 'tmp-android-stage', slug));
  rmSync(stageDir, { recursive: true, force: true });
  mkdirSync(stageDir, { recursive: true });

  const localGameDir = join(REPO_ROOT, 'apps', 'web', 'public', 'games', slug);
  let source = 'local';

  if (existsSync(join(localGameDir, 'index.html'))) {
    cpSync(localGameDir, stageDir, { recursive: true });
  } else {
    source = 'remote';
    const rootUrl = `${baseUrl.replace(/\/+$/, '')}/games/${slug}`;
    const indexBuf = await fetchBinary(`${rootUrl}/index.html`);
    const rawHtml = indexBuf.toString('utf8');
    writeFileSync(join(stageDir, 'index.html'), rawHtml, 'utf8');

    const downloaded = new Set(['index.html']);
    const queue = extractRelativeRefs(rawHtml, false);

    while (queue.length > 0) {
      const rel = queue.shift();
      if (!rel || downloaded.has(rel)) continue;
      downloaded.add(rel);
      const assetUrl = `${rootUrl}/${rel}`;
      const buf = await fetchBinary(assetUrl);
      const dest = join(stageDir, rel);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, buf);

      if (rel.endsWith('.css')) {
        const cssText = buf.toString('utf8');
        const nested = extractRelativeRefs(cssText, true);
        const cssDir = dirname(rel).replace(/\\/g, '/');
        for (const sub of nested) {
          const joined =
            cssDir && cssDir !== '.' ? normalize(`${cssDir}/${sub}`).replace(/\\/g, '/') : sub;
          if (!joined.includes('..') && !downloaded.has(joined)) {
            queue.push(joined);
          }
        }
      }
    }

    // Optional icon.svg (best-effort)
    try {
      const iconRes = await fetch(`${rootUrl}/icon.svg`);
      if (iconRes.ok) {
        writeFileSync(join(stageDir, 'icon.svg'), Buffer.from(await iconRes.arrayBuffer()));
      }
    } catch {
      // ignore optional icon fetch failures
    }
  }

  // Copy local JuiceKit runtime & cartridge bridge into ./kit/ and rewrite references
  copyKitFiles(stageDir);
  const indexPath = join(stageDir, 'index.html');
  const rewrittenHtml = rewriteKitPaths(readFileSync(indexPath, 'utf8'));
  writeFileSync(indexPath, rewrittenHtml, 'utf8');

  if (rewrittenHtml.includes('../../')) {
    throw new Error(`Unresolved "../../" reference remains in ${indexPath}`);
  }

  const stats = getDirStats(stageDir);
  console.log(
    JSON.stringify({
      mode: 'game',
      game: slug,
      source,
      stageDir,
      ...stats,
    })
  );
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const mode = (args.mode || 'game').toLowerCase();
  if (mode === 'main-app') {
    await stageMainApp(args.out);
    return;
  }
  await stageGame(
    args.game,
    args.out,
    args['base-url'] || 'https://play.gamepad.win'
  );
}

main().catch((err) => {
  console.error(`[stage-android-target] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
