import fs from 'node:fs';
import path from 'node:path';
import type {
  CollectibleDef,
  MovingPlatformDef,
  PlatformerEnemyDef,
  PlatformerLevelDef,
  PlatformRectDef,
  SpikeZoneDef,
} from '../apps/web/src/games/milo-boomerang-run/platformerTypes';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STAGE_TITLES = [
  'Countertop Caper',
  'Pantry Vault',
  'Cheese Grate Heist',
  'Tin-Can Alley',
  'Skylight Pogo',
  'Zip-Line Chasm',
  'Rooftop Sweep',
  'Spice Rack Climb',
  'Syndicate Ambush',
  'Kettle Crossing',
  'Bakers Loft',
  'Whisker Dash',
];

const CHAPTER_THEMES = [
  'Kitchen Counters',
  'Pantry Shelves',
  'Sunlit Skylights',
  'Tin-Can Foundry',
  'Spice Towers',
  'Sunset Rooftops',
  'Clockwork Attic',
  'Bakery Boilers',
  'Cellar Grates',
  'Chimney Run',
  'Cheese Citadel',
  'Grand Syndicate',
];

function generatePlatformerLevels(count: number): PlatformerLevelDef[] {
  const rng = mulberry32(20261222);
  const levels: PlatformerLevelDef[] = [];

  for (let id = 1; id <= count; id++) {
    const chapter = Math.ceil(id / 10);
    const tier = Math.min(1, (id - 1) / (count - 1));
    const worldHeight = 760;
    const floorY = 640;

    const platforms: PlatformRectDef[] = [];
    const movingPlatforms: MovingPlatformDef[] = [];
    const spikes: SpikeZoneDef[] = [];
    const enemies: PlatformerEnemyDef[] = [];
    const collectibles: CollectibleDef[] = [];

    // Left boundary wall & spawn terrace
    platforms.push({ x: -40, y: 0, w: 40, h: worldHeight + 120, kind: 'solid' });
    platforms.push({ x: 0, y: floorY, w: 320, h: 160, kind: 'solid' });

    const spawn = { x: 96, y: floorY - 46 };
    let cursorX = 320;
    const numChunks = 3 + Math.min(3, Math.floor(chapter / 3)) + (id % 2);
    let keysPlaced = 0;

    for (let c = 0; c < numChunks; c++) {
      const chunkKind = (id + c * 2 + Math.floor(rng() * 3)) % 5;

      if (chunkKind === 0) {
        // Chunk 0: Grate Vault (Return-Magnet Key tucked behind a Boomerang-Permeable Grate!)
        const segW = 420;
        platforms.push({ x: cursorX, y: floorY, w: segW, h: 160, kind: 'solid' });
        // Raised roofed cage with steel grate on left
        const cageX = cursorX + 110;
        const cageY = floorY - 170;
        platforms.push({ x: cageX, y: cageY, w: 190, h: 24, kind: 'solid' });
        platforms.push({ x: cageX, y: cageY + 24, w: 20, h: 146, kind: 'grate' });
        platforms.push({ x: cageX + 170, y: cageY + 24, w: 20, h: 146, kind: 'grate' });

        // Key or coin cluster inside grate cage (must magnet-fetch with boomerang!)
        collectibles.push({
          x: cageX + 95,
          y: floorY - 64,
          kind: keysPlaced === 0 || (c === numChunks - 1 && keysPlaced < 2) ? 'key' : 'coin',
        });
        if (keysPlaced === 0 || (c === numChunks - 1 && keysPlaced < 2)) {
          keysPlaced += 1;
        }
        collectibles.push(
          { x: cageX + 58, y: cageY - 34, kind: 'coin' },
          { x: cageX + 132, y: cageY - 34, kind: 'coin' }
        );

        // Guard enemy patrolling on top of the cage roof
        enemies.push({
          x: cageX + 95,
          y: cageY - 28,
          kind: chapter >= 2 ? 'shield' : 'scout',
          patrolMinX: cageX + 24,
          patrolMaxX: cageX + 166,
          speed: 78 + Math.round(tier * 40),
          facing: -1,
        });

        cursorX += segW;
      } else if (chunkKind === 1) {
        // Chunk 1: Hover-Pogo High Shelf Climb!
        const segW = 410;
        platforms.push({ x: cursorX, y: floorY, w: segW, h: 160, kind: 'solid' });

        // Mid step + High Pogo Shelf
        const highY = floorY - 235;
        platforms.push({
          x: cursorX + 135,
          y: highY,
          w: 180,
          h: 24,
          kind: 'oneway',
        });
        // Optional helper lower ledge on early chapters
        if (chapter <= 2) {
          platforms.push({
            x: cursorX + 32,
            y: floorY - 115,
            w: 96,
            h: 20,
            kind: 'oneway',
          });
        }

        collectibles.push(
          { x: cursorX + 185, y: highY - 36, kind: 'coin' },
          {
            x: cursorX + 235,
            y: highY - 40,
            kind: keysPlaced === 0 ? 'key' : 'coin',
          },
          { x: cursorX + 280, y: highY - 36, kind: 'coin' }
        );
        if (keysPlaced === 0) keysPlaced += 1;

        enemies.push({
          x: cursorX + 220,
          y: floorY - 28,
          kind: rng() < 0.45 && chapter >= 3 ? 'jumper' : 'scout',
          patrolMinX: cursorX + 36,
          patrolMaxX: cursorX + segW - 36,
          speed: 88 + Math.round(tier * 45),
          facing: -1,
        });

        cursorX += segW;
      } else if (chunkKind === 2) {
        // Chunk 2: Zip-Recall Spike Chasm with floating bridge/platform!
        const gapW = 240 + Math.round(tier * 70);
        const landW = 200;

        // Hazard pit floor
        platforms.push({ x: cursorX, y: floorY + 70, w: gapW, h: 90, kind: 'solid' });
        spikes.push({ x: cursorX + 8, y: floorY + 46, w: gapW - 16, h: 24 });

        // Moving platform OR small stepping stone over chasm
        if (chapter >= 2) {
          movingPlatforms.push({
            x: cursorX + gapW * 0.5 - 52,
            y: floorY - 34,
            w: 104,
            h: 20,
            dx: Math.round(gapW * 0.24),
            dy: 0,
            speed: 1.2 + tier * 0.7,
            phase: rng() * Math.PI * 2,
          });
        } else {
          platforms.push({
            x: cursorX + gapW * 0.5 - 48,
            y: floorY - 22,
            w: 96,
            h: 20,
            kind: 'oneway',
          });
        }

        // Coin arc inviting Zip-Recall across the chasm!
        collectibles.push(
          { x: cursorX + gapW * 0.3, y: floorY - 115, kind: 'coin' },
          { x: cursorX + gapW * 0.5, y: floorY - 135, kind: 'coin' },
          { x: cursorX + gapW * 0.7, y: floorY - 115, kind: 'coin' }
        );

        // Landing terrace
        platforms.push({
          x: cursorX + gapW,
          y: floorY,
          w: landW,
          h: 160,
          kind: 'solid',
        });
        enemies.push({
          x: cursorX + gapW + landW * 0.55,
          y: floorY - 28,
          kind: chapter >= 2 ? 'shield' : 'scout',
          patrolMinX: cursorX + gapW + 28,
          patrolMaxX: cursorX + gapW + landW - 28,
          speed: 74 + Math.round(tier * 35),
          facing: -1,
        });

        cursorX += gapW + landW;
      } else if (chunkKind === 3) {
        // Chunk 3: Two-Tier Tin-Can Syndicate Arena (Backstab + Pogo Combo!)
        const segW = 460;
        platforms.push({ x: cursorX, y: floorY, w: segW, h: 160, kind: 'solid' });
        platforms.push({
          x: cursorX + 90,
          y: floorY - 125,
          w: 280,
          h: 22,
          kind: 'oneway',
        });

        // Shield mouse below, scout/jumper above
        enemies.push(
          {
            x: cursorX + 230,
            y: floorY - 28,
            kind: 'shield',
            patrolMinX: cursorX + 60,
            patrolMaxX: cursorX + segW - 60,
            speed: 80 + Math.round(tier * 40),
            facing: -1,
          },
          {
            x: cursorX + 210,
            y: floorY - 153,
            kind: chapter >= 4 ? 'jumper' : 'scout',
            patrolMinX: cursorX + 108,
            patrolMaxX: cursorX + 350,
            speed: 92 + Math.round(tier * 42),
            facing: 1,
          }
        );

        collectibles.push(
          { x: cursorX + 140, y: floorY - 165, kind: 'coin' },
          { x: cursorX + 230, y: floorY - 175, kind: 'coin' },
          { x: cursorX + 320, y: floorY - 165, kind: 'coin' }
        );

        cursorX += segW;
      } else {
        // Chunk 4: Vertical Elevator Shaft + Side Grate Key
        const segW = 400;
        platforms.push({ x: cursorX, y: floorY, w: segW, h: 160, kind: 'solid' });
        movingPlatforms.push({
          x: cursorX + 55,
          y: floorY - 130,
          w: 108,
          h: 20,
          dx: 0,
          dy: 88,
          speed: 1.35 + tier * 0.65,
          phase: rng() * Math.PI * 2,
        });

        // Upper balcony with grate pocket
        platforms.push({
          x: cursorX + 205,
          y: floorY - 210,
          w: 175,
          h: 24,
          kind: 'solid',
        });
        platforms.push({
          x: cursorX + 205,
          y: floorY - 320,
          w: 20,
          h: 110,
          kind: 'grate',
        });
        collectibles.push(
          { x: cursorX + 285, y: floorY - 255, kind: keysPlaced === 0 ? 'key' : 'coin' },
          { x: cursorX + 335, y: floorY - 255, kind: 'coin' }
        );
        if (keysPlaced === 0) keysPlaced += 1;

        enemies.push({
          x: cursorX + 290,
          y: floorY - 28,
          kind: chapter >= 3 ? 'shield' : 'scout',
          patrolMinX: cursorX + 195,
          patrolMaxX: cursorX + segW - 30,
          speed: 82 + Math.round(tier * 36),
          facing: -1,
        });

        cursorX += segW;
      }
    }

    // Ensure every stage has at least 1 key to unlock the Exit Vault!
    if (keysPlaced === 0) {
      collectibles.push({
        x: Math.round(cursorX * 0.62),
        y: floorY - 150,
        kind: 'key',
      });
    }

    // Final Exit Vault Terrace
    const exitTerraceW = 300;
    platforms.push({
      x: cursorX,
      y: floorY,
      w: exitTerraceW,
      h: 160,
      kind: 'solid',
    });
    const exit = { x: cursorX + 170, y: floorY };
    const worldWidth = cursorX + exitTerraceW;
    platforms.push({
      x: worldWidth,
      y: 0,
      w: 40,
      h: worldHeight + 120,
      kind: 'solid',
    });

    const parTimeSec = Math.round(14 + (worldWidth / 210) * 1.15);

    levels.push({
      id,
      name: `${STAGE_TITLES[(id - 1) % STAGE_TITLES.length]} ${id}`,
      chapterLabel: `Ch.${chapter} · ${CHAPTER_THEMES[(chapter - 1) % CHAPTER_THEMES.length]}`,
      worldWidth,
      worldHeight,
      spawn,
      exit,
      parTimeSec,
      hint: 'Throw through grates to Magnet-Fetch Keys, Hold/Tap Hover to Pogo off your boomerang, and tap Zip to warp mid-air!',
      platforms,
      movingPlatforms,
      spikes,
      enemies,
      collectibles,
    });
  }

  return levels;
}

const outDir = path.resolve(process.cwd(), 'src/rangplatformer');
fs.mkdirSync(outDir, { recursive: true });
const levels = generatePlatformerLevels(120);
fs.writeFileSync(
  path.join(outDir, 'seededPlatformerLevels.json'),
  JSON.stringify(levels, null, 2)
);
console.log(`Seeded Boomerang Platformer: ${levels.length} stages`);
