import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const modDir = path.resolve(__dirname, '..');
const distDir = path.join(modDir, 'dist-preview');
const assetsDir = path.join(distDir, 'assets');

if (!fs.existsSync(assetsDir)) {
  console.error('Assets directory not found. Run vite build first.');
  process.exit(1);
}

const jsFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.js'));
if (jsFiles.length === 0) {
  console.error('No compiled JS bundle found.');
  process.exit(1);
}

const jsContent = fs.readFileSync(path.join(assetsDir, jsFiles[0]), 'utf-8');

const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Cosmic Dash - GAMEPAD Game Studio Preview</title>
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      user-select: none;
      -webkit-user-select: none;
    }
    body {
      background-color: #030712;
      color: #f8fafc;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      touch-action: none;
    }
    .game-container {
      position: relative;
      width: 100%;
      max-width: 640px;
      height: 100vh;
      max-height: 480px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid #1e293b;
    }
    canvas {
      width: 100%;
      height: 100%;
      display: block;
      background: #050814;
    }
    .hud-help {
      position: absolute;
      bottom: 12px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(15, 23, 42, 0.75);
      backdrop-filter: blur(8px);
      padding: 6px 14px;
      border-radius: 9999px;
      font-size: 11px;
      color: #94a3b8;
      border: 1px solid rgba(255, 255, 255, 0.1);
      pointer-events: none;
      white-space: nowrap;
    }
    .hud-help kbd {
      background: rgba(255, 255, 255, 0.15);
      padding: 1px 5px;
      border-radius: 4px;
      color: #e2e8f0;
      font-family: inherit;
    }
  </style>
</head>
<body>
  <div class="game-container">
    <canvas id="game-canvas" width="640" height="480"></canvas>
    <div class="hud-help">
      Steer: <kbd>Mouse</kbd> / <kbd>Arrows</kbd> / <kbd>Touch</kbd> &nbsp;|&nbsp; Shield: <kbd>Space</kbd> / <kbd>Click</kbd>
    </div>
  </div>
  <script type="module">
${jsContent}
  </script>
</body>
</html>
`;

fs.writeFileSync(path.join(modDir, 'preview.html'), htmlContent, 'utf-8');
fs.writeFileSync(path.join(distDir, 'index.html'), htmlContent, 'utf-8');
console.log('Self-contained standalone preview.html successfully created!');
