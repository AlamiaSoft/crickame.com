import { describe, expect, it } from 'vitest';
import {
  CAT_JUMP_PACKAGE,
  FACTORY_CATALOG_PACKAGES,
  GAME_CATALOG,
  HARVESTED_GAME_WORLDS,
  STUDIO_ENTITY_REGISTRY,
  STUDIO_FX_REGISTRY,
  STUDIO_MIGRATION_AUDIT,
  STUDIO_PROJECT_CATALOG,
  STUDIO_UI_REGISTRY,
  STUDIO_WORLD_PRESETS,
  STUDIO_WORLD_REGISTRY,
  certifyGamePackage,
  createStudioSimulation,
  designDeterministicFxFromPrompt,
  designDeterministicUiThemeFromPrompt,
  forkGamePackageV2,
  getStudioProjectById,
  getStudioWorldRegistryEntry,
  getStudioWorkspaceStats,
  listStudioEntities,
  listStudioFxPresets,
  listStudioProjects,
  listStudioUiThemes,
  listStudioWorldRegistry,
  patchProjectSlot,
  proposeProjectSlotEditFromPrompt,
  resetProjectSlot,
  searchStudioRegistries,
} from '../src';

describe('Unified Creator Studio Registries & Project Manifests', () => {
  it('combines all 10 built-in presets and 8 harvested game worlds in STUDIO_WORLD_REGISTRY', () => {
    expect(STUDIO_WORLD_PRESETS).toHaveLength(10);
    expect(HARVESTED_GAME_WORLDS).toHaveLength(8);
    expect(STUDIO_WORLD_REGISTRY).toHaveLength(18);

    const classicCosmos = getStudioWorldRegistryEntry('orbit-classic-cosmos');
    expect(classicCosmos).toBeDefined();
    expect(classicCosmos?.sourceGameId).toBe('orbit-snap');
    expect(classicCosmos?.templateKind).toBe('game_import');
    expect(classicCosmos?.worldSpec.environment.biomeId).toBe('space');

    const imports = listStudioWorldRegistry({ source: 'game_import' });
    expect(imports).toHaveLength(8);
    expect(imports.some((w) => w.id === 'hellfire-citadel')).toBe(true);
    expect(imports.some((w) => w.id === 'arcade3d-warm-music-studio')).toBe(true);
  });

  it('keeps Entity, Material, FX (ambient vs gameplay), and UI registries populated with accurate provenance', () => {
    expect(STUDIO_ENTITY_REGISTRY.length).toBeGreaterThanOrEqual(20);
    expect(listStudioEntities({ kind: 'materials' }).length).toBeGreaterThanOrEqual(8);
    expect(listStudioEntities({ sourceGameId: 'tiny-horde' })).toHaveLength(7);

    const ambientFx = listStudioFxPresets({ fxSystem: 'ambient' });
    const gameplayFx = listStudioFxPresets({ fxSystem: 'gameplay' });
    expect(ambientFx.length).toBeGreaterThanOrEqual(4);
    expect(gameplayFx.length).toBeGreaterThanOrEqual(8);
    expect(gameplayFx.some((f) => f.id === 'fx-orbit-flame-comet')).toBe(true);

    expect(STUDIO_UI_REGISTRY.length).toBeGreaterThanOrEqual(8);
    expect(listStudioUiThemes({ category: 'lighting_preset' })).toHaveLength(3);

    const searchRes = searchStudioRegistries('orbit');
    expect(searchRes.worlds.some((w) => w.id === 'orbit-classic-cosmos')).toBe(true);
    expect(searchRes.fx.some((f) => f.sourceGameId === 'orbit-snap')).toBe(true);
  });

  it('represents every Factory V2 game and every standalone GAME_CATALOG entry honestly without false editability', () => {
    for (const pkg of FACTORY_CATALOG_PACKAGES) {
      const proj = getStudioProjectById(`factory:${pkg.slug}`);
      expect(proj).toBeDefined();
      expect(proj?.kind).toBe('factory_v2');
      expect(proj?.editability).toBe('native_editable');
    }

    const orbitStandalone = getStudioProjectById('game:orbit-snap');
    expect(orbitStandalone).toBeDefined();
    expect(orbitStandalone?.kind).toBe('adapted_native');
    expect(orbitStandalone?.editability).toBe('adapted_editable');
    expect(orbitStandalone?.provenance.pilotWave).toBe('mvp_pilot');

    const domino = getStudioProjectById('game:domino-spark');
    expect(domino?.rendererFamily).toBe('three3d');
    expect(domino?.editability).toBe('adapted_editable');
    expect(domino?.provenance.pilotWave).toBe('mvp_pilot');

    const dailyFlip = getStudioProjectById('game:daily-flip');
    expect(dailyFlip?.editability).toBe('adapted_editable');
    const gridlock = getStudioProjectById('game:gridlock');
    expect(gridlock?.editability).toBe('adapted_editable');

    const brickit = getStudioProjectById('game:brickit');
    expect(brickit?.editability).toBe('adapted_editable');

    const kidsZone = getStudioProjectById('game:kids-zone');
    expect(kidsZone?.editability).toBe('reference_only');
    const bhabi = getStudioProjectById('game:bhabi-thulla');
    expect(bhabi?.editability).toBe('reference_only');
    const rung = getStudioProjectById('game:rung');
    expect(rung?.editability).toBe('reference_only');

    const catJumpSet = new Set(FACTORY_CATALOG_PACKAGES.map((p) => p.slug));
    const expectedStandalone = GAME_CATALOG.filter((g) => !catJumpSet.has(g.id)).length;
    expect(listStudioProjects({ editability: 'reference_only' })).toHaveLength(3);
    expect(listStudioProjects({ editability: 'adapted_editable' })).toHaveLength(expectedStandalone - 3);
    expect(STUDIO_MIGRATION_AUDIT.length).toBeGreaterThanOrEqual(8);
  });

  it('enforces immutable baselines, registry checks, pinned snapshots & reset on patchProjectSlot()', () => {
    const catProj = getStudioProjectById('factory:cat-jump')!;
    const classicCosmos = getStudioWorldRegistryEntry('orbit-classic-cosmos')!;

    const wrongReg = patchProjectSlot(catProj, 'world.backdrop', {
      registry: 'fx',
      assetId: 'fx-ambient-stars',
      version: 1,
    });
    expect(wrongReg.ok).toBe(false);

    // Protected COPPA / External boundary games still block slot patching
    const kidsProj = getStudioProjectById('game:kids-zone')!;
    const blockedRef = patchProjectSlot(kidsProj, 'world.backdrop', {
      registry: 'world',
      assetId: 'ocean',
      version: 1,
    });
    expect(blockedRef.ok).toBe(false);

    const bhabiProj = getStudioProjectById('game:bhabi-thulla')!;
    const blockedBhabi = patchProjectSlot(bhabiProj, 'ui.theme', {
      registry: 'ui_theme',
      assetId: 'ui-theme-cosmic-sapphire',
      version: 1,
    });
    expect(blockedBhabi.ok).toBe(false);

    // Phase 5 Wave A/B/C adapted standalone games accept non-destructive World/FX/Cue patches
    const brickitProj = getStudioProjectById('game:brickit')!;
    const patchedBrickit = patchProjectSlot(
      brickitProj,
      'world.backdrop',
      { registry: 'world', assetId: 'volcano', version: 1 },
      getStudioWorldRegistryEntry('volcano')!.worldSpec,
      'WaveATester'
    );
    expect(patchedBrickit.ok).toBe(true);

    const eightBallProj = getStudioProjectById('game:eight-ball-legend')!;
    const patchedPoolCue = patchProjectSlot(
      eightBallProj,
      'entity.primary',
      { registry: 'entity', assetId: 'cue-walnut-sovereign', version: 1 },
      undefined,
      'WaveATester'
    );
    expect(patchedPoolCue.ok).toBe(true);

    const flooditProj = getStudioProjectById('game:floodit')!;
    const patchedFloodit = patchProjectSlot(
      flooditProj,
      'world.backdrop',
      { registry: 'world', assetId: 'ocean', version: 1 },
      getStudioWorldRegistryEntry('ocean')!.worldSpec,
      'WaveBTester'
    );
    expect(patchedFloodit.ok).toBe(true);

    const mergeRushProj = getStudioProjectById('game:merge-rush')!;
    const patchedMergeRush = patchProjectSlot(
      mergeRushProj,
      'ui.theme',
      { registry: 'ui_theme', assetId: 'ui-theme-daylight-paper', version: 1 },
      undefined,
      'WaveCTester'
    );
    expect(patchedMergeRush.ok).toBe(true);

    // Phase 2 MVP Pilot allows patching adapted_editable slots while keeping reference_only entity slot locked
    const orbitProj = getStudioProjectById('game:orbit-snap')!;
    const blockedOrbitEntity = patchProjectSlot(orbitProj, 'entity.primary', {
      registry: 'entity',
      assetId: 'sprite-astro-fox',
      version: 1,
    });
    expect(blockedOrbitEntity.ok).toBe(false);

    const patchedOrbit = patchProjectSlot(
      orbitProj,
      'world.backdrop',
      { registry: 'world', assetId: 'volcano', version: 1 },
      getStudioWorldRegistryEntry('volcano')!.worldSpec,
      'PilotTester'
    );
    expect(patchedOrbit.ok).toBe(true);
    expect(patchedOrbit.manifest.projectId).toBe('draft:orbit-snap');
    expect(orbitProj.slots.find((s) => s.slotId === 'world.backdrop')?.activeRef).toBeUndefined();

    // Cross-game reuse: apply Orbit Snap Classic Cosmos onto Cat Jump Factory V2 & verify certification
    const forkedCat = forkGamePackageV2(CAT_JUMP_PACKAGE, {
      title: 'Cosmos Cat Climber',
      world: classicCosmos.worldSpec,
      worldAssetSlug: classicCosmos.slug,
    });
    expect(forkedCat.errors).toEqual([]);
    expect(certifyGamePackage(forkedCat.pkg)).toMatchObject({ certified: true, score: 100 });
    const sim = createStudioSimulation(forkedCat.pkg, { seed: 'cosmos-cat-test' });
    expect(sim.getSnapshot().scene?.world?.id).toBe('orbit-classic-cosmos');

    const patched = patchProjectSlot(
      catProj,
      'world.backdrop',
      { registry: 'world', assetId: classicCosmos.id, version: 1 },
      classicCosmos.worldSpec,
      'TestCreator'
    );
    expect(patched.ok).toBe(true);
    expect(patched.manifest.projectId).toBe('draft:cat-jump');
    expect(patched.manifest.provenance.isOfficialBaseline).toBe(false);
    expect(patched.manifest.provenance.parentProjectId).toBe('factory:cat-jump');
    expect(patched.manifest.pinnedSnapshots['world:orbit-classic-cosmos@1']).toBeDefined();

    // Baseline stays untouched
    expect(catProj.provenance.isOfficialBaseline).toBe(true);
    expect(catProj.slots[0]?.activeRef).toBeUndefined();

    const reset = resetProjectSlot(patched.manifest, 'world.backdrop');
    expect(reset.slots.find((s) => s.slotId === 'world.backdrop')?.activeRef).toBeUndefined();
  });

  it('computes accurate workspace stats matching live registries', () => {
    const stats = getStudioWorkspaceStats();
    expect(stats.totalProjects).toBe(STUDIO_PROJECT_CATALOG.length);
    expect(stats.worldCount).toBe(STUDIO_WORLD_REGISTRY.length);
    expect(stats.harvestedWorldCount).toBe(HARVESTED_GAME_WORLDS.length);
    expect(stats.entityAndMaterialCount).toBe(STUDIO_ENTITY_REGISTRY.length);
    expect(stats.fxCount).toBe(STUDIO_FX_REGISTRY.length);
    expect(stats.uiComponentCount).toBe(STUDIO_UI_REGISTRY.length);
    expect(stats.totalReusableAssets).toBe(
      STUDIO_WORLD_REGISTRY.length +
        STUDIO_ENTITY_REGISTRY.length +
        STUDIO_FX_REGISTRY.length +
        STUDIO_UI_REGISTRY.length
    );
  });

  it('supports Phase 4 project-aware AI Director across FX, UI, Orbit Snap, Domino Spark 3D & locked slots', () => {
    const fxPlan = designDeterministicFxFromPrompt(
      'Fiery inferno comet trail with golden embers',
      STUDIO_FX_REGISTRY.find((f) => f.id === 'fx-orbit-flame-comet')
    );
    expect(fxPlan.fx.primaryColor).toBe('#FB7185');
    expect(fxPlan.fx.version).toBeGreaterThanOrEqual(2);

    const uiPlan = designDeterministicUiThemeFromPrompt(
      'Daylight paper accessible clean white HUD with emerald accent',
      STUDIO_UI_REGISTRY[0]
    );
    expect(uiPlan.uiTheme.tokens.bgVoid).toBe('#F6F8FC');
    expect(uiPlan.uiTheme.tokens.primary).toBe('#34D399');

    const orbitProj = getStudioProjectById('game:orbit-snap')!;
    const orbitProposal = proposeProjectSlotEditFromPrompt(
      orbitProj,
      'Transform Orbit Snap into a fiery volcanic cosmos with golden ember trails and warm UI theme'
    );
    expect(orbitProposal.appliedSlots).toContain('world.backdrop');
    expect(orbitProposal.appliedSlots).toContain('fx.gameplay');
    expect(orbitProposal.appliedSlots).toContain('ui.theme');
    expect(orbitProposal.manifest.provenance.isOfficialBaseline).toBe(false);
    expect(orbitProj.provenance.isOfficialBaseline).toBe(true);

    const dominoProj = getStudioProjectById('game:domino-spark')!;
    const dominoProposal = proposeProjectSlotEditFromPrompt(
      dominoProj,
      'Swap material to Frosted Ice inside Warm Music Studio lighting'
    );
    expect(dominoProposal.appliedSlots).toContain('world.backdrop');
    expect(dominoProposal.appliedSlots).toContain('entity.primary');

    // Locked reference_only project reports preservation notes cleanly without mutating baseline
    const kidsProj = getStudioProjectById('game:kids-zone')!;
    const kidsProposal = proposeProjectSlotEditFromPrompt(
      kidsProj,
      'Change world sky and physics speed'
    );
    expect(kidsProposal.appliedSlots).toEqual([]);
    expect(kidsProposal.rejectedNotes.length).toBeGreaterThanOrEqual(1);
  });
});
