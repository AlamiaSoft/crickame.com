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

  function pickKind(index: number): PlanetKind {
    if (index === 0) return 'anchor';
    if (index <= 2) return rng() < 0.75 ? 'anchor' : 'spinner';

    const roll = rng();
    if (index < 5) {
      if (roll < 0.45) return 'anchor';
      if (roll < 0.78) return 'spinner';
      return 'drifter';
    }
    if (index < 8) {
      if (roll < 0.30) return 'anchor';
      if (roll < 0.55) return 'spinner';
      if (roll < 0.78) return 'drifter';
      return 'booster';
    }

    if (roll < 0.22) return 'anchor';
    if (roll < 0.44) return 'spinner';
    if (roll < 0.65) return 'drifter';
    if (roll < 0.84) return 'unstable';
    return 'booster';
  }

  function generateNext(prev: Planet | null, index: number): Planet {
    if (index === 0 || !prev) {
      const palette = PLANET_PALETTES.anchor;
      return {
        index: 0,
        baseX: 0,
        baseY: 0,
        x: 0,
        y: 0,
        kind: 'anchor',
        coreRadius: 21,
        orbitRadius: 56,
        captureRadius: 80,
        grazeRadius: 112,
        angularSpeed: 2.05,
        dir: 1,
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
    const difficulty = Math.min(1, index / 38);

    const minDy = 160 + difficulty * 22;
    const maxDy = 220 + difficulty * 32;
    const dy = minDy + rng() * (maxDy - minDy);
    const baseY = prev.baseY - dy;

    const maxAbsX = 138;
    let baseX = (rng() * 2 - 1) * maxAbsX;
    if (Math.abs(baseX - prev.baseX) < 52) {
      const pushDir = prev.baseX > 0 ? -1 : 1;
      baseX = Math.max(-maxAbsX, Math.min(maxAbsX, prev.baseX + pushDir * (64 + rng() * 48)));
    }

    let coreRadius = 17 + rng() * 6 - difficulty * 2.5;
    let orbitRadius = 56 - difficulty * 10 + (rng() * 10 - 5);
    let angularSpeed = (1.95 + difficulty * 0.95) + (rng() * 0.4 - 0.2);
    let driftAmp = 0;
    let driftFreq = 0;
    let collapseDuration = 0;

    if (kind === 'spinner') {
      coreRadius = 14 + rng() * 3;
      orbitRadius = Math.max(40, orbitRadius - 8);
      angularSpeed *= 1.32;
    } else if (kind === 'drifter') {
      driftAmp = 28 + rng() * 24;
      driftFreq = 1.05 + rng() * 0.55;
      baseX = Math.max(-95, Math.min(95, baseX));
    } else if (kind === 'unstable') {
      collapseDuration = Math.max(1.75, 2.45 - difficulty * 0.55);
      angularSpeed *= 1.1;
    } else if (kind === 'booster') {
      coreRadius = 19;
      orbitRadius = Math.max(48, orbitRadius);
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
