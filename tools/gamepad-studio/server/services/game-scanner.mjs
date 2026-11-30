/**
 * GAMEPAD Game Studio - Workspace & Game Discovery Service
 * Discovers monorepo PWA routes, standalone authoring previews, and calibration scenes.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const studioRoot = path.resolve(__dirname, '..', '..');
const repoRoot = path.resolve(studioRoot, '..', '..');

export const CANONICAL_GAMEPAD_GAMES = [
  { id: 'gridlock', title: 'GridLock', category: 'puzzle', route: '/gridlock.html', cleanUrl: '/puzzles/gridlock' },
  { id: 'circuit-run', title: 'Circuit Run', category: 'puzzle', route: '/circuit-run.html', cleanUrl: '/puzzles/circuit-run' },
  { id: 'merge-rush', title: 'Merge Rush', category: 'puzzle', route: '/merge-rush.html', cleanUrl: '/puzzles/merge-rush' },
  { id: 'daily-flip', title: 'Daily Flip', category: 'puzzle', route: '/daily-flip.html', cleanUrl: '/puzzles/daily-flip' },
  { id: 'target-six', title: 'Target Six', category: 'puzzle', route: '/target-six.html', cleanUrl: '/puzzles/target-six' },
  { id: 'word-ladder', title: 'Word Ladder', category: 'puzzle', route: '/word-ladder.html', cleanUrl: '/puzzles/word-ladder' },
  { id: 'bhaabi', title: 'Bhaabi (Card Arena)', category: 'card', route: '/bhaabi.html', cleanUrl: '/cards/bhaabi' },
  { id: 'piano', title: 'Piano Safari', category: 'kids', route: '/piano.html', cleanUrl: '/piano' },
  { id: 'bubbles', title: 'Melody Bubbles', category: 'kids', route: '/bubbles.html', cleanUrl: '/bubbles' },
  { id: 'number-steps', title: 'Number Steps', category: 'kids', route: '/number-steps.html', cleanUrl: '/kids/number-steps' },
  { id: 'cosmic-dash', title: 'Cosmic Dash', category: 'arcade', route: '/cosmic-dash.html', cleanUrl: '/cosmic-dash' },
];

export function normalizeWorkspacePath(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return repoRoot;
  let clean = rawPath.trim();
  if (clean.startsWith('file://')) {
    try {
      clean = fileURLToPath(clean);
    } catch {
      clean = clean.replace(/^file:\/\/\/?/, '');
    }
  }
  return path.resolve(clean);
}

export function getDefaultWorkspace() {
  if (process.env.PLAYTEST_WORKSPACE && process.env.PLAYTEST_WORKSPACE.trim()) {
    return normalizeWorkspacePath(process.env.PLAYTEST_WORKSPACE.trim());
  }
  return repoRoot;
}

export function discoverPlayableGames(workspacePath) {
  const root = normalizeWorkspacePath(workspacePath);
  const games = [];

  // 1. Built-in 60 FPS Calibration Loop
  games.push({
    id: '__calibration__',
    title: '🎯 QA Calibration Scene (640x360 @ 60 FPS)',
    category: 'demo',
    type: 'calibration',
    route: '/api/playtest/runner?game=__calibration__',
  });

  // 2. Discover Monorepo PWA Games from apps/web
  const appsWebDir = path.join(root, 'apps', 'web');
  if (fs.existsSync(appsWebDir)) {
    for (const g of CANONICAL_GAMEPAD_GAMES) {
      const htmlPath = path.join(appsWebDir, g.route.replace(/^\//, ''));
      if (fs.existsSync(htmlPath)) {
        games.push({
          ...g,
          type: 'pwa',
          entryFile: htmlPath,
        });
      }
    }
  }

  // 3. Discover Standalone Authoring Modules (game.module.json)
  const scanDirs = [
    path.join(root, 'skills', 'gamepad-game-authoring', 'examples'),
    path.join(root, 'packages', 'game-engine', 'src', 'games'),
  ];

  for (const scanDir of scanDirs) {
    if (fs.existsSync(scanDir)) {
      try {
        const entries = fs.readdirSync(scanDir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.isDirectory()) {
            const modDir = path.join(scanDir, entry.name);
            const modJsonPath = path.join(modDir, 'game.module.json');
            let title = entry.name;
            let category = 'custom';

            if (fs.existsSync(modJsonPath)) {
              try {
                const parsed = JSON.parse(fs.readFileSync(modJsonPath, 'utf-8'));
                title = parsed.title || parsed.name || title;
                category = parsed.category || category;
              } catch {}
            }

            // Check for standalone preview html
            const previewCandidates = [
              path.join(modDir, 'preview', 'index.html'),
              path.join(modDir, 'preview.html'),
              path.join(modDir, 'index.html'),
            ];

            for (const cand of previewCandidates) {
              if (fs.existsSync(cand)) {
                games.push({
                  id: `module:${entry.name}`,
                  title: `📦 ${title} (Standalone Preview)`,
                  category,
                  type: 'module',
                  entryFile: cand,
                });
                break;
              }
            }
          }
        }
      } catch (err) {
        console.warn('[game-scanner] Failed reading directory:', scanDir, err);
      }
    }
  }

  return games;
}

export function resolveWorkspaceInfo(workspaceInput) {
  const resolvedPath = normalizeWorkspacePath(workspaceInput);
  const games = discoverPlayableGames(resolvedPath);
  const hasPackageJson = fs.existsSync(path.join(resolvedPath, 'package.json'));

  return {
    workspace: resolvedPath,
    pkg: games[0]?.id || '__calibration__',
    packages: games.map((g) => g.id),
    games,
    projectPath: resolvedPath,
    hasPackageJson,
  };
}
