import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CAT_JUMP_PACKAGE,
  CIRCUIT_RUN_FACTORY_PACKAGE,
  FACTORY_CATALOG_PACKAGES,
  GAME_SPEC_PRESETS,
  ORBIT_SNAP_FACTORY_PACKAGE,
  SKY_GRAPPLE_PACKAGE,
  STAR_TRAIL_PACKAGE,
  STUDIO_CAPABILITY_REGISTRY,
  STUDIO_SPRITE_LIBRARY,
  STUDIO_WORLD_PRESETS,
  WIZARD_WORLD_PRESETS,
  adaptGameSpecV1ToV2,
  applyDeterministicWorldDirector,
  buildDeterministicWorldFromPrompt,
  certifyGamePackage,
  clearMechanicPluginsForTests,
  createGamePackageV2,
  createStudioSimulation,
  forkGamePackageV2,
  getBehaviorRulePresetsForDriver,
  getBehaviorTriggerOptionsForDriver,
  getDefaultPaletteForDriver,
  getFactoryPackageBySlug,
  getStudioCapability,
  getStudioSpriteById,
  getStudioWorldPresetById,
  listStudioCapabilities,
  listStudioSprites,
  listStudioWorldDrivers,
  registerMechanicPlugin,
  registerStudioWorldDriver,
  resolveStudioAiDailyLimits,
  resolveStudioWorldDriver,
  sanitizeStudioWorldSpec,
  sanitizeWorldBackdrop,
  toGameSpecSpriteSheetConfig,
  unregisterStudioWorldDriver,
  v1WorldPayloadToWorldSpec,
  validateBehaviorRules,
  validateCapabilityGraph,
  worldBackdropToWorldSpec,
  worldSpecToLegacyBackdrop,
  worldSpecToV1WorldPayload,
  type CapabilityBinding,
  type GamePackageV2,
  type StudioWorldDriver,
} from '../src';

function buildCatTowerTestBindings(): CapabilityBinding[] {
  return [
    {
      capabilityId: 'world.vertical_climb_camera',
      params: { viewportWidth: 390, viewportHeight: 720, clampMarginPx: 16, floorSpacingPx: 24 },
    },
    {
      capabilityId: 'physics.platformer_2d',
      params: { gravity: 1650, jumpVelocity: 520, maxFallSpeed: 920, horizontalSpeed: 220 },
    },
    {
      capabilityId: 'controls.tap_jump_fast_drop',
      params: { coyoteMs: 110, jumpBufferMs: 120, fastDropVelocity: 860, allowHorizontalNudge: true },
    },
    {
      capabilityId: 'actors.sprite_sheet_hero',
      params: { spriteId: 'cat-climber', widthPx: 44, heightPx: 44, frameCols: 4, frameRows: 2 },
    },
    {
      capabilityId: 'behaviors.sliding_bar_spawner',
      params: {
        alternateSides: true,
        baseBarWidth: 164,
        minBarWidth: 92,
        baseSpeed: 130,
        maxSpeed: 280,
        minReactionWindowMs: 280,
      },
    },
    {
      capabilityId: 'behaviors.platform_carry_and_knockoff',
      params: {
        rideFraction: 0.75,
        sideDragImpulse: 240,
        tumbleSpinDegPerSec: 540,
        edgeClawSaveWindowMs: 180,
        edgeClawMarginPx: 14,
      },
    },
    {
      capabilityId: 'rules.precision_landing_combo',
      params: { centerZoneRatio: 0.28, baseLandingPoints: 100, perfectBonusPoints: 150, maxMultiplier: 5 },
    },
    {
      capabilityId: 'progression.summit_tower_campaign',
      params: { summitBars: 6, stageBonusPoints: 500, endlessAfterSummit: false },
    },
    {
      capabilityId: 'presentation.luminous_vertical_stage',
      params: { themePreset: 'cosmic-tower', subscribeGlobalVisualSettings: true, parallaxLayers: 3 },
    },
    {
      capabilityId: 'audio.adaptive_tempo_synth',
      params: { useEarSafeMasterBus: true, baseBpm: 118, climaxBpmBoost: 18, masterCeiling: 0.85 },
    },
    {
      capabilityId: 'intelligence.copilot_bot',
      params: { noviceReactionMs: 310, skilledReactionMs: 150, autoJumpLeadPx: 26 },
    },
  ];
}

describe('Game Factory Phase 1: Capability Registry, GamePackageV2 & Headless Simulation', () => {
  afterEach(() => {
    clearMechanicPluginsForTests();
  });

  it('exposes discoverable capabilities spanning all 10 categories and detects conflicts/dependencies', () => {
    const categories = new Set(STUDIO_CAPABILITY_REGISTRY.map((c) => c.category));
    expect(categories.size).toBe(10);
    expect(STUDIO_CAPABILITY_REGISTRY.length).toBeGreaterThanOrEqual(12);

    const behaviors = listStudioCapabilities({ category: 'behaviors' });
    expect(behaviors.some((b) => b.id === 'behaviors.sliding_bar_spawner')).toBe(true);
    expect(getStudioCapability('controls.tap_jump_fast_drop')?.requires).toContain(
      'physics.platformer_2d'
    );

    const missingReq = validateCapabilityGraph([
      { capabilityId: 'controls.tap_jump_fast_drop', params: {} },
    ]);
    expect(missingReq.valid).toBe(false);
    expect(missingReq.errors.some((e) => e.includes('physics.platformer_2d'))).toBe(true);

    const conflictingWorlds = validateCapabilityGraph([
      { capabilityId: 'world.vertical_climb_camera' },
      { capabilityId: 'world.arena_bounds' },
    ]);
    expect(conflictingWorlds.valid).toBe(false);
    expect(conflictingWorlds.errors.some((e) => e.includes('conflict'))).toBe(true);
  });

  it('creates, forks with provenance lineage, and adapts all GameSpecV1 presets cleanly', () => {
    const created = createGamePackageV2({
      title: 'Cat Rooftop Hop',
      tier: 'factory_official',
      capabilities: buildCatTowerTestBindings(),
      behaviorRules: [
        {
          id: 'rule-perfect-shield',
          trigger: 'rules.perfect_landing',
          condition: { metric: 'combo', op: 'gte', value: 2 },
          actions: [{ type: 'emit_cue', params: { cue: 'combo_spark' } }],
        },
      ],
      now: 1700000000000,
    });
    expect(created.errors).toEqual([]);
    expect(created.pkg.spec.schemaVersion).toBe(3);

    const forked = forkGamePackageV2(created.pkg, {
      title: 'Turbo Cat Remix',
      authorId: 'u_remixer',
      authorDisplay: 'Sam',
      patchCapabilities: [
        { capabilityId: 'progression.summit_tower_campaign', params: { summitBars: 10 } },
      ],
      now: 1700000005000,
    });
    expect(forked.errors).toEqual([]);
    expect(forked.pkg.tier).toBe('creator_remix');
    expect(forked.pkg.provenance.parentPackageId).toBe(created.pkg.packageId);

    for (const preset of GAME_SPEC_PRESETS) {
      const adapted = adaptGameSpecV1ToV2(preset);
      expect(adapted.spec.legacyV1?.id).toBe(preset.id);
      const capCheck = validateCapabilityGraph(adapted.spec.capabilities);
      expect(capCheck.valid).toBe(true);
    }
  });

  it('rejects unsafe behavior rule payloads and undocumented Level-3 plugins', () => {
    const unsafe = validateBehaviorRules([
      {
        id: 'bad-xss',
        trigger: 'actor.landed_on_platform',
        actions: [{ type: 'emit_cue', params: { cue: 'javascript:alert(1)' } }],
      },
    ]);
    expect(unsafe.valid).toBe(false);

    const badPluginPkg = createGamePackageV2({
      title: 'Bad Plugin Game',
      capabilities: buildCatTowerTestBindings(),
      plugins: [{ pluginId: 'custom.magnet', version: '1.0.0', justification: 'too short' }],
    });
    expect(badPluginPkg.errors.length).toBeGreaterThan(0);

    registerMechanicPlugin({
      id: 'custom.bonus_tick',
      version: '1.0.0',
      description: 'Adds 1 point per tick to prove Level-3 hook integration.',
      onAfterStep: (state) => {
        state.score += 1;
      },
    });
    const validPluginPkg = createGamePackageV2({
      title: 'Plugin Test',
      capabilities: buildCatTowerTestBindings(),
      plugins: [
        {
          pluginId: 'custom.bonus_tick',
          version: '1.0.0',
          justification: 'Prototype tick passive aura not yet in rule actions.',
        },
      ],
    });
    expect(validPluginPkg.errors).toEqual([]);
    const sim = createStudioSimulation(validPluginPkg.pkg, { seed: 'plugin-seed' });
    const snap = sim.step();
    expect(snap.score).toBe(1);
  });

  it('produces identical deterministic replays, handles side-impact tumble knockoff, and climbs via headless bot', () => {
    const { pkg } = createGamePackageV2({
      title: 'Cat Tower Test',
      tier: 'factory_official',
      capabilities: buildCatTowerTestBindings(),
    });

    const sim1 = createStudioSimulation(pkg, { seed: 'determinism-seed' });
    const bot1 = sim1.runHeadlessBot(45, 'skilled');
    const sim2 = createStudioSimulation(pkg, { seed: 'determinism-seed' });
    const bot2 = sim2.runHeadlessBot(45, 'skilled');

    expect(bot1.nanDetected).toBe(false);
    expect(bot1.outOfBoundsCount).toBe(0);
    expect(bot1.barsCleared).toBeGreaterThanOrEqual(2);
    expect(bot1.replayHash).toBe(bot2.replayHash);
    expect(bot1.score).toBe(bot2.score);

    // Side-impact test: standing idle lets the incoming sliding bar collide and knock hero into tumble
    const knockSim = createStudioSimulation(pkg, { seed: 'knockoff-seed' });
    let sawTumble = false;
    for (let i = 0; i < 300; i++) {
      const s = knockSim.step({});
      if (s.hero.state === 'tumble') {
        sawTumble = true;
        break;
      }
    }
    expect(sawTumble).toBe(true);
  });

  it('runs all 8 automated CertificationReport gates and catches bad specs & oversized assets', () => {
    const valid = createGamePackageV2({
      title: 'Cat Tower Official',
      tier: 'factory_official',
      capabilities: buildCatTowerTestBindings(),
    });
    const passReport = certifyGamePackage(valid.pkg, {
      assetByteSizes: { 'cat-climber.webp': 42000 },
    });
    expect(passReport.certified).toBe(true);
    expect(passReport.score).toBe(100);
    expect(passReport.checks).toHaveLength(8);

    // Deliberately unsafe package: <220ms reaction window + >150KB asset + non-monotonic scoring
    const badPkg: GamePackageV2 = {
      ...valid.pkg,
      spec: {
        ...valid.pkg.spec,
        capabilities: valid.pkg.spec.capabilities.map((c) =>
          c.capabilityId === 'behaviors.sliding_bar_spawner'
            ? { ...c, params: { ...(c.params ?? {}), minReactionWindowMs: 130, baseSpeed: 340 } }
            : c
        ),
        scoring: {
          starThresholds: [500, 400, 300, 200, 100],
          maxValidRawScore: 200,
          maxScorePerSecond: 1000,
        },
      },
    };
    const failReport = certifyGamePackage(badPkg, {
      assetByteSizes: { 'huge-atlas.webp': 220 * 1024 },
    });
    expect(failReport.certified).toBe(false);
    expect(failReport.checks.find((c) => c.gateId === 'fairness_difficulty')?.passed).toBe(false);
    expect(failReport.checks.find((c) => c.gateId === 'asset_bundle_budget')?.passed).toBe(false);
    expect(failReport.checks.find((c) => c.gateId === 'scoring_security')?.passed).toBe(false);
  });

  it('certifies EVERY package in FACTORY_CATALOG_PACKAGES and keeps local sprites under 150 KB', () => {
    expect(FACTORY_CATALOG_PACKAGES.length).toBeGreaterThanOrEqual(1);
    const lookedUp = getFactoryPackageBySlug('cat-jump');
    expect(lookedUp?.packageId).toBe(CAT_JUMP_PACKAGE.packageId);
    expect(CAT_JUMP_PACKAGE.spec.plugins).toBeUndefined();

    const webPublic = path.resolve(__dirname, '../../../apps/web/public');
    for (const pkg of FACTORY_CATALOG_PACKAGES) {
      const assetByteSizes: Record<string, number> = {};
      for (const [k, url] of Object.entries(pkg.spec.assets.spriteSheetUrls)) {
        if (url.startsWith('/')) {
          const full = path.join(webPublic, url.slice(1));
          expect(fs.existsSync(full)).toBe(true);
          assetByteSizes[k] = fs.statSync(full).size;
          expect(assetByteSizes[k]).toBeLessThanOrEqual(150 * 1024);
        }
      }
      const report = certifyGamePackage(pkg, { assetByteSizes });
      expect(report.certified).toBe(true);
      expect(report.score).toBe(100);
      expect(report.checks).toHaveLength(8);
    }
  });

  it('exposes unified STUDIO_SPRITE_LIBRARY with Cat Climber, starter platformer sprites & Creator Pass AI daily quotas', () => {
    const heroSprites = listStudioSprites({ role: 'hero' });
    expect(heroSprites.some((s) => s.slug === 'cat-climber')).toBe(true);
    expect(heroSprites.some((s) => s.slug === 'astro-fox')).toBe(true);
    expect(listStudioSprites({ role: 'enemy' }).some((s) => s.slug === 'slime-patroller')).toBe(true);
    expect(listStudioSprites({ role: 'collectible' }).some((s) => s.slug === 'star-gem')).toBe(true);
    const cat = getStudioSpriteById('cat-climber');
    expect(cat?.cols).toBe(4);
    expect(cat?.rows).toBe(2);
    const sheetCfg = toGameSpecSpriteSheetConfig(cat!);
    expect(sheetCfg.atlasUrl).toBe('/assets/sprites/cat-climber.png');
    expect(sheetCfg.frames).toHaveLength(8);

    const webPublic = path.resolve(__dirname, '../../../apps/web/public');
    for (const spr of STUDIO_SPRITE_LIBRARY) {
      const full = path.join(webPublic, spr.atlasUrl.replace(/^\//, ''));
      expect(fs.existsSync(full)).toBe(true);
      expect(fs.statSync(full).size).toBeLessThanOrEqual(150 * 1024);
    }

    expect(resolveStudioAiDailyLimits({ isSignedIn: false })).toEqual({
      tier: 'guest',
      spritesPerDay: 0,
      draftsPerDay: 1,
    });
    expect(resolveStudioAiDailyLimits({ isSignedIn: true, activePasses: [] })).toEqual({
      tier: 'free',
      spritesPerDay: 2,
      draftsPerDay: 3,
    });
    expect(
      resolveStudioAiDailyLimits({ isSignedIn: true, activePasses: ['creator_pass'] })
    ).toEqual({
      tier: 'creator_pass',
      spritesPerDay: 20,
      draftsPerDay: 30,
    });
    expect(resolveStudioAiDailyLimits({ isSignedIn: true, isAdmin: true }).tier).toBe('admin');
  });

  it('composes, simulates, and 8-gate certifies a side-scroller platformer with double-jump, enemies, collectibles, and goal portal', () => {
    expect(STUDIO_CAPABILITY_REGISTRY.length).toBeGreaterThanOrEqual(16);

    const conflictGraph = validateCapabilityGraph([
      { capabilityId: 'world.vertical_climb_camera' },
      { capabilityId: 'world.side_scroll_tilemap' },
    ]);
    expect(conflictGraph.valid).toBe(false);

    const sideComposed = createGamePackageV2({
      title: 'Astro Fox Trail',
      orientation: 'landscape',
      capabilities: [
        {
          capabilityId: 'world.side_scroll_tilemap',
          params: {
            viewportWidth: 720,
            viewportHeight: 420,
            stageLengthPx: 2000,
            platformCount: 8,
            gapFrequency: 0.35,
            maxGapWidthPx: 100,
            hazardCount: 3,
          },
        },
        {
          capabilityId: 'physics.platformer_2d',
          params: { gravity: 1500, jumpVelocity: 580, horizontalSpeed: 240 },
        },
        {
          capabilityId: 'controls.platformer_moveset',
          params: { maxAirJumps: 1, allowWallJump: true, allowDash: true },
        },
        {
          capabilityId: 'actors.sprite_sheet_hero',
          params: { spriteId: 'astro-fox', widthPx: 42, heightPx: 42, frameCols: 4, frameRows: 2 },
        },
        {
          capabilityId: 'actors.patrol_enemy',
          params: { enemyCount: 5, patrolSpeed: 84, heroLives: 3 },
        },
        {
          capabilityId: 'actors.collectibles_and_goal',
          params: { collectibleCount: 12, requireKeyForGoal: true, checkpointEnabled: true },
        },
        {
          capabilityId: 'presentation.luminous_vertical_stage',
          params: { subscribeGlobalVisualSettings: true },
        },
        {
          capabilityId: 'audio.adaptive_tempo_synth',
          params: { useEarSafeMasterBus: true, masterCeiling: 0.85 },
        },
      ],
      assets: {
        heroSpriteId: 'astro-fox',
        spriteSheetUrls: {
          hero: '/assets/sprites/astro-fox.svg',
          enemy: '/assets/sprites/slime-patroller.svg',
          collectible: '/assets/sprites/star-gem.svg',
        },
        paletteId: 'cosmic-sapphire',
      },
      createdWith: 'ai_mcp',
    });

    expect(sideComposed.errors).toEqual([]);
    const sim = createStudioSimulation(sideComposed.pkg, { seed: 'astro-fox-test' });
    const bot = sim.runHeadlessBot(60, 'skilled');
    expect(bot.worldMode).toBe('side_scroll');
    expect(bot.nanDetected).toBe(false);
    expect(bot.outOfBoundsCount).toBe(0);
    expect(bot.goalReached).toBe(true);
    expect(bot.score).toBeGreaterThanOrEqual(500);

    const cert = certifyGamePackage(sideComposed.pkg);
    expect(cert.certified).toBe(true);
    expect(cert.score).toBe(100);
    expect(cert.checks).toHaveLength(8);
  });

  it('onboards Circuit Run and creates remixed Star Trail puzzle game passing all 8 certification gates', () => {
    expect(STUDIO_CAPABILITY_REGISTRY).toHaveLength(21);
    expect(FACTORY_CATALOG_PACKAGES.map((p) => p.slug)).toEqual([
      'cat-jump',
      'circuit-run-studio',
      'star-trail',
      'orbit-snap-studio',
      'sky-grapple',
    ]);

    const gridConflict = validateCapabilityGraph([
      { capabilityId: 'world.grid_path_board' },
      { capabilityId: 'world.side_scroll_tilemap' },
    ]);
    expect(gridConflict.valid).toBe(false);
    expect(gridConflict.errors.some((e) => e.includes('conflict'))).toBe(true);

    // Circuit Run Factory Package certification & determinism
    const circuitCert = certifyGamePackage(CIRCUIT_RUN_FACTORY_PACKAGE);
    expect(circuitCert.certified).toBe(true);
    expect(circuitCert.score).toBe(100);

    // Remixed Star Trail (forked from Circuit Run with 5x5 star_trail palette + Astro Fox hero token)
    expect(STAR_TRAIL_PACKAGE.provenance.parentPackageId).toBe(CIRCUIT_RUN_FACTORY_PACKAGE.packageId);
    const starCert = certifyGamePackage(STAR_TRAIL_PACKAGE);
    expect(starCert.certified).toBe(true);
    expect(starCert.score).toBe(100);

    const simA = createStudioSimulation(STAR_TRAIL_PACKAGE, { seed: 'star-trail-det' });
    const simB = createStudioSimulation(STAR_TRAIL_PACKAGE, { seed: 'star-trail-det' });
    const botA = simA.runHeadlessBot(60, 'skilled');
    const botB = simB.runHeadlessBot(60, 'skilled');
    expect(botA.worldMode).toBe('grid_puzzle');
    expect(botA.puzzleSolved).toBe(true);
    expect(botA.score).toBeGreaterThanOrEqual(700);
    expect(botA.replayHash).toBe(botB.replayHash);

    // Interactive commands: STEP -> UNDO -> HINT -> RESET
    const playSim = createStudioSimulation(STAR_TRAIL_PACKAGE, { seed: 'star-trail-interactive' });
    const firstStep = playSim.getCoPilotGridCommand();
    expect(firstStep?.type).toBe('STEP');
    const s1 = playSim.step({ gridCommand: firstStep });
    expect(s1.gridPuzzle?.path.length).toBe(2);
    const sUndo = playSim.step({ gridCommand: { type: 'UNDO' } });
    expect(sUndo.gridPuzzle?.path.length).toBe(1);
    const sHint = playSim.step({ gridCommand: { type: 'HINT' } });
    expect(sHint.gridPuzzle?.hintsUsed).toBe(1);
    expect(sHint.gridPuzzle?.path.length).toBeGreaterThan(1);
    const sReset = playSim.step({ gridCommand: { type: 'RESET' } });
    expect(sReset.gridPuzzle?.path.length).toBe(1);
  });

  it('emits StudioSceneIR for all archetypes, preserves valid customPalette hex overrides, and executes pluggable StudioWorldDrivers without core edits', () => {
    expect(listStudioWorldDrivers().map((d) => d.id)).toEqual([
      'vertical_climb',
      'side_scroll',
      'grid_puzzle',
      'orbital_slingshot',
    ]);

    // 1. All built-in packages emit valid StudioSceneIR snapshots + driver metadata
    for (const pkg of FACTORY_CATALOG_PACKAGES) {
      const snap = createStudioSimulation(pkg, { seed: `scene-ir-${pkg.slug}` }).getSnapshot();
      expect(snap.scene).toBeDefined();
      expect(snap.scene?.camera.viewportWidth).toBeGreaterThan(0);
      expect(snap.scene?.nodes.length).toBeGreaterThan(0);
      expect(snap.controlProfile).toBeDefined();
    }

    // 2. CustomPalette hex sanitization keeps valid hex colors and strips invalid input
    const customPkg = createGamePackageV2({
      title: 'Neon Palette Test',
      slug: 'neon-palette-test',
      capabilities: STAR_TRAIL_PACKAGE.spec.capabilities.map((c) => ({ ...c })),
      assets: {
        paletteId: 'custom-violet',
        customPalette: {
          bgTop: '#12052E',
          primary: '#00FFA3',
          danger: 'not-a-color' as string,
        },
      },
    });
    expect(customPkg.pkg.spec.assets.customPalette).toEqual({
      bgTop: '#12052E',
      primary: '#00FFA3',
    });
    const customSnap = createStudioSimulation(customPkg.pkg).getSnapshot();
    expect(customSnap.scene?.palette.bgTop).toBe('#12052E');
    expect(customSnap.scene?.palette.primary).toBe('#00FFA3');

    // 3. Register a brand-new 4th StudioWorldDriver without editing simulation-core or certifier
    const customDriver: StudioWorldDriver = {
      id: 'custom_ring_orbit',
      title: 'Custom Ring Orbit Proof',
      capabilityId: 'world.arena_bounds',
      controlProfile: 'one_tap_action',
      aspectRatio: '390/720',
      readyCopy: {
        description: 'Tap to snap between orbit rings!',
        ctaLabel: 'Launch Comet',
        lostTitle: 'Drifted!',
      },
      matches: (pkg) => pkg.slug === 'driver-extensibility-proof',
      createRuntime: (pkg) => {
        let ticks = 0;
        let score = 0;
        const makeSnap = () => ({
          tick: ticks,
          elapsedSec: Number((ticks / 60).toFixed(4)),
          status: (score >= 300 ? 'WON' : 'PLAYING') as 'PLAYING' | 'WON',
          stage: 1,
          score,
          combo: 1,
          maxCombo: 1,
          perfectLandings: 0,
          barsCleared: ticks,
          summitTargetBars: 3,
          feverActive: false,
          shieldCount: 0,
          viewportWidth: 390,
          viewportHeight: 720,
          cameraY: 0,
          worldMode: 'custom_ring_orbit',
          driverId: 'custom_ring_orbit',
          controlProfile: 'one_tap_action' as const,
          hero: {
            x: 195,
            y: 360,
            vx: 0,
            vy: 0,
            width: 32,
            height: 32,
            state: 'idle' as const,
            facing: 1 as const,
            clawTimerMs: 0,
            tumbleAngleDeg: 0,
            onBarId: null,
          },
          bars: [],
          recentEvents: [],
          cues: [],
          scene: {
            camera: { x: 0, y: 0, viewportWidth: 390, viewportHeight: 720 },
            palette: {
              bgTop: '#070B1A',
              bgBottom: '#0F172A',
              surface: '#1E293B',
              primary: '#2BE4FF',
              accent: '#FACC15',
              danger: '#FB7185',
            },
            nodes: [
              {
                kind: 'ring' as const,
                id: 'orbit-ring-1',
                x: 195,
                y: 360,
                radius: 64,
                color: '#2BE4FF',
              },
            ],
            hudSubtitle: `Orbit Score ${score}`,
          },
        });
        return {
          step: (input = {}) => {
            ticks += 1;
            if (input.jumpPressed) score += 100;
            return makeSnap();
          },
          getSnapshot: makeSnap,
          getReplayHash: () => `orbit-${ticks}-${score}`,
          runHeadlessBot: () => {
            for (let i = 0; i < 3; i++) ticks += 1;
            score = 300;
            return {
              ticks,
              elapsedSec: ticks / 60,
              status: 'WON',
              score,
              barsCleared: 3,
              maxCombo: 1,
              perfectLandings: 0,
              minObservedReactionMs: 300,
              outOfBoundsCount: 0,
              nanDetected: false,
              replayHash: 'orbit-fixed-hash',
              failureReasons: [],
              worldMode: 'custom_ring_orbit',
            };
          },
        };
      },
      evaluateFairness: (_pkg, _p, skilledRes) => ({
        findings: skilledRes.score >= 300 ? [] : ['Orbit target score not met'],
        metrics: { customDriverScore: skilledRes.score },
        passSummary: 'Custom driver fairness passed.',
      }),
      getDifficultyAdvice: () => [],
    };

    registerStudioWorldDriver(customDriver);
    try {
      const extPkg = createGamePackageV2({
        title: 'Driver Extensibility Proof',
        slug: 'driver-extensibility-proof',
        capabilities: [
          { capabilityId: 'world.arena_bounds', params: { viewportWidth: 390, viewportHeight: 720 } },
          { capabilityId: 'presentation.luminous_vertical_stage', params: { subscribeGlobalVisualSettings: true } },
          { capabilityId: 'audio.adaptive_tempo_synth', params: { useEarSafeMasterBus: true, masterCeiling: 0.85 } },
        ],
        assets: { paletteId: 'orbit-test' },
      });
      expect(resolveStudioWorldDriver(extPkg.pkg).id).toBe('custom_ring_orbit');
      const sim = createStudioSimulation(extPkg.pkg);
      expect(sim.getSnapshot().scene?.nodes[0]?.kind).toBe('ring');
      const cert = certifyGamePackage(extPkg.pkg);
      expect(cert.certified).toBe(true);
      expect(cert.score).toBe(100);
    } finally {
      unregisterStudioWorldDriver('custom_ring_orbit');
    }
  });

  it('onboards Orbit Snap Studio and remixes Sky Grapple via StudioSceneIR with 100% 8-gate certification', () => {
    const orbitCert = certifyGamePackage(ORBIT_SNAP_FACTORY_PACKAGE);
    expect(orbitCert.certified).toBe(true);
    expect(orbitCert.score).toBe(100);

    expect(SKY_GRAPPLE_PACKAGE.provenance.parentPackageId).toBe(
      ORBIT_SNAP_FACTORY_PACKAGE.packageId
    );
    const grappleCert = certifyGamePackage(SKY_GRAPPLE_PACKAGE);
    expect(grappleCert.certified).toBe(true);
    expect(grappleCert.score).toBe(100);

    const simA = createStudioSimulation(SKY_GRAPPLE_PACKAGE, { seed: 'sky-grapple-det' });
    const simB = createStudioSimulation(SKY_GRAPPLE_PACKAGE, { seed: 'sky-grapple-det' });
    const snap0 = simA.getSnapshot();
    expect(snap0.driverId).toBe('orbital_slingshot');
    expect(snap0.controlProfile).toBe('one_tap_action');
    expect(snap0.scene?.palette.primary).toBe('#34D399');
    expect(snap0.scene?.nodes.some((n) => n.kind === 'sprite' && n.sheetRole === 'hero')).toBe(
      true
    );

    const botA = simA.runHeadlessBot(60, 'skilled');
    const botB = simB.runHeadlessBot(60, 'skilled');
    expect(botA.worldMode).toBe('orbital_slingshot');
    expect(botA.status).toBe('WON');
    expect(botA.barsCleared).toBe(10);
    expect(botA.replayHash).toBe(botB.replayHash);
  });

  it('supports visual behavior rule metadata, customPalette sanitization, and clearing/updating via forkGamePackageV2', () => {
    for (const driverId of ['vertical_climb', 'side_scroll', 'grid_puzzle', 'orbital_slingshot']) {
      expect(getBehaviorTriggerOptionsForDriver(driverId).length).toBeGreaterThanOrEqual(4);
      expect(getBehaviorRulePresetsForDriver(driverId).length).toBeGreaterThanOrEqual(2);
      expect(getDefaultPaletteForDriver(driverId).primary).toMatch(/^#[0-9a-fA-F]{6}$/);
    }

    const withCustomRules = forkGamePackageV2(CAT_JUMP_PACKAGE, {
      title: 'Solar Cat Rules',
      slug: 'solar-cat-rules',
      behaviorRules: [
        {
          id: 'rule-jump-shield',
          trigger: 'controls.jump_requested',
          condition: { metric: 'combo', op: 'gte', value: 0 },
          actions: [
            { type: 'add_score', params: { points: 50 } },
            { type: 'grant_shield', params: { count: 1 } },
          ],
        },
      ],
      customPalette: {
        bgTop: '#240B1A',
        primary: '#FB923C',
        accent: 'not-a-hex' as unknown as string,
      },
    });
    expect(withCustomRules.errors).toEqual([]);
    expect(withCustomRules.pkg.spec.behaviorRules).toHaveLength(1);
    expect(withCustomRules.pkg.spec.assets.customPalette).toEqual({
      bgTop: '#240B1A',
      primary: '#FB923C',
    });

    const cert = certifyGamePackage(withCustomRules.pkg);
    expect(cert.certified).toBe(true);
    expect(cert.score).toBe(100);

    const sim = createStudioSimulation(withCustomRules.pkg, { seed: 'solar-cat-det' });
    expect(sim.getSnapshot().scene?.palette.primary).toBe('#FB923C');
    const afterJump = sim.step({ jumpPressed: true });
    expect(afterJump.score).toBeGreaterThanOrEqual(50);

    const clearedPalette = forkGamePackageV2(withCustomRules.pkg, {
      title: 'Reset Palette',
      customPalette: null,
    });
    expect(clearedPalette.pkg.spec.assets.customPalette).toBeUndefined();

    const unsafeFork = forkGamePackageV2(CAT_JUMP_PACKAGE, {
      title: 'Unsafe Rule Fork',
      behaviorRules: [
        {
          id: 'xss-rule',
          trigger: '<script>alert(1)</script>',
          actions: [{ type: 'add_score', params: { points: 10 } }],
        },
      ],
    });
    expect(unsafeFork.errors.length).toBeGreaterThan(0);
  });

  it('synthesizes, refines, sanitizes, and persists universal StudioWorldBackdrop across drivers', () => {
    const galaxy = buildDeterministicWorldFromPrompt(
      'Deep space galaxy with dense stars, nebula clouds, and galaxy lights'
    );
    expect(galaxy.backdrop.particles.some((p) => p.shape === 'star')).toBe(true);
    expect(galaxy.backdrop.washes.some((w) => w.kind === 'nebula')).toBe(true);
    expect(galaxy.backdrop.washes.length).toBeGreaterThanOrEqual(2);

    const baseStarCount = galaxy.backdrop.particles.find((p) => p.shape === 'star')!.density;
    const moreStars = buildDeterministicWorldFromPrompt(
      'add more stars and shooting stars',
      galaxy.backdrop,
      galaxy.palette
    );
    const nextStarCount = moreStars.backdrop.particles.find((p) => p.shape === 'star')!.density;
    expect(nextStarCount).toBeGreaterThan(baseStarCount);
    expect(moreStars.backdrop.particles.some((p) => p.shape === 'spark')).toBe(true);

    const clamped = sanitizeWorldBackdrop({
      particles: [
        { shape: 'rain', motion: 'fall', density: 999, speed: 50, color: 'bad', parallax: 5 },
      ],
      washes: [{ kind: 'aurora', intensity: 4, color: '#34D399' }],
    });
    expect(clamped?.particles[0]?.density).toBe(140);
    expect(clamped?.particles[0]?.speed).toBe(4);
    expect(clamped?.particles[0]?.color).toBe('#7CEEFF');
    expect(clamped?.washes[0]?.intensity).toBe(1);

    const remixedOrbit = forkGamePackageV2(ORBIT_SNAP_FACTORY_PACKAGE, {
      title: 'Nebula Galaxy Orbit',
      backdrop: moreStars.backdrop,
    });
    expect(remixedOrbit.errors).toEqual([]);
    const sim = createStudioSimulation(remixedOrbit.pkg, { seed: 'orbit-world-test' });
    expect(sim.getSnapshot().scene?.backdrop?.particles.some((p) => p.shape === 'spark')).toBe(true);
    expect(certifyGamePackage(remixedOrbit.pkg).score).toBe(100);
  });

  it('unifies all 8 WIZARD_WORLD_PRESETS into StudioWorldSpec, round-trips V1/legacy, supports create/modify/transform, and certifies with scene.world', () => {
    expect(WIZARD_WORLD_PRESETS).toHaveLength(8);
    expect(STUDIO_WORLD_PRESETS).toHaveLength(10);

    for (const preset of WIZARD_WORLD_PRESETS) {
      expect(preset.worldPresetId).toBeTruthy();
      const resolved = getStudioWorldPresetById(preset.worldPresetId);
      expect(resolved).toBeDefined();
      expect(resolved?.environment.biomeId).toBe(preset.id);
    }

    const sanitized = sanitizeStudioWorldSpec({
      ...STUDIO_WORLD_PRESETS[0]!,
      name: '  Oceanic Horizon Horizon Horizon Horizon Horizon  ',
      atmosphere: {
        ...STUDIO_WORLD_PRESETS[0]!.atmosphere,
        fogDensity: 5,
      },
      lighting: {
        ...STUDIO_WORLD_PRESETS[0]!.lighting,
        glowMultiplier: 9,
      },
      layerOrder: ['landmark:nonexistent'],
    });
    expect(sanitized).toBeDefined();
    expect(sanitized!.atmosphere.fogDensity).toBeLessThanOrEqual(1);
    expect(sanitized!.lighting.glowMultiplier).toBeLessThanOrEqual(2);
    expect(sanitized!.layerOrder.length).toBeGreaterThan(0);

    const legacyBackdrop = worldSpecToLegacyBackdrop(STUDIO_WORLD_PRESETS[2]!);
    const roundTripped = worldBackdropToWorldSpec(legacyBackdrop, STUDIO_WORLD_PRESETS[2]!.palette);
    expect(roundTripped.particles.length).toBeGreaterThanOrEqual(1);

    const v1Payload = worldSpecToV1WorldPayload(STUDIO_WORLD_PRESETS[4]!);
    expect(v1Payload.worldSpec?.id).toBe(STUDIO_WORLD_PRESETS[4]!.id);
    const fromV1 = v1WorldPayloadToWorldSpec(v1Payload);
    expect(fromV1.environment.biomeId).toBe(STUDIO_WORLD_PRESETS[4]!.environment.biomeId);

    const created = applyDeterministicWorldDirector({
      mode: 'create',
      prompt: 'Sunlit floating islands above turquoise ocean reefs',
    });
    expect(created.mode).toBe('create');
    expect(created.worldSpec.landmarks.length).toBeGreaterThanOrEqual(1);
    const initialCount = created.worldSpec.landmarks.length;

    const modified = applyDeterministicWorldDirector({
      mode: 'modify',
      prompt: 'add cascading waterfalls and warm sunset glow',
      currentWorld: created.worldSpec,
    });
    expect(modified.mode).toBe('modify');
    expect(modified.changes.length).toBeGreaterThanOrEqual(1);
    expect(modified.worldSpec.landmarks.length).toBeGreaterThanOrEqual(initialCount);
    expect(modified.worldSpec.landmarks.some((l) => l.kind === 'waterfalls')).toBe(true);

    const transformed = applyDeterministicWorldDirector({
      mode: 'transform',
      prompt: 'Volcano crater with molten magma embers and obsidian peaks',
      currentWorld: modified.worldSpec,
    });
    expect(transformed.mode).toBe('transform');
    expect(transformed.worldSpec.environment.biomeId).toBe('volcano');
    expect(transformed.changes.length).toBeGreaterThanOrEqual(1);

    const remixedCat = forkGamePackageV2(CAT_JUMP_PACKAGE, {
      title: 'Volcanic Cat Climber',
      world: transformed.worldSpec,
      worldAssetSlug: 'system-volcano-crater',
    });
    expect(remixedCat.errors).toEqual([]);
    expect(remixedCat.pkg.spec.assets.worldAssetSlug).toBe('system-volcano-crater');
    expect(certifyGamePackage(remixedCat.pkg)).toMatchObject({ certified: true, score: 100 });

    const sim = createStudioSimulation(remixedCat.pkg, { seed: 'volcano-world-det' });
    const sceneWorld = sim.getSnapshot().scene?.world;
    expect(sceneWorld?.environment.biomeId).toBe('volcano');
    expect(sceneWorld?.landmarks.length).toBeGreaterThanOrEqual(1);
  });
});
