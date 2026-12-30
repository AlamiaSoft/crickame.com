import { resolveStudioWorldDriver } from './world-driver-registry';
import type { GamePackageV2, StudioControlProfile } from './types';

export type GameObjectRole =
  | 'hero'
  | 'enemy'
  | 'obstacle'
  | 'collectible'
  | 'goal'
  | 'perfect_zone'
  | 'tower_rails'
  | 'trace_path'
  | 'walls'
  | 'checkpoints'
  | 'aim_ray'
  | 'environment'
  | (string & {});

export type GameObjectEditableProp =
  | 'sprite'
  | 'name'
  | 'scale'
  | 'platformer_physics'
  | 'abilities'
  | 'enemy_behavior'
  | 'bar_spawner'
  | 'grid_rules'
  | 'orbital_physics'
  | 'token_toggle'
  | 'tint'
  | 'biome'
  | 'audio';

export type RemixControlSpec =
  | {
      kind: 'slot_label';
      label: string;
      placeholder: string;
      defaultValue?: string;
    }
  | {
      kind: 'slot_color';
      label: string;
      field: 'color' | 'accentColor';
      defaultHex: string;
      swatches?: readonly string[];
    }
  | {
      kind: 'slot_scale';
      label: string;
      min: number;
      max: number;
      step: number;
    }
  | {
      kind: 'slot_toggle';
      label: string;
      field: 'visible';
      defaultValue: boolean;
    }
  | {
      kind: 'slot_skin';
      label: string;
      options: readonly { id: string; label: string; swatch: string }[];
    }
  | {
      kind: 'cap_slider';
      label: string;
      capId: string;
      paramKey: string;
      min: number;
      max: number;
      step: number;
      unit?: string;
    }
  | {
      kind: 'cap_toggle';
      label: string;
      capId: string;
      paramKey: string;
    };

export interface GameObjectManifestEntry {
  id: string;
  role: GameObjectRole;
  label: string;
  shortLabel: string;
  description: string;
  assetKey: string;
  replaceable: boolean;
  hitboxLocked: boolean;
  editableProps: readonly GameObjectEditableProp[];
  /** Semantic SceneIR `slotId` values governed by this manifest object. */
  sceneSlotIds?: readonly string[];
  /** Declarative UI controls rendered generically by Visual Remix Studio. */
  controls?: readonly RemixControlSpec[];
  /** Fallback anchor box when live SceneIR nodes are not yet available. */
  anchor: {
    xPct: number;
    yPct: number;
    wPct: number;
    hPct: number;
  };
}

export interface GameObjectManifest {
  schemaVersion: 1;
  game: string;
  title: string;
  remixable: boolean;
  driverId: string;
  controlProfile: StudioControlProfile;
  capabilities: readonly string[];
  objects: readonly GameObjectManifestEntry[];
}

export const GOAL_SKIN_OPTIONS: readonly { id: string; label: string; swatch: string }[] = [
  { id: 'glow_ring', label: 'Glow Ring', swatch: 'radial-gradient(circle, #070B1E 40%, #FACC15 72%, #070B1E 100%)' },
  { id: 'crown_portal', label: 'Crown Portal', swatch: 'linear-gradient(135deg, #FACC15, #F97316)' },
  { id: 'castle_arch', label: 'Castle Arch', swatch: 'linear-gradient(135deg, #EA580C, #7C2D12)' },
  { id: 'star_burst', label: 'Star Burst', swatch: 'radial-gradient(circle, #FFFFFF, #2BE4FF 55%, #9B83FF)' },
];

const DEFAULT_SWATCHES = ['#FACC15', '#2BE4FF', '#9B83FF', '#34D399', '#FB7185', '#FFFFFF'] as const;

/**
 * Finds the manifest object that owns a given SceneIR `slotId`.
 * Checks direct `role`/`id` match first, then `sceneSlotIds`.
 */
export function findObjectForSceneSlot(
  manifest: GameObjectManifest,
  slotId: string
): GameObjectManifestEntry | undefined {
  return manifest.objects.find(
    (obj) => obj.role === slotId || obj.id === slotId || obj.sceneSlotIds?.includes(slotId)
  );
}

/**
 * Generates a driver- and capability-aware `GameObjectManifest` for any Factory V2
 * GamePackage. Each game object declares its editable `SceneIR` slot IDs and generic
 * `RemixControlSpec` controls so Visual Remix Studio renders them automatically.
 */
export function buildGameObjectManifest(pkg: GamePackageV2): GameObjectManifest {
  const driver = resolveStudioWorldDriver(pkg);
  const labels = pkg.spec.assets.objectLabels ?? {};
  const capIds = pkg.spec.capabilities.map((c) => c.capabilityId);
  const hasCap = (id: string) => capIds.includes(id);

  let objects: GameObjectManifestEntry[];

  if (driver.controlProfile === 'grid_puzzle') {
    objects = [
      {
        id: 'obstacle',
        role: 'obstacle',
        label: labels.obstacle || 'Board & Rules',
        shortLabel: 'Board',
        description: 'Grid size, numbered waypoints, barrier walls, hint count, and board theme.',
        assetKey: 'obstacle',
        replaceable: true,
        hitboxLocked: true,
        editableProps: ['name', 'grid_rules', 'tint'],
        sceneSlotIds: ['obstacle'],
        anchor: { xPct: 26, yPct: 16, wPct: 48, hPct: 68 },
      },
      {
        id: 'trace_path',
        role: 'trace_path',
        label: labels.trace_path || 'Path & Walls',
        shortLabel: 'Path',
        description: 'Trace line glow, barrier wall color, and numbered checkpoint node styling.',
        assetKey: 'trace_path',
        replaceable: true,
        hitboxLocked: true,
        editableProps: [],
        sceneSlotIds: ['trace_path', 'walls', 'checkpoints'],
        controls: [
          {
            kind: 'slot_toggle',
            label: 'Show Path Trace',
            field: 'visible',
            defaultValue: true,
          },
          {
            kind: 'slot_color',
            label: 'Trace Path Color',
            field: 'color',
            defaultHex: '#2BE4FF',
            swatches: DEFAULT_SWATCHES,
          },
          {
            kind: 'slot_color',
            label: 'Barrier & Node Accent',
            field: 'accentColor',
            defaultHex: '#FB7185',
            swatches: DEFAULT_SWATCHES,
          },
        ],
        anchor: { xPct: 30, yPct: 24, wPct: 40, hPct: 40 },
      },
      {
        id: 'hero',
        role: 'hero',
        label: labels.hero || 'Guide Token',
        shortLabel: 'Token',
        description: 'Optional character token that traces your path across the board tiles.',
        assetKey: 'hero',
        replaceable: true,
        hitboxLocked: true,
        editableProps: ['token_toggle', 'sprite', 'name', 'scale'],
        sceneSlotIds: ['hero'],
        anchor: { xPct: 30, yPct: 24, wPct: 14, hPct: 16 },
      },
      {
        id: 'environment',
        role: 'environment',
        label: labels.environment || 'Biome & Audio',
        shortLabel: 'Biome',
        description: 'Backdrop scenery, color palette, custom background image, and soundtrack.',
        assetKey: 'background',
        replaceable: true,
        hitboxLocked: false,
        editableProps: ['biome', 'tint', 'audio'],
        anchor: { xPct: 0, yPct: 0, wPct: 100, hPct: 100 },
      },
    ];
  } else if (driver.controlProfile === 'one_tap_action' || hasCap('world.orbital_slingshot')) {
    objects = [
      {
        id: 'hero',
        role: 'hero',
        label: labels.hero || 'Orbiter / Hero',
        shortLabel: 'Orbiter',
        description: 'Character or orbiter sprite circling each anchor ring. One tap launches straight ahead.',
        assetKey: 'hero',
        replaceable: true,
        hitboxLocked: true,
        editableProps: ['token_toggle', 'sprite', 'name', 'scale', 'audio'],
        sceneSlotIds: ['hero'],
        anchor: { xPct: 42, yPct: 60, wPct: 16, hPct: 18 },
      },
      {
        id: 'obstacle',
        role: 'obstacle',
        label: labels.obstacle || 'Orbits & Anchors',
        shortLabel: 'Orbits',
        description: 'Planet skins, visual scale, spin speed, launch velocity, capture radius, and target count.',
        assetKey: 'obstacle',
        replaceable: true,
        hitboxLocked: true,
        editableProps: ['name', 'orbital_physics', 'tint'],
        sceneSlotIds: ['obstacle'],
        anchor: { xPct: 38, yPct: 28, wPct: 24, hPct: 24 },
      },
      {
        id: 'goal',
        role: 'goal',
        label: labels.goal || 'Summit Beacon',
        shortLabel: 'Goal',
        description: 'Customize the top destination ring label, visual emblem, color, and size.',
        assetKey: 'goal',
        replaceable: true,
        hitboxLocked: true,
        editableProps: [],
        sceneSlotIds: ['goal'],
        controls: [
          {
            kind: 'slot_label',
            label: 'Beacon Text',
            placeholder: '★ SUMMIT ★',
            defaultValue: '★ SUMMIT ★',
          },
          {
            kind: 'slot_skin',
            label: 'Beacon Style',
            options: GOAL_SKIN_OPTIONS,
          },
          {
            kind: 'slot_color',
            label: 'Beacon Color',
            field: 'color',
            defaultHex: '#FACC15',
            swatches: DEFAULT_SWATCHES,
          },
          {
            kind: 'slot_scale',
            label: 'Beacon Size',
            min: 0.6,
            max: 1.5,
            step: 0.05,
          },
        ],
        anchor: { xPct: 36, yPct: 10, wPct: 28, hPct: 16 },
      },
      {
        id: 'aim_ray',
        role: 'aim_ray',
        label: labels.aim_ray || 'Aim Ray',
        shortLabel: 'Aim',
        description: 'Show/hide or recolor the tangent trajectory guide while orbiting.',
        assetKey: 'aim_ray',
        replaceable: true,
        hitboxLocked: true,
        editableProps: [],
        sceneSlotIds: ['aim_ray'],
        controls: [
          {
            kind: 'slot_toggle',
            label: 'Show Aim Guide',
            field: 'visible',
            defaultValue: true,
          },
          {
            kind: 'slot_color',
            label: 'Aim Ray Color',
            field: 'color',
            defaultHex: '#34D399',
            swatches: DEFAULT_SWATCHES,
          },
        ],
        anchor: { xPct: 45, yPct: 40, wPct: 10, hPct: 20 },
      },
      {
        id: 'environment',
        role: 'environment',
        label: labels.environment || 'Biome & Audio',
        shortLabel: 'Biome',
        description: 'Backdrop scenery, color palette, custom background image, and soundtrack.',
        assetKey: 'background',
        replaceable: true,
        hitboxLocked: false,
        editableProps: ['biome', 'tint', 'audio'],
        anchor: { xPct: 0, yPct: 0, wPct: 100, hPct: 100 },
      },
    ];
  } else if (driver.controlProfile === 'side_platformer') {
    const heroProps: GameObjectEditableProp[] = ['sprite', 'name', 'scale'];
    if (hasCap('physics.platformer_2d')) heroProps.push('platformer_physics');
    if (hasCap('controls.platformer_moveset')) heroProps.push('abilities');
    heroProps.push('audio');

    objects = [
      {
        id: 'hero',
        role: 'hero',
        label: labels.hero || 'Hero Character',
        shortLabel: 'Hero',
        description: 'Main playable character. Collision hitbox stays locked when swapping sprites.',
        assetKey: 'hero',
        replaceable: true,
        hitboxLocked: true,
        editableProps: heroProps,
        sceneSlotIds: ['hero'],
        anchor: { xPct: 16, yPct: 50, wPct: 18, hPct: 24 },
      },
      {
        id: 'enemy',
        role: 'enemy',
        label: labels.enemy || 'Enemy Rival',
        shortLabel: 'Enemy',
        description: 'Patrolling enemy or threat. Swap sprite, scale, and pace safely.',
        assetKey: 'enemy',
        replaceable: true,
        hitboxLocked: true,
        editableProps: ['sprite', 'name', 'scale', 'enemy_behavior'],
        sceneSlotIds: ['enemy'],
        anchor: { xPct: 68, yPct: 52, wPct: 16, hPct: 22 },
      },
      {
        id: 'obstacle',
        role: 'obstacle',
        label: labels.obstacle || 'Platforms & Spikes',
        shortLabel: 'Platforms',
        description: 'Terrain platforms, moving ledges, skins, textures, and surface colors.',
        assetKey: 'obstacle',
        replaceable: true,
        hitboxLocked: true,
        editableProps: ['name', 'tint'],
        sceneSlotIds: ['obstacle'],
        anchor: { xPct: 42, yPct: 68, wPct: 26, hPct: 14 },
      },
      {
        id: 'collectible',
        role: 'collectible',
        label: labels.collectible || 'Collectible Gem',
        shortLabel: 'Gem',
        description: 'Reward pickup for score combos and stage mastery.',
        assetKey: 'collectible',
        replaceable: true,
        hitboxLocked: true,
        editableProps: ['sprite', 'name', 'scale'],
        sceneSlotIds: ['collectible'],
        anchor: { xPct: 46, yPct: 28, wPct: 14, hPct: 18 },
      },
      {
        id: 'goal',
        role: 'goal',
        label: labels.goal || 'Goal Portal',
        shortLabel: 'Goal',
        description: 'Stage-exit portal style, color, and size.',
        assetKey: 'goal',
        replaceable: true,
        hitboxLocked: true,
        editableProps: [],
        sceneSlotIds: ['goal'],
        controls: [
          {
            kind: 'slot_skin',
            label: 'Portal Style',
            options: GOAL_SKIN_OPTIONS,
          },
          {
            kind: 'slot_color',
            label: 'Portal Color',
            field: 'color',
            defaultHex: '#22D3EE',
            swatches: DEFAULT_SWATCHES,
          },
          {
            kind: 'slot_scale',
            label: 'Portal Size',
            min: 0.6,
            max: 1.5,
            step: 0.05,
          },
        ],
        anchor: { xPct: 80, yPct: 45, wPct: 14, hPct: 24 },
      },
      {
        id: 'environment',
        role: 'environment',
        label: labels.environment || 'Biome & Audio',
        shortLabel: 'Biome',
        description: 'Backdrop scenery, palette lighting, custom background image, and soundtrack.',
        assetKey: 'background',
        replaceable: true,
        hitboxLocked: false,
        editableProps: ['biome', 'tint', 'audio'],
        anchor: { xPct: 0, yPct: 0, wPct: 100, hPct: 100 },
      },
    ];
  } else {
    // Vertical Climber (e.g. Cat Jump)
    const heroProps: GameObjectEditableProp[] = ['sprite', 'name', 'scale'];
    if (hasCap('physics.platformer_2d')) heroProps.push('platformer_physics');
    heroProps.push('audio');

    const heroControls: RemixControlSpec[] = [];
    if (hasCap('physics.platformer_2d')) {
      heroControls.push({
        kind: 'cap_slider',
        label: 'Jump Force',
        capId: 'physics.platformer_2d',
        paramKey: 'jumpVelocity',
        min: 380,
        max: 680,
        step: 10,
      });
    }
    heroControls.push({
      kind: 'slot_color',
      label: 'Shield Aura Color',
      field: 'accentColor',
      defaultHex: '#2BE4FF',
      swatches: DEFAULT_SWATCHES,
    });

    const barControls: RemixControlSpec[] = [];
    if (hasCap('behaviors.sliding_bar_spawner')) {
      barControls.push({
        kind: 'cap_slider',
        label: 'Bar Thickness',
        capId: 'behaviors.sliding_bar_spawner',
        paramKey: 'barHeight',
        min: 14,
        max: 30,
        step: 1,
        unit: 'px',
      });
    }
    if (hasCap('world.vertical_climb_camera')) {
      barControls.push({
        kind: 'cap_slider',
        label: 'Floor Spacing',
        capId: 'world.vertical_climb_camera',
        paramKey: 'floorSpacingPx',
        min: 18,
        max: 36,
        step: 1,
        unit: 'px',
      });
    }

    const goalControls: RemixControlSpec[] = [
      {
        kind: 'slot_label',
        label: 'Goal Text',
        placeholder: '★ SUMMIT GOAL ★',
        defaultValue: '★ SUMMIT GOAL ★',
      },
      {
        kind: 'slot_skin',
        label: 'Beacon Style',
        options: GOAL_SKIN_OPTIONS,
      },
      {
        kind: 'slot_color',
        label: 'Beacon Color',
        field: 'color',
        defaultHex: '#FACC15',
        swatches: DEFAULT_SWATCHES,
      },
      {
        kind: 'slot_scale',
        label: 'Beacon Size',
        min: 0.6,
        max: 1.5,
        step: 0.05,
      },
    ];
    if (hasCap('progression.summit_tower_campaign')) {
      goalControls.push({
        kind: 'cap_toggle',
        label: 'Endless After Summit',
        capId: 'progression.summit_tower_campaign',
        paramKey: 'endlessAfterSummit',
      });
    }

    const zoneControls: RemixControlSpec[] = [
      {
        kind: 'slot_toggle',
        label: 'Show Perfect Zone Strip',
        field: 'visible',
        defaultValue: true,
      },
      {
        kind: 'slot_color',
        label: 'Perfect Strip Color',
        field: 'color',
        defaultHex: '#FACC15',
        swatches: DEFAULT_SWATCHES,
      },
      {
        kind: 'slot_color',
        label: 'Side Rails Tint',
        field: 'accentColor',
        defaultHex: '#2BE4FF',
        swatches: DEFAULT_SWATCHES,
      },
    ];
    if (hasCap('rules.precision_landing_combo')) {
      zoneControls.push(
        {
          kind: 'cap_slider',
          label: 'Perfect Zone Width',
          capId: 'rules.precision_landing_combo',
          paramKey: 'centerZoneRatio',
          min: 0.15,
          max: 0.5,
          step: 0.02,
        },
        {
          kind: 'cap_slider',
          label: 'Fever Combo Threshold',
          capId: 'rules.precision_landing_combo',
          paramKey: 'feverThreshold',
          min: 2,
          max: 8,
          step: 1,
        }
      );
    }

    objects = [
      {
        id: 'hero',
        role: 'hero',
        label: labels.hero || 'Hero Character',
        shortLabel: 'Hero',
        description: 'Main climbing hero. Collision hitbox stays locked when swapping sprites.',
        assetKey: 'hero',
        replaceable: true,
        hitboxLocked: true,
        editableProps: heroProps,
        sceneSlotIds: ['hero'],
        controls: heroControls,
        anchor: { xPct: 41, yPct: 56, wPct: 18, hPct: 22 },
      },
      {
        id: 'obstacle',
        role: 'obstacle',
        label: labels.obstacle || 'Sliding Bars',
        shortLabel: 'Bars',
        description: 'Bar skin, texture, width, thickness, spacing, slide speed, and summit floor target.',
        assetKey: 'obstacle',
        replaceable: true,
        hitboxLocked: true,
        editableProps: hasCap('behaviors.sliding_bar_spawner')
          ? ['name', 'bar_spawner', 'tint']
          : ['name', 'tint'],
        sceneSlotIds: ['obstacle'],
        controls: barControls,
        anchor: { xPct: 30, yPct: 78, wPct: 40, hPct: 12 },
      },
      {
        id: 'goal',
        role: 'goal',
        label: labels.goal || 'Summit Goal',
        shortLabel: 'Goal',
        description: 'Customize the summit ring text, emblem style, color, size, and endless mode.',
        assetKey: 'goal',
        replaceable: true,
        hitboxLocked: true,
        editableProps: [],
        sceneSlotIds: ['goal'],
        controls: goalControls,
        anchor: { xPct: 32, yPct: 24, wPct: 36, hPct: 22 },
      },
      {
        id: 'perfect_zone',
        role: 'perfect_zone',
        label: labels.perfect_zone || 'Zone & Rails',
        shortLabel: 'Zone',
        description: 'Perfect landing strip visibility, width ratio, fever combo threshold, and tower side rails.',
        assetKey: 'perfect_zone',
        replaceable: true,
        hitboxLocked: true,
        editableProps: [],
        sceneSlotIds: ['perfect_zone', 'tower_rails'],
        controls: zoneControls,
        anchor: { xPct: 40, yPct: 72, wPct: 20, hPct: 6 },
      },
      {
        id: 'environment',
        role: 'environment',
        label: labels.environment || 'Biome & Audio',
        shortLabel: 'Biome',
        description: 'Backdrop scenery, palette lighting, custom background image, and soundtrack.',
        assetKey: 'background',
        replaceable: true,
        hitboxLocked: false,
        editableProps: ['biome', 'tint', 'audio'],
        anchor: { xPct: 0, yPct: 0, wPct: 100, hPct: 100 },
      },
    ];
  }

  return {
    schemaVersion: 1,
    game: pkg.slug,
    title: pkg.spec.title,
    remixable: true,
    driverId: driver.id,
    controlProfile: driver.controlProfile,
    capabilities: capIds,
    objects,
  };
}
