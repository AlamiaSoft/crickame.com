import type { SpriteSheetConfig, SpriteSheetFrame } from '../creator-studio/gameSpec';

export type StudioSpriteRole = 'hero' | 'enemy' | 'collectible' | 'prop';

export interface StudioSpriteEntry {
  id: string;
  slug: string;
  name: string;
  role: StudioSpriteRole;
  description: string;
  tags: readonly string[];
  atlasUrl: string;
  cols: number;
  rows: number;
  frameW: number;
  frameH: number;
  fps: number;
  byteSize?: number;
  animations: Record<string, readonly number[]>;
  author: string;
  source: 'builtin' | 'community' | 'user';
  defaultForGameSlug?: string;
}

export const STUDIO_SPRITE_LIBRARY: readonly StudioSpriteEntry[] = [
  {
    id: 'cat-climber',
    slug: 'cat-climber',
    name: 'Cat Climber',
    role: 'hero',
    description: 'Agile orange tabby adventurer wearing a cyan bandana — 8-pose 4×2 sheet for climbers and platformers.',
    tags: ['cat', 'platformer', 'tower', 'animal', 'cute', 'runner'],
    atlasUrl: '/assets/sprites/cat-climber.png',
    cols: 4,
    rows: 2,
    frameW: 128,
    frameH: 128,
    fps: 8,
    byteSize: 81150,
    animations: {
      idle: [0, 1],
      move: [0, 1],
      jump: [2],
      fall: [3],
      claw_hang: [4, 5],
      tumble: [6],
      celebrate: [7],
      hit: [6],
    },
    author: 'GamePad Factory',
    source: 'builtin',
    defaultForGameSlug: 'cat-jump',
  },
] as const;

export function listStudioSprites(
  filter?: { role?: StudioSpriteRole; query?: string },
  extra: readonly StudioSpriteEntry[] = []
): StudioSpriteEntry[] {
  const bySlug = new Map<string, StudioSpriteEntry>();
  for (const s of STUDIO_SPRITE_LIBRARY) {
    bySlug.set(s.slug, s);
  }
  for (const s of extra) {
    if (s && s.slug && s.atlasUrl) {
      bySlug.set(s.slug, s);
    }
  }
  const q = filter?.query?.trim().toLowerCase() ?? '';
  return Array.from(bySlug.values()).filter((s) => {
    if (filter?.role && s.role !== filter.role) return false;
    if (q) {
      const hay = `${s.name} ${s.slug} ${s.description} ${s.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function getStudioSpriteById(
  idOrSlug: string,
  extra: readonly StudioSpriteEntry[] = []
): StudioSpriteEntry | undefined {
  const clean = (idOrSlug || '').trim().toLowerCase();
  if (!clean) return undefined;
  return listStudioSprites(undefined, extra).find(
    (s) => s.id.toLowerCase() === clean || s.slug.toLowerCase() === clean
  );
}

/**
 * Converts any StudioSpriteEntry into a GameSpecV1 SpriteSheetConfig
 * so selecting animated sprites in Creator Studio binds cleanly onto any game.
 */
export function toGameSpecSpriteSheetConfig(entry: StudioSpriteEntry): SpriteSheetConfig {
  const total = Math.max(1, entry.cols * entry.rows);
  const frames: SpriteSheetFrame[] = [];
  for (let idx = 0; idx < total; idx++) {
    const col = idx % entry.cols;
    const row = Math.floor(idx / entry.cols);
    frames.push({
      x: col * entry.frameW,
      y: row * entry.frameH,
      w: entry.frameW,
      h: entry.frameH,
      anchorX: 0.5,
      anchorY: 0.9,
    });
  }

  const pickPair = (seq?: readonly number[]): [number, number] | undefined => {
    if (!seq || seq.length === 0) return undefined;
    return [seq[0]!, seq[seq.length - 1]!];
  };

  return {
    atlasUrl: entry.atlasUrl,
    frameW: entry.frameW,
    frameH: entry.frameH,
    frames,
    fps: entry.fps,
    animations: {
      idle: pickPair(entry.animations.idle) ?? [0, 0],
      move: pickPair(entry.animations.move) ?? pickPair(entry.animations.idle) ?? [0, 0],
      jump: pickPair(entry.animations.jump),
      hit: pickPair(entry.animations.hit) ?? pickPair(entry.animations.tumble),
    },
  };
}
