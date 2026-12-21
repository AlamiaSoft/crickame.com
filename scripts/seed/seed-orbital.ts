import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  generateSeededWorldStages,
  parseSeederCliArgs,
} from './seedGenerator';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const { count, seed } = parseSeederCliArgs(
  process.argv.slice(2),
  120,
  'orbital-campaign-v1'
);

const output = generateSeededWorldStages('orbital', count, seed);
const targetPath = resolve(
  __dirname,
  '../../apps/web/src/games/orbital-defense/seededOrbitalStages.json'
);

mkdirSync(dirname(targetPath), { recursive: true });
writeFileSync(targetPath, `${JSON.stringify(output, null, 2)}\n`, 'utf-8');

const bossCount = output.stages.filter((s) => s.isBossStage).length;
const mutators = new Set(
  output.stages.map((s) => s.dynamics?.mutatorName).filter(Boolean)
);

console.log(
  `[seed:orbital] Generated ${output.count} unique stages (${bossCount} bosses, ${mutators.size} dynamics) with seed "${output.seed}" -> ${targetPath}`
);
