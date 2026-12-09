/**
 * Reusable 365-Day Multi-Game Level Generator Script
 *
 * Generates and validates deterministic Daily & Endless levels for all 11 Arcade & Board games
 * across a full 365-day calendar year (20,075 stages/specs per year).
 *
 * Usage:
 *   pnpm generate:levels
 *   npx tsx scripts/generate-year-levels.ts --days 365 --stages 5 --year 2026
 *   npx tsx scripts/generate-year-levels.ts --out /tmp/year-levels.json
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  generateYearLevelPack,
  TOTAL_HORDE_ARCHETYPES,
} from '../apps/web/src/arcade-suite/game/levelGenerator';

function parseArg(flag: string, fallback: string): string {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1]!;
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
const totalRicochetStages = packs.reduce((sum, p) => sum + p.ricochet.length, 0);
const totalHordeSectors = packs.reduce((sum, p) => sum + p.horde.length, 0);
const totalGenericStages = packs.length * stagesPerGame * 7; // orbit, stack, merge, slice, carrom, ludo, classic_ludo

console.log(`Generated ${packs.length} daily level packs (${year}) in ${elapsedMs}ms:`);
console.log(`- Flip & Stick stages : ${totalFlipLevels}`);
console.log(`- Pocket Golf holes   : ${totalGolfHoles}`);
console.log(`- Ricochet Shot stages: ${totalRicochetStages}`);
console.log(`- Tiny Horde sectors  : ${totalHordeSectors} (${TOTAL_HORDE_ARCHETYPES} sector archetypes)`);
console.log(`- Other 7 games specs : ${totalGenericStages}`);
console.log(`- Total levels/stages : ${totalFlipLevels + totalGolfHoles + totalRicochetStages + totalHordeSectors + totalGenericStages}`);

if (outFile) {
  const resolved = path.resolve(process.cwd(), outFile);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  fs.writeFileSync(resolved, JSON.stringify(packs, null, 2), 'utf8');
  console.log(`Wrote full level pack JSON to ${resolved}`);
}
