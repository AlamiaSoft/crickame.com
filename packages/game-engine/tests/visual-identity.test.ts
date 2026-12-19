import { describe, expect, it } from 'vitest';
import {
  CRITTERLINK_CRITTERS,
  CRITTERLINK_ISLANDS,
  CRITTERLINK_WORLDS,
  STUDIO_VISUAL_IDENTITIES,
  VISUAL_ASSET_RECIPES,
  compileVisualAssetPrompt,
  computeCritterMood,
  critterMoodToFrameIndex,
  getCritterPairForIsland,
  getCritterlinkBakedDistance,
  getCritterlinkBakedHint,
  getCritterlinkIslandName,
  getCritterlinkWorldForIndex,
  getVisualIdentityByGameId,
} from '../src';

describe('Game Visual Studio — Visual Identity & Prompt Compiler', () => {
  it('registers all 4 starter Art Bibles with approved asset refs', () => {
    const ids = STUDIO_VISUAL_IDENTITIES.map((i) => i.gameId);
    expect(ids).toContain('critterlink');
    expect(ids).toContain('orbitlink');
    expect(ids).toContain('brickit');
    expect(ids).toContain('cat-jump');
    expect(VISUAL_ASSET_RECIPES.length).toBeGreaterThanOrEqual(8);

    const critterBible = getVisualIdentityByGameId('critterlink');
    expect(critterBible).toBeDefined();
    expect(critterBible!.approvedAssets.length).toBe(4);
    for (const ref of critterBible!.approvedAssets) {
      expect(ref.url.startsWith('/assets/critterlink/')).toBe(true);
    }
  });

  it('compiles expression_strip prompts with chroma-key background and GTX 1080 Ti FP16 hints', () => {
    const bible = getVisualIdentityByGameId('critterlink')!;
    const compiled = compileVisualAssetPrompt({
      identity: bible,
      recipe: 'expression_strip',
      subject: 'Pip the Woodland Fox',
      frameCount: 4,
    });

    expect(compiled.gameId).toBe('critterlink');
    expect(compiled.chromaBackgroundHex).toBe('#FF00FF');
    expect(compiled.positivePrompt).toContain('#FF00FF');
    expect(compiled.positivePrompt).toContain('Pip the Woodland Fox');
    expect(compiled.negativePrompt).toContain('overlapping frames');
    expect(compiled.frameGrid).toEqual({ cols: 4, rows: 1 });
    expect(compiled.comfySettings.targetGpu).toContain('GTX 1080 Ti');
    expect(compiled.comfySettings.precision).toBe('fp16');
    expect(compiled.comfySettings.avoidFlags).toContain('--fp8');
    expect(compiled.comfySettings.avoidFlags).toContain('--bf16');
  });

  it('compiles world_backdrop without chroma-key background', () => {
    const bible = getVisualIdentityByGameId('critterlink')!;
    const compiled = compileVisualAssetPrompt({
      identity: bible,
      recipe: 'world_backdrop',
      subject: 'Sunlit Meadow Sanctuary',
    });

    expect(compiled.chromaBackgroundHex).toBeNull();
    expect(compiled.positivePrompt).toContain('central 60% calm');
  });
});

describe('Critterlink Standalone Engine & Emotional State', () => {
  it('exposes 40 progressive islands across 4 warm woodland biomes with baked solutions', () => {
    expect(CRITTERLINK_ISLANDS.length).toBe(40);
    expect(CRITTERLINK_WORLDS.length).toBe(4);
    expect(CRITTERLINK_CRITTERS.length).toBe(6);

    const w0 = getCritterlinkWorldForIndex(0);
    const w1 = getCritterlinkWorldForIndex(10);
    const w2 = getCritterlinkWorldForIndex(20);
    const w3 = getCritterlinkWorldForIndex(30);
    expect(new Set([w0.id, w1.id, w2.id, w3.id]).size).toBe(4);

    for (const island of CRITTERLINK_ISLANDS) {
      expect(island.solutionRots).toBeDefined();
      const dist = getCritterlinkBakedDistance(island.tiles, island.solutionRots!);
      expect(dist).toBeGreaterThan(0);
      const hint = getCritterlinkBakedHint(island.tiles, island.source, island.relay, island.solutionRots!);
      expect(hint).not.toBeNull();
      expect(getCritterlinkIslandName(island.id).length).toBeGreaterThan(2);

      const pair = getCritterPairForIsland(island.id);
      expect(pair.waiting.id).not.toBe(pair.friend.id);
    }
  });

  it('maps live flux progress to expressive critter mood frames 0..3', () => {
    expect(computeCritterMood(0, false, false)).toBe('stranded');
    expect(computeCritterMood(0.4, true, false)).toBe('hopeful');
    expect(computeCritterMood(0.8, true, false)).toBe('excited');
    expect(computeCritterMood(1, true, true)).toBe('celebrating');

    expect(critterMoodToFrameIndex('stranded')).toBe(0);
    expect(critterMoodToFrameIndex('hopeful')).toBe(1);
    expect(critterMoodToFrameIndex('excited')).toBe(2);
    expect(critterMoodToFrameIndex('celebrating')).toBe(3);
  });
});
