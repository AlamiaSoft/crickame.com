#!/usr/bin/env node
/**
 * GAMEPAD Parametric Emblem 3D SVG QA Previewer
 *
 * Renders a 2×-DPR visual QA contact sheet showcasing:
 * 1. All 6 Parametric 9-Slice Board Frame Silhouettes
 * 2. All 8 Parametric 3D SVG Game Card Cover Motifs (replacing the identical corner circle)
 * 3. Glossy 3D Emblem Cubes in Obsidian Dark & Daylight Paper palettes
 *
 * Usage:
 *   node scripts/assets/preview-emblem-svg.mjs --out /path/to/qa.png
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');

const args = process.argv.slice(2);
let outPath = path.join(REPO_ROOT, 'tmp-emblem-svg-qa.png');
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out' && args[i + 1]) {
    outPath = path.resolve(args[++i]);
  } else if (args[i] === '--help' || args[i] === '-h') {
    console.log('Usage: node scripts/assets/preview-emblem-svg.mjs --out <output.png>');
    process.exit(0);
  }
}

const req = createRequire(path.join(REPO_ROOT, 'apps', 'web', 'package.json'));
const { chromium } = req('playwright');
const ts = req('typescript');

const svgModuleSrc = fs.readFileSync(
  path.join(REPO_ROOT, 'apps', 'web', 'src', 'labs', 'emblem-3d-svg.ts'),
  'utf8'
);
const compiled = ts.transpileModule(svgModuleSrc, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

const mod = { exports: {} };
new Function('exports', 'module', compiled)(mod.exports, mod);
const { buildEmblem3DSvgKit } = mod.exports;

const darkKit = buildEmblem3DSvgKit({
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

const frameMeta = [
  { id: 'chamfered-sapphire', label: '1. Chamfered Octagon (GridLock)' },
  { id: 'riveted-console', label: '2. Riveted Console (Word Ladder)' },
  { id: 'notched-cyber', label: '3. Notched Cyber (Circuit Run)' },
  { id: 'tabletop-brass', label: '4. Tabletop Brass (Merge Rush)' },
  { id: 'soft-pillow', label: '5. Soft Pillow (Daily Flip)' },
  { id: 'carved-botanical', label: '6. Carved Botanical (Courtyard)' },
];

const cardMeta = [
  { id: 'iso-cubes', title: 'GridLock', sub: 'Isometric 3D Cubes', grad: 'linear-gradient(135deg, #4C8DFF, #1E3A8A)' },
  { id: 'flip-tiles', title: 'Daily Flip', sub: 'Tilted Flip Tiles', grad: 'linear-gradient(135deg, #FFC857, #D97706)' },
  { id: 'letter-steps', title: 'Word Ladder', sub: 'Stepped Glossy Blocks', grad: 'linear-gradient(135deg, #A78BFA, #5B21B6)' },
  { id: 'circuit-traces', title: 'Circuit Run', sub: 'Glowing Circuit Nodes', grad: 'linear-gradient(135deg, #06B6D4, #0F172A)' },
  { id: 'fanned-cards', title: 'Bhaabi Cards', sub: 'Fanned Deck & Crest', grad: 'linear-gradient(135deg, #FF5A5F, #9F1239)' },
  { id: 'orbital-rings', title: 'Cosmic Dash', sub: 'Orbital Rings & Star', grad: 'linear-gradient(135deg, #6366F1, #1E1B4B)' },
  { id: 'hex-gems', title: 'Courtyard Craft', sub: 'Botanical Hex Gems', grad: 'linear-gradient(135deg, #34D399, #14532D)' },
  { id: 'arcade-ribbons', title: 'Minefield', sub: 'Arcade Waves & Sparkles', grad: 'linear-gradient(135deg, #F97316, #7C2D12)' },
];

const framesHtml = frameMeta
  .map((f) => {
    const uri = darkKit.boardBezelVariants[f.id];
    return `
      <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
        <div style="width:168px;height:168px;box-sizing:border-box;border:15px solid transparent;border-image-source:url('${uri}');border-image-slice:56 fill;border-image-width:15px;border-image-repeat:stretch;padding:8px;display:grid;grid-template-columns:repeat(3,1fr);gap:5px;">
          <div style="background:url('${darkKit.slotWellUri}') center/100% 100% no-repeat;"></div>
          <div style="background:url('${darkKit.emeraldUri}') center/100% 100% no-repeat;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:14px;color:#fff;">1</div>
          <div style="background:url('${darkKit.slotWellUri}') center/100% 100% no-repeat;"></div>
          <div style="background:url('${darkKit.skyUri}') center/100% 100% no-repeat;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:14px;color:#fff;">2</div>
          <div style="background:url('${darkKit.goldUri}') center/100% 100% no-repeat;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:14px;color:#111;">★</div>
          <div style="background:url('${darkKit.slotWellUri}') center/100% 100% no-repeat;"></div>
          <div style="background:url('${darkKit.slotWellUri}') center/100% 100% no-repeat;"></div>
          <div style="background:url('${darkKit.rubyUri}') center/100% 100% no-repeat;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:14px;color:#fff;">4</div>
          <div style="background:url('${darkKit.pearlUri}') center/100% 100% no-repeat;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:14px;color:#111;">5</div>
        </div>
        <div style="font-size:11px;font-weight:700;color:#CBD5E1;text-align:center;">${f.label}</div>
      </div>`;
  })
  .join('');

const cardsHtml = cardMeta
  .map((c) => {
    const uri = darkKit.cardMotifUris[c.id];
    return `
      <div style="background:#171B2A;border:1.5px solid #2D3548;border-radius:16px;padding:8px;display:flex;flex-direction:column;gap:6px;">
        <div style="height:106px;border-radius:11px;position:relative;overflow:hidden;background:${c.grad};display:flex;align-items:center;justify-content:center;">
          <div style="position:absolute;inset:0;background:url('${uri}') center/cover no-repeat;"></div>
          <span style="position:relative;z-index:2;font-weight:900;font-size:18px;color:#fff;text-shadow:0 3px 10px rgba(0,0,0,0.45);letter-spacing:-0.02em;">${c.title}</span>
        </div>
        <div style="font-size:11px;font-weight:700;color:#F8FAFC;padding:0 4px;">${c.title}</div>
        <div style="font-size:10px;color:#94A3B8;padding:0 4px 2px;">${c.sub}</div>
      </div>`;
  })
  .join('');

const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#0D101B;color:#fff;font-family:system-ui,-apple-system,sans-serif;">
    <div style="font-weight:800;font-size:13px;letter-spacing:0.06em;color:#7DD3FC;margin-bottom:14px;">6 PARAMETRIC 9-SLICE BOARD FRAME SILHOUETTES (ZERO-NETWORK SVG)</div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-bottom:28px;">${framesHtml}</div>
    <div style="font-weight:800;font-size:13px;letter-spacing:0.06em;color:#FCD34D;margin-bottom:14px;">8 UNIQUE PARAMETRIC 3D SVG GAME CARD COVER MOTIFS (REPLACES IDENTICAL CORNER CIRCLE)</div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;">${cardsHtml}</div>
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
    const page = await browser.newPage({ viewport: { width: 880, height: 830 }, deviceScaleFactor: 2 });
    await page.setContent(html);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    await page.screenshot({ path: outPath });
    console.log(`Rendered QA preview -> ${outPath}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
