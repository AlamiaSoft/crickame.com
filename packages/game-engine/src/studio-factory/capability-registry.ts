import type {
  CapabilityBinding,
  CapabilityCategory,
  CapabilityDefinition,
  CapabilityGraphValidation,
  CapabilityParamSpec,
  CapabilityRenderAdapter,
} from './types';

const VERIFIED_DATE = '2026-12-16';

export const STUDIO_CAPABILITY_REGISTRY: readonly CapabilityDefinition[] = [
  {
    id: 'world.vertical_climb_camera',
    version: '1.0.0',
    category: 'world',
    title: 'Vertical Climb Camera & Bounds',
    description:
      'Portrait-first upward camera tracking floor spacing, horizontal safe margins, and tower summit look-ahead.',
    parameters: [
      {
        key: 'viewportWidth',
        type: 'number',
        description: 'Logical stage width in pixels.',
        defaultValue: 390,
        min: 300,
        max: 1280,
        step: 10,
        recommendedRange: [360, 480],
      },
      {
        key: 'viewportHeight',
        type: 'number',
        description: 'Logical stage height in pixels.',
        defaultValue: 720,
        min: 520,
        max: 1080,
        step: 10,
        recommendedRange: [640, 860],
      },
      {
        key: 'clampMarginPx',
        type: 'number',
        description: 'Minimum horizontal keep-in margin from screen edges.',
        defaultValue: 16,
        min: 6,
        max: 64,
        step: 2,
      },
      {
        key: 'floorSpacingPx',
        type: 'number',
        description: 'Vertical step between consecutive stacked sliding bars.',
        defaultValue: 24,
        min: 14,
        max: 140,
        step: 2,
      },
      {
        key: 'lookAheadRatio',
        type: 'number',
        description: 'Upward vertical camera offset ratio relative to viewport height.',
        defaultValue: 0.34,
        min: 0.15,
        max: 0.5,
        step: 0.02,
      },
    ],
    requires: [],
    compatibleWith: [
      'physics.platformer_2d',
      'behaviors.sliding_bar_spawner',
      'presentation.luminous_vertical_stage',
    ],
    conflictsWith: ['world.arena_bounds', 'world.side_scroll_tilemap', 'world.grid_path_board', 'world.orbital_slingshot'],
    eventsEmitted: ['world.camera_advanced', 'world.out_of_bounds'],
    eventsHandled: ['actor.landed_on_platform'],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Cat Tower Portrait',
        summary: '390x720 portrait tower climb with 24px stacked bar pitch.',
        params: {
          viewportWidth: 390,
          viewportHeight: 720,
          clampMarginPx: 16,
          floorSpacingPx: 24,
          lookAheadRatio: 0.34,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'world.arena_bounds',
    version: '1.0.0',
    category: 'world',
    title: 'Bounded 2D Playfield',
    description:
      'Fixed-frame bounded arena with optional horizontal screen wrapping for top-down, lane, and dodge genres.',
    parameters: [
      {
        key: 'viewportWidth',
        type: 'number',
        description: 'Logical arena width in pixels.',
        defaultValue: 480,
        min: 300,
        max: 1280,
        step: 10,
      },
      {
        key: 'viewportHeight',
        type: 'number',
        description: 'Logical arena height in pixels.',
        defaultValue: 720,
        min: 420,
        max: 1080,
        step: 10,
      },
      {
        key: 'clampMarginPx',
        type: 'number',
        description: 'Edge keep-in padding for active entities.',
        defaultValue: 12,
        min: 0,
        max: 48,
        step: 2,
      },
      {
        key: 'wrapHorizontal',
        type: 'boolean',
        description: 'Wrap actors horizontally across opposite edges.',
        defaultValue: false,
      },
    ],
    requires: [],
    compatibleWith: ['physics.platformer_2d', 'actors.sprite_sheet_hero'],
    conflictsWith: ['world.vertical_climb_camera', 'world.side_scroll_tilemap', 'world.grid_path_board', 'world.orbital_slingshot'],
    eventsEmitted: ['world.boundary_hit'],
    eventsHandled: [],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Compact Arcade Box',
        summary: 'Single-screen bounded stage for arcade action.',
        params: {
          viewportWidth: 480,
          viewportHeight: 720,
          clampMarginPx: 12,
          wrapHorizontal: false,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'physics.platformer_2d',
    version: '1.0.0',
    category: 'physics',
    title: 'Fixed-Timestep 2D Platformer Physics',
    description:
      'Deterministic gravity, vertical jump impulse, fall-speed cap, and bounded horizontal velocity integration.',
    parameters: [
      {
        key: 'gravity',
        type: 'number',
        description: 'Downward gravitational acceleration (px/s^2).',
        defaultValue: 1650,
        min: 600,
        max: 2600,
        step: 20,
        recommendedRange: [1200, 1900],
      },
      {
        key: 'jumpVelocity',
        type: 'number',
        description: 'Initial upward jump speed (px/s).',
        defaultValue: 520,
        min: 320,
        max: 1100,
        step: 10,
        recommendedRange: [460, 680],
      },
      {
        key: 'maxFallSpeed',
        type: 'number',
        description: 'Terminal downward fall velocity (px/s).',
        defaultValue: 920,
        min: 400,
        max: 1600,
        step: 20,
      },
      {
        key: 'horizontalSpeed',
        type: 'number',
        description: 'Optional horizontal air/ground control speed (px/s).',
        defaultValue: 220,
        min: 0,
        max: 520,
        step: 10,
      },
    ],
    requires: [],
    compatibleWith: [
      'controls.tap_jump_fast_drop',
      'behaviors.platform_carry_and_knockoff',
      'world.vertical_climb_camera',
    ],
    conflictsWith: [],
    eventsEmitted: ['physics.apex_reached', 'physics.landed'],
    eventsHandled: ['controls.jump_requested', 'controls.fast_drop_requested'],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Crisp Climber Hop',
        summary: 'Snappy 1.48G arc tuned to clear 96px climb floors cleanly.',
        params: {
          gravity: 1480,
          jumpVelocity: 640,
          maxFallSpeed: 920,
          horizontalSpeed: 220,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'controls.tap_jump_fast_drop',
    version: '1.0.0',
    category: 'controls',
    title: 'Single-Tap Jump & Fast-Drop Input',
    description:
      'Responsive mobile-first single-tap jump with coyote window, jump buffering, and midair fast-drop slam.',
    parameters: [
      {
        key: 'coyoteMs',
        type: 'number',
        description: 'Grace window after stepping off a ledge where jump still fires.',
        defaultValue: 110,
        min: 0,
        max: 250,
        step: 10,
      },
      {
        key: 'jumpBufferMs',
        type: 'number',
        description: 'Pre-landing tap buffer duration in milliseconds.',
        defaultValue: 120,
        min: 0,
        max: 250,
        step: 10,
      },
      {
        key: 'fastDropVelocity',
        type: 'number',
        description: 'Downward slam velocity applied on midair fast-drop input.',
        defaultValue: 860,
        min: 300,
        max: 1500,
        step: 20,
      },
      {
        key: 'allowHorizontalNudge',
        type: 'boolean',
        description: 'Permit optional left/right micro-steering while airborne or grounded.',
        defaultValue: true,
      },
    ],
    requires: ['physics.platformer_2d'],
    compatibleWith: ['world.vertical_climb_camera', 'behaviors.platform_carry_and_knockoff'],
    conflictsWith: ['controls.platformer_moveset', 'controls.grid_trace_input'],
    eventsEmitted: ['controls.jump_requested', 'controls.fast_drop_requested'],
    eventsHandled: [],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Forgiving Mobile Tap',
        summary: '110ms coyote time + 120ms input buffer + midair slam.',
        params: {
          coyoteMs: 110,
          jumpBufferMs: 120,
          fastDropVelocity: 860,
          allowHorizontalNudge: true,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'actors.sprite_sheet_hero',
    version: '1.0.0',
    category: 'actors',
    title: 'Configurable Animated Sprite Hero',
    description:
      'Hot-swappable sprite-sheet actor supporting idle, jump, fall, claw_hang, tumble, and celebrate animation states.',
    parameters: [
      {
        key: 'spriteId',
        type: 'string',
        description: 'Registered sprite sheet asset identifier (e.g. cat-climber).',
        defaultValue: 'cat-climber',
      },
      {
        key: 'widthPx',
        type: 'number',
        description: 'Hero collision & render width in logical pixels.',
        defaultValue: 44,
        min: 24,
        max: 96,
        step: 2,
      },
      {
        key: 'heightPx',
        type: 'number',
        description: 'Hero collision & render height in logical pixels.',
        defaultValue: 44,
        min: 24,
        max: 96,
        step: 2,
      },
      {
        key: 'frameCols',
        type: 'number',
        description: 'Columns in sprite sheet grid.',
        defaultValue: 4,
        min: 1,
        max: 16,
        step: 1,
      },
      {
        key: 'frameRows',
        type: 'number',
        description: 'Rows in sprite sheet grid.',
        defaultValue: 2,
        min: 1,
        max: 16,
        step: 1,
      },
    ],
    requires: [],
    compatibleWith: ['physics.platformer_2d', 'presentation.luminous_vertical_stage'],
    conflictsWith: [],
    eventsEmitted: ['actor.state_changed'],
    eventsHandled: ['actor.landed_on_platform', 'actor.side_knockoff', 'actor.claw_save'],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Cat Climber Hero',
        summary: '44x44 agile cat hero bound to 4x2 sprite atlas.',
        params: {
          spriteId: 'cat-climber',
          widthPx: 44,
          heightPx: 44,
          frameCols: 4,
          frameRows: 2,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'behaviors.sliding_bar_spawner',
    version: '1.0.0',
    category: 'behaviors',
    title: 'Alternating Horizontal Sliding Bar Spawner',
    description:
      'Spawns moving horizontal bars entering from alternating edges with progressive speed ramps, narrowing widths, and enforceable reaction windows.',
    parameters: [
      {
        key: 'alternateSides',
        type: 'boolean',
        description: 'Alternate spawning from left vs right edges each floor.',
        defaultValue: true,
      },
      {
        key: 'baseBarWidth',
        type: 'number',
        description: 'Starting bar width in pixels on floor 1.',
        defaultValue: 164,
        min: 60,
        max: 260,
        step: 4,
      },
      {
        key: 'minBarWidth',
        type: 'number',
        description: 'Minimum bar width at high tower floors.',
        defaultValue: 86,
        min: 48,
        max: 180,
        step: 2,
      },
      {
        key: 'baseSpeed',
        type: 'number',
        description: 'Initial bar slide speed (px/s).',
        defaultValue: 130,
        min: 40,
        max: 360,
        step: 5,
      },
      {
        key: 'maxSpeed',
        type: 'number',
        description: 'Maximum capped bar slide speed (px/s).',
        defaultValue: 300,
        min: 80,
        max: 520,
        step: 10,
      },
      {
        key: 'speedStepPerFloor',
        type: 'number',
        description: 'Speed increase added per cleared floor (px/s).',
        defaultValue: 9,
        min: 0,
        max: 40,
        step: 1,
      },
      {
        key: 'barHeight',
        type: 'number',
        description: 'Vertical thickness of each sliding bar in pixels.',
        defaultValue: 20,
        min: 12,
        max: 40,
        step: 2,
      },
      {
        key: 'minReactionWindowMs',
        type: 'number',
        description: 'Guaranteed minimum reaction window before bar reaches center.',
        defaultValue: 280,
        min: 120,
        max: 900,
        step: 10,
        recommendedRange: [240, 450],
      },
    ],
    requires: ['world.vertical_climb_camera'],
    compatibleWith: ['behaviors.platform_carry_and_knockoff', 'rules.precision_landing_combo'],
    conflictsWith: [],
    eventsEmitted: ['behavior.bar_spawned', 'behavior.bar_bounced'],
    eventsHandled: ['actor.landed_on_platform'],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Tower Climb Sliding Bars',
        summary: 'Alternating L/R bars with >=280ms human reaction window.',
        params: {
          alternateSides: true,
          baseBarWidth: 164,
          minBarWidth: 86,
          baseSpeed: 130,
          maxSpeed: 300,
          speedStepPerFloor: 9,
          barHeight: 20,
          minReactionWindowMs: 280,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'behaviors.platform_carry_and_knockoff',
    version: '1.0.0',
    category: 'behaviors',
    title: 'Platform Carry, Edge Claw-Save & Side Knockoff',
    description:
      'Top landings anchor cleanly onto moving bars; near-edge grazes trigger a recoverable claw-hang window; side impacts apply horizontal drag + tumble fall.',
    parameters: [
      {
        key: 'rideFraction',
        type: 'number',
        description: 'Fraction of bar horizontal velocity transferred while standing on it.',
        defaultValue: 0.75,
        min: 0,
        max: 1,
        step: 0.05,
      },
      {
        key: 'sideDragImpulse',
        type: 'number',
        description: 'Horizontal drag speed imparted when struck by a bar edge (px/s).',
        defaultValue: 240,
        min: 80,
        max: 600,
        step: 10,
      },
      {
        key: 'tumbleSpinDegPerSec',
        type: 'number',
        description: 'Visual spin velocity during knockoff tumble fall (deg/s).',
        defaultValue: 540,
        min: 180,
        max: 1080,
        step: 30,
      },
      {
        key: 'edgeClawSaveWindowMs',
        type: 'number',
        description: 'Forgiving claw-hang recovery window when clipping a bar corner.',
        defaultValue: 180,
        min: 0,
        max: 450,
        step: 10,
      },
      {
        key: 'edgeClawMarginPx',
        type: 'number',
        description: 'Outer pixel band of a bar edge qualifying for claw-save recovery.',
        defaultValue: 14,
        min: 0,
        max: 32,
        step: 2,
      },
    ],
    requires: ['behaviors.sliding_bar_spawner', 'physics.platformer_2d'],
    compatibleWith: ['rules.precision_landing_combo'],
    conflictsWith: [],
    eventsEmitted: ['actor.landed_on_platform', 'actor.claw_save', 'actor.side_knockoff'],
    eventsHandled: ['controls.jump_requested'],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Cat Claw-Save & Knockoff',
        summary: 'Balanced 180ms claw scramble with crisp side-drag tumble on miss.',
        params: {
          rideFraction: 0.75,
          sideDragImpulse: 240,
          tumbleSpinDegPerSec: 540,
          edgeClawSaveWindowMs: 180,
          edgeClawMarginPx: 14,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'rules.precision_landing_combo',
    version: '1.0.0',
    category: 'rules',
    title: 'Precision Landing & Streak Multiplier',
    description:
      'Rewards center-zone bar landings with escalating score multipliers, Perfect! streak callouts, and Fever glow threshold.',
    parameters: [
      {
        key: 'centerZoneRatio',
        type: 'number',
        description: 'Fraction of bar center width that counts as a Perfect landing.',
        defaultValue: 0.28,
        min: 0.1,
        max: 0.6,
        step: 0.02,
      },
      {
        key: 'baseLandingPoints',
        type: 'number',
        description: 'Points awarded for a standard landing.',
        defaultValue: 100,
        min: 10,
        max: 500,
        step: 10,
      },
      {
        key: 'perfectBonusPoints',
        type: 'number',
        description: 'Additional points awarded for center-zone precision landings.',
        defaultValue: 150,
        min: 20,
        max: 1000,
        step: 10,
      },
      {
        key: 'maxMultiplier',
        type: 'number',
        description: 'Maximum combo multiplier cap.',
        defaultValue: 5,
        min: 1,
        max: 12,
        step: 1,
      },
      {
        key: 'feverThreshold',
        type: 'number',
        description: 'Consecutive Perfect landings needed to ignite Fever state.',
        defaultValue: 4,
        min: 2,
        max: 10,
        step: 1,
      },
    ],
    requires: [],
    compatibleWith: ['behaviors.platform_carry_and_knockoff', 'progression.summit_tower_campaign'],
    conflictsWith: [],
    eventsEmitted: ['rules.perfect_landing', 'rules.fever_activated', 'rules.combo_reset'],
    eventsHandled: ['actor.landed_on_platform'],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Stack-Style Center Combo',
        summary: '28% sweet-spot with 5x max streak & 4-streak Fever.',
        params: {
          centerZoneRatio: 0.28,
          baseLandingPoints: 100,
          perfectBonusPoints: 150,
          maxMultiplier: 5,
          feverThreshold: 4,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'progression.summit_tower_campaign',
    version: '1.0.0',
    category: 'progression',
    title: 'Summit Tower Stages & Endless Bonus',
    description:
      'Structured tower height milestones toward a visible Summit Goal, with optional endless climb extension and seeded Daily/Duel parity.',
    parameters: [
      {
        key: 'summitBars',
        type: 'number',
        description: 'Target bars required to reach stage summit destination.',
        defaultValue: 12,
        min: 5,
        max: 100,
        step: 1,
      },
      {
        key: 'stageBonusPoints',
        type: 'number',
        description: 'Bonus points granted upon reaching the summit beacon.',
        defaultValue: 500,
        min: 100,
        max: 5000,
        step: 50,
      },
      {
        key: 'endlessAfterSummit',
        type: 'boolean',
        description: 'Continue into endless summit climb after clearing target floor.',
        defaultValue: false,
      },
      {
        key: 'difficultyScalePerStage',
        type: 'number',
        description: 'Speed multiplier applied per campaign stage increment.',
        defaultValue: 1.12,
        min: 1,
        max: 1.5,
        step: 0.02,
      },
    ],
    requires: [],
    compatibleWith: ['world.vertical_climb_camera', 'rules.precision_landing_combo'],
    conflictsWith: [],
    eventsEmitted: ['progression.milestone_reached', 'progression.summit_reached'],
    eventsHandled: ['actor.landed_on_platform'],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: '12-Floor Tower Stage',
        summary: 'Accessible 12-bar summit sprint + 500pt beacon clear bonus.',
        params: {
          summitBars: 12,
          stageBonusPoints: 500,
          endlessAfterSummit: false,
          difficultyScalePerStage: 1.12,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'presentation.luminous_vertical_stage',
    version: '1.0.0',
    category: 'presentation',
    title: 'Luminous 3D/2D Vertical Stage & Visual Settings',
    description:
      'Renders parallax tower atmosphere, sweet-spot bar highlights, and edge claw sparks wired to platform-visual-settings.ts.',
    parameters: [
      {
        key: 'themePreset',
        type: 'enum',
        description: 'Coordinated visual palette preset.',
        defaultValue: 'cosmic-tower',
        enumValues: ['cosmic-tower', 'sunset-rooftop', 'neon-dojo', 'daylight-paper'],
      },
      {
        key: 'subscribeGlobalVisualSettings',
        type: 'boolean',
        description: 'Inherit global Neon Glow, Glow Blur, and Studio Lighting values.',
        defaultValue: true,
      },
      {
        key: 'parallaxLayers',
        type: 'number',
        description: 'Number of depth skyline/tower parallax layers.',
        defaultValue: 3,
        min: 0,
        max: 5,
        step: 1,
      },
      {
        key: 'showLandingZoneGlow',
        type: 'boolean',
        description: 'Highlight center sweet-spot target band on each sliding bar.',
        defaultValue: true,
      },
    ],
    requires: [],
    compatibleWith: ['world.vertical_climb_camera', 'world.side_scroll_tilemap', 'world.grid_path_board', 'world.orbital_slingshot', 'actors.sprite_sheet_hero'],
    conflictsWith: [],
    eventsEmitted: [],
    eventsHandled: ['rules.perfect_landing', 'rules.fever_activated', 'actor.claw_save'],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Cosmic Sapphire Tower',
        summary: 'Default Luminous 3D stage subscribing to global Studio settings.',
        params: {
          themePreset: 'cosmic-tower',
          subscribeGlobalVisualSettings: true,
          parallaxLayers: 3,
          showLandingZoneGlow: true,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'audio.adaptive_tempo_synth',
    version: '1.0.0',
    category: 'audio',
    title: 'Adaptive Tempo Synth & Ear-Safe Bus',
    description:
      'Generates upbeat synthwave loop + tactile jump/land/perfect/tumble/summit cues routed safely through EarSafeMasterBus.',
    parameters: [
      {
        key: 'useEarSafeMasterBus',
        type: 'boolean',
        description: 'Enforce platform ear-safe limiter & gain bus.',
        defaultValue: true,
      },
      {
        key: 'baseBpm',
        type: 'number',
        description: 'Starting music tempo in beats per minute.',
        defaultValue: 118,
        min: 70,
        max: 180,
        step: 2,
      },
      {
        key: 'climaxBpmBoost',
        type: 'number',
        description: 'Tempo lift near summit or high Fever streak.',
        defaultValue: 18,
        min: 0,
        max: 48,
        step: 2,
      },
      {
        key: 'masterCeiling',
        type: 'number',
        description: 'Normalized master bus ceiling (must stay <= 0.95).',
        defaultValue: 0.85,
        min: 0.1,
        max: 0.95,
        step: 0.05,
      },
    ],
    requires: [],
    compatibleWith: ['rules.precision_landing_combo', 'progression.summit_tower_campaign'],
    conflictsWith: [],
    eventsEmitted: [],
    eventsHandled: [
      'controls.jump_requested',
      'actor.landed_on_platform',
      'rules.perfect_landing',
      'actor.claw_save',
      'actor.side_knockoff',
      'progression.summit_reached',
    ],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Upbeat Rooftop Synth (118 -> 136 BPM)',
        summary: 'Lifts tempo past 75% summit climb with safe limiter ceiling.',
        params: {
          useEarSafeMasterBus: true,
          baseBpm: 118,
          climaxBpmBoost: 18,
          masterCeiling: 0.85,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'intelligence.copilot_bot',
    version: '1.0.0',
    category: 'intelligence',
    title: 'Headless & Live CoPilot Playtest Bot',
    description:
      'Deterministic multi-tier AI playtester used in CI certification and Studio CoPilot inspection to verify reaction windows and fairness.',
    parameters: [
      {
        key: 'noviceReactionMs',
        type: 'number',
        description: 'Simulated human reaction delay for novice playtests.',
        defaultValue: 310,
        min: 180,
        max: 600,
        step: 10,
      },
      {
        key: 'skilledReactionMs',
        type: 'number',
        description: 'Simulated reaction delay for experienced playtests.',
        defaultValue: 150,
        min: 60,
        max: 320,
        step: 10,
      },
      {
        key: 'autoJumpLeadPx',
        type: 'number',
        description: 'Horizontal bar-to-hero lead distance targeted by bot jumps.',
        defaultValue: 26,
        min: 0,
        max: 90,
        step: 2,
      },
    ],
    requires: [],
    compatibleWith: ['physics.platformer_2d', 'behaviors.sliding_bar_spawner'],
    conflictsWith: [],
    eventsEmitted: ['intelligence.bot_tick'],
    eventsHandled: [],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Certified Fairness Bot Pair',
        summary: 'Validates novice (>=310ms) and skilled (150ms) survival bands.',
        params: {
          noviceReactionMs: 310,
          skilledReactionMs: 150,
          autoJumpLeadPx: 26,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'world.side_scroll_tilemap',
    version: '1.0.0',
    category: 'world',
    title: 'Side-Scrolling Tilemap & Platforms',
    description:
      'Horizontal side-scrolling stage generator with contiguous ground spans, clearable gaps, static/moving/bouncy platforms, crystal spikes, and goal gate.',
    parameters: [
      {
        key: 'viewportWidth',
        type: 'number',
        description: 'Logical camera viewport width in pixels.',
        defaultValue: 720,
        min: 360,
        max: 1280,
        step: 10,
      },
      {
        key: 'viewportHeight',
        type: 'number',
        description: 'Logical camera viewport height in pixels.',
        defaultValue: 420,
        min: 320,
        max: 844,
        step: 10,
      },
      {
        key: 'stageLengthPx',
        type: 'number',
        description: 'Total horizontal course length from spawn to goal portal.',
        defaultValue: 2400,
        min: 900,
        max: 6000,
        step: 100,
      },
      {
        key: 'groundHeightPx',
        type: 'number',
        description: 'Base ground slab thickness at bottom of stage.',
        defaultValue: 76,
        min: 40,
        max: 140,
        step: 4,
      },
      {
        key: 'platformCount',
        type: 'number',
        description: 'Number of elevated floating platforms placed along the course.',
        defaultValue: 10,
        min: 3,
        max: 28,
        step: 1,
      },
      {
        key: 'gapFrequency',
        type: 'number',
        description: 'Ratio (0..0.7) of ground transitions that introduce a pit gap.',
        defaultValue: 0.35,
        min: 0,
        max: 0.7,
        step: 0.05,
      },
      {
        key: 'maxGapWidthPx',
        type: 'number',
        description: 'Maximum pit gap width (clamped to clearable jump reach).',
        defaultValue: 110,
        min: 48,
        max: 180,
        step: 4,
      },
      {
        key: 'movingPlatformRatio',
        type: 'number',
        description: 'Share (0..0.6) of elevated platforms that patrol horizontally.',
        defaultValue: 0.25,
        min: 0,
        max: 0.6,
        step: 0.05,
      },
      {
        key: 'hazardCount',
        type: 'number',
        description: 'Number of crystal spike hazards placed with safe jump clearance.',
        defaultValue: 4,
        min: 0,
        max: 16,
        step: 1,
      },
      {
        key: 'cameraLeadX',
        type: 'number',
        description: 'Horizontal hero screen anchor ratio (0.15..0.45) for camera follow.',
        defaultValue: 0.32,
        min: 0.15,
        max: 0.45,
        step: 0.02,
      },
    ],
    requires: [],
    compatibleWith: [
      'physics.platformer_2d',
      'controls.platformer_moveset',
      'actors.patrol_enemy',
      'actors.collectibles_and_goal',
      'presentation.luminous_vertical_stage',
    ],
    conflictsWith: ['world.vertical_climb_camera', 'world.arena_bounds', 'world.grid_path_board', 'world.orbital_slingshot'],
    eventsEmitted: ['world.camera_scrolled', 'world.pit_respawn', 'world.goal_reached'],
    eventsHandled: ['actor.landed_on_platform'],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Classic Cosmic Side-Scroller',
        summary: '2400px stage with moving pads, spikes, gems, and portal goal.',
        params: {
          viewportWidth: 720,
          viewportHeight: 420,
          stageLengthPx: 2400,
          groundHeightPx: 76,
          platformCount: 10,
          gapFrequency: 0.35,
          maxGapWidthPx: 110,
          movingPlatformRatio: 0.25,
          hazardCount: 4,
          cameraLeadX: 0.32,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'controls.platformer_moveset',
    version: '1.0.0',
    category: 'controls',
    title: 'Side-Scroller Moveset (Double Jump, Wall Jump, Dash & Stomp)',
    description:
      'Responsive horizontal platformer controls supporting coyote time, input buffering, midair extra jumps, wall-slide/wall-jump, optional dash, and enemy stomp bounce.',
    parameters: [
      {
        key: 'coyoteMs',
        type: 'number',
        description: 'Ledge grace window in milliseconds.',
        defaultValue: 120,
        min: 0,
        max: 250,
        step: 10,
      },
      {
        key: 'jumpBufferMs',
        type: 'number',
        description: 'Pre-landing jump buffer duration in milliseconds.',
        defaultValue: 130,
        min: 0,
        max: 250,
        step: 10,
      },
      {
        key: 'maxAirJumps',
        type: 'number',
        description: 'Extra midair jumps (e.g. 1 = double jump).',
        defaultValue: 1,
        min: 0,
        max: 2,
        step: 1,
      },
      {
        key: 'allowWallJump',
        type: 'boolean',
        description: 'Slide on platform vertical edges and kick upward on jump.',
        defaultValue: true,
      },
      {
        key: 'allowDash',
        type: 'boolean',
        description: 'Enable horizontal burst dash input.',
        defaultValue: false,
      },
      {
        key: 'dashSpeedPx',
        type: 'number',
        description: 'Horizontal speed burst (px/s) while dashing.',
        defaultValue: 480,
        min: 260,
        max: 760,
        step: 20,
      },
      {
        key: 'stompBounceVelocity',
        type: 'number',
        description: 'Upward bounce impulse (px/s) when stomping enemies.',
        defaultValue: 440,
        min: 240,
        max: 720,
        step: 20,
      },
    ],
    requires: ['physics.platformer_2d'],
    compatibleWith: ['world.side_scroll_tilemap', 'actors.patrol_enemy'],
    conflictsWith: ['controls.tap_jump_fast_drop', 'controls.grid_trace_input'],
    eventsEmitted: [
      'controls.jump_requested',
      'controls.air_jump_requested',
      'controls.wall_jump_requested',
      'controls.dash_requested',
    ],
    eventsHandled: [],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Double-Jump & Wall-Kick',
        summary: 'Agile side-scroller moveset with 1 air jump, wall slide, and stomp bounce.',
        params: {
          coyoteMs: 120,
          jumpBufferMs: 130,
          maxAirJumps: 1,
          allowWallJump: true,
          allowDash: false,
          dashSpeedPx: 480,
          stompBounceVelocity: 440,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'actors.patrol_enemy',
    version: '1.0.0',
    category: 'actors',
    title: 'Patrol Enemies & Stomp Combat',
    description:
      'Spawns platform-bound patrolling enemies with safe spawn clearance, top-stomp defeat combos, hero lives, and post-hit invulnerability windows.',
    parameters: [
      {
        key: 'spriteId',
        type: 'string',
        description: 'Registered enemy sprite sheet identifier (e.g. slime-patroller).',
        defaultValue: 'slime-patroller',
      },
      {
        key: 'enemyCount',
        type: 'number',
        description: 'Number of patrolling enemies distributed along platforms.',
        defaultValue: 6,
        min: 0,
        max: 20,
        step: 1,
      },
      {
        key: 'patrolSpeed',
        type: 'number',
        description: 'Horizontal patrol velocity (px/s).',
        defaultValue: 88,
        min: 30,
        max: 240,
        step: 4,
      },
      {
        key: 'stompable',
        type: 'boolean',
        description: 'Allow defeating enemies by landing on top of them.',
        defaultValue: true,
      },
      {
        key: 'stompPoints',
        type: 'number',
        description: 'Base score awarded per enemy stomp.',
        defaultValue: 150,
        min: 25,
        max: 500,
        step: 25,
      },
      {
        key: 'heroLives',
        type: 'number',
        description: 'Starting heart/life count before defeat.',
        defaultValue: 3,
        min: 1,
        max: 5,
        step: 1,
      },
      {
        key: 'invulnMs',
        type: 'number',
        description: 'Invulnerability window after taking damage (ms).',
        defaultValue: 1100,
        min: 400,
        max: 2400,
        step: 50,
      },
    ],
    requires: ['world.side_scroll_tilemap'],
    compatibleWith: ['controls.platformer_moveset', 'actors.collectibles_and_goal'],
    conflictsWith: [],
    eventsEmitted: ['actor.enemy_stomped', 'actor.hero_damaged'],
    eventsHandled: [],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Slime Patrol Squadron',
        summary: '6 stompable slimes with 3 hero lives and 1.1s hit grace.',
        params: {
          spriteId: 'slime-patroller',
          enemyCount: 6,
          patrolSpeed: 88,
          stompable: true,
          stompPoints: 150,
          heroLives: 3,
          invulnMs: 1100,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'actors.collectibles_and_goal',
    version: '1.0.0',
    category: 'actors',
    title: 'Collectible Gems, Optional Key & Goal Portal',
    description:
      'Places arc-aligned collectibles, optional key-locked exit gate, midpoint checkpoint flag, and celebratory stage completion bonus.',
    parameters: [
      {
        key: 'spriteId',
        type: 'string',
        description: 'Registered collectible sprite sheet identifier (e.g. star-gem).',
        defaultValue: 'star-gem',
      },
      {
        key: 'collectibleCount',
        type: 'number',
        description: 'Number of gem collectibles placed along arcs and platforms.',
        defaultValue: 14,
        min: 3,
        max: 40,
        step: 1,
      },
      {
        key: 'collectiblePoints',
        type: 'number',
        description: 'Points awarded per collected gem.',
        defaultValue: 50,
        min: 10,
        max: 250,
        step: 10,
      },
      {
        key: 'requireKeyForGoal',
        type: 'boolean',
        description: 'Require picking up the golden stage key before the goal portal opens.',
        defaultValue: false,
      },
      {
        key: 'goalBonusPoints',
        type: 'number',
        description: 'Stage completion score bonus on touching the open goal portal.',
        defaultValue: 500,
        min: 100,
        max: 2000,
        step: 50,
      },
      {
        key: 'checkpointEnabled',
        type: 'boolean',
        description: 'Spawn a midpoint checkpoint flag for pitfall recovery.',
        defaultValue: true,
      },
    ],
    requires: ['world.side_scroll_tilemap'],
    compatibleWith: ['actors.patrol_enemy', 'controls.platformer_moveset'],
    conflictsWith: [],
    eventsEmitted: [
      'actor.collectible_picked',
      'actor.key_picked',
      'world.checkpoint_reached',
      'world.goal_reached',
    ],
    eventsHandled: [],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Star Gem Course & Checkpoint',
        summary: '14 gems + midpoint checkpoint + 500pt portal finish.',
        params: {
          spriteId: 'star-gem',
          collectibleCount: 14,
          collectiblePoints: 50,
          requireKeyForGoal: false,
          goalBonusPoints: 500,
          checkpointEnabled: true,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'world.grid_path_board',
    version: '1.0.0',
    category: 'world',
    title: 'Grid Path Logic Board',
    description:
      'Discrete N×N sequential-checkpoint Hamiltonian grid puzzle board supporting electrical conduits, star trails, barrier walls, and optional hero tokens.',
    parameters: [
      {
        key: 'gridSize',
        type: 'number',
        description: 'Square grid dimensions N×N (4 to 8).',
        defaultValue: 6,
        min: 4,
        max: 8,
        step: 1,
      },
      {
        key: 'waypointCount',
        type: 'number',
        description: 'Number of sequential numbered checkpoints (1..K).',
        defaultValue: 7,
        min: 3,
        max: 12,
        step: 1,
      },
      {
        key: 'wallCount',
        type: 'number',
        description: 'Maximum electrical/crystal barrier walls between non-solution adjacent cells.',
        defaultValue: 4,
        min: 0,
        max: 16,
        step: 1,
      },
      {
        key: 'themeVariant',
        type: 'enum',
        description: 'Visual surface palette for the luminous grid board and conduits.',
        defaultValue: 'circuit_amber',
        enumValues: ['circuit_amber', 'star_trail', 'frost_prism', 'bot_meadow'],
      },
      {
        key: 'allowPartialCoverage',
        type: 'boolean',
        description: 'Allow solving at final checkpoint K once minCoverageRatio of cells is visited.',
        defaultValue: false,
      },
      {
        key: 'minCoverageRatio',
        type: 'number',
        description: 'Minimum cell coverage ratio required to solve when partial coverage is enabled.',
        defaultValue: 1,
        min: 0.5,
        max: 1,
        step: 0.05,
      },
      {
        key: 'showHeroToken',
        type: 'boolean',
        description: 'Render the selected animated hero sprite riding the active head cell.',
        defaultValue: false,
      },
    ],
    requires: [],
    compatibleWith: [
      'controls.grid_trace_input',
      'intelligence.grid_path_solver',
      'presentation.luminous_vertical_stage',
      'audio.adaptive_tempo_synth',
    ],
    conflictsWith: ['world.vertical_climb_camera', 'world.arena_bounds', 'world.side_scroll_tilemap', 'world.orbital_slingshot'],
    eventsEmitted: ['puzzle.step_made', 'puzzle.checkpoint_linked', 'puzzle.dead_end', 'puzzle.solved'],
    eventsHandled: [],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Circuit Run 6×6 Relay',
        summary: '6×6 amber conduit grid with 7 checkpoints and 4 barriers.',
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
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'controls.grid_trace_input',
    version: '1.0.0',
    category: 'controls',
    title: 'Grid Path Trace, Backtrack & Hint Controls',
    description:
      'Responsive pointer tap/drag path tracing, path-cut backtracking, undo history, and solver-backed step hints.',
    parameters: [
      {
        key: 'allowDragTrace',
        type: 'boolean',
        description: 'Allow continuous drag tracing across orthogonally adjacent grid cells.',
        defaultValue: true,
      },
      {
        key: 'allowUndo',
        type: 'boolean',
        description: 'Allow single-step undo back through path history.',
        defaultValue: true,
      },
      {
        key: 'maxHints',
        type: 'number',
        description: 'Maximum solver hints allowed per board.',
        defaultValue: 3,
        min: 0,
        max: 10,
        step: 1,
      },
      {
        key: 'allowCutBacktrack',
        type: 'boolean',
        description: 'Allow tapping an earlier visited cell to rewind the path directly to it.',
        defaultValue: true,
      },
    ],
    requires: ['world.grid_path_board'],
    compatibleWith: ['world.grid_path_board', 'intelligence.grid_path_solver'],
    conflictsWith: ['controls.tap_jump_fast_drop', 'controls.platformer_moveset'],
    eventsEmitted: ['puzzle.step_made', 'puzzle.hint_used'],
    eventsHandled: [],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Smooth Drag & 3 Hints',
        summary: 'Supports drag-to-trace, tap-to-cut, undo, and 3 solver hints.',
        params: {
          allowDragTrace: true,
          allowUndo: true,
          maxHints: 3,
          allowCutBacktrack: true,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'intelligence.grid_path_solver',
    version: '1.0.0',
    category: 'intelligence',
    title: 'Deterministic Grid Path Solver & Playtest Bot',
    description:
      'Verifies Hamiltonian uniqueness on generation and drives deterministic solver/novice playtests for automated 8-gate certification.',
    parameters: [
      {
        key: 'enforceUniqueSolution',
        type: 'boolean',
        description: 'Attempt bounded uniqueness refinement during board generation.',
        defaultValue: true,
      },
      {
        key: 'maxSolverNodes',
        type: 'number',
        description: 'DFS node budget per solver check to stay comfortably within edge CPU limits.',
        defaultValue: 40000,
        min: 10000,
        max: 120000,
        step: 10000,
      },
      {
        key: 'botStepDelayTicks',
        type: 'number',
        description: 'Fixed-timestep delay between CoPilot bot steps during headless/preview runs.',
        defaultValue: 6,
        min: 1,
        max: 30,
        step: 1,
      },
    ],
    requires: ['world.grid_path_board'],
    compatibleWith: ['world.grid_path_board', 'controls.grid_trace_input'],
    conflictsWith: [],
    eventsEmitted: ['intelligence.bot_tick', 'puzzle.solved'],
    eventsHandled: [],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Fast Certified Puzzle Solver',
        summary: '40k-node uniqueness budget and 6-tick CoPilot pacing.',
        params: {
          enforceUniqueSolution: true,
          maxSolverNodes: 40000,
          botStepDelayTicks: 6,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'world.orbital_slingshot',
    version: '1.0.0',
    category: 'world',
    title: 'Vertical Orbital Anchor Slingshot',
    description:
      'Vertical celestial/grapple anchor chain with drifters, unstable Nova rings, booster cores, and viewport-clamped alignment across portrait and widescreen devices.',
    parameters: [
      {
        key: 'viewportWidth',
        type: 'number',
        description: 'Logical stage width in pixels.',
        defaultValue: 390,
        min: 320,
        max: 1280,
        step: 10,
      },
      {
        key: 'viewportHeight',
        type: 'number',
        description: 'Logical stage height in pixels.',
        defaultValue: 720,
        min: 520,
        max: 1080,
        step: 10,
      },
      {
        key: 'targetAnchors',
        type: 'number',
        description: 'Number of orbital anchors/rings to clear to reach Summit.',
        defaultValue: 12,
        min: 5,
        max: 40,
        step: 1,
      },
      {
        key: 'verticalSpacingPx',
        type: 'number',
        description: 'Vertical distance between consecutive anchors.',
        defaultValue: 162,
        min: 120,
        max: 220,
        step: 4,
      },
      {
        key: 'horizontalSpreadPx',
        type: 'number',
        description: 'Maximum horizontal zig-zag offset from stage center.',
        defaultValue: 86,
        min: 30,
        max: 120,
        step: 4,
      },
      {
        key: 'anchorStyle',
        type: 'enum',
        description: 'Visual styling for orbital nodes.',
        defaultValue: 'planets',
        enumValues: ['planets', 'grapple_hooks', 'nebula_cores'],
      },
      {
        key: 'showHeroSprite',
        type: 'boolean',
        description: 'Render the selected animated hero sprite as the swinging/orbiting traveler.',
        defaultValue: false,
      },
    ],
    requires: [],
    compatibleWith: [
      'physics.orbital_slingshot',
      'presentation.luminous_vertical_stage',
      'audio.adaptive_tempo_synth',
    ],
    conflictsWith: [
      'world.vertical_climb_camera',
      'world.arena_bounds',
      'world.side_scroll_tilemap',
      'world.grid_path_board',
    ],
    eventsEmitted: ['controls.jump_requested', 'rules.perfect_landing', 'progression.summit_reached'],
    eventsHandled: [],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Classic Orbit Snap Chain',
        summary: '12 celestial anchors with vertical portrait tracking.',
        params: {
          viewportWidth: 390,
          viewportHeight: 720,
          targetAnchors: 12,
          verticalSpacingPx: 162,
          horizontalSpreadPx: 86,
          anchorStyle: 'planets',
          showHeroSprite: false,
        },
      },
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
  {
    id: 'physics.orbital_slingshot',
    version: '1.0.0',
    category: 'physics',
    title: 'Orbital Tangent Slingshot Physics',
    description:
      'Circular orbital angular velocity, emerald tangent alignment ray, magnet assist capture rings, and unstable Nova countdown fuses.',
    parameters: [
      {
        key: 'orbitSpeedRad',
        type: 'number',
        description: 'Base angular orbit speed in radians per second.',
        defaultValue: 2.6,
        min: 1.4,
        max: 4.6,
        step: 0.1,
      },
      {
        key: 'launchSpeedPx',
        type: 'number',
        description: 'Tangent launch velocity in pixels per second.',
        defaultValue: 430,
        min: 280,
        max: 680,
        step: 10,
      },
      {
        key: 'captureRadiusPx',
        type: 'number',
        description: 'Capture ring radius around each anchor.',
        defaultValue: 56,
        min: 38,
        max: 84,
        step: 2,
      },
      {
        key: 'unstableNovaRatio',
        type: 'number',
        description: 'Ratio (0..0.7) of anchors with an unstable countdown fuse.',
        defaultValue: 0.28,
        min: 0,
        max: 0.7,
        step: 0.05,
      },
      {
        key: 'drifterRatio',
        type: 'number',
        description: 'Ratio (0..0.6) of anchors that oscillate horizontally.',
        defaultValue: 0.2,
        min: 0,
        max: 0.6,
        step: 0.05,
      },
      {
        key: 'novaFuseSec',
        type: 'number',
        description: 'Seconds before an unstable Nova anchor collapses.',
        defaultValue: 3.6,
        min: 1.8,
        max: 6.5,
        step: 0.2,
      },
      {
        key: 'magnetAssist',
        type: 'number',
        description: 'Gentle pull strength toward nearby capture rings during flight (0..0.85).',
        defaultValue: 0.35,
        min: 0,
        max: 0.85,
        step: 0.05,
      },
    ],
    requires: ['world.orbital_slingshot'],
    compatibleWith: ['world.orbital_slingshot'],
    conflictsWith: [],
    eventsEmitted: ['actor.landed_on_platform', 'rules.perfect_landing'],
    eventsHandled: ['controls.jump_requested'],
    renderAdapters: ['canvas2d', 'three3d'],
    examples: [
      {
        title: 'Balanced Orbit Snap Physics',
        summary: '2.6 rad/s orbit, 430 px/s launch, 56px capture ring, 3.6s fuse.',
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
    ],
    testCoverage: {
      unitTests: true,
      headlessSimulationTested: true,
      lastVerifiedAt: VERIFIED_DATE,
    },
  },
];

const CAPABILITY_MAP = new Map<string, CapabilityDefinition>(
  STUDIO_CAPABILITY_REGISTRY.map((cap) => [cap.id, cap])
);

export function getStudioCapability(id: string): CapabilityDefinition | undefined {
  return CAPABILITY_MAP.get(id.trim());
}

export function listStudioCapabilities(filter?: {
  category?: CapabilityCategory;
  renderAdapter?: CapabilityRenderAdapter;
  query?: string;
}): CapabilityDefinition[] {
  const q = filter?.query?.trim().toLowerCase() ?? '';
  return STUDIO_CAPABILITY_REGISTRY.filter((cap) => {
    if (filter?.category && cap.category !== filter.category) return false;
    if (filter?.renderAdapter && !cap.renderAdapters.includes(filter.renderAdapter)) {
      return false;
    }
    if (q) {
      const hay = `${cap.id} ${cap.title} ${cap.description} ${cap.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function coerceAndClampParam(
  spec: CapabilityParamSpec,
  rawVal: unknown,
  warnings: string[],
  capabilityId: string
): number | boolean | string {
  if (rawVal === undefined || rawVal === null) {
    return spec.defaultValue;
  }

  if (spec.type === 'number') {
    const n = typeof rawVal === 'number' ? rawVal : Number(rawVal);
    if (!Number.isFinite(n)) {
      warnings.push(
        `${capabilityId}.${spec.key} received non-finite value; reverted to default ${spec.defaultValue}.`
      );
      return spec.defaultValue;
    }
    let clamped = n;
    if (spec.min !== undefined && clamped < spec.min) {
      clamped = spec.min;
      warnings.push(`${capabilityId}.${spec.key} clamped up to min ${spec.min}.`);
    }
    if (spec.max !== undefined && clamped > spec.max) {
      clamped = spec.max;
      warnings.push(`${capabilityId}.${spec.key} clamped down to max ${spec.max}.`);
    }
    return clamped;
  }

  if (spec.type === 'boolean') {
    if (typeof rawVal === 'boolean') return rawVal;
    if (rawVal === 'true' || rawVal === 1) return true;
    if (rawVal === 'false' || rawVal === 0) return false;
    warnings.push(
      `${capabilityId}.${spec.key} expected boolean; reverted to default ${String(spec.defaultValue)}.`
    );
    return spec.defaultValue;
  }

  const str = String(rawVal).trim();
  if (spec.type === 'enum' && spec.enumValues && !spec.enumValues.includes(str)) {
    warnings.push(
      `${capabilityId}.${spec.key} value "${str}" not in [${spec.enumValues.join(', ')}]; reverted to ${String(spec.defaultValue)}.`
    );
    return spec.defaultValue;
  }
  return str.slice(0, 120);
}

export function resolveCapabilityParams(binding: CapabilityBinding): {
  params: Record<string, number | boolean | string>;
  errors: string[];
  warnings: string[];
} {
  const def = getStudioCapability(binding.capabilityId);
  if (!def) {
    return {
      params: {},
      errors: [`Unknown capability "${binding.capabilityId}".`],
      warnings: [],
    };
  }

  const warnings: string[] = [];
  const params: Record<string, number | boolean | string> = {};
  const input = binding.params ?? {};

  for (const paramSpec of def.parameters) {
    params[paramSpec.key] = coerceAndClampParam(
      paramSpec,
      input[paramSpec.key],
      warnings,
      def.id
    );
  }

  const knownKeys = new Set(def.parameters.map((p) => p.key));
  for (const k of Object.keys(input)) {
    if (!knownKeys.has(k)) {
      warnings.push(`${def.id} ignored unknown parameter "${k}".`);
    }
  }

  return { params, errors: [], warnings };
}

export function validateCapabilityGraph(
  bindings: readonly CapabilityBinding[]
): CapabilityGraphValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const resolvedParams: Record<string, Record<string, number | boolean | string>> = {};
  const presentIds = new Set<string>();

  if (!Array.isArray(bindings) || bindings.length === 0) {
    return {
      valid: false,
      errors: ['At least one capability binding is required.'],
      warnings: [],
      resolvedParams,
    };
  }

  for (const binding of bindings) {
    if (!binding || typeof binding.capabilityId !== 'string') {
      errors.push('Invalid capability binding entry.');
      continue;
    }
    const id = binding.capabilityId.trim();
    if (presentIds.has(id)) {
      errors.push(`Duplicate capability binding "${id}".`);
      continue;
    }
    const resolved = resolveCapabilityParams(binding);
    errors.push(...resolved.errors);
    warnings.push(...resolved.warnings);
    if (resolved.errors.length === 0) {
      presentIds.add(id);
      resolvedParams[id] = resolved.params;
    }
  }

  for (const id of presentIds) {
    const def = getStudioCapability(id);
    if (!def) continue;

    for (const reqId of def.requires) {
      if (!presentIds.has(reqId)) {
        errors.push(`Capability "${id}" requires missing capability "${reqId}".`);
      }
    }

    for (const conflictId of def.conflictsWith) {
      if (presentIds.has(conflictId) && id < conflictId) {
        errors.push(`Capabilities "${id}" and "${conflictId}" conflict and cannot be combined.`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    resolvedParams,
  };
}
