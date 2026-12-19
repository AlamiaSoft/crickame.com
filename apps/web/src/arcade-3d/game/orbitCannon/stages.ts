import {
  BlockPaletteKey,
  OrbitSaveProfile,
  OrbitTowerStage,
  RingLayerSpec,
} from './types';

export const ORBIT_PROFILE_KEY = 'gamepad_orbit_cannon_profile_v1';
export const ORBIT_BEST_KEY = 'gamepad_orbit_cannon_best';

const ALL_COLORS: BlockPaletteKey[] = ['cyan', 'amber', 'magenta', 'emerald', 'violet'];

export const ORBIT_STAGES: OrbitTowerStage[] = [
  {
    id: 'orbit-01',
    index: 0,
    name: 'First Orbit',
    subtitle: 'Clean Cylinder · Warm-Up Spin',
    tip: 'Tap to fire heavy cannonballs at the base ring to topple upper layers for big splash multipliers.',
    ammo: 8,
    parAmmo: 4,
    pedestalRadius: 3.9,
    rotationSpeed: 0.42,
    rings: [
      { count: 6, radius: 2.35, height: 0.88, depth: 0.92, angleOffset: 0, pattern: 'TTTTTT', colors: ['cyan', 'amber'] },
      { count: 6, radius: 2.35, height: 0.88, depth: 0.92, angleOffset: Math.PI / 6, pattern: 'TTTTTT', colors: ['magenta', 'cyan'] },
      { count: 6, radius: 2.35, height: 0.88, depth: 0.92, angleOffset: 0, pattern: 'TTTTTT', colors: ['amber', 'emerald'] },
      { count: 5, radius: 2.0, height: 0.88, depth: 0.88, angleOffset: 0.25, pattern: 'TTTTT', colors: ['cyan', 'violet'] },
      { count: 4, radius: 1.55, height: 0.92, depth: 0.85, angleOffset: 0, pattern: 'TTTT', colors: ['amber'] },
    ],
  },
  {
    id: 'orbit-02',
    index: 1,
    name: 'Stone Bastion',
    subtitle: 'Basalt Shields · Piercing Laser',
    tip: 'Hold to charge a Piercing Laser-Ball and drill straight through dark basalt shields to detonate the hidden Blast Core inside!',
    ammo: 9,
    parAmmo: 5,
    pedestalRadius: 4.0,
    rotationSpeed: 0.48,
    rings: [
      { count: 6, radius: 2.55, height: 0.92, depth: 0.95, angleOffset: 0, pattern: 'STSTST', colors: ['cyan', 'amber'] },
      { count: 3, radius: 1.05, height: 0.92, depth: 0.85, angleOffset: 0.35, pattern: 'CTC', colors: ['amber', 'cyan'] },
      { count: 6, radius: 2.55, height: 0.92, depth: 0.95, angleOffset: Math.PI / 6, pattern: 'TTTTTT', colors: ['magenta', 'cyan'] },
      { count: 6, radius: 2.45, height: 0.92, depth: 0.92, angleOffset: 0, pattern: 'TSTSTS', colors: ['emerald', 'amber'] },
      { count: 5, radius: 1.95, height: 0.92, depth: 0.88, angleOffset: 0.2, pattern: 'TTTTT', colors: ['cyan', 'violet'] },
      { count: 4, radius: 1.45, height: 0.92, depth: 0.85, angleOffset: 0.4, pattern: 'TTTT', colors: ['amber', 'magenta'] },
    ],
  },
  {
    id: 'orbit-03',
    index: 2,
    name: 'Jenga Spire',
    subtitle: 'Tall Cascade · Gravity Avalanche',
    tip: 'Blast the glowing lower supports cleanly and watch the entire 7-tier spire cascade into the ocean.',
    ammo: 8,
    parAmmo: 4,
    pedestalRadius: 3.7,
    rotationSpeed: 0.54,
    rings: [
      { count: 5, radius: 2.05, height: 0.9, depth: 0.9, angleOffset: 0, pattern: 'TTTTT', colors: ['cyan', 'emerald'] },
      { count: 5, radius: 2.05, height: 0.9, depth: 0.9, angleOffset: Math.PI / 5, pattern: 'TS.TT', colors: ['amber', 'magenta'] },
      { count: 5, radius: 2.05, height: 0.9, depth: 0.9, angleOffset: 0, pattern: 'TTTTT', colors: ['violet', 'cyan'] },
      { count: 5, radius: 2.05, height: 0.9, depth: 0.9, angleOffset: Math.PI / 5, pattern: 'T.STT', colors: ['emerald', 'amber'] },
      { count: 5, radius: 1.95, height: 0.9, depth: 0.88, angleOffset: 0, pattern: 'TTTTT', colors: ['magenta', 'cyan'] },
      { count: 4, radius: 1.55, height: 0.9, depth: 0.86, angleOffset: Math.PI / 4, pattern: 'TTTT', colors: ['amber', 'violet'] },
      { count: 3, radius: 1.1, height: 0.95, depth: 0.84, angleOffset: 0, pattern: 'TTT', colors: ['cyan'] },
    ],
  },
  {
    id: 'orbit-04',
    index: 3,
    name: 'Obsidian Cage',
    subtitle: 'Armored Shell · Inner Neon Core',
    tip: 'Stone armor shields volatile Plasma Cores inside the lower cage. Release right inside the golden Overcharge window to blast the whole tower!',
    ammo: 9,
    parAmmo: 5,
    pedestalRadius: 4.15,
    rotationSpeed: -0.52,
    rings: [
      { count: 8, radius: 2.85, height: 0.94, depth: 0.88, angleOffset: 0, pattern: 'SSTSSSTS', colors: ['cyan', 'amber'] },
      { count: 4, radius: 1.35, height: 0.94, depth: 0.88, angleOffset: 0.4, pattern: 'CTCT', colors: ['magenta', 'emerald'] },
      { count: 8, radius: 2.85, height: 0.94, depth: 0.88, angleOffset: Math.PI / 8, pattern: 'TTSTTTST', colors: ['amber', 'cyan'] },
      { count: 6, radius: 2.25, height: 0.92, depth: 0.9, angleOffset: 0, pattern: 'TTTTTT', colors: ['violet', 'emerald'] },
      { count: 5, radius: 1.75, height: 0.92, depth: 0.86, angleOffset: 0.3, pattern: 'TTTTT', colors: ['cyan', 'magenta'] },
    ],
  },
  {
    id: 'orbit-05',
    index: 4,
    name: 'Plasma Vault',
    subtitle: 'Volatile Cores · Chain Detonations',
    tip: 'Glowing crimson-amber Plasma Cores detonate on impact, blasting surrounding blocks straight off the platform!',
    ammo: 8,
    parAmmo: 4,
    pedestalRadius: 4.1,
    rotationSpeed: 0.58,
    rings: [
      { count: 6, radius: 2.55, height: 0.92, depth: 0.92, angleOffset: 0, pattern: 'TSCTSC', colors: ['cyan', 'amber'] },
      { count: 6, radius: 2.55, height: 0.92, depth: 0.92, angleOffset: Math.PI / 6, pattern: 'TTTTTT', colors: ['emerald', 'violet'] },
      { count: 6, radius: 2.4, height: 0.92, depth: 0.9, angleOffset: 0, pattern: 'TSTCST', colors: ['magenta', 'cyan'] },
      { count: 6, radius: 2.15, height: 0.92, depth: 0.88, angleOffset: Math.PI / 6, pattern: 'TTTTTT', colors: ['amber', 'emerald'] },
      { count: 4, radius: 1.5, height: 0.92, depth: 0.86, angleOffset: 0, pattern: 'TTTT', colors: ['cyan', 'magenta'] },
    ],
  },
  {
    id: 'orbit-06',
    index: 5,
    name: 'Twin Shields',
    subtitle: 'Bunker Pillars · Timing Gaps',
    tip: 'Wait for the spinning gap to fire regular cannonballs, or hold to drill clean through the stone columns.',
    ammo: 10,
    parAmmo: 6,
    pedestalRadius: 4.2,
    rotationSpeed: 0.66,
    rings: [
      { count: 8, radius: 2.8, height: 0.92, depth: 0.9, angleOffset: 0, pattern: 'SSTTSSTT', colors: ['cyan', 'amber'] },
      { count: 4, radius: 1.3, height: 0.92, depth: 0.85, angleOffset: 0.4, pattern: 'TCTC', colors: ['amber', 'cyan'] },
      { count: 8, radius: 2.8, height: 0.92, depth: 0.9, angleOffset: 0, pattern: 'SSTTSSTT', colors: ['magenta', 'emerald'] },
      { count: 8, radius: 2.7, height: 0.92, depth: 0.9, angleOffset: Math.PI / 8, pattern: 'TTTTSTTT', colors: ['amber', 'violet'] },
      { count: 6, radius: 2.25, height: 0.92, depth: 0.9, angleOffset: 0, pattern: 'TCSTCT', colors: ['cyan', 'magenta'] },
      { count: 6, radius: 1.95, height: 0.92, depth: 0.86, angleOffset: Math.PI / 6, pattern: 'TTTTTT', colors: ['emerald', 'amber'] },
      { count: 4, radius: 1.35, height: 0.92, depth: 0.84, angleOffset: 0, pattern: 'TTTT', colors: ['cyan'] },
    ],
  },
  {
    id: 'orbit-07',
    index: 6,
    name: 'Counter-Torque',
    subtitle: 'Pulsing Pedestal · Staggered Arches',
    tip: 'Pedestal speed pulses rhythmically—charge your laser just as it slows for pinpoint stone penetration.',
    ammo: 10,
    parAmmo: 6,
    pedestalRadius: 4.0,
    rotationSpeed: 0.62,
    rotationPulseAmp: 0.42,
    rotationPulseFreq: 1.35,
    rings: [
      { count: 6, radius: 2.55, height: 0.92, depth: 0.92, angleOffset: 0, pattern: 'T.ST.S', colors: ['cyan', 'magenta'] },
      { count: 6, radius: 2.55, height: 0.92, depth: 0.92, angleOffset: Math.PI / 6, pattern: 'TTTTTT', colors: ['amber', 'emerald'] },
      { count: 6, radius: 2.55, height: 0.92, depth: 0.92, angleOffset: 0, pattern: 'STCTST', colors: ['violet', 'cyan'] },
      { count: 6, radius: 2.35, height: 0.92, depth: 0.9, angleOffset: Math.PI / 6, pattern: 'TTTTTT', colors: ['magenta', 'amber'] },
      { count: 5, radius: 1.9, height: 0.92, depth: 0.88, angleOffset: 0, pattern: 'TSTTT', colors: ['emerald', 'cyan'] },
      { count: 4, radius: 1.4, height: 0.92, depth: 0.85, angleOffset: 0.4, pattern: 'TTTT', colors: ['amber', 'violet'] },
    ],
  },
  {
    id: 'orbit-08',
    index: 7,
    name: 'Helix Bastion',
    subtitle: 'Spiral Stone Ribbon · 8 Tiers',
    tip: 'A diagonal helix of stone snakes up the tower. Aim along the exposed neon seams or pierce the spiral!',
    ammo: 11,
    parAmmo: 6,
    pedestalRadius: 4.15,
    rotationSpeed: 0.64,
    rings: [
      { count: 6, radius: 2.5, height: 0.88, depth: 0.9, angleOffset: 0, pattern: 'STTTTT', colors: ['cyan', 'amber'] },
      { count: 6, radius: 2.5, height: 0.88, depth: 0.9, angleOffset: 0.52, pattern: 'STTTTT', colors: ['magenta', 'cyan'] },
      { count: 6, radius: 2.45, height: 0.88, depth: 0.9, angleOffset: 1.04, pattern: 'STCTTS', colors: ['emerald', 'amber'] },
      { count: 6, radius: 2.4, height: 0.88, depth: 0.9, angleOffset: 1.56, pattern: 'STTTTT', colors: ['violet', 'magenta'] },
      { count: 6, radius: 2.3, height: 0.88, depth: 0.88, angleOffset: 2.08, pattern: 'STTTTT', colors: ['amber', 'cyan'] },
      { count: 5, radius: 1.95, height: 0.88, depth: 0.86, angleOffset: 2.6, pattern: 'STTTT', colors: ['emerald', 'violet'] },
      { count: 4, radius: 1.5, height: 0.9, depth: 0.84, angleOffset: 3.12, pattern: 'TTTT', colors: ['cyan', 'magenta'] },
    ],
  },
  {
    id: 'orbit-09',
    index: 8,
    name: 'Citadel Rings',
    subtitle: 'Dual Concentric Cylinders',
    tip: 'Two concentric cylinders sit on one platform. A fully charged laser punches through outer stone AND the inner vault.',
    ammo: 11,
    parAmmo: 6,
    pedestalRadius: 4.45,
    rotationSpeed: -0.58,
    rings: [
      { count: 8, radius: 3.1, height: 0.92, depth: 0.88, angleOffset: 0, pattern: 'STSTSTST', colors: ['cyan', 'amber'] },
      { count: 4, radius: 1.45, height: 0.92, depth: 0.88, angleOffset: 0.3, pattern: 'TCTC', colors: ['magenta', 'emerald'] },
      { count: 8, radius: 3.1, height: 0.92, depth: 0.88, angleOffset: Math.PI / 8, pattern: 'TTSTTTST', colors: ['violet', 'cyan'] },
      { count: 6, radius: 2.35, height: 0.92, depth: 0.9, angleOffset: 0, pattern: 'TTTTTT', colors: ['amber', 'magenta'] },
      { count: 5, radius: 1.85, height: 0.92, depth: 0.86, angleOffset: 0.35, pattern: 'TSTTT', colors: ['emerald', 'cyan'] },
      { count: 4, radius: 1.35, height: 0.94, depth: 0.84, angleOffset: 0, pattern: 'TTTT', colors: ['amber'] },
    ],
  },
  {
    id: 'orbit-10',
    index: 9,
    name: 'Prism Hourglass',
    subtitle: 'Narrow Stone Waist · Top-Heavy Crown',
    tip: 'Shatter the narrow stone waist with a piercing laser-ball to drop the huge glowing crown in one glorious collapse!',
    ammo: 9,
    parAmmo: 5,
    pedestalRadius: 4.2,
    rotationSpeed: 0.72,
    rings: [
      { count: 6, radius: 2.5, height: 0.9, depth: 0.9, angleOffset: 0, pattern: 'STSTST', colors: ['cyan', 'violet'] },
      { count: 5, radius: 1.85, height: 0.9, depth: 0.88, angleOffset: Math.PI / 5, pattern: 'SSCSS', colors: ['amber', 'magenta'] },
      { count: 5, radius: 1.85, height: 0.9, depth: 0.88, angleOffset: 0, pattern: 'STSTS', colors: ['emerald', 'cyan'] },
      { count: 7, radius: 2.65, height: 0.92, depth: 0.9, angleOffset: 0.2, pattern: 'TTTTTTT', colors: ['amber', 'magenta', 'cyan'] },
      { count: 7, radius: 2.75, height: 0.92, depth: 0.9, angleOffset: 0.65, pattern: 'TTTTTTT', colors: ['emerald', 'violet', 'amber'] },
      { count: 5, radius: 2.0, height: 0.92, depth: 0.86, angleOffset: 0, pattern: 'TTTTT', colors: ['cyan', 'magenta'] },
    ],
  },
  {
    id: 'orbit-11',
    index: 10,
    name: 'Pendulum Reactor',
    subtitle: 'Reversing Spin · Dual Cores',
    tip: 'The platform reverses spin every few seconds. Catch the pause at each reversal to line up a double-core laser drill.',
    ammo: 11,
    parAmmo: 6,
    pedestalRadius: 4.3,
    rotationSpeed: 0.82,
    oscillateReverse: true,
    rotationPulseFreq: 0.68,
    rings: [
      { count: 8, radius: 2.9, height: 0.9, depth: 0.88, angleOffset: 0, pattern: 'SSTCSSTC', colors: ['cyan', 'amber'] },
      { count: 8, radius: 2.9, height: 0.9, depth: 0.88, angleOffset: Math.PI / 8, pattern: 'TTTTSTTT', colors: ['magenta', 'emerald'] },
      { count: 6, radius: 2.35, height: 0.9, depth: 0.9, angleOffset: 0, pattern: 'STTTST', colors: ['violet', 'cyan'] },
      { count: 6, radius: 2.35, height: 0.9, depth: 0.9, angleOffset: Math.PI / 6, pattern: 'TCTTTT', colors: ['amber', 'magenta'] },
      { count: 5, radius: 1.85, height: 0.9, depth: 0.86, angleOffset: 0, pattern: 'TTTTT', colors: ['emerald', 'cyan'] },
      { count: 4, radius: 1.35, height: 0.92, depth: 0.84, angleOffset: 0.4, pattern: 'TTTT', colors: ['amber'] },
    ],
  },
  {
    id: 'orbit-12',
    index: 11,
    name: 'Crown Pillars',
    subtitle: 'Three Stone Columns · Heavy Roof',
    tip: 'Three stone columns hold up a massive 3-layer neon roof. Bore through two columns to tip the entire roof overboard.',
    ammo: 10,
    parAmmo: 5,
    pedestalRadius: 4.25,
    rotationSpeed: 0.7,
    rings: [
      { count: 6, radius: 2.45, height: 0.95, depth: 0.95, angleOffset: 0, pattern: 'S.S.S.', colors: ['cyan'] },
      { count: 6, radius: 2.45, height: 0.95, depth: 0.95, angleOffset: 0, pattern: 'S.S.S.', colors: ['amber'] },
      { count: 6, radius: 2.45, height: 0.95, depth: 0.95, angleOffset: 0, pattern: 'STSTST', colors: ['magenta', 'cyan'] },
      { count: 7, radius: 2.7, height: 0.9, depth: 0.9, angleOffset: 0.2, pattern: 'TTTTTTT', colors: ['amber', 'emerald', 'violet'] },
      { count: 7, radius: 2.7, height: 0.9, depth: 0.9, angleOffset: 0.65, pattern: 'TTCTTTT', colors: ['cyan', 'magenta'] },
      { count: 5, radius: 2.0, height: 0.9, depth: 0.86, angleOffset: 0, pattern: 'TTTTT', colors: ['amber', 'cyan'] },
    ],
  },
  {
    id: 'orbit-13',
    index: 12,
    name: 'Vortex Monolith',
    subtitle: 'Fast Spin · Armored Fort',
    tip: 'High rotational velocity! Lead your aim slightly ahead of your target block while charging the piercing laser.',
    ammo: 12,
    parAmmo: 7,
    pedestalRadius: 4.35,
    rotationSpeed: 0.92,
    rings: [
      { count: 8, radius: 2.95, height: 0.9, depth: 0.88, angleOffset: 0, pattern: 'STSTSTST', colors: ['cyan', 'magenta'] },
      { count: 8, radius: 2.95, height: 0.9, depth: 0.88, angleOffset: Math.PI / 8, pattern: 'TCTSTCTS', colors: ['amber', 'emerald'] },
      { count: 7, radius: 2.55, height: 0.9, depth: 0.88, angleOffset: 0, pattern: 'TSTTTTT', colors: ['violet', 'cyan'] },
      { count: 7, radius: 2.55, height: 0.9, depth: 0.88, angleOffset: 0.45, pattern: 'TTTTSTT', colors: ['magenta', 'amber'] },
      { count: 6, radius: 2.15, height: 0.9, depth: 0.86, angleOffset: 0, pattern: 'TTTTTT', colors: ['emerald', 'cyan'] },
      { count: 5, radius: 1.7, height: 0.9, depth: 0.84, angleOffset: 0.3, pattern: 'TTTTT', colors: ['amber', 'violet'] },
      { count: 3, radius: 1.15, height: 0.94, depth: 0.82, angleOffset: 0, pattern: 'TTT', colors: ['cyan'] },
    ],
  },
  {
    id: 'orbit-14',
    index: 13,
    name: 'Shatter Coliseum',
    subtitle: 'Wide Fortress · Multi-Ring Chaos',
    tip: 'Combine wide blunt cannonball punches on exposed clusters with charged laser drills through the outer basalt wall.',
    ammo: 13,
    parAmmo: 7,
    pedestalRadius: 4.6,
    rotationSpeed: -0.78,
    rotationPulseAmp: 0.35,
    rotationPulseFreq: 1.1,
    rings: [
      { count: 9, radius: 3.3, height: 0.9, depth: 0.88, angleOffset: 0, pattern: 'SSTSTTSST', colors: ['cyan', 'amber', 'magenta'] },
      { count: 5, radius: 1.7, height: 0.9, depth: 0.88, angleOffset: 0.3, pattern: 'TCTCT', colors: ['emerald', 'violet'] },
      { count: 9, radius: 3.3, height: 0.9, depth: 0.88, angleOffset: Math.PI / 9, pattern: 'TTSTTTSTT', colors: ['amber', 'cyan'] },
      { count: 7, radius: 2.65, height: 0.9, depth: 0.88, angleOffset: 0, pattern: 'STTTTST', colors: ['magenta', 'emerald'] },
      { count: 6, radius: 2.2, height: 0.9, depth: 0.86, angleOffset: Math.PI / 6, pattern: 'TTTTTT', colors: ['violet', 'amber'] },
      { count: 5, radius: 1.7, height: 0.9, depth: 0.84, angleOffset: 0, pattern: 'TTTTT', colors: ['cyan', 'magenta'] },
      { count: 4, radius: 1.25, height: 0.92, depth: 0.82, angleOffset: 0.4, pattern: 'TTTT', colors: ['emerald'] },
    ],
  },
  {
    id: 'orbit-15',
    index: 14,
    name: 'Apex Citadel',
    subtitle: 'Grand Boss Spire · 9 Layers',
    tip: 'The ultimate 360° bastion! Drill the lower basalt bastions to spark plasma chains and sweep the towering crown.',
    ammo: 14,
    parAmmo: 8,
    pedestalRadius: 4.65,
    rotationSpeed: 0.86,
    rotationPulseAmp: 0.32,
    rotationPulseFreq: 0.95,
    rings: [
      { count: 9, radius: 3.35, height: 0.88, depth: 0.88, angleOffset: 0, pattern: 'SSTCSSTCS', colors: ['cyan', 'amber'] },
      { count: 5, radius: 1.75, height: 0.88, depth: 0.88, angleOffset: 0.25, pattern: 'TCTCT', colors: ['magenta', 'emerald'] },
      { count: 9, radius: 3.35, height: 0.88, depth: 0.88, angleOffset: Math.PI / 9, pattern: 'TTSTTTSTT', colors: ['violet', 'cyan'] },
      { count: 8, radius: 2.95, height: 0.88, depth: 0.88, angleOffset: 0, pattern: 'STTTSTTT', colors: ['amber', 'magenta'] },
      { count: 7, radius: 2.55, height: 0.88, depth: 0.86, angleOffset: 0.3, pattern: 'TCTSTTT', colors: ['emerald', 'cyan'] },
      { count: 6, radius: 2.15, height: 0.88, depth: 0.86, angleOffset: 0, pattern: 'STTTTT', colors: ['amber', 'violet'] },
      { count: 5, radius: 1.75, height: 0.88, depth: 0.84, angleOffset: 0.35, pattern: 'TTTTT', colors: ['magenta', 'cyan'] },
      { count: 4, radius: 1.3, height: 0.9, depth: 0.82, angleOffset: 0, pattern: 'TTTT', colors: ['emerald', 'amber'] },
    ],
  },
];

/** Deterministic mulberry32 PRNG */
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function generateSeededTower(
  seed: number,
  wave: number,
  label: string,
  subtitle: string
): OrbitTowerStage {
  const rng = makeRng(seed);
  const tierCount = Math.min(8, 5 + Math.floor(wave / 2));
  const pedestalRadius = Math.min(4.55, 3.9 + Math.min(0.65, wave * 0.08));
  const dir = rng() > 0.5 ? 1 : -1;
  const rotationSpeed = dir * Math.min(1.05, 0.48 + wave * 0.055 + rng() * 0.14);
  const hasPulse = wave >= 3 && rng() > 0.45;
  const oscillateReverse = wave >= 5 && rng() > 0.72;

  const rings: RingLayerSpec[] = [];
  let targetCount = 0;

  for (let i = 0; i < tierCount; i++) {
    const progress = i / Math.max(1, tierCount - 1);
    const count = Math.max(4, Math.round(7 - progress * 3 + (rng() > 0.65 ? 1 : 0)));
    const radius = Math.max(1.3, 2.75 - progress * 1.25 + (i % 2 === 0 ? 0.12 : -0.06));
    const stoneChance = i < tierCount - 2 ? Math.min(0.42, 0.14 + wave * 0.03) : 0.08;
    const coreChance = wave >= 2 && i > 0 && i < tierCount - 1 ? 0.12 : 0;

    let pattern = '';
    for (let k = 0; k < count; k++) {
      const r = rng();
      if (r < coreChance) {
        pattern += 'C';
      } else if (r < coreChance + stoneChance) {
        pattern += 'S';
      } else {
        pattern += 'T';
        targetCount++;
      }
    }
    if (!pattern.includes('T') && i >= tierCount - 2) {
      pattern = 'T' + pattern.slice(1);
      targetCount++;
    }

    const c1 = ALL_COLORS[(i + Math.floor(rng() * ALL_COLORS.length)) % ALL_COLORS.length];
    const c2 = ALL_COLORS[(i + 2 + Math.floor(rng() * 3)) % ALL_COLORS.length];

    rings.push({
      count,
      radius,
      height: 0.9,
      depth: 0.88,
      angleOffset: (i % 2) * (Math.PI / count),
      pattern,
      colors: [c1, c2],
    });
  }

  const ammo = Math.max(7, Math.min(15, Math.ceil(targetCount / 3.4) + 3));
  const parAmmo = Math.max(3, Math.floor(ammo * 0.55));

  return {
    id: `seeded-${seed}-${wave}`,
    index: wave - 1,
    name: label,
    subtitle,
    tip: 'Tap for heavy knockback cannonballs. Hold to charge a Piercing Laser-Ball through stone!',
    ammo,
    parAmmo,
    pedestalRadius,
    rotationSpeed,
    rotationPulseAmp: hasPulse ? 0.34 : 0,
    rotationPulseFreq: hasPulse ? 1.15 : 0,
    oscillateReverse,
    rings,
  };
}

export function generateDailyTower(): OrbitTowerStage {
  const key = getTodayDateKey();
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return generateSeededTower(
    hash >>> 0,
    4,
    `Daily Spire · ${key}`,
    'Global Seeded 360° Challenge'
  );
}

export function generateEndlessTower(wave: number): OrbitTowerStage {
  const seed = (wave * 7919 + 424242) >>> 0;
  return generateSeededTower(
    seed,
    wave,
    `Endless Spire #${wave}`,
    wave >= 5 ? 'Escalating Spin & Basalt Shields' : 'Procedural Tower Demolition'
  );
}

export const DEFAULT_ORBIT_PROFILE: OrbitSaveProfile = {
  bestScore: 0,
  bestEndlessWave: 0,
  bestShotCombo: 0,
  unlockedStage: 0,
  starsByStage: {},
  dailyBestDate: '',
  dailyBestScore: 0,
};

export function loadOrbitProfile(): OrbitSaveProfile {
  try {
    const raw = localStorage.getItem(ORBIT_PROFILE_KEY);
    if (!raw) return { ...DEFAULT_ORBIT_PROFILE };
    const p = JSON.parse(raw) as Partial<OrbitSaveProfile>;
    return {
      bestScore: Number.isFinite(p.bestScore) ? Number(p.bestScore) : 0,
      bestEndlessWave: Number.isFinite(p.bestEndlessWave) ? Number(p.bestEndlessWave) : 0,
      bestShotCombo: Number.isFinite(p.bestShotCombo) ? Number(p.bestShotCombo) : 0,
      unlockedStage: Number.isFinite(p.unlockedStage)
        ? Math.max(0, Math.min(ORBIT_STAGES.length - 1, Math.floor(Number(p.unlockedStage))))
        : 0,
      starsByStage:
        p.starsByStage && typeof p.starsByStage === 'object' ? { ...p.starsByStage } : {},
      dailyBestDate: typeof p.dailyBestDate === 'string' ? p.dailyBestDate : '',
      dailyBestScore: Number.isFinite(p.dailyBestScore) ? Number(p.dailyBestScore) : 0,
    };
  } catch {
    return { ...DEFAULT_ORBIT_PROFILE };
  }
}

export function saveOrbitProfile(profile: OrbitSaveProfile): void {
  try {
    localStorage.setItem(ORBIT_PROFILE_KEY, JSON.stringify(profile));
    localStorage.setItem(ORBIT_BEST_KEY, String(profile.bestScore));
  } catch {
    // ignore storage quota errors
  }
}
