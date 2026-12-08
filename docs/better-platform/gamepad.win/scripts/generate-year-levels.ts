/**
 * Reusable 365-Day Multi-Game Level Generator Script
 *
 * Generates and verifies deterministic Daily & Endless levels for all 8 games
 * across a full 365-day calendar year (1,825+ stages per year per mode).
 *
 * Usage:
 *   npx tsx scripts/generate-year-levels.ts
 *   npx tsx scripts/generate-year-levels.ts --days 365 --stages 5 --year 2026
 *   npx tsx scripts/generate-year-levels.ts --out /tmp/year-levels.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { generateYearLevelPack } from '../src/game/levelGenerator';

function parseArg(flag: string, fallback: string): string {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return fallback;
}

const days = Math.max(1, Number(parseArg('--days', '365')) || 365);
const stagesPerGame = Math.max(1, Number(parseArg('--stages', '5')) || 5);
const year = Math.max(2026, Number(parseArg('--year', '2026')) || 2026);
const outFile = parseArg('--out', '');

const startMs = Date.now();
const packs = generateYearLevelPack(days, year, stagesPerGame);
const elapsedMs = Date.now() - startMs;

const totalFlipLevels = packs.reduce((sum, p) => sum + p.flip.length, 0);
const totalGolfHoles = packs.reduce((sum, p) => sum + p.golf.length, 0);
const totalSignalBoards = packs.reduce((sum, p) => sum + p.signal.length, 0);
const totalGenericStages = packs.length * stagesPerGame * 5; // orbit, horde, stack, merge, slice

console.log(`Generated ${packs.length} daily level packs (${year}) in ${elapsedMs}ms:`);
console.log(`- Flip & Stick stages : ${totalFlipLevels}`);
console.log(`- Pocket Golf holes   : ${totalGolfHoles}`);
console.log(`- Signal Zero boards  : ${totalSignalBoards}`);
console.log(`- Other 5 games specs : ${totalGenericStages}`);
console.log(`- Total levels/stages : ${totalFlipLevels + totalGolfHoles + totalSignalBoards + totalGenericStages}`);

if (outFile) {
  const resolved = path.resolve(process.cwd(), outFile);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  fs.writeFileSync(resolved, JSON.stringify(packs, null, 2), 'utf8');
  console.log(`Wrote full level pack JSON to ${resolved}`);
}
