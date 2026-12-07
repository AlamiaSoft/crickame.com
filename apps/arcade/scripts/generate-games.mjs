#!/usr/bin/env node
/**
 * Auto-generates the `GAMES` array in index.html from subfolders inside ./games/
 * that contain an index.html file.
 *
 * Usage:
 *   node scripts/generate-games.mjs           # Updates index.html in-place
 *   node scripts/generate-games.mjs --dry-run # Prints generated array without modifying index.html
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const GAMES_DIR = path.join(PUBLIC_DIR, "games");
const INDEX_HTML_PATH = path.join(PUBLIC_DIR, "index.html");

const GRADIENTS = [
  "linear-gradient(135deg, #f59e0b, #ea580c)",
  "linear-gradient(135deg, #06b6d4, #2563eb)",
  "linear-gradient(135deg, #10b981, #047857)",
  "linear-gradient(135deg, #84cc16, #15803d)",
  "linear-gradient(135deg, #8b5cf6, #5b21b6)",
  "linear-gradient(135deg, #64748b, #334155)",
  "linear-gradient(135deg, #ef4444, #991b1b)",
  "linear-gradient(135deg, #ec4899, #9d174d)",
  "linear-gradient(135deg, #14b8a6, #0f766e)",
  "linear-gradient(135deg, #6366f1, #312e81)",
];

function inferMetadata(slug, indexHtmlContent, index) {
  const titleMatch = indexHtmlContent.match(/<title[^>]*>([^<]+)<\/title>/i);
  const rawTitle = titleMatch ? titleMatch[1].trim() : "";
  const title =
    rawTitle && rawTitle.length <= 40
      ? rawTitle
      : slug
          .split(/[-_]+/)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ");

  const lower = `${slug} ${title}`.toLowerCase();
  let category = "Arcade";
  let icon = "🎮";

  if (/puzzle|2048|sudoku|flood|sweep|mine|tetris|match|candy|bubble|eltzi/.test(lower)) {
    category = "Puzzle";
    icon = "🧩";
  } else if (/race|racing|drift|hexgl|car|kart/.test(lower)) {
    category = "Racing";
    icon = "🏎️";
  } else if (/bird|flappy|shoot|space|slice|fruit|jump|crossy/.test(lower)) {
    category = "Action";
    icon = "⚡";
  }

  if (/snake/.test(lower)) icon = "🐍";
  else if (/brick|breakout/.test(lower)) icon = "🧱";
  else if (/bounce|ball/.test(lower)) icon = "⚪";
  else if (/flood/.test(lower)) icon = "🎨";
  else if (/sweep|mine/.test(lower)) icon = "💣";
  else if (/2048/.test(lower)) icon = "🔢";
  else if (/sudoku/.test(lower)) icon = "🔢";

  return {
    id: slug,
    title,
    category,
    size: "normal",
    icon,
    gradient: GRADIENTS[index % GRADIENTS.length],
    url: `games/${slug}/index.html`,
  };
}

function extractExistingGames(indexHtml) {
  const match = indexHtml.match(/const GAMES = (\[[\s\S]*?\]);/);
  if (!match) return new Map();

  try {
    // Evaluate array literal safely in a local Function scope
    const parsed = new Function(`return (${match[1]});`)();
    const byId = new Map();
    for (const item of parsed) {
      if (item && item.id) byId.set(item.id, item);
    }
    return byId;
  } catch {
    return new Map();
  }
}

function main() {
  const dryRun = process.argv.includes("--dry-run");

  if (!fs.existsSync(GAMES_DIR)) {
    console.error(`Games directory not found: ${GAMES_DIR}`);
    process.exit(1);
  }

  const indexHtml = fs.readFileSync(INDEX_HTML_PATH, "utf8");
  const existingById = extractExistingGames(indexHtml);

  const entries = fs
    .readdirSync(GAMES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b));

  const games = [];
  let idx = 0;

  for (const slug of entries) {
    const gameIndex = path.join(GAMES_DIR, slug, "index.html");
    if (!fs.existsSync(gameIndex)) continue;

    const gameHtml = fs.readFileSync(gameIndex, "utf8");
    const defaults = inferMetadata(slug, gameHtml, idx++);
    const existing = existingById.get(slug) || {};

    let fileOverride = {};
    const gameJsonPath = path.join(GAMES_DIR, slug, "game.json");
    if (fs.existsSync(gameJsonPath)) {
      fileOverride = JSON.parse(fs.readFileSync(gameJsonPath, "utf8"));
    }

    const merged = {
      ...defaults,
      ...existing,
      ...fileOverride,
      id: slug,
      url: `games/${slug}/index.html`,
    };

    games.push(merged);
  }

  const formatted = JSON.stringify(games, null, 2)
    .split("\n")
    .map((line, i) => (i === 0 ? line : `    ${line}`))
    .join("\n");

  if (dryRun) {
    console.log(`const GAMES = ${formatted};`);
    return;
  }

  const replaced = indexHtml.replace(
    /const GAMES = \[[\s\S]*?\];/,
    `const GAMES = ${formatted};`
  );

  if (replaced === indexHtml && !indexHtml.includes("const GAMES = [")) {
    console.error("Could not find `const GAMES = [...];` in index.html");
    process.exit(1);
  }

  fs.writeFileSync(INDEX_HTML_PATH, replaced, "utf8");
  console.log(`Updated index.html with ${games.length} game(s): ${games.map((g) => g.id).join(", ")}`);
}

main();
