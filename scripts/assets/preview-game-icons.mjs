#!/usr/bin/env node
/**
 * GAMEPAD Bespoke Luminous 3D SVG Game Icons — Full 15-Icon Visual QA Renderer
 *
 * Renders all 15 registered game icons in `apps/web/src/assets/game-icons.ts` at 2× DPR:
 * 1. Complete 5×3 Obsidian Dark Studio Gallery (104×104)
 * 2. Complete 5×3 Live Home Hub Card Previews (68×68 icon over 3D SVG card cover motif)
 * 3. Daylight Paper legibility strip (36×36)
 *
 * Usage:
 *   node scripts/assets/preview-game-icons.mjs --out /path/to/all_15_icons_qa.png
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');

const args = process.argv.slice(2);
let outPath = path.join(REPO_ROOT, 'tmp-game-icons-qa.png');
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out' && args[i + 1]) {
    outPath = path.resolve(args[++i]);
  } else if (args[i] === '--help' || args[i] === '-h') {
    console.log('Usage: node scripts/assets/preview-game-icons.mjs --out <output.png>');
    process.exit(0);
  }
}

const req = createRequire(path.join(REPO_ROOT, 'apps', 'web', 'package.json'));
const { chromium } = req('playwright');
const ts = req('typescript');

function loadTsModule(relPath) {
  const src = fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
  const compiled = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const mod = { exports: {} };
  new Function('exports', 'module', compiled)(mod.exports, mod);
  return mod.exports;
}

const iconsMod = loadTsModule('apps/web/src/assets/game-icons.ts');
const emblemMod = loadTsModule('apps/web/src/labs/emblem-3d-svg.ts');

const darkKit = emblemMod.buildEmblem3DSvgKit({
  mode: 'dark',
  bg: '#0D0E12',
  surface: '#151821',
  surface2: '#1E2330',
  border: '#2D3548',
  accent: '#4785FF',
  gold: '#FFC83D',
  accentCards: '#FF4D5A',
  accentPuzzles: '#4785FF',
  accentArcade: '#06D6E0',
  accentWords: '#A855F7',
  accentKids: '#FF7A2F',
  accentSuccess: '#18C964',
});

const icons = iconsMod.ALL_GAME_ICON_META.map((meta) => ({
  ...meta,
  uri: iconsMod.getGameIconDataUri(meta.id),
  motifUri: darkKit.cardMotifUris[meta.motifId],
  byteSize: Buffer.byteLength(iconsMod.getGameIconSvg(meta.id).replace(/\s+/g, ' ').trim(), 'utf8'),
}));

const heroDarkHtml = icons
  .map(
    (ic) => `
    <div style="display:flex;flex-direction:column;align-items:center;gap:6px;background:#141826;border:1.5px solid #262E47;border-radius:16px;padding:12px 10px;">
      <img src="${ic.uri}" width="92" height="92" style="display:block;"/>
      <div style="font-weight:800;font-size:12px;color:#F8FAFC;text-align:center;">${ic.title}</div>
      <div style="font-size:9.5px;color:#94A3B8;text-align:center;">${ic.subtitle}</div>
    </div>`
  )
  .join('');

const cardPreviewHtml = icons
  .slice(0, 10)
  .map(
    (ic) => `
    <div style="background:#141B33;border:1.5px solid #2A355A;border-radius:16px;padding:7px;display:flex;flex-direction:column;gap:5px;box-shadow:0 3px 0 #1E2847;">
      <div style="height:86px;border-radius:11px;position:relative;overflow:hidden;background:${ic.cardGradient};display:flex;align-items:center;justify-content:center;">
        <div style="position:absolute;inset:0;background:url('${ic.motifUri}') center/cover no-repeat;opacity:0.9;"></div>
        <img src="${ic.uri}" width="64" height="64" style="position:relative;z-index:2;filter:drop-shadow(0 5px 10px rgba(0,0,0,0.42));"/>
      </div>
      <div style="font-weight:800;font-size:11px;color:#F1F4FF;padding:0 3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${ic.title}</div>
    </div>`
  )
  .join('');

const lightStripHtml = icons
  .map(
    (ic) => `
    <div style="display:flex;flex-direction:column;align-items:center;gap:4px;background:#FFFFFF;border:1px solid #D5CFC0;border-radius:12px;padding:8px 4px;">
      <img src="${ic.uri}" width="38" height="38"/>
      <div style="font-weight:700;font-size:9px;color:#14161F;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:60px;">${ic.title.split(' ')[0]}</div>
    </div>`
  )
  .join('');

const html = `<!doctype html>
<html>
  <body style="margin:0;font-family:system-ui,-apple-system,sans-serif;background:#0B0E17;color:#fff;">
    <div style="padding:20px 22px 16px;background:#0B0E17;">
      <div style="font-weight:800;font-size:12px;letter-spacing:0.06em;color:#7DD3FC;margin-bottom:12px;">1. ALL 15 LUMINOUS 3D STUDIO SVG GAME ICONS (OBSIDIAN DARK — ZERO HTTP REQUESTS)</div>
      <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-bottom:20px;">${heroDarkHtml}</div>

      <div style="font-weight:800;font-size:12px;letter-spacing:0.06em;color:#FCD34D;margin-bottom:12px;">2. IN-CONTEXT HOME HUB CARDS (64px LUMINOUS 3D SVG ICON OVER 3D SVG CARD COVER MOTIF)</div>
      <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:12px;">${cardPreviewHtml}</div>
    </div>

    <div style="padding:14px 22px 18px;background:#F4F2EC;">
      <div style="font-weight:800;font-size:11px;letter-spacing:0.06em;color:#1E3A8A;margin-bottom:10px;">3. DAYLIGHT PAPER SMALL LEGIBILITY CHECK (38px ACROSS ALL 15 GAMES)</div>
      <div style="display:grid;grid-template-columns:repeat(15,1fr);gap:6px;">${lightStripHtml}</div>
    </div>
  </body>
</html>`;

async function main() {
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch {
    browser = await chromium.launch({ headless: true, channel: 'msedge' });
  }
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 960 }, deviceScaleFactor: 2 });
    await page.setContent(html);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    await page.screenshot({ path: outPath });
    console.log(`Rendered 15-Icon QA -> ${outPath}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
