import { describe, expect, it } from 'vitest';
import {
  PRO_SPRITE_MANIFEST,
  PRO_SPRITE_PACKS,
  PRO_SPRITE_REGISTRY,
  PROCEDURAL_SPRITE_COUNT,
  buildFactorySpritePosePlan,
} from '../src/services/procedural-sprites-bridge';

describe('procedural-sprites-bridge', () => {
  it('discovers all 17 procedural sprites across 6 packs with unique rendererIds', () => {
    expect(PROCEDURAL_SPRITE_COUNT).toBe(17);
    expect(PRO_SPRITE_PACKS).toHaveLength(6);
    expect(PRO_SPRITE_PACKS.map((p) => p.id)).toEqual([
      'pink-heist',
      'pink-painter',
      'pink-trails',
      'blink-katana',
      'aegis-drift',
      'sling-knight',
    ]);

    const ids = PRO_SPRITE_MANIFEST.sprites.map((s) => s.rendererId);
    expect(new Set(ids).size).toBe(17);
    for (const sprite of PRO_SPRITE_MANIFEST.sprites) {
      expect(sprite.kind).toBe('procedural');
    }
  });

  it('resolves procedural actors by rendererId from PRO_SPRITE_REGISTRY', () => {
    const ronin = PRO_SPRITE_REGISTRY.getSpriteByRendererId('blink-katana:cyber-ronin');
    const noir = PRO_SPRITE_REGISTRY.getSpriteByRendererId('pink-heist:noir-velvet');
    expect(ronin).toBeDefined();
    expect(ronin?.role).toBe('hero');
    expect(noir).toBeDefined();
    expect(noir?.role).toBe('hero');
  });

  it('builds a valid 8-slot 4x2 factory pose plan for every actor', () => {
    for (const pack of PRO_SPRITE_PACKS) {
      for (const actor of pack.actors) {
        const plan = buildFactorySpritePosePlan(actor);
        expect(plan).toHaveLength(8);
        const allowed = new Set(actor.animations.map((a) => a.id));
        for (const slot of plan) {
          if (allowed.size > 0) {
            expect(allowed.has(slot.anim)).toBe(true);
          } else {
            expect(slot.anim).toBe('idle');
          }
          expect(Number.isFinite(slot.time)).toBe(true);
        }
      }
    }
  });
});
