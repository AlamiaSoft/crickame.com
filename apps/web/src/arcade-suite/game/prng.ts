import { Planet, PlanetKind } from './types';

export function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTodayUTCDateString(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyNumber(dateStr: string): number {
  const epoch = Date.UTC(2026, 0, 1);
  const parts = dateStr.split('-').map(Number);
  const current = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  return Math.max(1, Math.floor((current - epoch) / 86400000) + 1);
}

const PLANET_PALETTES: Record<PlanetKind, { primary: string; ring: string }> = {
  anchor: { primary: '#60A5FA', ring: '#38BDF8' },
  spinner: { primary: '#FBBF24', ring: '#F59E0B' },
  drifter: { primary: '#A78BFA', ring: '#818CF8' },
  unstable: { primary: '#FB7185', ring: '#F43F5E' },
  booster: { primary: '#FDE047', ring: '#F59E0B' },
};

export function createPlanetGenerator(seedValue: number) {
  const rng = mulberry32(seedValue);
  // Warm up PRNG slightly so adjacent numeric seeds diverge cleanly
  rng();
  rng();

  function pickKind(index: number): PlanetKind {
    if (index === 0) return 'anchor';
    const roll = rng();

    if (index <= 2) {
      if (roll < 0.36) return 'anchor';
      if (roll < 0.62) return 'spinner';
      if (roll < 0.84) return 'drifter';
      return 'booster';
    }

    if (index < 6) {
      if (roll < 0.28) return 'anchor';
      if (roll < 0.52) return 'spinner';
      if (roll < 0.74) return 'drifter';
      if (roll < 0.88) return 'booster';
      return 'unstable';
    }

    if (roll < 0.2) return 'anchor';
    if (roll < 0.42) return 'spinner';
    if (roll < 0.64) return 'drifter';
    if (roll < 0.84) return 'unstable';
    return 'booster';
  }

  function generateNext(prev: Planet | null, index: number): Planet {
    if (index === 0 || !prev) {
      const palette = PLANET_PALETTES.anchor;
      const startX = (rng() - 0.5) * 110;
      const startRadius = 48 + rng() * 14;
      const startDir: 1 | -1 = rng() < 0.5 ? 1 : -1;
      const startSpeed = 1.85 + rng() * 0.5;
      return {
        index: 0,
        baseX: startX,
        baseY: 0,
        x: startX,
        y: 0,
        kind: 'anchor',
        coreRadius: 18 + rng() * 5,
        orbitRadius: startRadius,
        captureRadius: startRadius + 24,
        grazeRadius: startRadius + 56,
        angularSpeed: startSpeed,
        dir: startDir,
        driftAmp: 0,
        driftFreq: 0,
        driftPhase: 0,
        collapseDuration: 0,
        collapseElapsed: 0,
        visited: true,
        grazed: false,
        wasInGrazeZone: false,
        colorPrimary: palette.primary,
        colorRing: palette.ring,
      };
    }

    const kind = pickKind(index);
    const difficulty = Math.min(1, index / 34);

    // Wide vertical & horizontal randomization so every run creates unique jump geometries
    const minDy = 138 + difficulty * 20;
    const maxDy = 242 + difficulty * 34;
    const dy = minDy + rng() * (maxDy - minDy);
    const baseY = prev.baseY - dy;

    const maxAbsX = 158;
    let baseX = (rng() * 2 - 1) * maxAbsX;
    if (Math.abs(baseX - prev.baseX) < 42) {
      const pushDir = prev.baseX > 0 ? -1 : 1;
      baseX = Math.max(-maxAbsX, Math.min(maxAbsX, prev.baseX + pushDir * (58 + rng() * 68)));
    }

    let coreRadius = 15 + rng() * 8 - difficulty * 2.5;
    let orbitRadius = 44 + rng() * 20 - difficulty * 8;
    let angularSpeed = 1.65 + difficulty * 1.05 + rng() * 0.75;
    let driftAmp = 0;
    let driftFreq = 0;
    let collapseDuration = 0;

    if (kind === 'spinner') {
      coreRadius = 13 + rng() * 4;
      orbitRadius = Math.max(38, orbitRadius - 7);
      angularSpeed *= 1.32;
    } else if (kind === 'drifter') {
      driftAmp = 26 + rng() * 34;
      driftFreq = 0.95 + rng() * 0.75;
      baseX = Math.max(-105, Math.min(105, baseX));
    } else if (kind === 'unstable') {
      collapseDuration = Math.max(1.65, 2.55 - difficulty * 0.65);
      angularSpeed *= 1.08;
    } else if (kind === 'booster') {
      coreRadius = 18 + rng() * 3;
      orbitRadius = Math.max(46, orbitRadius);
    }

    const captureRadius = orbitRadius + 24;
    const grazeRadius = captureRadius + 34;
    const dir: 1 | -1 = rng() < 0.5 ? 1 : -1;
    const palette = PLANET_PALETTES[kind];

    return {
      index,
      baseX,
      baseY,
      x: baseX,
      y: baseY,
      kind,
      coreRadius,
      orbitRadius,
      captureRadius,
      grazeRadius,
      angularSpeed,
      dir,
      driftAmp,
      driftFreq,
      driftPhase: rng() * Math.PI * 2,
      collapseDuration,
      collapseElapsed: 0,
      visited: false,
      grazed: false,
      wasInGrazeZone: false,
      colorPrimary: palette.primary,
      colorRing: palette.ring,
    };
  }

  return { generateNext };
}
