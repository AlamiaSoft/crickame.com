import { createGamePackageV2 } from './package-schema';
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

export const FACTORY_CATALOG_PACKAGES: readonly GamePackageV2[] = [
  CAT_JUMP_PACKAGE,
] as const;

export function getFactoryPackageBySlug(slug: string): GamePackageV2 | undefined {
  const clean = (slug || '').trim().toLowerCase();
  return FACTORY_CATALOG_PACKAGES.find((pkg) => pkg.slug === clean);
}
