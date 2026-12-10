#!/usr/bin/env node
/**
 * Cloudflare D1 Template & Modular Asset Seed Generator
 *
 * Converts exported `.gamespec.json` and `.arcade-asset.json` files from a folder
 * into idempotent SQLite/D1 INSERT OR REPLACE statements ready for:
 *   npx wrangler d1 execute <DB_NAME> --file=cloudflare/seed.generated.sql --remote
 *
 * Usage:
 *   node cloudflare/seed-d1-templates.mjs --dir=./exports --kind=system --out=./cloudflare/seed.generated.sql
 */
import fs from 'node:fs';
import path from 'node:path';

function sqlStr(value) {
  return `'${String(value ?? '').replace(/'/g, "''")}'`;
}

function slugify(input, prefix) {
  const clean = String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return clean || `${prefix}-${Date.now().toString(36)}`;
}

function parseArgs(argv) {
  const args = {
    dir: '',
    kind: 'system',
    out: path.resolve(process.cwd(), 'cloudflare/seed.generated.sql'),
  };
  for (const arg of argv) {
    if (arg.startsWith('--dir=')) args.dir = arg.slice(6);
    else if (arg.startsWith('--kind=')) args.kind = arg.slice(7);
    else if (arg.startsWith('--out=')) args.out = arg.slice(6);
  }
  if (!['system', 'community', 'user'].includes(args.kind)) {
    throw new Error('--kind must be system, community, or user');
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.dir) {
    console.error('Usage: node cloudflare/seed-d1-templates.mjs --dir=<exports_folder> [--kind=system|community] [--out=cloudflare/seed.generated.sql]');
    process.exit(1);
  }

  const baseDir = path.resolve(process.cwd(), args.dir);
  if (!fs.existsSync(baseDir) || !fs.statSync(baseDir).isDirectory()) {
    console.error(`Directory not found: ${baseDir}`);
    process.exit(1);
  }

  const entries = fs.readdirSync(baseDir).filter((f) => f.endsWith('.json'));
  const statements = [
    `-- Auto-generated Cloudflare D1 seed from ${entries.length} exported JSON file(s)`,
    `-- Generated at ${new Date().toISOString()}`,
    '',
  ];

  const now = Date.now();
  let gameCount = 0;
  let assetCount = 0;

  for (const file of entries) {
    const resolved = path.resolve(baseDir, file);
    if (!resolved.startsWith(baseDir + path.sep)) {
      continue;
    }
    const raw = fs.readFileSync(resolved, 'utf8');
    if (raw.length > 65536) {
      console.warn(`Skipping ${file}: exceeds 64KB limit`);
      continue;
    }
    const parsed = JSON.parse(raw);

    if (parsed.format === 'gamepad-arcade-asset' && parsed.asset) {
      const a = parsed.asset;
      const slug = slugify(a.slug || a.name, 'asset');
      const id = String(a.id || `seed_${slug}`).slice(0, 48);
      statements.push(
        `INSERT OR REPLACE INTO arcade_assets (id, slug, asset_type, name, description, author_name, template_kind, payload_json, parent_asset_id, usage_count, created_at, updated_at) VALUES (${sqlStr(id)}, ${sqlStr(slug)}, ${sqlStr(a.assetType || 'world')}, ${sqlStr(a.name || 'Asset')}, ${sqlStr(a.description || '')}, ${sqlStr(a.author || 'System')}, ${sqlStr(args.kind)}, ${sqlStr(JSON.stringify(a.payload || {}))}, NULL, 0, ${now}, ${now});`
      );
      assetCount += 1;
    } else if (parsed.format === 'gamepad-gamespec' && parsed.spec) {
      const s = parsed.spec;
      const slug = slugify(s.title || file.replace(/\.json$/i, ''), 'game');
      const id = String(s.id || `seed_${slug}`).slice(0, 48);
      statements.push(
        `INSERT OR REPLACE INTO arcade_games (id, slug, title, author_name, mechanic, environment, template_kind, visibility, schema_version, spec_json, parent_game_id, play_count, remix_count, created_at, updated_at) VALUES (${sqlStr(id)}, ${sqlStr(slug)}, ${sqlStr(s.title || 'Arcade Game')}, ${sqlStr(s.author || 'System')}, ${sqlStr(s.mechanic || 'dodge_collect')}, ${sqlStr(s.visuals?.environment || 'cyber')}, ${sqlStr(args.kind)}, 'public', 2, ${sqlStr(JSON.stringify(s))}, NULL, 0, 0, ${now}, ${now});`
      );
      gameCount += 1;
    }
  }

  const outPath = path.resolve(process.cwd(), args.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, statements.join('\n') + '\n', 'utf8');
  console.log(`Generated ${outPath} with ${gameCount} game(s) and ${assetCount} modular asset(s).`);
}

main();
