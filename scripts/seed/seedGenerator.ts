import type {
  BossBlueprint,
  EncounterBeat,
  FormationKind,
  StageDefinition,
  StageDynamics,
  TurretWorldId,
  WeaponBuff,
} from '../../apps/web/src/games/turret-core/types';

export interface SeededWorldFile {
  worldId: TurretWorldId;
  seed: string;
  count: number;
  generatedAt: string;
  stages: StageDefinition[];
}

/** Deterministic string -> 32-bit hash for seeded PRNG. */
function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Mulberry32 deterministic PRNG. */
function createRng(seedStr: string) {
  let a = hashSeed(seedStr) || 0x9e3779b9;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

interface ArchetypeDef {
  id: string;
  mutatorName: string;
  subtitleSky: string;
  subtitleOrb: string;
  primaryFormationsSky: FormationKind[];
  primaryFormationsOrb: FormationKind[];
  secondaryFormations: FormationKind[];
  windRange: [number, number];
  speedMultRange: [number, number];
  fireRateMultRange: [number, number];
  gravityMultRange: [number, number];
  startingWeapons?: WeaponBuff[];
  shieldLimit?: number;
}

const ARCHETYPES: ArchetypeDef[] = [
  {
    id: 'patrol_swarm',
    mutatorName: 'Swarm Surge',
    subtitleSky: 'Fast V-flocks sweeping from both flanks — chain multi-hits',
    subtitleOrb: 'High-density saucer formations sweeping across starfall orbit',
    primaryFormationsSky: ['v_flock', 'parabolic_arc'],
    primaryFormationsOrb: ['zigzag_patrol', 'parabolic_arc'],
    secondaryFormations: ['bomber_escort', 'dive_squad', 'golden_streak'],
    windRange: [0, 0.03],
    speedMultRange: [1.0, 1.18],
    fireRateMultRange: [0.95, 1.15],
    gravityMultRange: [0.95, 1.05],
  },
  {
    id: 'dive_blitz',
    mutatorName: 'Dive Blitz',
    subtitleSky: 'Aggressive diving hawks lock onto your turret from high altitude',
    subtitleOrb: 'Interceptor squadrons lock onto the bastion in rapid dive waves',
    primaryFormationsSky: ['dive_squad', 'parabolic_arc'],
    primaryFormationsOrb: ['dive_squad', 'zigzag_patrol'],
    secondaryFormations: ['v_flock', 'armored_pair', 'bomber_escort'],
    windRange: [0, 0.04],
    speedMultRange: [1.06, 1.24],
    fireRateMultRange: [1.0, 1.2],
    gravityMultRange: [1.0, 1.15],
  },
  {
    id: 'storm_chain',
    mutatorName: 'Storm Chains',
    subtitleSky: 'Crosswind gales with charged Storm Clouds — snipe clouds to chain-zap',
    subtitleOrb: 'Drifting EMP Relays amid dense orbital traffic — trigger EMP cascades',
    primaryFormationsSky: ['hazard_spawn', 'v_flock'],
    primaryFormationsOrb: ['hazard_spawn', 'meteor_shower'],
    secondaryFormations: ['bomber_escort', 'dive_squad', 'armored_pair'],
    windRange: [0.045, 0.095],
    speedMultRange: [0.96, 1.14],
    fireRateMultRange: [0.95, 1.15],
    gravityMultRange: [0.95, 1.1],
  },
  {
    id: 'bomber_barrage',
    mutatorName: 'Bombardment',
    subtitleSky: 'Heavy bombers drop live bombs mid-flight — intercept shells & chain kegs',
    subtitleOrb: 'EMP carriers & plasma cruisers saturate the sky with live ordnance',
    primaryFormationsSky: ['bomber_escort', 'dive_squad'],
    primaryFormationsOrb: ['bomber_escort', 'zigzag_patrol'],
    secondaryFormations: ['armored_pair', 'hazard_spawn', 'v_flock'],
    windRange: [0, 0.05],
    speedMultRange: [0.94, 1.1],
    fireRateMultRange: [1.2, 1.48],
    gravityMultRange: [1.0, 1.2],
  },
  {
    id: 'peacekeeper_corridor',
    mutatorName: 'Trigger Discipline',
    subtitleSky: 'Armored raiders weave through Peace Doves — hold fire on friendlies',
    subtitleOrb: 'Hostile patrols crowd Rescue Pod lanes — protect blue pods',
    primaryFormationsSky: ['civilian_mix', 'armored_pair'],
    primaryFormationsOrb: ['civilian_mix', 'armored_pair'],
    secondaryFormations: ['dive_squad', 'bomber_escort', 'golden_streak'],
    windRange: [0, 0.04],
    speedMultRange: [0.95, 1.12],
    fireRateMultRange: [1.0, 1.18],
    gravityMultRange: [0.95, 1.05],
  },
  {
    id: 'meteor_skeet',
    mutatorName: 'Low-G Arcs',
    subtitleSky: 'High-loft clay-skeet launches float in low gravity — lead curving arcs',
    subtitleOrb: 'Splitting meteor showers drift slowly downward — clear shards fast',
    primaryFormationsSky: ['parabolic_arc', 'v_flock'],
    primaryFormationsOrb: ['meteor_shower', 'parabolic_arc'],
    secondaryFormations: ['bomber_escort', 'hazard_spawn', 'golden_streak'],
    windRange: [0.02, 0.06],
    speedMultRange: [0.92, 1.12],
    fireRateMultRange: [0.9, 1.12],
    gravityMultRange: [0.64, 0.82],
  },
  {
    id: 'armored_phalanx',
    mutatorName: 'Iron Phalanx',
    subtitleSky: 'Shielded ravens advance in pairs — crack plates or pierce with Rail',
    subtitleOrb: 'Shielded cruisers & heavy meteors advance — break shields fast',
    primaryFormationsSky: ['armored_pair', 'bomber_escort'],
    primaryFormationsOrb: ['armored_pair', 'meteor_shower'],
    secondaryFormations: ['dive_squad', 'hazard_spawn', 'v_flock'],
    windRange: [0, 0.05],
    speedMultRange: [0.95, 1.12],
    fireRateMultRange: [1.05, 1.25],
    gravityMultRange: [0.95, 1.1],
    startingWeapons: ['rail', 'spread'],
  },
  {
    id: 'hyper_velocity',
    mutatorName: 'Hyper Velocity',
    subtitleSky: 'High-speed gale gusts accelerate every target — anticipate trajectories',
    subtitleOrb: 'Overdriven UFOs & comet streaks race across upper orbit',
    primaryFormationsSky: ['golden_streak', 'dive_squad', 'v_flock'],
    primaryFormationsOrb: ['zigzag_patrol', 'golden_streak', 'dive_squad'],
    secondaryFormations: ['parabolic_arc', 'bomber_escort'],
    windRange: [0.055, 0.1],
    speedMultRange: [1.18, 1.36],
    fireRateMultRange: [1.05, 1.28],
    gravityMultRange: [1.1, 1.3],
    startingWeapons: ['frost', 'spread'],
  },
  {
    id: 'precision_gauntlet',
    mutatorName: 'Glass Bastion',
    subtitleSky: 'Reduced bastion shields — intercept every dive & bomb with pinpoint aim',
    subtitleOrb: '3-Shield hardpoint defense against mixed orbital raiders',
    primaryFormationsSky: ['dive_squad', 'bomber_escort', 'armored_pair'],
    primaryFormationsOrb: ['meteor_shower', 'zigzag_patrol', 'dive_squad'],
    secondaryFormations: ['hazard_spawn', 'civilian_mix', 'golden_streak'],
    windRange: [0.02, 0.06],
    speedMultRange: [1.02, 1.2],
    fireRateMultRange: [1.1, 1.32],
    gravityMultRange: [0.95, 1.1],
    startingWeapons: ['rail', 'frost'],
    shieldLimit: 3,
  },
];

const SKY_CHAPTERS = [
  { biome: 'Alpine Dusk', tint: 'rgba(249, 115, 22, 0.0)' },
  { biome: 'Hawk Canyon', tint: 'rgba(234, 88, 12, 0.08)' },
  { biome: 'Stormfront Gorge', tint: 'rgba(56, 189, 248, 0.10)' },
  { biome: 'Amber Ridge', tint: 'rgba(245, 158, 11, 0.09)' },
  { biome: 'Frostpeak Pass', tint: 'rgba(125, 211, 252, 0.13)' },
  { biome: 'Crimson Caldera', tint: 'rgba(220, 38, 38, 0.11)' },
  { biome: 'Cloudbreak Spire', tint: 'rgba(99, 102, 241, 0.10)' },
  { biome: 'Iron Valley', tint: 'rgba(148, 163, 184, 0.10)' },
  { biome: 'Thunderhead Basin', tint: 'rgba(30, 64, 175, 0.14)' },
  { biome: 'Sunfall Bastion', tint: 'rgba(251, 146, 60, 0.12)' },
  { biome: 'Obsidian Aerie', tint: 'rgba(139, 92, 246, 0.12)' },
  { biome: 'Apex Zenith', tint: 'rgba(244, 63, 94, 0.13)' },
] as const;

const ORBITAL_CHAPTERS = [
  { biome: 'Low Orbit Belt', tint: 'rgba(56, 189, 248, 0.0)' },
  { biome: 'Kepler Debris', tint: 'rgba(14, 165, 233, 0.08)' },
  { biome: 'Ion Drift', tint: 'rgba(99, 102, 241, 0.12)' },
  { biome: 'Lunar Shadow', tint: 'rgba(148, 163, 184, 0.09)' },
  { biome: 'Solar Corona', tint: 'rgba(245, 158, 11, 0.11)' },
  { biome: 'Plasma Nebula', tint: 'rgba(192, 38, 211, 0.12)' },
  { biome: 'Cryo Ring', tint: 'rgba(34, 211, 238, 0.12)' },
  { biome: 'Crimson Singularity', tint: 'rgba(239, 68, 68, 0.12)' },
  { biome: 'Hyperion Gate', tint: 'rgba(16, 185, 129, 0.10)' },
  { biome: 'Starfall Trench', tint: 'rgba(59, 130, 246, 0.13)' },
  { biome: 'Omega Relay', tint: 'rgba(168, 85, 247, 0.14)' },
  { biome: 'Event Horizon', tint: 'rgba(244, 63, 94, 0.15)' },
] as const;

const SKY_ADJ = [
  'Dawn', 'Crimson', 'Gale', 'Thunder', 'Iron', 'Shattered', 'Glacial', 'Cinder',
  'Tempest', 'Amber', 'Silver', 'Falcon', 'Shadow', 'Sovereign', 'Highland', 'Cobalt',
  'Searing', 'Raging', 'Vanguard', 'Storm', 'Dusk', 'Obsidian', 'Zephyr', 'Granite',
];
const SKY_NOUN = [
  'Patrol', 'Canyon', 'Gorge', 'Rampart', 'Crosswind', 'Gauntlet', 'Aerie', 'Pass',
  'Barricade', 'Skies', 'Ridge', 'Watch', 'Alley', 'Bastion', 'Citadel', 'Summit',
  'Front', 'Spire', 'Overlook', 'Run', 'Breach', 'Corridor', 'Outpost', 'Horizon',
];
const SKY_BOSS_PREFIX = [
  'Iron', 'Storm', 'Crimson', 'Obsidian', 'Aegis', 'Tempest', 'Valkyrie', 'Goliath',
  'Titan', 'Apex', 'Sovereign', 'Dread',
];
const SKY_BOSS_SUFFIX = [
  'Vanguard', 'Zeppelin', 'Dreadnought', 'Behemoth', 'Leviathan', 'Fortress',
  'Colossus', 'Sovereign', 'Monolith', 'Prime',
];

const ORB_ADJ = [
  'Meteor', 'Saucer', 'Plasma', 'Ion', 'Kepler', 'Pulsar', 'Nebula', 'Solar',
  'Quantum', 'Cryo', 'Aether', 'Void', 'Zenith', 'Starfall', 'Helios', 'Cobalt',
  'Gravity', 'Photon', 'Apex', 'Nova', 'Orbital', 'Chrono', 'Hyper', 'Eclipse',
];
const ORB_NOUN = [
  'Belt', 'Recon', 'Cascade', 'Corridor', 'Cataclysm', 'Siege', 'Sector', 'Array',
  'Drift', 'Lattice', 'Trench', 'Gate', 'Relay', 'Vortex', 'Perigee', 'Beacon',
  'Crucible', 'Ring', 'Halo', 'Expanse', 'Breach', 'Grid', 'Nexus', 'Horizon',
];
const ORB_BOSS_PREFIX = [
  'Carrier', 'Void', 'Nova', 'Hyperion', 'Quantum', 'Eclipse', 'Pulsar', 'Omega',
  'Solar', 'Nebula', 'Apex', 'Archon',
];
const ORB_BOSS_SUFFIX = [
  'Vanguard', 'Mothership', 'Dread-Saucer', 'Harbinger', 'Citadel', 'Overlord',
  'Core', 'Leviathan', 'Sovereign', 'Apex',
];

function estimateHostilesForBeat(beat: EncounterBeat): number {
  const c = beat.count ?? 3;
  switch (beat.formation) {
    case 'v_flock':
    case 'parabolic_arc':
    case 'dive_squad':
    case 'zigzag_patrol':
      return c;
    case 'bomber_escort':
      return 3;
    case 'armored_pair':
      return 2;
    case 'civilian_mix':
      return 2;
    case 'golden_streak':
      return 1;
    case 'meteor_shower':
      // Each splitter splits into 2-3 shards -> conservative 2.5 targets each
      return Math.round(c * 2.5);
    case 'hazard_spawn':
    case 'crate_drop':
      return 0;
  }
}

function makeUniqueName(
  rng: () => number,
  used: Set<string>,
  adjs: readonly string[],
  nouns: readonly string[],
  fallbackSuffix: string
): string {
  for (let attempt = 0; attempt < 40; attempt++) {
    const candidate = `${pick(rng, adjs)} ${pick(rng, nouns)}`;
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  const fallback = `${pick(rng, adjs)} ${pick(rng, nouns)} ${fallbackSuffix}`;
  used.add(fallback);
  return fallback;
}

export function generateSeededWorldStages(
  worldId: TurretWorldId,
  count: number,
  seed: string
): SeededWorldFile {
  if (count <= 100) {
    throw new Error(`Stage count must be > 100 (received ${count}).`);
  }

  const rng = createRng(`${worldId}::${seed}::${count}`);
  const isOrbital = worldId === 'orbital';
  const chapters = isOrbital ? ORBITAL_CHAPTERS : SKY_CHAPTERS;
  const usedNames = new Set<string>();
  const stages: StageDefinition[] = [];

  for (let id = 1; id <= count; id++) {
    const chapter = Math.floor((id - 1) / 10) + 1;
    const chapterMeta = chapters[(chapter - 1) % chapters.length];
    const stageInChapter = ((id - 1) % 10) + 1;
    const progressRatio = (id - 1) / Math.max(1, count - 1); // 0..1

    const isMidBoss = stageInChapter === 5;
    const isApexBoss = stageInChapter === 10 || id === count;
    const isBossStage = isMidBoss || isApexBoss;

    if (isBossStage) {
      const bossName = makeUniqueName(
        rng,
        usedNames,
        isOrbital ? ORB_BOSS_PREFIX : SKY_BOSS_PREFIX,
        isOrbital ? ORB_BOSS_SUFFIX : SKY_BOSS_SUFFIX,
        `Mk.${chapter}`
      );
      const partHp = Math.round(
        (isApexBoss ? 14 : 10) + chapter * (isApexBoss ? 1.8 : 1.2) + rng() * 2
      );
      const attackIntervalSec = round2(
        Math.max(1.55, (isApexBoss ? 2.55 : 3.0) - progressRatio * 0.75)
      );
      const windStrength =
        rng() < 0.45 ? round2((rng() < 0.5 ? 1 : -1) * (0.025 + rng() * 0.045)) : 0;

      const boss: BossBlueprint = {
        name: bossName,
        subtitle: isOrbital
          ? isApexBoss
            ? `Ch.${chapter} Planetary Dread-Saucer`
            : `Ch.${chapter} Orbital Assault Carrier`
          : isApexBoss
            ? `Ch.${chapter} Apex Sky Fortress`
            : `Ch.${chapter} Armored Assault Zeppelin`,
        kind: isOrbital ? 'mothership' : 'dreadnought',
        partNames: isOrbital
          ? ['Left Emitter', isApexBoss ? 'Apex Core' : 'Plasma Core', 'Right Emitter']
          : ['Port Turbine', isApexBoss ? 'Core Reactor' : 'Bomb Bay', 'Starboard Turbine'],
        partHp,
        attackIntervalSec,
      };

      const beats: EncounterBeat[] = [];
      const totalBossBeats = isApexBoss ? 14 : 10;
      const bossPool: FormationKind[] = isOrbital
        ? ['meteor_shower', 'zigzag_patrol', 'dive_squad', 'armored_pair', 'bomber_escort']
        : ['v_flock', 'dive_squad', 'bomber_escort', 'armored_pair', 'parabolic_arc'];

      for (let b = 0; b < totalBossBeats; b++) {
        const atSec = round1(2.2 + b * (isApexBoss ? 5.6 : 5.4));
        const dir: 1 | -1 = rng() < 0.5 ? 1 : -1;
        if (b % 3 === 1) {
          beats.push({ atSec, formation: 'crate_drop' });
        } else if (b % 4 === 3) {
          beats.push({ atSec, formation: 'hazard_spawn', dir });
        } else {
          const form = pick(rng, bossPool);
          const countVal =
            form === 'meteor_shower'
              ? randInt(rng, 2, 4)
              : form === 'armored_pair' || form === 'bomber_escort'
                ? undefined
                : randInt(rng, 3, 5);
          beats.push(
            countVal !== undefined ? { atSec, formation: form, count: countVal, dir } : { atSec, formation: form, dir }
          );
        }
      }

      const dynamics: StageDynamics = {
        mutatorName: isApexBoss ? 'Apex Boss' : 'Mid-Boss Siege',
        enemySpeedMult: round2(1.0 + progressRatio * 0.22),
        enemyFireRateMult: round2((isApexBoss ? 1.15 : 1.0) + progressRatio * 0.28),
        gravityMult: 1.0,
        paletteTint: chapterMeta.tint,
      };

      stages.push({
        id,
        chapter,
        biomeTag: chapterMeta.biome,
        name: bossName,
        subtitle: isApexBoss
          ? `Chapter ${chapter} Final Boss · Survive Phase 2 Enrage & shatter all 3 cores`
          : `Chapter ${chapter} Mid-Boss · Intercept salvos & break all 3 weakpoints`,
        objectiveLabel: `Destroy ${bossName} (${partHp * 3} total armor)`,
        durationSec: isApexBoss ? 115 : 85,
        isBossStage: true,
        boss,
        windStrength,
        dynamics,
        baseCoins: Math.round((isApexBoss ? 360 : 250) + chapter * 35),
        beats,
      });
      continue;
    }

    // Standard / Mutator Stage
    // Rotate archetype cleanly so adjacent stages always feel distinct
    const archIdx = (id - 1 + Math.floor(rng() * 3)) % ARCHETYPES.length;
    const arch = ARCHETYPES[archIdx];

    const stageName = makeUniqueName(
      rng,
      usedNames,
      isOrbital ? ORB_ADJ : SKY_ADJ,
      isOrbital ? ORB_NOUN : SKY_NOUN,
      `${chapter}-${stageInChapter}`
    );

    const durationSec = Math.round(36 + Math.min(18, chapter * 1.1) + (rng() * 4 - 2));
    const beatCount = Math.min(20, Math.round(11 + chapter * 0.65 + (rng() * 2 - 1)));
    const primaryPool = isOrbital ? arch.primaryFormationsOrb : arch.primaryFormationsSky;
    const secondaryPool = arch.secondaryFormations;

    const beats: EncounterBeat[] = [];
    const usableSpan = durationSec - 4.2;
    const interval = usableSpan / Math.max(1, beatCount - 1);

    let estimatedHostiles = 0;
    let crateInserted = 0;

    for (let b = 0; b < beatCount; b++) {
      const atSec = round1(0.6 + b * interval + (b > 0 ? (rng() - 0.5) * 0.45 : 0));
      const dir: 1 | -1 = b % 2 === 0 ? (rng() < 0.7 ? 1 : -1) : rng() < 0.7 ? -1 : 1;

      let formation: FormationKind;
      if ((b === Math.floor(beatCount * 0.42) || b === Math.floor(beatCount * 0.76)) && crateInserted < 2) {
        formation = 'crate_drop';
        crateInserted += 1;
      } else if (b === beatCount - 2 && rng() < 0.7) {
        formation = 'golden_streak';
      } else if (rng() < 0.64) {
        formation = pick(rng, primaryPool);
      } else {
        formation = pick(rng, secondaryPool);
      }

      let beatCountVal: number | undefined;
      if (formation === 'v_flock' || formation === 'parabolic_arc') {
        beatCountVal = randInt(rng, 4, Math.min(7, 5 + Math.floor(chapter / 3)));
      } else if (formation === 'dive_squad' || formation === 'zigzag_patrol') {
        beatCountVal = randInt(rng, 2 + Math.floor(chapter / 5), Math.min(5, 3 + Math.floor(chapter / 3)));
      } else if (formation === 'meteor_shower') {
        beatCountVal = randInt(rng, 2, Math.min(4, 2 + Math.floor(chapter / 4)));
      }

      const beat: EncounterBeat =
        formation === 'crate_drop'
          ? { atSec, formation }
          : beatCountVal !== undefined
            ? { atSec, formation, count: beatCountVal, dir }
            : { atSec, formation, dir };

      beats.push(beat);
      estimatedHostiles += estimateHostilesForBeat(beat);
    }

    // Ensure quota is genuinely challenging yet always mathematically achievable!
    const quotaRatio = 0.62 + progressRatio * 0.14;
    const quotaTargets = Math.max(
      12,
      Math.min(Math.max(12, estimatedHostiles - 4), Math.round(estimatedHostiles * quotaRatio))
    );

    const windMag =
      arch.windRange[0] + rng() * (arch.windRange[1] - arch.windRange[0]);
    const windStrength =
      windMag > 0.01 ? round2((rng() < 0.5 ? 1 : -1) * windMag) : 0;

    const enemySpeedMult = round2(
      arch.speedMultRange[0] +
        rng() * (arch.speedMultRange[1] - arch.speedMultRange[0]) +
        progressRatio * 0.14
    );
    const enemyFireRateMult = round2(
      arch.fireRateMultRange[0] +
        rng() * (arch.fireRateMultRange[1] - arch.fireRateMultRange[0]) +
        progressRatio * 0.2
    );
    const gravityMult = round2(
      arch.gravityMultRange[0] + rng() * (arch.gravityMultRange[1] - arch.gravityMultRange[0])
    );

    const startingWeapon =
      arch.startingWeapons && rng() < 0.45 ? pick(rng, arch.startingWeapons) : undefined;

    const dynamics: StageDynamics = {
      mutatorName: arch.mutatorName,
      enemySpeedMult,
      enemyFireRateMult,
      gravityMult,
      ...(startingWeapon ? { startingWeapon } : {}),
      ...(arch.shieldLimit ? { shieldLimit: arch.shieldLimit } : {}),
      paletteTint: chapterMeta.tint,
    };

    const subtitle = isOrbital ? arch.subtitleOrb : arch.subtitleSky;

    stages.push({
      id,
      chapter,
      biomeTag: chapterMeta.biome,
      name: stageName,
      subtitle,
      objectiveLabel: `Down ${quotaTargets} targets · ${arch.mutatorName}${
        startingWeapon ? ` (Starts w/ ${startingWeapon.toUpperCase()})` : ''
      }`,
      durationSec,
      quotaTargets,
      ...(windStrength !== 0 ? { windStrength } : {}),
      dynamics,
      baseCoins: Math.round(85 + id * 3.2 + (arch.shieldLimit ? 35 : 0)),
      beats,
    });
  }

  return {
    worldId,
    seed,
    count: stages.length,
    generatedAt: new Date().toISOString(),
    stages,
  };
}

/** Parse standard CLI flags: --count=120 --seed=my-seed */
export function parseSeederCliArgs(
  argv: string[],
  defaultCount: number,
  defaultSeed: string
): { count: number; seed: string } {
  let count = defaultCount;
  let seed = defaultSeed;

  for (const arg of argv) {
    if (arg.startsWith('--count=')) {
      const parsed = Number.parseInt(arg.slice('--count='.length), 10);
      if (!Number.isNaN(parsed)) count = parsed;
    } else if (arg.startsWith('--seed=')) {
      const val = arg.slice('--seed='.length).trim();
      if (val) seed = val;
    }
  }

  if (count <= 100) {
    throw new Error(
      `Invalid --count=${count}. Seeder requires N > 100 unique stages (e.g. --count=120).`
    );
  }

  return { count, seed };
}
