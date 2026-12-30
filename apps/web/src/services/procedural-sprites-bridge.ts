import type { StudioSpriteEntry } from '@crickiq/game-engine';
import {
  PRO_SPRITE_MANIFEST,
  PRO_SPRITE_PACKS,
  PRO_SPRITE_REGISTRY,
  exportSpritePngDataUrl,
  exportSpriteSheetDataUrl,
  loadActorConfig,
  postStudioSyncToFrame,
  renderProceduralSprite,
  resetActorConfig,
  saveActorConfig,
  type ActorRole,
  type AssetManifestSpriteEntry,
  type StudioActorManifest,
  type StudioConfigMap,
  type StudioGameManifest,
} from '@alamiasoft/juicekit-pro-sprites';

export {
  PRO_SPRITE_MANIFEST,
  PRO_SPRITE_PACKS,
  PRO_SPRITE_REGISTRY,
  exportSpritePngDataUrl,
  exportSpriteSheetDataUrl,
  loadActorConfig,
  postStudioSyncToFrame,
  renderProceduralSprite,
  resetActorConfig,
  saveActorConfig,
  type ActorRole,
  type AssetManifestSpriteEntry,
  type StudioActorManifest,
  type StudioConfigMap,
  type StudioGameManifest,
};

export const PROCEDURAL_SPRITE_COUNT = PRO_SPRITE_MANIFEST.sprites.length;

export interface FactoryPoseSlot {
  anim: string;
  time: number;
}

const SLOT_KEYWORDS: ReadonlyArray<readonly string[]> = [
  ['idle', 'stand', 'hover', 'float'],
  ['walk', 'run', 'move', 'patrol', 'glide'],
  ['jump', 'leap', 'hop', 'rise'],
  ['fall', 'drop', 'dive', 'descend'],
  ['dash', 'slash', 'attack', 'charge', 'boost', 'spin', 'slam'],
  ['special', 'dash', 'slash', 'attack', 'boost', 'walk', 'run'],
  ['hit', 'hurt', 'damage', 'stun', 'tumble', 'ko'],
  ['celebrate', 'win', 'victory', 'pose', 'cheer', 'idle'],
];

/**
 * Deterministically maps an actor's available animations onto GamePad Factory's
 * standard 4x2 (8-frame) sprite sheet layout:
 *   [0,1]=idle/move  [2]=jump  [3]=fall  [4,5]=dash/attack  [6]=hit  [7]=celebrate
 */
export function buildFactorySpritePosePlan(actor: StudioActorManifest): FactoryPoseSlot[] {
  const animIds = actor.animations.map((a) => a.id).filter(Boolean);
  if (animIds.length === 0) {
    return Array.from({ length: 8 }, (_, idx) => ({
      anim: 'idle',
      time: Number((idx * 0.18).toFixed(3)),
    }));
  }

  const pickAnim = (keywords: readonly string[], slotIdx: number): string => {
    for (const kw of keywords) {
      const exact = animIds.find((id) => id.toLowerCase() === kw);
      if (exact) return exact;
    }
    for (const kw of keywords) {
      const partial = animIds.find((id) => id.toLowerCase().includes(kw));
      if (partial) return partial;
    }
    return animIds[slotIdx % animIds.length]!;
  };

  return SLOT_KEYWORDS.map((keywords, idx) => ({
    anim: pickAnim(keywords, idx),
    time: Number((0.12 + idx * 0.23).toFixed(3)),
  }));
}

export interface BakeFactorySheetOptions {
  frameW?: number;
  frameH?: number;
  scale?: number;
  dir?: 1 | -1;
}

export interface BakedFactorySpriteResult {
  dataUrl: string;
  entry: StudioSpriteEntry;
}

/**
 * Renders a procedural Canvas 2D actor into a transparent 4x2 (512x256 default)
 * spritesheet PNG compatible with StudioPackageRenderer & Visual Remix.
 */
export function bakeProceduralActorToFactorySheet(
  pack: StudioGameManifest,
  actor: StudioActorManifest,
  config: StudioConfigMap = actor.defaults,
  opts: BakeFactorySheetOptions = {}
): BakedFactorySpriteResult {
  if (typeof document === 'undefined') {
    throw new Error('bakeProceduralActorToFactorySheet requires a browser Canvas 2D environment.');
  }

  const cols = 4;
  const rows = 2;
  const frameW = opts.frameW ?? 128;
  const frameH = opts.frameH ?? 128;
  const scale = opts.scale ?? 0.62;
  const dir = opts.dir ?? 1;

  const canvas = document.createElement('canvas');
  canvas.width = cols * frameW;
  canvas.height = rows * frameH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to acquire Canvas 2D context for spritesheet bake.');
  }

  const poses = buildFactorySpritePosePlan(actor);
  poses.forEach((pose, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cellX = col * frameW;
    const cellY = row * frameH;

    ctx.save();
    ctx.beginPath();
    ctx.rect(cellX, cellY, frameW, frameH);
    ctx.clip();
    renderProceduralSprite(
      ctx,
      actor,
      cellX + frameW / 2,
      cellY + frameH * 0.54,
      scale,
      config,
      {
        anim: pose.anim,
        time: pose.time,
        dir,
        silhouette: false,
      }
    );
    ctx.restore();
  });

  const dataUrl = canvas.toDataURL('image/png');
  const factoryRole: 'hero' | 'enemy' = actor.role === 'hero' ? 'hero' : 'enemy';
  const id = `proc-${pack.id}-${actor.id}`;

  const entry: StudioSpriteEntry = {
    id,
    slug: id,
    name: `${actor.name} (${pack.shortName})`,
    role: factoryRole,
    description: actor.subtitle || `Procedural ${actor.role} baked from ${pack.name}.`,
    tags: ['procedural', pack.id, actor.role, 'baked'],
    atlasUrl: dataUrl,
    cols,
    rows,
    frameW,
    frameH,
    fps: 8,
    animations: {
      idle: [0, 1],
      move: [0, 1],
      jump: [2],
      fall: [3],
      dash: [4, 5],
      hit: [6],
      celebrate: [7],
    },
    author: pack.shortName,
    source: 'builtin',
  };

  return { dataUrl, entry };
}
