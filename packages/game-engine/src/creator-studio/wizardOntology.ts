import type { GameSpecEnvironment, GameSpecMechanic } from './gameSpec';

export interface WizardWorldPreset {
  id: GameSpecEnvironment;
  worldPresetId: string;
  label: string;
  vibe: string;
  swatchTop: string;
  swatchBottom: string;
  recommendedMechanics: GameSpecMechanic[];
  heroes: string[];
  enemies: string[];
  goals: string[];
  twistsByMechanic: Partial<Record<GameSpecMechanic, string[]>>;
}

export interface WizardBrief {
  worldId: GameSpecEnvironment | 'custom';
  worldLabel: string;
  mechanic: GameSpecMechanic;
  hero: string;
  enemies: string;
  goal: string;
  twist: string;
  pacing: 'chill' | 'arcade' | 'turbo';
  lives: number;
}

export interface WizardAiSuggestions {
  worldSummary: string;
  recommendedMechanics: GameSpecMechanic[];
  heroes: string[];
  enemies: string[];
  goals: string[];
  twists: string[];
  source: 'ai' | 'deterministic';
  provider?: string;
  model?: string;
}

export const WIZARD_WORLD_PRESETS: WizardWorldPreset[] = [
  {
    id: 'ocean',
    worldPresetId: 'ocean',
    label: 'Deep Ocean',
    vibe: 'Coral reefs & sunlit currents',
    swatchTop: '#0B5E86',
    swatchBottom: '#05283D',
    recommendedMechanics: ['sky_dodge', 'tile_maze', 'arena_shooter', 'dodge_collect'],
    heroes: ['Starfish Scout', 'Clownfish', 'Mini Submarine', 'Sea Turtle'],
    enemies: ['Giant Octopus', 'Great White Shark', 'Electric Jellyfish', 'Orca Whale'],
    goals: ['Reach the Coral Cave', 'Collect Golden Pearls', 'Find the Sunken Chest'],
    twistsByMechanic: {
      tile_maze: ['Collect Coral Key to unlock reef gate', 'Patrolling octopuses in reef maze'],
      sky_dodge: ['Bubble shield & speed currents', 'Swooping octopus ambush waves'],
      arena_shooter: ['Auto-fire sonar bubbles at shark swarms'],
    },
  },
  {
    id: 'meadow',
    worldPresetId: 'meadow',
    label: 'Meadow & Pond',
    vibe: 'Sunlit hedges, wildflowers & ponds',
    swatchTop: '#2E7D32',
    swatchBottom: '#1B5E20',
    recommendedMechanics: ['tile_maze', 'platformer', 'dodge_collect', 'sky_dodge'],
    heroes: ['Little Yellow Duck', 'Meadow Bunny', 'Pond Frog', 'Hedgehog'],
    enemies: ['Sly Red Fox', 'Snapping Turtle', 'Garden Crows', 'Bramble Traps'],
    goals: ['Reach the Cozy Nest', 'Collect Golden Seeds', 'Jump to the Pond Flag'],
    twistsByMechanic: {
      tile_maze: ['Small 7×7 cozy maze to the nest', 'Unlock garden gate with golden key', 'Dodge patrolling foxes'],
      platformer: ['Double-jump across pond lily ledges', 'Collect berries before the nest'],
    },
  },
  {
    id: 'city',
    worldPresetId: 'city',
    label: 'City Highway',
    vibe: 'Midnight neon streets & turbo drift',
    swatchTop: '#0B1026',
    swatchBottom: '#1D183B',
    recommendedMechanics: ['road_racer', 'lane_runner', 'dodge_collect', 'arena_shooter'],
    heroes: ['Turbo Street Coupe', 'Midnight Drift Car', 'Neon Superbike', 'Getaway Muscle Car'],
    enemies: ['Police Cruisers', 'Highway Traffic', 'Roadblock Barricades', 'Rival Racers'],
    goals: ['Cross the Finish Line', 'Collect Nitro Tanks', 'Outrun the Police'],
    twistsByMechanic: {
      road_racer: ['Nitro Boost surge + police chase', 'Tight neon curves & high speed', 'Endurance 2500m street sprint'],
      lane_runner: ['4-lane rush hour overtake', 'Turbo nitro pickups'],
    },
  },
  {
    id: 'sky',
    worldPresetId: 'sky',
    label: 'Sunlit Sky',
    vibe: 'Fluffy clouds & soaring winds',
    swatchTop: '#2998E8',
    swatchBottom: '#A6E1FA',
    recommendedMechanics: ['sky_dodge', 'platformer', 'tap_fly', 'dodge_collect'],
    heroes: ['Flying Parrot Hero', 'Golden Falcon', 'Stunt Biplane', 'Sky Glider'],
    enemies: ['Swooping Eagles', 'Storm Hornets', 'Thunder Drones', 'Wind Pillars'],
    goals: ['Collect Tropical Fruit', 'Gather Golden Feathers', 'Reach the Cloud Shrine'],
    twistsByMechanic: {
      sky_dodge: ['Swooping eagle formations & fruit streaks', 'High-speed wind gusts'],
      platformer: ['Bounce across floating sky islands with double jump'],
      tap_fly: ['Flap through canyon wind gates'],
    },
  },
  {
    id: 'jungle',
    worldPresetId: 'jungle',
    label: 'Tropical Jungle',
    vibe: 'Emerald canopy & ancient ruins',
    swatchTop: '#1E88C7',
    swatchBottom: '#65C47C',
    recommendedMechanics: ['sky_dodge', 'tile_maze', 'platformer', 'target_flick'],
    heroes: ['Tropical Macaw', 'Jungle Explorer', 'Tree Frog', 'Panther Cub'],
    enemies: ['Canopy Eagles', 'Temple Snakes', 'Rolling Boulders', 'Jungle Wasps'],
    goals: ['Reach the Temple Idol', 'Collect Juicy Mangoes', 'Escape the Ruin Maze'],
    twistsByMechanic: {
      tile_maze: ['Ancient ruin key & locked temple gate', 'Patrolling temple guardians'],
      sky_dodge: ['Weave through emerald canopy dodging eagles'],
    },
  },
  {
    id: 'space',
    worldPresetId: 'space',
    label: 'Outer Space',
    vibe: 'Deep cosmos, stars & nebulae',
    swatchTop: '#050816',
    swatchBottom: '#111B3C',
    recommendedMechanics: ['arena_shooter', 'sky_dodge', 'dodge_collect', 'brick_breaker'],
    heroes: ['Starfighter Jet', 'Astro Rocket', 'Orbit Drone', 'Space Explorer'],
    enemies: ['Crimson Meteors', 'Alien Drone Swarm', 'Homing Missiles', 'UFO Cruisers'],
    goals: ['Collect Starlight Cores', 'Destroy Alien Waves', 'Reach the Warp Portal'],
    twistsByMechanic: {
      arena_shooter: ['Twin auto-laser vs radial alien waves'],
      sky_dodge: ['Hyper-speed asteroid field weave'],
      tile_maze: ['Space station corridor puzzle with security key'],
    },
  },
  {
    id: 'volcano',
    worldPresetId: 'volcano',
    label: 'Volcano Crater',
    vibe: 'Glowing magma & rising embers',
    swatchTop: '#24090B',
    swatchBottom: '#591616',
    recommendedMechanics: ['platformer', 'sky_dodge', 'arena_shooter', 'road_racer'],
    heroes: ['Fire Dragon', 'Magma Knight', 'Lava Buggy', 'Phoenix Bird'],
    enemies: ['Volcanic Fireballs', 'Obsidian Golems', 'Ash Drones', 'Magma Spikes'],
    goals: ['Collect Frost Gems', 'Reach the Summit Flag', 'Survive the Eruption'],
    twistsByMechanic: {
      platformer: ['Double-jump across basalt ledges above lava'],
      sky_dodge: ['Soar through ash clouds dodging fireballs'],
    },
  },
  {
    id: 'desert',
    worldPresetId: 'desert',
    label: 'Desert Canyon',
    vibe: 'Golden dunes & sunset pyramids',
    swatchTop: '#D97706',
    swatchBottom: '#FDE68A',
    recommendedMechanics: ['road_racer', 'tile_maze', 'sky_dodge', 'target_flick'],
    heroes: ['Dune Rally Buggy', 'Desert Falcon', 'Pyramid Explorer', 'Sand Skimmer'],
    enemies: ['Canyon Bandits', 'Sand Scorpions', 'Mummy Guards', 'Dust Devils'],
    goals: ['Reach the Oasis Finish', 'Unlock the Pyramid Tomb', 'Grab Golden Scarabs'],
    twistsByMechanic: {
      road_racer: ['Sunset canyon rally with nitro boost'],
      tile_maze: ['Pyramid labyrinth with pharaoh key & patrols'],
    },
  },
];

export function getDeterministicSuggestions(params: {
  worldId: GameSpecEnvironment | 'custom';
  customWorld?: string;
  mechanic?: GameSpecMechanic;
}): WizardAiSuggestions {
  const preset =
    WIZARD_WORLD_PRESETS.find((w) => w.id === params.worldId) ?? WIZARD_WORLD_PRESETS[0]!;

  if (params.worldId === 'custom' && params.customWorld?.trim()) {
    const label = params.customWorld.trim();
    return {
      worldSummary: label,
      recommendedMechanics: ['tile_maze', 'sky_dodge', 'platformer', 'road_racer'],
      heroes: [`${label} Hero`, 'Agile Explorer', 'Turbo Runner', 'Flying Scout'],
      enemies: [`${label} Guards`, 'Patrolling Foes', 'Fast Hazards', 'Chasing Rivals'],
      goals: ['Reach the Goal Shrine', 'Collect Golden Treasures', 'Cross the Finish Line'],
      twists: [
        'Unlock goal with a hidden key',
        'Nitro speed boost ability',
        'Double-jump across elevated ledges',
        'Patrolling enemies & streak combos',
      ],
      source: 'deterministic',
    };
  }

  const mech = params.mechanic ?? preset.recommendedMechanics[0]!;
  const mechTwists = preset.twistsByMechanic[mech] ?? [
    'Combo streak multiplier',
    'Extra speed surge',
    'Hidden key & bonus pickups',
  ];

  return {
    worldSummary: `${preset.label} — ${preset.vibe}`,
    recommendedMechanics: preset.recommendedMechanics,
    heroes: preset.heroes,
    enemies: preset.enemies,
    goals: preset.goals,
    twists: mechTwists,
    source: 'deterministic',
  };
}
