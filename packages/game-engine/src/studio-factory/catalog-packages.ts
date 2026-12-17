import { createGamePackageV2, forkGamePackageV2 } from './package-schema';
import type { GamePackageV2 } from './types';

const CAT_JUMP_CREATED = createGamePackageV2({
  title: 'Cat Jump',
  slug: 'cat-jump',
  archetype: 'arcade',
  orientation: 'portrait',
  tier: 'factory_official',
  createdWith: 'ai_mcp',
  authorId: 'gamepad-factory',
  authorDisplay: 'GamePad Factory',
  now: 1765843200000,
  capabilities: [
    {
      capabilityId: 'world.vertical_climb_camera',
      params: {
        viewportWidth: 390,
        viewportHeight: 720,
        clampMarginPx: 16,
        floorSpacingPx: 24,
        lookAheadRatio: 0.34,
      },
    },
    {
      capabilityId: 'physics.platformer_2d',
      params: {
        gravity: 1650,
        jumpVelocity: 520,
        maxFallSpeed: 920,
        horizontalSpeed: 220,
      },
    },
    {
      capabilityId: 'controls.tap_jump_fast_drop',
      params: {
        coyoteMs: 110,
        jumpBufferMs: 120,
        fastDropVelocity: 860,
        allowHorizontalNudge: true,
      },
    },
    {
      capabilityId: 'actors.sprite_sheet_hero',
      params: {
        spriteId: 'cat-climber',
        widthPx: 46,
        heightPx: 46,
        frameCols: 4,
        frameRows: 2,
      },
    },
    {
      capabilityId: 'behaviors.sliding_bar_spawner',
      params: {
        alternateSides: true,
        baseBarWidth: 164,
        minBarWidth: 92,
        baseSpeed: 132,
        maxSpeed: 295,
        speedStepPerFloor: 9,
        barHeight: 20,
        minReactionWindowMs: 280,
      },
    },
    {
      capabilityId: 'behaviors.platform_carry_and_knockoff',
      params: {
        rideFraction: 0.75,
        sideDragImpulse: 250,
        tumbleSpinDegPerSec: 540,
        edgeClawSaveWindowMs: 180,
        edgeClawMarginPx: 14,
      },
    },
    {
      capabilityId: 'rules.precision_landing_combo',
      params: {
        centerZoneRatio: 0.28,
        baseLandingPoints: 100,
        perfectBonusPoints: 150,
        maxMultiplier: 5,
        feverThreshold: 4,
      },
    },
    {
      capabilityId: 'progression.summit_tower_campaign',
      params: {
        summitBars: 12,
        stageBonusPoints: 500,
        endlessAfterSummit: false,
        difficultyScalePerStage: 1.12,
      },
    },
    {
      capabilityId: 'presentation.luminous_vertical_stage',
      params: {
        themePreset: 'cosmic-tower',
        subscribeGlobalVisualSettings: true,
        parallaxLayers: 3,
        showLandingZoneGlow: true,
      },
    },
    {
      capabilityId: 'audio.adaptive_tempo_synth',
      params: {
        useEarSafeMasterBus: true,
        baseBpm: 118,
        climaxBpmBoost: 18,
        masterCeiling: 0.85,
      },
    },
    {
      capabilityId: 'intelligence.copilot_bot',
      params: {
        noviceReactionMs: 310,
        skilledReactionMs: 150,
        autoJumpLeadPx: 26,
      },
    },
  ],
  behaviorRules: [
    {
      id: 'rule-perfect-spark',
      trigger: 'rules.perfect_landing',
      condition: { metric: 'combo', op: 'gte', value: 2 },
      actions: [{ type: 'emit_cue', params: { cue: 'perfect_spark' } }],
    },
    {
      id: 'rule-fever-shield',
      trigger: 'rules.fever_activated',
      actions: [
        { type: 'grant_shield', params: { count: 1 } },
        { type: 'emit_cue', params: { cue: 'fever_shield' } },
      ],
    },
  ],
  assets: {
    heroSpriteId: 'cat-climber',
    spriteSheetUrls: {
      hero: '/assets/sprites/cat-climber.png',
    },
    paletteId: 'cosmic-tower',
  },
  audio: {
    profileId: 'cat-rooftop-synth',
    enableAdaptiveTempo: true,
    targetLufs: -14,
  },
  progression: {
    mode: 'summit_stages',
    stageGeneratorSeed: 'cat-jump-tower-v1',
    supportsDailySeed: true,
    supportsDuelSeed: true,
  },
  scoring: {
    starThresholds: [500, 1200, 2200, 3600, 5200],
    maxValidRawScore: 150000,
    maxScorePerSecond: 1400,
  },
});

export const CAT_JUMP_PACKAGE: GamePackageV2 = CAT_JUMP_CREATED.pkg;

const CIRCUIT_RUN_FACTORY_CREATED = createGamePackageV2({
  title: 'Circuit Run',
  slug: 'circuit-run-studio',
  archetype: 'puzzle',
  orientation: 'portrait',
  tier: 'factory_official',
  createdWith: 'ai_mcp',
  authorId: 'gamepad-factory',
  authorDisplay: 'GamePad Factory',
  now: 1765843200000,
  capabilities: [
    {
      capabilityId: 'world.grid_path_board',
      params: {
        gridSize: 6,
        waypointCount: 7,
        wallCount: 4,
        themeVariant: 'circuit_amber',
        allowPartialCoverage: false,
        minCoverageRatio: 1,
        showHeroToken: false,
      },
    },
    {
      capabilityId: 'controls.grid_trace_input',
      params: {
        allowDragTrace: true,
        allowUndo: true,
        maxHints: 3,
        allowCutBacktrack: true,
      },
    },
    {
      capabilityId: 'intelligence.grid_path_solver',
      params: {
        enforceUniqueSolution: true,
        maxSolverNodes: 40000,
        botStepDelayTicks: 4,
      },
    },
    {
      capabilityId: 'presentation.luminous_vertical_stage',
      params: {
        themePreset: 'circuit-amber',
        subscribeGlobalVisualSettings: true,
        parallaxLayers: 2,
        showLandingZoneGlow: true,
      },
    },
    {
      capabilityId: 'audio.adaptive_tempo_synth',
      params: {
        useEarSafeMasterBus: true,
        baseBpm: 108,
        climaxBpmBoost: 14,
        masterCeiling: 0.85,
      },
    },
  ],
  behaviorRules: [
    {
      id: 'circuit-checkpoint-bonus',
      trigger: 'puzzle.checkpoint_linked',
      condition: { metric: 'combo', op: 'gte', value: 2 },
      actions: [{ type: 'emit_cue', params: { cue: 'relay_surge' } }],
    },
  ],
  assets: {
    spriteSheetUrls: {},
    paletteId: 'circuit-amber',
  },
  audio: {
    profileId: 'circuit-relay-synth',
    enableAdaptiveTempo: true,
    targetLufs: -14,
  },
  progression: {
    mode: 'summit_stages',
    stageGeneratorSeed: 'circuit-run-studio-v1',
    supportsDailySeed: true,
    supportsDuelSeed: true,
  },
  scoring: {
    starThresholds: [600, 1000, 1500, 2100, 2800],
    maxValidRawScore: 100000,
    maxScorePerSecond: 1200,
  },
});

export const CIRCUIT_RUN_FACTORY_PACKAGE: GamePackageV2 = CIRCUIT_RUN_FACTORY_CREATED.pkg;

const STAR_TRAIL_FORKED = forkGamePackageV2(CIRCUIT_RUN_FACTORY_PACKAGE, {
  title: 'Star Trail',
  slug: 'star-trail',
  authorId: 'gamepad-factory',
  authorDisplay: 'GamePad Factory',
  createdWith: 'ai_mcp',
  now: 1765843260000,
  patchCapabilities: [
    {
      capabilityId: 'world.grid_path_board',
      params: {
        gridSize: 5,
        waypointCount: 5,
        wallCount: 6,
        themeVariant: 'star_trail',
        allowPartialCoverage: false,
        minCoverageRatio: 1,
        showHeroToken: true,
      },
    },
    {
      capabilityId: 'controls.grid_trace_input',
      params: {
        allowDragTrace: true,
        allowUndo: true,
        maxHints: 2,
        allowCutBacktrack: true,
      },
    },
  ],
});

export const STAR_TRAIL_PACKAGE: GamePackageV2 = {
  ...STAR_TRAIL_FORKED.pkg,
  tier: 'factory_official',
  spec: {
    ...STAR_TRAIL_FORKED.pkg.spec,
    behaviorRules: [
      {
        id: 'star-trail-checkpoint-surge',
        trigger: 'puzzle.checkpoint_linked',
        actions: [
          { type: 'add_score', params: { points: 100 } },
          { type: 'trigger_fever', params: { ticks: 120 } },
        ],
      },
    ],
    assets: {
      heroSpriteId: 'astro-fox',
      spriteSheetUrls: {
        hero: '/assets/sprites/astro-fox.svg',
      },
      paletteId: 'star-trail-violet',
    },
  },
};

const ORBIT_SNAP_FACTORY_CREATED = createGamePackageV2({
  title: 'Orbit Snap Studio',
  slug: 'orbit-snap-studio',
  archetype: 'arcade',
  orientation: 'portrait',
  tier: 'factory_official',
  createdWith: 'ai_mcp',
  authorId: 'gamepad-factory',
  authorDisplay: 'GamePad Factory',
  now: 1765843320000,
  capabilities: [
    {
      capabilityId: 'world.orbital_slingshot',
      params: {
        viewportWidth: 390,
        viewportHeight: 720,
        targetAnchors: 12,
        verticalSpacingPx: 162,
        horizontalSpreadPx: 84,
        anchorStyle: 'planets',
        showHeroSprite: false,
      },
    },
    {
      capabilityId: 'physics.orbital_slingshot',
      params: {
        orbitSpeedRad: 2.6,
        launchSpeedPx: 430,
        captureRadiusPx: 56,
        unstableNovaRatio: 0.28,
        drifterRatio: 0.2,
        novaFuseSec: 3.6,
        magnetAssist: 0.35,
      },
    },
    {
      capabilityId: 'presentation.luminous_vertical_stage',
      params: {
        themePreset: 'cosmic-orbit',
        subscribeGlobalVisualSettings: true,
        parallaxLayers: 3,
        showLandingZoneGlow: true,
      },
    },
    {
      capabilityId: 'audio.adaptive_tempo_synth',
      params: {
        useEarSafeMasterBus: true,
        baseBpm: 122,
        climaxBpmBoost: 20,
        masterCeiling: 0.85,
      },
    },
  ],
  behaviorRules: [
    {
      id: 'orbit-perfect-snap-fever',
      trigger: 'rules.perfect_landing',
      condition: { metric: 'combo', op: 'gte', value: 3 },
      actions: [{ type: 'trigger_fever', params: { ticks: 150 } }],
    },
  ],
  assets: {
    spriteSheetUrls: {},
    paletteId: 'cosmic-orbit',
  },
  audio: {
    profileId: 'orbit-celestial-synth',
    enableAdaptiveTempo: true,
    targetLufs: -14,
  },
  progression: {
    mode: 'summit_stages',
    stageGeneratorSeed: 'orbit-snap-studio-v1',
    supportsDailySeed: true,
    supportsDuelSeed: true,
  },
  scoring: {
    starThresholds: [600, 1400, 2400, 3600, 5000],
    maxValidRawScore: 150000,
    maxScorePerSecond: 1400,
  },
});

export const ORBIT_SNAP_FACTORY_PACKAGE: GamePackageV2 = ORBIT_SNAP_FACTORY_CREATED.pkg;

const SKY_GRAPPLE_FORKED = forkGamePackageV2(ORBIT_SNAP_FACTORY_PACKAGE, {
  title: 'Sky Grapple',
  slug: 'sky-grapple',
  authorId: 'gamepad-factory',
  authorDisplay: 'GamePad Factory',
  createdWith: 'ai_mcp',
  now: 1765843380000,
  patchCapabilities: [
    {
      capabilityId: 'world.orbital_slingshot',
      params: {
        targetAnchors: 10,
        verticalSpacingPx: 158,
        horizontalSpreadPx: 88,
        anchorStyle: 'grapple_hooks',
        showHeroSprite: true,
      },
    },
    {
      capabilityId: 'physics.orbital_slingshot',
      params: {
        orbitSpeedRad: 2.9,
        launchSpeedPx: 470,
        captureRadiusPx: 58,
        drifterRatio: 0.3,
        unstableNovaRatio: 0.25,
        novaFuseSec: 3.4,
        magnetAssist: 0.4,
      },
    },
  ],
});

export const SKY_GRAPPLE_PACKAGE: GamePackageV2 = {
  ...SKY_GRAPPLE_FORKED.pkg,
  tier: 'factory_official',
  spec: {
    ...SKY_GRAPPLE_FORKED.pkg.spec,
    behaviorRules: [
      {
        id: 'sky-grapple-perfect-bonus',
        trigger: 'rules.perfect_landing',
        actions: [
          { type: 'add_score', params: { points: 50 } },
          { type: 'trigger_fever', params: { ticks: 120 } },
        ],
      },
    ],
    assets: {
      heroSpriteId: 'astro-fox',
      spriteSheetUrls: {
        hero: '/assets/sprites/astro-fox.svg',
      },
      paletteId: 'sky-grapple-emerald',
      customPalette: {
        bgTop: '#0B1B2B',
        bgBottom: '#060D17',
        surface: '#132A40',
        primary: '#34D399',
        accent: '#FBBF24',
        danger: '#F43F5E',
      },
    },
  },
};

export const FACTORY_CATALOG_PACKAGES: readonly GamePackageV2[] = [
  CAT_JUMP_PACKAGE,
  CIRCUIT_RUN_FACTORY_PACKAGE,
  STAR_TRAIL_PACKAGE,
  ORBIT_SNAP_FACTORY_PACKAGE,
  SKY_GRAPPLE_PACKAGE,
] as const;

export function getFactoryPackageBySlug(slug: string): GamePackageV2 | undefined {
  const clean = (slug || '').trim().toLowerCase();
  return FACTORY_CATALOG_PACKAGES.find((pkg) => pkg.slug === clean);
}
