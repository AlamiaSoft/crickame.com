#!/usr/bin/env node
/**
 * GAMEPAD Reusable UI Sprite & 9-Slice Board Bezel Extractor
 *
 * Slices AI-generated or studio-painted sprite sheets (solid-background grids of
 * 3D tiles, badges, icons, and chamfered board frames) into crisp, normalized,
 * alpha-transparent .webp assets plus an optional checkered QA contact sheet.
 *
 * Uses Chromium's native Canvas 2D + WebP encoder via the repo's Playwright
 * dependency (`apps/web/package.json`) so zero native C++ image bindings
 * (sharp, ImageMagick, Pillow) are required on Windows/macOS/Linux.
 *
 * Usage:
 *   node scripts/assets/extract-ui-sprites.mjs --help
 *
 * Example (Emblem 3D Kit):
 *   node scripts/assets/extract-ui-sprites.mjs \
 *     --cells path/to/cells_sheet.jpg \
 *     --board path/to/board_frame.jpg \
 *     --out-dir apps/web/public/assets/ui/emblem-3d \
 *     --qa-out /tmp/emblem_qa.png
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');

const DEFAULT_CELL_SPECS = [
  { name: 'cell-emerald', row: 0, col: 0 },
  { name: 'cell-sky', row: 0, col: 1 },
  { name: 'cell-orange', row: 0, col: 2 },
  { name: 'cell-gold', row: 1, col: 0 },
  { name: 'cell-ruby', row: 1, col: 1 },
  { name: 'cell-lilac', row: 1, col: 2 },
  { name: 'cell-pearl', row: 2, col: 2 },
];

function printHelp() {
  console.log(`
GAMEPAD Reusable UI Sprite & 9-Slice Board Extractor

Usage:
  node scripts/assets/extract-ui-sprites.mjs [options]

Options:
  --cells <file>          Path to grid sprite sheet of tiles/icons (jpg/png/webp)
  --board <file>          Path to 4x4 (or NxN) board frame image (jpg/png/webp)
  --out-dir <dir>         Output directory for extracted .webp sprites (required)
  --qa-out <file>         Optional output path for light/dark transparency QA sheet (.png)
  --grid <cols>x<rows>    Grid dimensions of --cells sheet (default: 3x3)
  --margin <0..0.3>       Outer sheet margin fraction for --cells (default: 0.065)
  --cells-map <spec>      Comma-separated name:row:col entries, e.g.:
                          "cell-emerald:0:0,cell-sky:0:1,cell-pearl:2:2"
                          (defaults to the 7 Emblem 3D cube colors)
  --board-grid <n>        Inner slot count per side on --board (default: 4)
  --slot-rc <row:col>     Row:col of a clean empty recessed slot well to extract (default: 0:1)
  --slot-name <name>      Filename base for extracted slot well (default: cell-slot-well)
  --board-name <name>     Filename base for extracted 9-slice board bezel (default: board-frame-bezel)
  --cell-size <px>        Output square size for each cell sprite (default: 256)
  --board-size <px>       Output square size for 9-slice board bezel (default: 512)
  --cell-tolerance <n>    Flood-fill RGB Euclidean tolerance for cells (default: 14)
  --board-tolerance <n>   Flood-fill RGB Euclidean tolerance for board (default: 15)
  --quality <0..1>        WebP encode quality (default: 0.92)
  --well-top <hex>        Inner 9-slice well gradient top hex (default: #181D36)
  --well-bottom <hex>     Inner 9-slice well gradient bottom hex (default: #12162A)
  --well-inset <px>       Inner 9-slice well inset in board-size px (default: 56)
  --help, -h              Show this help text
`);
}

function parseArgs(argv) {
  const opts = {
    cells: null,
    board: null,
    outDir: null,
    qaOut: null,
    gridCols: 3,
    gridRows: 3,
    margin: 0.065,
    cellSpecs: DEFAULT_CELL_SPECS,
    boardGrid: 4,
    slotRow: 0,
    slotCol: 1,
    slotName: 'cell-slot-well',
    boardName: 'board-frame-bezel',
    cellSize: 256,
    boardSize: 512,
    cellTolerance: 14,
    boardTolerance: 15,
    quality: 0.92,
    wellTop: '#181D36',
    wellBottom: '#12162A',
    wellInset: 56,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    }
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`Missing value for ${arg}`);
      return argv[++i];
    };
    switch (arg) {
      case '--cells': opts.cells = path.resolve(next()); break;
      case '--board': opts.board = path.resolve(next()); break;
      case '--out-dir': opts.outDir = path.resolve(next()); break;
      case '--qa-out': opts.qaOut = path.resolve(next()); break;
      case '--grid': {
        const [c, r] = next().toLowerCase().split('x').map(Number);
        if (!c || !r) throw new Error('Invalid --grid format, expected <cols>x<rows>');
        opts.gridCols = c;
        opts.gridRows = r;
        break;
      }
      case '--margin': opts.margin = Number(next()); break;
      case '--cells-map': {
        opts.cellSpecs = next()
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((entry) => {
            const [name, r, c] = entry.split(':');
            if (!name || r === undefined || c === undefined) {
              throw new Error(`Invalid --cells-map entry "${entry}", expected name:row:col`);
            }
            return { name, row: Number(r), col: Number(c) };
          });
        break;
      }
      case '--board-grid': opts.boardGrid = Number(next()); break;
      case '--slot-rc': {
        const [r, c] = next().split(':').map(Number);
        opts.slotRow = r;
        opts.slotCol = c;
        break;
      }
      case '--slot-name': opts.slotName = next(); break;
      case '--board-name': opts.boardName = next(); break;
      case '--cell-size': opts.cellSize = Number(next()); break;
      case '--board-size': opts.boardSize = Number(next()); break;
      case '--cell-tolerance': opts.cellTolerance = Number(next()); break;
      case '--board-tolerance': opts.boardTolerance = Number(next()); break;
      case '--quality': opts.quality = Number(next()); break;
      case '--well-top': opts.wellTop = next(); break;
      case '--well-bottom': opts.wellBottom = next(); break;
      case '--well-inset': opts.wellInset = Number(next()); break;
      default:
        throw new Error(`Unknown option: ${arg} (use --help for usage)`);
    }
  }

  if (!opts.outDir) {
    throw new Error('--out-dir is required (use --help for usage)');
  }
  if (!opts.cells && !opts.board) {
    throw new Error('Provide at least one of --cells or --board (use --help for usage)');
  }
  return opts;
}

function loadPlaywright() {
  const candidates = [
    path.join(REPO_ROOT, 'apps', 'web', 'package.json'),
    path.join(REPO_ROOT, 'package.json'),
  ];
  for (const pkgJson of candidates) {
    if (!fs.existsSync(pkgJson)) continue;
    try {
      const req = createRequire(pkgJson);
      return req('playwright');
    } catch {
      // try next candidate
    }
  }
  throw new Error('Could not resolve "playwright" from apps/web/package.json or root package.json. Run pnpm install.');
}

async function launchChromium(chromium) {
  try {
    return await chromium.launch({ headless: true });
  } catch (err) {
    // Fallback to system Edge/Chrome if Playwright bundled Chromium isn't downloaded
    for (const channel of ['msedge', 'chrome']) {
      try {
        return await chromium.launch({ headless: true, channel });
      } catch {
        // continue
      }
    }
    throw err;
  }
}

function toDataUrl(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime =
    ext === '.png' ? 'image/png'
    : ext === '.webp' ? 'image/webp'
    : 'image/jpeg';
  return `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  fs.mkdirSync(opts.outDir, { recursive: true });
  if (opts.qaOut) {
    fs.mkdirSync(path.dirname(opts.qaOut), { recursive: true });
  }

  const cellsDataUrl = opts.cells ? toDataUrl(opts.cells) : null;
  const boardDataUrl = opts.board ? toDataUrl(opts.board) : null;

  const { chromium } = loadPlaywright();
  const browser = await launchChromium(chromium);

  try {
    const page = await browser.newPage();

    const outputs = await page.evaluate(
      async ({ cellsDataUrl, boardDataUrl, opts }) => {
        const loadImg = (src) =>
          new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = src;
          });

        function floodStripBg(imageData, w, h, seedPoints, tolerance = 14) {
          const d = imageData.data;
          let br = 0, bg = 0, bb = 0;
          for (const [sx, sy] of seedPoints) {
            const idx = (sy * w + sx) * 4;
            br += d[idx];
            bg += d[idx + 1];
            bb += d[idx + 2];
          }
          br /= seedPoints.length;
          bg /= seedPoints.length;
          bb /= seedPoints.length;

          const visited = new Uint8Array(w * h);
          const mask = new Uint8Array(w * h);
          const stack = [];

          const distBg = (idx) => {
            const dr = d[idx] - br;
            const dg = d[idx + 1] - bg;
            const db = d[idx + 2] - bb;
            return Math.sqrt(dr * dr + dg * dg + db * db);
          };

          for (const [sx, sy] of seedPoints) {
            const p = sy * w + sx;
            if (!visited[p]) {
              visited[p] = 1;
              stack.push(p);
            }
          }

          while (stack.length > 0) {
            const p = stack.pop();
            const idx = p * 4;
            if (distBg(idx) <= tolerance) {
              mask[p] = 1;
              const x = p % w;
              const y = (p - x) / w;
              if (x > 0 && !visited[p - 1]) { visited[p - 1] = 1; stack.push(p - 1); }
              if (x < w - 1 && !visited[p + 1]) { visited[p + 1] = 1; stack.push(p + 1); }
              if (y > 0 && !visited[p - w]) { visited[p - w] = 1; stack.push(p - w); }
              if (y < h - 1 && !visited[p + w]) { visited[p + w] = 1; stack.push(p + w); }
            }
          }

          // Keep only the largest connected foreground component so stray pixels
          // from neighboring grid cells never skew tight bounding boxes.
          const compId = new Int32Array(w * h);
          let bestComp = 0;
          let bestSize = 0;
          let nextComp = 1;
          for (let i = 0; i < w * h; i++) {
            if (mask[i] === 0 && compId[i] === 0) {
              const id = nextComp++;
              let size = 0;
              const q = [i];
              compId[i] = id;
              while (q.length > 0) {
                const p = q.pop();
                size++;
                const x = p % w;
                const y = (p - x) / w;
                if (x > 0 && mask[p - 1] === 0 && compId[p - 1] === 0) { compId[p - 1] = id; q.push(p - 1); }
                if (x < w - 1 && mask[p + 1] === 0 && compId[p + 1] === 0) { compId[p + 1] = id; q.push(p + 1); }
                if (y > 0 && mask[p - w] === 0 && compId[p - w] === 0) { compId[p - w] = id; q.push(p - w); }
                if (y < h - 1 && mask[p + w] === 0 && compId[p + w] === 0) { compId[p + w] = id; q.push(p + w); }
              }
              if (size > bestSize) {
                bestSize = size;
                bestComp = id;
              }
            }
          }
          for (let i = 0; i < w * h; i++) {
            if (mask[i] === 0 && compId[i] !== bestComp) {
              mask[i] = 1;
            }
          }

          // Apply transparency + subtle 1px edge anti-aliasing
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const p = y * w + x;
              const idx = p * 4;
              if (mask[p] === 1) {
                d[idx + 3] = 0;
              } else {
                let bgNeighbors = 0;
                if (x > 0 && mask[p - 1]) bgNeighbors++;
                if (x < w - 1 && mask[p + 1]) bgNeighbors++;
                if (y > 0 && mask[p - w]) bgNeighbors++;
                if (y < h - 1 && mask[p + w]) bgNeighbors++;
                if (bgNeighbors > 0) {
                  const dist = distBg(idx);
                  if (dist < tolerance + 14) {
                    const alpha = Math.max(0.2, Math.min(1, (dist - tolerance * 0.65) / 18));
                    d[idx + 3] = Math.round(255 * alpha);
                  }
                }
              }
            }
          }

          let minX = w, minY = h, maxX = 0, maxY = 0;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              if (d[(y * w + x) * 4 + 3] > 24) {
                if (x < minX) minX = x;
                if (y < minY) minY = y;
                if (x > maxX) maxX = x;
                if (y > maxY) maxY = y;
              }
            }
          }
          return { minX, minY, maxX, maxY };
        }

        const results = {};
        const cellNames = [];

        if (cellsDataUrl) {
          const cellsImg = await loadImg(cellsDataUrl);
          const cw = cellsImg.width;
          const ch = cellsImg.height;
          const fullCanvas = document.createElement('canvas');
          fullCanvas.width = cw;
          fullCanvas.height = ch;
          const fctx = fullCanvas.getContext('2d');
          fctx.drawImage(cellsImg, 0, 0);

          const marginX = Math.round(cw * opts.margin);
          const marginY = Math.round(ch * opts.margin);
          const spanW = cw - marginX * 2;
          const spanH = ch - marginY * 2;
          const stepW = spanW / opts.gridCols;
          const stepH = spanH / opts.gridRows;

          for (const spec of opts.cellSpecs) {
            const sx = Math.max(0, Math.round(marginX + spec.col * stepW));
            const sy = Math.max(0, Math.round(marginY + spec.row * stepH));
            const sw = Math.min(cw - sx, Math.round(stepW));
            const sh = Math.min(ch - sy, Math.round(stepH));

            const sub = document.createElement('canvas');
            sub.width = sw;
            sub.height = sh;
            const sctx = sub.getContext('2d');
            sctx.drawImage(fullCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

            const imgData = sctx.getImageData(0, 0, sw, sh);
            const seeds = [
              [2, 2], [sw - 3, 2], [2, sh - 3], [sw - 3, sh - 3],
              [Math.floor(sw / 2), 2], [Math.floor(sw / 2), sh - 3],
              [2, Math.floor(sh / 2)], [sw - 3, Math.floor(sh / 2)],
            ];
            const bbox = floodStripBg(imgData, sw, sh, seeds, opts.cellTolerance);
            sctx.putImageData(imgData, 0, 0);

            const bw = Math.max(1, bbox.maxX - bbox.minX + 1);
            const bh = Math.max(1, bbox.maxY - bbox.minY + 1);
            const outSize = opts.cellSize;
            const pad = Math.round(outSize * 0.025);

            const out = document.createElement('canvas');
            out.width = outSize;
            out.height = outSize;
            const octx = out.getContext('2d');
            octx.imageSmoothingEnabled = true;
            octx.imageSmoothingQuality = 'high';
            const scale = Math.min((outSize - pad * 2) / bw, (outSize - pad * 2) / bh);
            const dw = bw * scale;
            const dh = bh * scale;
            octx.drawImage(sub, bbox.minX, bbox.minY, bw, bh, (outSize - dw) / 2, (outSize - dh) / 2, dw, dh);

            const file = `${spec.name}.webp`;
            results[file] = out.toDataURL('image/webp', opts.quality);
            cellNames.push(file);
          }
        }

        let boardFile = null;
        if (boardDataUrl) {
          const boardImg = await loadImg(boardDataUrl);
          const bw0 = boardImg.width;
          const bh0 = boardImg.height;
          const bCanvas = document.createElement('canvas');
          bCanvas.width = bw0;
          bCanvas.height = bh0;
          const bctx = bCanvas.getContext('2d');
          bctx.drawImage(boardImg, 0, 0);

          // 1. Strip outer background around the board frame first to get exact symmetric bBox
          const bCanvasRaw = document.createElement('canvas');
          bCanvasRaw.width = bw0;
          bCanvasRaw.height = bh0;
          bCanvasRaw.getContext('2d').drawImage(boardImg, 0, 0);

          const bImgData = bctx.getImageData(0, 0, bw0, bh0);
          const bSeeds = [
            [4, 4], [bw0 - 5, 4], [4, bh0 - 5], [bw0 - 5, bh0 - 5],
            [Math.floor(bw0 / 2), 4], [Math.floor(bw0 / 2), bh0 - 5],
            [4, Math.floor(bh0 / 2)], [bw0 - 5, Math.floor(bh0 / 2)],
          ];
          const bBox = floodStripBg(bImgData, bw0, bh0, bSeeds, opts.boardTolerance);
          bctx.putImageData(bImgData, 0, 0);

          const fbw = bBox.maxX - bBox.minX + 1;
          const fbh = bBox.maxY - bBox.minY + 1;

          // 2. Extract clean single recessed slot well relative to exact board bBox
          // Inner 4x4 grid sits cleanly inside [12.5% .. 87.5%] of the board frame
          const gridOriginX = bBox.minX + fbw * 0.125;
          const gridOriginY = bBox.minY + fbh * 0.125;
          const gridSpanX = fbw * 0.75;
          const gridSpanY = fbh * 0.75;
          const slotStepX = gridSpanX / opts.boardGrid;
          const slotStepY = gridSpanY / opts.boardGrid;
          const slotInsetX = slotStepX * 0.055;
          const slotInsetY = slotStepY * 0.055;
          const slotX = Math.round(gridOriginX + slotStepX * opts.slotCol + slotInsetX);
          const slotY = Math.round(gridOriginY + slotStepY * opts.slotRow + slotInsetY);
          const slotW = Math.round(slotStepX - slotInsetX * 2);
          const slotH = Math.round(slotStepY - slotInsetY * 2);

          const outSize = opts.cellSize;
          const slotOut = document.createElement('canvas');
          slotOut.width = outSize;
          slotOut.height = outSize;
          const slotCtx = slotOut.getContext('2d');
          slotCtx.imageSmoothingEnabled = true;
          slotCtx.imageSmoothingQuality = 'high';
          const pad = Math.round(outSize * 0.025);
          const radius = Math.round(outSize * 0.165);
          slotCtx.beginPath();
          slotCtx.roundRect(pad, pad, outSize - pad * 2, outSize - pad * 2, radius);
          slotCtx.clip();
          slotCtx.drawImage(bCanvasRaw, slotX, slotY, slotW, slotH, pad, pad, outSize - pad * 2, outSize - pad * 2);

          const slotFile = `${opts.slotName}.webp`;
          results[slotFile] = slotOut.toDataURL('image/webp', opts.quality);
          cellNames.push(slotFile);

          // 3. Normalize board frame and fill center cleanly for CSS 9-slice border-image
          const bSize = opts.boardSize;
          const frameOut = document.createElement('canvas');
          frameOut.width = bSize;
          frameOut.height = bSize;
          const fOutCtx = frameOut.getContext('2d');
          fOutCtx.imageSmoothingEnabled = true;
          fOutCtx.imageSmoothingQuality = 'high';
          fOutCtx.drawImage(bCanvas, bBox.minX, bBox.minY, fbw, fbh, 4, 4, bSize - 8, bSize - 8);

          const inset = opts.wellInset;
          const wellSpan = bSize - inset * 2;
          fOutCtx.save();
          fOutCtx.beginPath();
          fOutCtx.roundRect(inset, inset, wellSpan, wellSpan, Math.round(bSize * 0.05));
          fOutCtx.clip();
          const wellGrad = fOutCtx.createLinearGradient(inset, inset, inset, inset + wellSpan);
          wellGrad.addColorStop(0, opts.wellTop);
          wellGrad.addColorStop(1, opts.wellBottom);
          fOutCtx.fillStyle = wellGrad;
          fOutCtx.fillRect(inset, inset, wellSpan, wellSpan);
          fOutCtx.strokeStyle = 'rgba(0,0,0,0.45)';
          fOutCtx.lineWidth = 6;
          fOutCtx.strokeRect(inset, inset, wellSpan, wellSpan);
          fOutCtx.restore();

          boardFile = `${opts.boardName}.webp`;
          results[boardFile] = frameOut.toDataURL('image/webp', opts.quality);
        }

        // Optional checkered light/dark QA contact sheet
        if (opts.qaOut) {
          const qa = document.createElement('canvas');
          qa.width = 1024;
          qa.height = 680;
          const qctx = qa.getContext('2d');
          for (let y = 0; y < 680; y += 20) {
            for (let x = 0; x < 1024; x += 20) {
              const isDarkHalf = y < 340;
              const even = ((x / 20) + (y / 20)) % 2 === 0;
              qctx.fillStyle = isDarkHalf
                ? (even ? '#141826' : '#1E2438')
                : (even ? '#E5E7EB' : '#F8FAFC');
              qctx.fillRect(x, y, 20, 20);
            }
          }
          const drawFromUrl = async (url, dx, dy, dw, dh) => {
            const im = await loadImg(url);
            qctx.drawImage(im, dx, dy, dw, dh);
          };
          for (let i = 0; i < Math.min(cellNames.length, 8); i++) {
            const col = i % 4;
            const row = Math.floor(i / 4);
            await drawFromUrl(results[cellNames[i]], 24 + col * 145, 24 + row * 155, 132, 132);
            await drawFromUrl(results[cellNames[i]], 24 + col * 145, 360 + row * 155, 132, 132);
          }
          if (boardFile) {
            await drawFromUrl(results[boardFile], 630, 30, 360, 360);
            await drawFromUrl(results[boardFile], 630, 410, 250, 250);
          }
          results['__qa_sheet.png'] = qa.toDataURL('image/png');
        }

        return results;
      },
      { cellsDataUrl, boardDataUrl, opts }
    );

    const writeFileResilient = (destPath, buffer) => {
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          fs.writeFileSync(destPath, buffer);
          return;
        } catch (err) {
          if (attempt === 4) throw err;
          // Brief busy-wait if Vite/Windows file watcher holds a transient lock
          const until = Date.now() + 80 * (attempt + 1);
          while (Date.now() < until) { /* wait */ }
        }
      }
    };

    let totalBytes = 0;
    for (const [filename, dataUrl] of Object.entries(outputs)) {
      const base64 = dataUrl.split(',')[1];
      const buf = Buffer.from(base64, 'base64');
      if (filename === '__qa_sheet.png' && opts.qaOut) {
        writeFileResilient(opts.qaOut, buf);
        console.log(`QA sheet -> ${opts.qaOut} (${(buf.length / 1024).toFixed(1)} KB)`);
      } else {
        const dest = path.join(opts.outDir, filename);
        writeFileResilient(dest, buf);
        totalBytes += buf.length;
        console.log(`Sprite   -> ${dest} (${(buf.length / 1024).toFixed(1)} KB)`);
      }
    }
    console.log(`Done! Total sprite payload: ${(totalBytes / 1024).toFixed(1)} KB`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(`[extract-ui-sprites] Error: ${err.message}`);
  process.exit(1);
});
