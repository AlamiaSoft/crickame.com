import { describe, expect, it } from 'vitest';
import {
  CRITTERLINK_BOAT_URL,
  CRITTERLINK_CRITTERS,
  CRITTERLINK_ISLANDS,
  CRITTERLINK_STAGES,
  CRITTERLINK_WORLDS,
  STUDIO_VISUAL_IDENTITIES,
  VISUAL_ASSET_RECIPES,
  compileVisualAssetPrompt,
  computeCritterMood,
  critterMoodToFrameIndex,
  designDeterministicJourneyFromPrompt,
  evaluateCritterlinkZone,
  findZoneWalkPath,
  getCritterPairForIsland,
  getCritterlinkBakedDistance,
  getCritterlinkBakedHint,
  getCritterlinkIslandName,
  getCritterlinkWorldForIndex,
  getTileRotationsNeeded,
  getVisualIdentityByGameId,
  getZoneBakedHint,
  verifyCritterlinkStage,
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
    expect(critterBible!.approvedAssets.length).toBe(13);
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
    expect(compiled.comfySettings.comfyBuild).toContain('cu126');
    expect(compiled.comfySettings.modelFamily).toBe('sd15');
    expect(compiled.comfySettings.batchSize).toBe(1);
    expect(compiled.comfySettings.recommendedCheckpoint).toContain('dreamshaper_8');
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

  it('compiles walk_directional_sheet as a 4x3 chroma-key multi-directional sheet', () => {
    const bible = getVisualIdentityByGameId('critterlink')!;
    const compiled = compileVisualAssetPrompt({
      identity: bible,
      recipe: 'walk_directional_sheet',
      subject: 'Hazel the Mother Hen',
    });

    expect(compiled.chromaBackgroundHex).toBe('#FF00FF');
    expect(compiled.frameGrid).toEqual({ cols: 4, rows: 3 });
    expect(compiled.positivePrompt).toContain('3-row by 4-column');
  });

  it('compiles tileset_modular_platformer as a 4x2 SD 1.5 chroma-key autotile pack', () => {
    const bible = getVisualIdentityByGameId('critterlink')!;
    const compiled = compileVisualAssetPrompt({
      identity: bible,
      recipe: 'tileset_modular_platformer',
      subject: 'Sunlit Meadow Cliffs & Bridges',
    });

    expect(compiled.chromaBackgroundHex).toBe('#FF00FF');
    expect(compiled.frameGrid).toEqual({ cols: 4, rows: 2 });
    expect(compiled.comfySettings.width).toBe(768);
    expect(compiled.comfySettings.height).toBe(512);
    expect(compiled.positivePrompt).toContain('4-column by 2-row');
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

  it('provides 6 distinct critter sheets, boat prop, and 40 verified multi-zone campaign stages', () => {
    expect(CRITTERLINK_BOAT_URL).toBe('/assets/critterlink/wooden-ferry-boat.jpg');
    expect(new Set(CRITTERLINK_CRITTERS.map((c) => c.sheetUrl)).size).toBe(6);
    expect(CRITTERLINK_STAGES.length).toBe(40);

    // Distinct backdrop URLs across all 4 biomes
    expect(new Set(CRITTERLINK_WORLDS.map((w) => w.backdropUrl)).size).toBe(4);

    // Stage 1 stars Hazel the Mother Hen -> Baby Chicks in Nest (onboarding stage)
    expect(CRITTERLINK_STAGES[0]!.travelerId).toBe('hazel-hen');
    expect(CRITTERLINK_STAGES[0]!.destinationId).toBe('chicks-nest');
    expect(CRITTERLINK_STAGES[0]!.zones.length).toBe(1);
    expect(CRITTERLINK_STAGES[0]!.flyoverCaptions?.length).toBe(3);

    // Stage 2 introduces brook wooden bridges & waypoints on a distinct backdrop
    expect(CRITTERLINK_STAGES[1]!.zones[0]!.terrain.flat()).toContain('brook');
    expect(CRITTERLINK_STAGES[1]!.zones[0]!.waypoints.length).toBeGreaterThanOrEqual(1);
    expect(CRITTERLINK_STAGES[1]!.backdropUrl).not.toBe(CRITTERLINK_STAGES[0]!.backdropUrl);

    // Stage 3 introduces 2-zone river ferry journeys early!
    const stage3 = CRITTERLINK_STAGES[2]!;
    expect(stage3.zones.length).toBe(2);
    expect(stage3.zones[0]!.transitionToNext?.kind).toBe('ferry');
    expect(stage3.backdropUrl).not.toBe(CRITTERLINK_STAGES[1]!.backdropUrl);

    // Grand multi-zone journeys reach 6, 7, 9, and 12 zones!
    expect(CRITTERLINK_STAGES[39]!.zones.length).toBe(12);
    expect(JSON.stringify(CRITTERLINK_STAGES[39]!).length).toBeLessThan(64 * 1024);
    expect(CRITTERLINK_STAGES.some((s) => s.zones.length === 6)).toBe(true);
    expect(CRITTERLINK_STAGES.some((s) => s.zones.length === 7)).toBe(true);

    // Straight-tile symmetry invariant for hints
    expect(getTileRotationsNeeded('straight', 0, 2)).toBe(0);
    expect(getTileRotationsNeeded('straight', 1, 3)).toBe(0);
    expect(getTileRotationsNeeded('straight', 0, 1)).toBe(1);

    for (const stage of CRITTERLINK_STAGES) {
      const check = verifyCritterlinkStage(stage);
      expect(check.valid, `Stage ${stage.id}: ${check.errors.join(', ')}`).toBe(true);
      expect(check.totalPar).toBeGreaterThan(0);

      for (const zone of stage.zones) {
        const startEval = evaluateCritterlinkZone(zone, zone.tiles);
        expect(startEval.isSolved).toBe(false);
        const hint = getZoneBakedHint(zone, zone.tiles);
        expect(hint).not.toBeNull();
        expect([1, 2, 3]).toContain(hint!.rotationsNeeded);

        const solvedGrid = zone.tiles.map((row, r) =>
          row.map((tile, c) => ({ ...tile, rot: zone.solutionRots[r]![c]! })),
        );
        const walk = findZoneWalkPath(zone, solvedGrid);
        expect(walk.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('AI / Game Director compiles natural-language story prompts into verified multi-zone stages', () => {
    const res = designDeterministicJourneyFromPrompt(
      'Hazel the mother hen crossing a 2-zone river ferry and wooden bridges to reach her baby chicks',
      4242,
    );
    expect(res.interpreted.travelerId).toBe('hazel-hen');
    expect(res.interpreted.destinationId).toBe('chicks-nest');
    expect(res.interpreted.zoneCount).toBe(2);
    expect(res.interpreted.transitionKind).toBe('ferry');
    expect(res.interpreted.includeBrook).toBe(true);
    expect(verifyCritterlinkStage(res.stage).valid).toBe(true);

    const epic = designDeterministicJourneyFromPrompt('Pip fox 6 zones river ferry to Bramble owl', 8888);
    expect(epic.interpreted.zoneCount).toBe(6);
    expect(epic.stage.zones.length).toBe(6);
    expect(verifyCritterlinkStage(epic.stage).valid).toBe(true);

    // Vertical climb journey support (Stage 4 + AI Director vertical detection)
    const verticalStages = CRITTERLINK_STAGES.filter((s) => s.journeyAxis === 'vertical');
    expect(verticalStages.length).toBeGreaterThanOrEqual(5);
    expect(CRITTERLINK_STAGES[3]!.journeyAxis).toBe('vertical');
    expect(CRITTERLINK_STAGES[3]!.zones.length).toBe(2);
    for (const vs of verticalStages) {
      expect(verifyCritterlinkStage(vs).valid).toBe(true);
      expect(vs.zones[0]!.entry.dir).toBe(2);
      expect(vs.zones[0]!.exit.dir).toBe(0);
    }

    const vertPrompt = designDeterministicJourneyFromPrompt('Vertical mountain climb 2-zone journey for Pip fox', 5555);
    expect(vertPrompt.interpreted.journeyAxis).toBe('vertical');
    expect(vertPrompt.stage.journeyAxis).toBe('vertical');
    expect(verifyCritterlinkStage(vertPrompt.stage).valid).toBe(true);
  });
});
