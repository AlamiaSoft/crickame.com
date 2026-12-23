import fs from 'node:fs';
import path from 'node:path';
import type {
  BeamColor,
  TrickshotBumperDef,
  TrickshotLevelDef,
  TrickshotPortalPairDef,
  TrickshotPrismDef,
  TrickshotTargetDef,
  TrickshotWallDef,
} from '../apps/web/src/games/trickshot-core/trickshotTypes';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

const WHISTLE_NAMES = [
  'Fin Strike',
  'Silent Curve',
  'Vault Chain',
  'Apex Flick',
  'Corridor Sweep',
  'Needle Thread',
  'Echo Dart',
  'Skyline Whip',
  'Crosswind Arc',
  'Shadow Relay',
  'Vortex Pierce',
  'Phantom Loop',
];

const PRISM_NAMES = [
  'Spectrum Fork',
  'Ruby & Cyan',
  'Crystal Fan',
  'Tri-Beam Vault',
  'Mirror Refraction',
  'Sunburst Split',
  'Glass Cathedral',
  'Chromatic Lock',
  'Optic Cross',
  'Diamond Array',
  'Solar Cascade',
  'Prism Citadel',
];

const PORTAL_NAMES = [
  'Wormhole Drop',
  'Rift Bank',
  'Shield Bypass',
  'Rail Gate',
  'Slipstream Vault',
  'Twin Singularity',
  'Overcharge Shot',
  'Phase Corridor',
  'Quantum Chimney',
  'Warp Ricochet',
  'Folded Space',
  'Event Horizon',
];

function generateWhistleLevels(count: number): TrickshotLevelDef[] {
  const rng = mulberry32(20261101);
  const out: TrickshotLevelDef[] = [];

  for (let id = 1; id <= count; id++) {
    const chapter = Math.ceil(id / 10);
    const tier = Math.min(1, (id - 1) / (count - 1));
    const layoutKind = (id - 1) % 5;

    const shooter = {
      x: r3(0.08 + rng() * 0.06),
      y: r3(0.22 + rng() * 0.56),
    };

    const walls: TrickshotWallDef[] = [];
    const targets: TrickshotTargetDef[] = [];
    const targetCount = Math.min(7, 3 + Math.floor(chapter / 3) + (id % 2));

    if (layoutKind === 0) {
      // Zig-zag bulkhead pillars
      const xA = r3(0.35 + rng() * 0.08);
      const xB = r3(0.64 + rng() * 0.08);
      walls.push(
        { x1: xA, y1: 0.05, x2: xA, y2: r3(0.46 + rng() * 0.1), kind: 'steel' },
        { x1: xB, y1: r3(0.44 + rng() * 0.1), x2: xB, y2: 0.95, kind: 'steel' }
      );
      if (chapter >= 5) {
        walls.push({
          x1: 0.48,
          y1: 0.34,
          x2: 0.54,
          y2: 0.64,
          kind: 'moving',
          moveDx: 0,
          moveDy: 0.12,
          moveSpeed: r3(1.1 + tier * 1.0),
          movePhase: r3(rng() * 6.28),
        });
      }
    } else if (layoutKind === 1) {
      // Central diamond fortress
      const cx = r3(0.5 + (rng() - 0.5) * 0.08);
      const cy = r3(0.5 + (rng() - 0.5) * 0.08);
      const s = r3(0.11 + rng() * 0.04);
      walls.push(
        { x1: r3(cx - s), y1: cy, x2: cx, y2: r3(cy - s), kind: 'mirror' },
        { x1: cx, y1: r3(cy - s), x2: r3(cx + s), y2: cy, kind: 'mirror' },
        { x1: r3(cx + s), y1: cy, x2: cx, y2: r3(cy + s), kind: 'steel' }
      );
    } else if (layoutKind === 2) {
      // Horizontal dual shelf vault
      const yTop = r3(0.3 + rng() * 0.08);
      const yBot = r3(0.66 + rng() * 0.08);
      walls.push(
        { x1: 0.28, y1: yTop, x2: 0.72, y2: yTop, kind: 'steel' },
        { x1: 0.34, y1: yBot, x2: 0.84, y2: yBot, kind: 'steel' }
      );
    } else if (layoutKind === 3) {
      // Angled bunker ribs
      walls.push(
        { x1: 0.32, y1: 0.2, x2: 0.46, y2: 0.52, kind: 'mirror' },
        { x1: 0.6, y1: 0.82, x2: 0.74, y2: 0.48, kind: 'mirror' }
      );
      if (chapter >= 4) {
        walls.push({
          x1: 0.48,
          y1: 0.12,
          x2: 0.62,
          y2: 0.28,
          kind: 'moving',
          moveDx: 0.08,
          moveDy: 0,
          moveSpeed: r3(1.2 + tier * 0.9),
          movePhase: r3(rng() * 6.28),
        });
      }
    } else {
      // Three-pocket slalom
      walls.push(
        { x1: 0.3, y1: 0.54, x2: 0.3, y2: 0.94, kind: 'steel' },
        { x1: 0.54, y1: 0.06, x2: 0.54, y2: 0.46, kind: 'steel' },
        { x1: 0.76, y1: 0.5, x2: 0.76, y2: 0.92, kind: 'steel' }
      );
    }

    // Place well-spaced targets across arena pockets
    const slots: Array<{ x: number; y: number }> = [
      { x: 0.26, y: 0.22 },
      { x: 0.28, y: 0.78 },
      { x: 0.48, y: 0.18 },
      { x: 0.52, y: 0.82 },
      { x: 0.72, y: 0.24 },
      { x: 0.86, y: 0.48 },
      { x: 0.85, y: 0.82 },
      { x: 0.68, y: 0.68 },
    ];
    // Deterministic shuffle
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }

    for (let t = 0; t < targetCount; t++) {
      const base = slots[t];
      const tx = r3(clamp(base.x + (rng() - 0.5) * 0.07, 0.2, 0.91));
      const ty = r3(clamp(base.y + (rng() - 0.5) * 0.07, 0.13, 0.87));
      const patrols = chapter >= 3 && rng() < 0.24 + tier * 0.25;
      targets.push({
        x: tx,
        y: ty,
        radius: 0.029,
        ...(patrols
          ? {
              patrolDx: rng() < 0.5 ? r3(0.05 + rng() * 0.04) : 0,
              patrolDy: rng() >= 0.5 ? r3(0.06 + rng() * 0.05) : 0,
              patrolSpeed: r3(1.1 + tier * 1.1),
            }
          : {}),
      });
    }

    out.push({
      id,
      gameId: 'whistle',
      name: `${WHISTLE_NAMES[(id - 1) % WHISTLE_NAMES.length]} ${id}`,
      chapterLabel: `Sector ${chapter} · Whistle Chain`,
      shooter,
      maxShots: 3,
      maxBounces: 5,
      maxRedirects: targetCount + 1,
      hint: 'Hit a target to freeze time, then tap or drag a fresh angle to chain straight into the next!',
      walls,
      targets,
    });
  }

  return out;
}

function generatePrismLevels(count: number): TrickshotLevelDef[] {
  const rng = mulberry32(20261102);
  const out: TrickshotLevelDef[] = [];

  for (let id = 1; id <= count; id++) {
    const chapter = Math.ceil(id / 10);
    const tier = Math.min(1, (id - 1) / (count - 1));
    const pattern = (id - 1) % 4;

    const shooter = {
      x: r3(0.09 + rng() * 0.04),
      y: r3(0.42 + (rng() - 0.5) * 0.24),
    };

    const prismX = r3(0.38 + rng() * 0.1);
    const prismY = r3(0.48 + (rng() - 0.5) * 0.16);
    const spreadDeg = 26 + Math.round(rng() * 14);
    const triSplit = pattern !== 0 || chapter >= 2;

    const outputs: Array<{ color: BeamColor; angleOffsetDeg: number }> = triSplit
      ? [
          { color: 'red', angleOffsetDeg: -spreadDeg },
          { color: 'gold', angleOffsetDeg: 0 },
          { color: 'cyan', angleOffsetDeg: spreadDeg },
        ]
      : [
          { color: 'red', angleOffsetDeg: -spreadDeg },
          { color: 'cyan', angleOffsetDeg: spreadDeg },
        ];

    const prisms: TrickshotPrismDef[] = [
      {
        x: prismX,
        y: prismY,
        radius: 0.036,
        outputs,
        ...(chapter >= 7 && id % 3 === 0
          ? { spinSpeed: r3(0.28 + tier * 0.22) }
          : {}),
      },
    ];

    const walls: TrickshotWallDef[] = [];
    const targets: TrickshotTargetDef[] = [];

    // Compute exact ray headings from shooter -> prism so color-locked targets align naturally!
    const inAngle = Math.atan2(prismY - shooter.y, prismX - shooter.x);
    for (const outSpec of outputs) {
      const a = inAngle + (outSpec.angleOffsetDeg * Math.PI) / 180;
      const dist = 0.24 + rng() * 0.14;
      let tx = prismX + Math.cos(a) * dist;
      let ty = prismY + Math.sin(a) * dist;

      // Keep inside arena bounds (reflect vertically if near roof/floor)
      if (ty < 0.14) ty = 0.14 + (0.14 - ty);
      if (ty > 0.86) ty = 0.86 - (ty - 0.86);
      tx = clamp(tx, 0.56, 0.89);

      targets.push({
        x: r3(tx),
        y: r3(ty),
        radius: 0.03,
        colorLock: outSpec.color,
        ...(chapter >= 5 && rng() < 0.22
          ? { patrolDy: 0.05, patrolSpeed: r3(1.0 + tier * 0.8) }
          : {}),
      });
    }

    // Add bonus white/mirror target or second prism in higher chapters
    if (chapter >= 3 && pattern % 2 === 1) {
      const p2x = r3(0.62 + rng() * 0.08);
      const p2y = r3(prismY < 0.5 ? 0.74 : 0.26);
      prisms.push({
        x: p2x,
        y: p2y,
        radius: 0.032,
        outputs: [
          { color: 'red', angleOffsetDeg: -32 },
          { color: 'cyan', angleOffsetDeg: 32 },
        ],
      });
      targets.push({
        x: r3(clamp(p2x + 0.17, 0.7, 0.9)),
        y: r3(clamp(p2y + (p2y < 0.5 ? -0.1 : 0.1), 0.14, 0.86)),
        radius: 0.029,
        colorLock: 'white',
      });
    } else if (chapter >= 2) {
      // Bonus uncolored target reachable via bank
      targets.push({
        x: r3(0.24 + rng() * 0.1),
        y: r3(shooter.y < 0.5 ? 0.82 : 0.18),
        radius: 0.028,
        colorLock: 'white',
      });
    }

    // Place reflective mirrors around perimeter (never blocking shooter -> prism)
    if (pattern === 1 || pattern === 3) {
      walls.push({
        x1: 0.52,
        y1: 0.08,
        x2: 0.68,
        y2: 0.14,
        kind: 'mirror',
      });
      walls.push({
        x1: 0.52,
        y1: 0.92,
        x2: 0.68,
        y2: 0.86,
        kind: 'mirror',
      });
    } else {
      walls.push({
        x1: r3(prismX - 0.14),
        y1: 0.06,
        x2: r3(prismX - 0.14),
        y2: 0.25,
        kind: 'steel',
      });
      walls.push({
        x1: r3(prismX - 0.14),
        y1: 0.75,
        x2: r3(prismX - 0.14),
        y2: 0.94,
        kind: 'steel',
      });
    }

    out.push({
      id,
      gameId: 'prism',
      name: `${PRISM_NAMES[(id - 1) % PRISM_NAMES.length]} ${id}`,
      chapterLabel: `Optic Chamber ${chapter}`,
      shooter,
      maxShots: 3,
      maxBounces: 5,
      hint: 'Shoot the white laser into the Crystal Prism to split Red (R), Gold (G), and Cyan (C) rays into matching targets!',
      walls,
      targets,
      prisms,
    });
  }

  return out;
}

function generatePortalLevels(count: number): TrickshotLevelDef[] {
  const rng = mulberry32(20261103);
  const out: TrickshotLevelDef[] = [];

  for (let id = 1; id <= count; id++) {
    const chapter = Math.ceil(id / 10);
    const tier = Math.min(1, (id - 1) / (count - 1));
    const layout = (id - 1) % 4;

    const shooter = {
      x: r3(0.09 + rng() * 0.05),
      y: r3(0.5 + (rng() - 0.5) * 0.34),
    };

    const walls: TrickshotWallDef[] = [];
    const targets: TrickshotTargetDef[] = [];
    const portals: TrickshotPortalPairDef[] = [];

    if (layout === 0) {
      // Solid fortress wall splitting arena; Portal A bridges over it!
      const wallX = r3(0.46 + rng() * 0.08);
      walls.push({ x1: wallX, y1: 0.04, x2: wallX, y2: 0.96, kind: 'steel' });

      const ay = r3(0.24 + rng() * 0.16);
      const by = r3(0.26 + rng() * 0.44);
      portals.push({
        id: 'A',
        label: 'A',
        ax: r3(wallX - 0.14),
        ay,
        aAngleDeg: 180,
        bx: r3(wallX + 0.1),
        by,
        bAngleDeg: 0,
        radius: 0.044,
        colorA: '#F97316',
        colorB: '#22D3EE',
        ...(chapter >= 4
          ? { moveBDy: 0.14, moveBSpeed: r3(1.1 + tier * 0.9) }
          : {}),
      });

      targets.push(
        { x: r3(wallX + 0.28), y: r3(by), radius: 0.03, armored: true },
        {
          x: r3(clamp(wallX + 0.38, 0.72, 0.9)),
          y: r3(clamp(by + (by < 0.5 ? 0.16 : -0.16), 0.16, 0.84)),
          radius: 0.029,
          armored: true,
        },
        {
          x: r3(wallX - 0.18),
          y: r3(ay < 0.5 ? 0.78 : 0.22),
          radius: 0.028,
        }
      );
    } else if (layout === 1) {
      // Chimney drop: Entry on left-top, Exit on ceiling dropping down behind horizontal bunker
      walls.push(
        { x1: 0.44, y1: 0.46, x2: 0.92, y2: 0.46, kind: 'steel' },
        { x1: 0.44, y1: 0.46, x2: 0.44, y2: 0.94, kind: 'steel' }
      );
      portals.push({
        id: 'A',
        label: 'A',
        ax: r3(0.28 + rng() * 0.08),
        ay: r3(0.22 + rng() * 0.12),
        aAngleDeg: 180,
        bx: r3(0.68 + rng() * 0.1),
        by: 0.56,
        bAngleDeg: 90,
        radius: 0.045,
        colorA: '#F97316',
        colorB: '#22D3EE',
        ...(chapter >= 3
          ? { moveBDx: 0.1, moveBSpeed: r3(1.0 + tier * 0.9) }
          : {}),
      });

      targets.push(
        { x: 0.68, y: 0.78, radius: 0.031, armored: true },
        { x: 0.82, y: 0.78, radius: 0.029, armored: true },
        { x: 0.66, y: 0.24, radius: 0.029 }
      );
    } else if (layout === 2) {
      // Twin portal relay (A -> B!)
      walls.push(
        { x1: 0.38, y1: 0.05, x2: 0.38, y2: 0.62, kind: 'steel' },
        { x1: 0.66, y1: 0.38, x2: 0.66, y2: 0.95, kind: 'steel' }
      );
      portals.push(
        {
          id: 'A',
          label: 'A',
          ax: 0.24,
          ay: 0.24,
          aAngleDeg: 180,
          bx: 0.52,
          by: 0.22,
          bAngleDeg: 90,
          radius: 0.042,
          colorA: '#F97316',
          colorB: '#22D3EE',
        },
        {
          id: 'B',
          label: 'B',
          ax: 0.52,
          ay: 0.8,
          aAngleDeg: -90,
          bx: 0.78,
          by: 0.72,
          bAngleDeg: -90,
          radius: 0.042,
          colorA: '#A855F7',
          colorB: '#10B981',
        }
      );

      targets.push(
        { x: 0.52, y: 0.5, radius: 0.03, armored: true },
        { x: 0.78, y: 0.36, radius: 0.03, armored: true },
        { x: 0.86, y: 0.2, radius: 0.028 }
      );
    } else {
      // Diagonal mirror & warp vault
      walls.push(
        { x1: 0.5, y1: 0.22, x2: 0.5, y2: 0.78, kind: 'mirror' },
        { x1: 0.72, y1: 0.14, x2: 0.9, y2: 0.3, kind: 'mirror' }
      );
      portals.push({
        id: 'A',
        label: 'A',
        ax: 0.32,
        ay: r3(0.74 + (rng() - 0.5) * 0.1),
        aAngleDeg: 180,
        bx: 0.64,
        by: r3(0.26 + (rng() - 0.5) * 0.08),
        bAngleDeg: 0,
        radius: 0.044,
        colorA: '#F97316',
        colorB: '#22D3EE',
        ...(chapter >= 5
          ? { moveBDy: 0.12, moveBSpeed: r3(1.2 + tier * 1.0) }
          : {}),
      });
      targets.push(
        { x: 0.82, y: 0.44, radius: 0.03, armored: true },
        { x: 0.78, y: 0.74, radius: 0.03, armored: true },
        { x: 0.32, y: 0.22, radius: 0.028 }
      );
    }

    if (chapter >= 6) {
      targets.push({
        x: r3(0.24 + rng() * 0.12),
        y: r3(0.5 + (rng() - 0.5) * 0.4),
        radius: 0.027,
        patrolDy: 0.07,
        patrolSpeed: r3(1.1 + tier * 0.9),
      });
    }

    out.push({
      id,
      gameId: 'portal',
      name: `${PORTAL_NAMES[(id - 1) % PORTAL_NAMES.length]} ${id}`,
      chapterLabel: `Warp Sector ${chapter}`,
      shooter,
      maxShots: 3,
      maxBounces: 6,
      hint: 'Fire through a Wormhole Gate to teleport & Overcharge your shot so it shatters Armored Targets!',
      walls,
      targets,
      portals,
    });
  }

  return out;
}

const BOOMERANG_NAMES = [
  'Crescent Hook',
  'Backstab Arc',
  'Kitchen Sweep',
  'Twin Curve',
  'Shield Curve',
  'Return Whip',
  'Slalom Loop',
  'Mirror Hook',
  'Orbit Arc',
  'Sling Return',
  'Apex Curve',
  'Master Loop',
];

function generateBoomerangLevels(count: number): TrickshotLevelDef[] {
  const rng = mulberry32(20261104);
  const out: TrickshotLevelDef[] = [];

  for (let id = 1; id <= count; id++) {
    const chapter = Math.ceil(id / 10);
    const tier = Math.min(1, (id - 1) / (count - 1));
    const layout = (id - 1) % 5;
    const defaultCurveDir: 1 | -1 = id % 2 === 1 ? 1 : -1;

    const shooter = {
      x: r3(0.11 + rng() * 0.04),
      y: r3(0.46 + (rng() - 0.5) * 0.24),
    };

    const walls: TrickshotWallDef[] = [];
    const targets: TrickshotTargetDef[] = [];

    if (layout === 0) {
      // Center cover pillar: curve around it and sweep back behind!
      const wx = r3(0.42 + rng() * 0.08);
      const wyTop = r3(0.26 + rng() * 0.08);
      const wyBot = r3(0.68 + rng() * 0.08);
      walls.push({ x1: wx, y1: wyTop, x2: wx, y2: wyBot, kind: 'steel' });

      targets.push(
        { x: r3(wx + 0.14), y: r3(wyTop - 0.08), radius: 0.031 },
        { x: r3(clamp(wx + 0.34, 0.72, 0.89)), y: 0.5, radius: 0.031 },
        {
          x: r3(wx + 0.13),
          y: r3(wyBot + 0.08),
          radius: 0.031,
          armored: chapter >= 2,
        }
      );
    } else if (layout === 1) {
      // Shielded Fortress Bunker: armored target tucked behind an L-bunker for Return Backstab!
      walls.push(
        { x1: 0.44, y1: 0.36, x2: 0.44, y2: 0.78, kind: 'steel' },
        { x1: 0.44, y1: 0.36, x2: 0.68, y2: 0.36, kind: 'steel' }
      );
      targets.push(
        { x: 0.54, y: 0.2, radius: 0.031 },
        { x: 0.82, y: 0.46, radius: 0.03 },
        { x: 0.57, y: 0.6, radius: 0.032, armored: true }
      );
    } else if (layout === 2) {
      // Offset twin baffles: wide teardrop sweep through both alleys!
      const x1 = r3(0.36 + rng() * 0.05);
      const x2 = r3(0.66 + rng() * 0.05);
      walls.push(
        { x1, y1: 0.06, x2: x1, y2: 0.44, kind: 'steel' },
        { x1: x2, y1: 0.56, x2: x2, y2: 0.94, kind: 'steel' }
      );
      targets.push(
        { x: r3(x1 + 0.14), y: 0.24, radius: 0.03 },
        { x: r3(x2 + 0.16), y: 0.36, radius: 0.03 },
        { x: r3(x1 + 0.16), y: 0.78, radius: 0.031, armored: chapter >= 3 },
        { x: 0.26, y: 0.76, radius: 0.029 }
      );
    } else if (layout === 3) {
      // Mirror Hook Vault: bank off angled mirror wall mid-curve!
      walls.push(
        { x1: 0.48, y1: 0.48, x2: 0.66, y2: 0.32, kind: 'mirror' },
        { x1: 0.42, y1: 0.68, x2: 0.64, y2: 0.74, kind: 'steel' }
      );
      targets.push(
        { x: 0.44, y: 0.22, radius: 0.03 },
        { x: 0.82, y: 0.3, radius: 0.03 },
        { x: 0.78, y: 0.74, radius: 0.031, armored: chapter >= 2 },
        { x: 0.32, y: 0.82, radius: 0.029 }
      );
    } else {
      // Moving Gate Slalom
      walls.push({
        x1: 0.46,
        y1: 0.34,
        x2: 0.46,
        y2: 0.66,
        kind: 'moving',
        moveDx: 0,
        moveDy: 0.14,
        moveSpeed: r3(1.0 + tier * 0.9),
        movePhase: r3(rng() * 6.28),
      });
      if (chapter >= 4) {
        walls.push({
          x1: 0.7,
          y1: 0.22,
          x2: 0.7,
          y2: 0.48,
          kind: 'steel',
        });
      }
      targets.push(
        { x: 0.62, y: 0.22, radius: 0.03 },
        { x: 0.84, y: 0.5, radius: 0.03 },
        { x: 0.62, y: 0.78, radius: 0.031, armored: chapter >= 2 }
      );
    }

    // Add patrolling target in higher chapters
    if (chapter >= 3 && id % 2 === 0) {
      targets.push({
        x: r3(0.74 + rng() * 0.12),
        y: r3(0.5 + (rng() - 0.5) * 0.3),
        radius: 0.028,
        patrolDy: 0.08,
        patrolSpeed: r3(1.1 + tier * 0.9),
      });
    }

    out.push({
      id,
      gameId: 'boomerang',
      name: `${BOOMERANG_NAMES[(id - 1) % BOOMERANG_NAMES.length]} ${id}`,
      chapterLabel: `Arc Sector ${chapter}`,
      shooter,
      maxShots: 3,
      maxBounces: 5,
      defaultCurveDir,
      hint: 'Aim further for a wider loop & flip Curve Left/Right! Golden Return hits shatter Armored (ARM) targets — catch it for +1 throw!',
      walls,
      targets,
    });
  }

  return out;
}

const PINBALL_NAMES = [
  'Bumper Ignition',
  'Neon Triangle',
  'Slingshot Alley',
  'Hyper Ricochet',
  'Turbo Diamond',
  'Overdrive Table',
  'Flipper Frenzy',
  'Pinball Surge',
  'Supersonic Bank',
  'Arcade Chaos',
  'Multiplier Vault',
  'Mach-4 Comet',
];

const SONAR_NAMES = [
  'First Echo',
  'Blind Corridor',
  'Abyssal Bank',
  'Stealth Chamber',
  'Midnight Ping',
  'Radar Ghost',
  'Echo Labyrinth',
  'Silent Mirror',
  'Dark Vault',
  'Phantom Bounce',
  'Deep Pulse',
  'Blackout Ace',
];

function generatePinballLevels(count: number): TrickshotLevelDef[] {
  const rng = mulberry32(20261105);
  const out: TrickshotLevelDef[] = [];

  for (let id = 1; id <= count; id++) {
    const chapter = Math.ceil(id / 10);
    const tier = Math.min(1, (id - 1) / (count - 1));
    const layout = (id - 1) % 4;

    const shooter = {
      x: r3(0.09 + rng() * 0.04),
      y: r3(0.48 + (rng() - 0.5) * 0.28),
    };

    const walls: TrickshotWallDef[] = [];
    const bumpers: TrickshotBumperDef[] = [];
    const targets: TrickshotTargetDef[] = [];

    if (layout === 0) {
      // Classic Pinball Triangle Cluster!
      bumpers.push(
        { x: r3(0.38 + rng() * 0.06), y: 0.32, radius: 0.046, boostMult: 1.18, color: '#F43F5E' },
        { x: r3(0.38 + rng() * 0.06), y: 0.68, radius: 0.046, boostMult: 1.18, color: '#38BDF8' },
        { x: r3(0.56 + rng() * 0.06), y: 0.5, radius: 0.05, boostMult: 1.22, color: '#FACC15' }
      );
      walls.push(
        { x1: 0.72, y1: 0.14, x2: 0.88, y2: 0.28, kind: 'mirror' },
        { x1: 0.72, y1: 0.86, x2: 0.88, y2: 0.72, kind: 'mirror' }
      );
      targets.push(
        { x: 0.54, y: 0.18, radius: 0.03 },
        { x: 0.54, y: 0.82, radius: 0.03 },
        { x: 0.82, y: 0.5, radius: 0.033, requiredPower: chapter >= 4 ? 3 : 2 }
      );
    } else if (layout === 1) {
      // Slingshot Pinball Alley
      bumpers.push(
        { x: 0.34, y: 0.5, radius: 0.048, boostMult: 1.2, color: '#A855F7' },
        { x: 0.56, y: 0.26, radius: 0.044, boostMult: 1.18, color: '#F43F5E' },
        { x: 0.56, y: 0.74, radius: 0.044, boostMult: 1.18, color: '#38BDF8' },
        { x: 0.74, y: 0.5, radius: 0.045, boostMult: 1.22, color: '#FACC15' }
      );
      walls.push(
        { x1: 0.45, y1: 0.42, x2: 0.45, y2: 0.58, kind: 'steel' }
      );
      targets.push(
        { x: 0.46, y: 0.18, radius: 0.029 },
        { x: 0.86, y: 0.26, radius: 0.031, requiredPower: 2 },
        { x: 0.86, y: 0.74, radius: 0.031, requiredPower: chapter >= 3 ? 3 : 2 }
      );
    } else if (layout === 2) {
      // Diamond Bumper Vault + Moving Rail
      bumpers.push(
        { x: 0.42, y: 0.24, radius: 0.045, boostMult: 1.18, color: '#38BDF8' },
        { x: 0.42, y: 0.76, radius: 0.045, boostMult: 1.18, color: '#F43F5E' },
        { x: 0.64, y: 0.36, radius: 0.045, boostMult: 1.2, color: '#FACC15' },
        { x: 0.64, y: 0.64, radius: 0.045, boostMult: 1.2, color: '#34D399' }
      );
      if (chapter >= 3) {
        walls.push({
          x1: 0.52,
          y1: 0.38,
          x2: 0.52,
          y2: 0.62,
          kind: 'moving',
          moveDx: 0,
          moveDy: 0.14,
          moveSpeed: r3(1.1 + tier * 0.9),
          movePhase: r3(rng() * 6.28),
        });
      }
      targets.push(
        { x: 0.84, y: 0.22, radius: 0.03, requiredPower: 2 },
        { x: 0.84, y: 0.5, radius: 0.032, requiredPower: chapter >= 5 ? 3 : 2 },
        { x: 0.84, y: 0.78, radius: 0.03 }
      );
    } else {
      // Upper/Lower Bumper Slalom
      bumpers.push(
        { x: 0.32, y: 0.28, radius: 0.048, boostMult: 1.2, color: '#FACC15' },
        { x: 0.52, y: 0.68, radius: 0.048, boostMult: 1.2, color: '#F43F5E' },
        { x: 0.72, y: 0.32, radius: 0.048, boostMult: 1.2, color: '#38BDF8' }
      );
      walls.push(
        { x1: 0.42, y1: 0.05, x2: 0.42, y2: 0.34, kind: 'steel' },
        { x1: 0.62, y1: 0.66, x2: 0.62, y2: 0.95, kind: 'steel' }
      );
      targets.push(
        { x: 0.32, y: 0.76, radius: 0.029 },
        { x: 0.54, y: 0.22, radius: 0.03, requiredPower: 2 },
        { x: 0.86, y: 0.68, radius: 0.032, requiredPower: chapter >= 4 ? 3 : 2 }
      );
    }

    if (chapter >= 4 && id % 2 === 0) {
      targets.push({
        x: r3(0.76 + rng() * 0.12),
        y: r3(0.42 + (rng() - 0.5) * 0.24),
        radius: 0.028,
        patrolDy: 0.07,
        patrolSpeed: r3(1.1 + tier * 0.8),
      });
    }

    out.push({
      id,
      gameId: 'pinball',
      name: `${PINBALL_NAMES[(id - 1) % PINBALL_NAMES.length]} ${id}`,
      chapterLabel: `Arcade Table ${chapter}`,
      shooter,
      maxShots: 3,
      maxBounces: 9,
      hint: 'Slam Pinball Bumpers to escalate speed & Power (×2 / ×3)! High-Power shots shatter armored P2/P3 targets in a supersonic chain!',
      walls,
      bumpers,
      targets,
    });
  }

  return out;
}

function generateSonarLevels(count: number): TrickshotLevelDef[] {
  const rng = mulberry32(20261106);
  const out: TrickshotLevelDef[] = [];

  for (let id = 1; id <= count; id++) {
    const chapter = Math.ceil(id / 10);
    const tier = Math.min(1, (id - 1) / (count - 1));
    const layout = (id - 1) % 4;

    const shooter = {
      x: r3(0.09 + rng() * 0.05),
      y: r3(0.48 + (rng() - 0.5) * 0.32),
    };

    const walls: TrickshotWallDef[] = [];
    const targets: TrickshotTargetDef[] = [];

    if (layout === 0) {
      // Acoustic Zig-Zag Vault
      const x1 = r3(0.36 + rng() * 0.06);
      const x2 = r3(0.64 + rng() * 0.06);
      walls.push(
        { x1, y1: 0.05, x2: x1, y2: 0.56, kind: 'steel' },
        { x1: x2, y1: 0.44, x2: x2, y2: 0.95, kind: 'steel' }
      );
      targets.push(
        { x: r3(x1 + 0.14), y: 0.24, radius: 0.031 },
        { x: r3(x1 + 0.14), y: 0.78, radius: 0.031 },
        { x: 0.85, y: 0.72, radius: 0.031 }
      );
    } else if (layout === 1) {
      // Hidden Mirror Bank Chamber
      walls.push(
        { x1: 0.46, y1: 0.34, x2: 0.46, y2: 0.94, kind: 'steel' },
        { x1: 0.62, y1: 0.08, x2: 0.84, y2: 0.24, kind: 'mirror' }
      );
      targets.push(
        { x: 0.62, y: 0.66, radius: 0.031 },
        { x: 0.8, y: 0.76, radius: 0.03 },
        { x: 0.32, y: 0.22, radius: 0.029 }
      );
    } else if (layout === 2) {
      // Central Stealth Bunker
      walls.push(
        { x1: 0.38, y1: 0.32, x2: 0.68, y2: 0.32, kind: 'steel' },
        { x1: 0.38, y1: 0.68, x2: 0.68, y2: 0.68, kind: 'steel' }
      );
      targets.push(
        { x: 0.54, y: 0.18, radius: 0.03 },
        { x: 0.54, y: 0.5, radius: 0.03 },
        { x: 0.82, y: 0.5, radius: 0.03 },
        { x: 0.54, y: 0.84, radius: 0.03 }
      );
    } else {
      // Angled Sonar Deflectors + Moving Patrol
      walls.push(
        { x1: 0.34, y1: 0.22, x2: 0.48, y2: 0.52, kind: 'mirror' },
        { x1: 0.58, y1: 0.8, x2: 0.72, y2: 0.48, kind: 'mirror' }
      );
      if (chapter >= 4) {
        walls.push({
          x1: 0.5,
          y1: 0.12,
          x2: 0.5,
          y2: 0.36,
          kind: 'moving',
          moveDx: 0,
          moveDy: 0.1,
          moveSpeed: r3(1.0 + tier * 0.8),
          movePhase: r3(rng() * 6.28),
        });
      }
      targets.push(
        { x: 0.54, y: 0.24, radius: 0.03 },
        { x: 0.84, y: 0.3, radius: 0.03 },
        { x: 0.8, y: 0.78, radius: 0.03 }
      );
    }

    if (chapter >= 3) {
      targets[targets.length - 1] = {
        ...targets[targets.length - 1],
        patrolDy: 0.06,
        patrolSpeed: r3(1.0 + tier * 0.8),
      };
    }

    out.push({
      id,
      gameId: 'sonar',
      name: `${SONAR_NAMES[(id - 1) % SONAR_NAMES.length]} ${id}`,
      chapterLabel: `Stealth Zone ${chapter}`,
      shooter,
      maxShots: 3,
      maxBounces: 6,
      sonarPings: chapter >= 7 ? 2 : 3,
      hint: 'Tap Ping (Space / Right-Click) to sweep the dark arena with Sonar! Wall bounces also emit mid-flight echo rings!',
      walls,
      targets,
    });
  }

  return out;
}

const BLADE_BOOMERANG_NAMES = [
  'First Slice',
  'Timber Split',
  'Twin Razor Arc',
  'Sawmill Vault',
  'Splinter Sweep',
  'Cross-Blade Alley',
  'Crimson Curve',
  'Plank Breaker',
  'Mirror Edge',
  'Double Cleave',
  'Shredder Loop',
  'Apex Sawblade',
];

function generateBladeBoomerangLevels(count: number): TrickshotLevelDef[] {
  const rng = mulberry32(20261107);
  const out: TrickshotLevelDef[] = [];

  for (let id = 1; id <= count; id++) {
    const chapter = Math.ceil(id / 10);
    const tier = Math.min(1, (id - 1) / (count - 1));
    const layout = (id - 1) % 4;
    const defaultCurveDir: 1 | -1 = id % 2 === 1 ? 1 : -1;

    const shooter = {
      x: r3(0.1 + rng() * 0.04),
      y: r3(0.48 + (rng() - 0.5) * 0.24),
    };

    const walls: TrickshotWallDef[] = [];
    const targets: TrickshotTargetDef[] = [];

    if (layout === 0) {
      // Twin-pocket Timber Split: wood barricade down the middle + armored target behind cover!
      const wx = r3(0.44 + rng() * 0.06);
      walls.push(
        { x1: wx, y1: 0.14, x2: wx, y2: 0.44, kind: 'wood' },
        { x1: wx, y1: 0.56, x2: wx, y2: 0.86, kind: 'wood' },
        { x1: r3(wx + 0.22), y1: 0.36, x2: r3(wx + 0.22), y2: 0.64, kind: 'steel' }
      );
      targets.push(
        { x: r3(wx + 0.12), y: 0.26, radius: 0.031 },
        { x: r3(wx + 0.12), y: 0.74, radius: 0.031 },
        { x: 0.85, y: 0.5, radius: 0.032, armored: true }
      );
    } else if (layout === 1) {
      // Sawmill Fortress: wood doors protecting top & bottom vaults, steel core divider!
      walls.push(
        { x1: 0.38, y1: 0.26, x2: 0.38, y2: 0.74, kind: 'wood' },
        { x1: 0.58, y1: 0.08, x2: 0.58, y2: 0.4, kind: 'steel' },
        { x1: 0.58, y1: 0.6, x2: 0.58, y2: 0.92, kind: 'wood' }
      );
      targets.push(
        { x: 0.48, y: 0.24, radius: 0.03 },
        { x: 0.48, y: 0.76, radius: 0.03 },
        { x: 0.78, y: 0.26, radius: 0.031, armored: chapter >= 2 },
        { x: 0.78, y: 0.74, radius: 0.031, armored: chapter >= 3 }
      );
    } else if (layout === 2) {
      // Angled Mirror Sharpeners + Wood Cage
      walls.push(
        { x1: 0.46, y1: 0.12, x2: 0.64, y2: 0.24, kind: 'mirror' },
        { x1: 0.46, y1: 0.88, x2: 0.64, y2: 0.76, kind: 'mirror' },
        { x1: 0.66, y1: 0.34, x2: 0.66, y2: 0.66, kind: 'wood' }
      );
      targets.push(
        { x: 0.52, y: 0.42, radius: 0.03 },
        { x: 0.52, y: 0.58, radius: 0.03 },
        { x: 0.82, y: 0.34, radius: 0.031, armored: true },
        { x: 0.82, y: 0.66, radius: 0.031 }
      );
    } else {
      // Moving Steel Gate + Double Wood Barricade Slalom
      walls.push(
        { x1: 0.36, y1: 0.12, x2: 0.36, y2: 0.54, kind: 'wood' },
        {
          x1: 0.56,
          y1: 0.36,
          x2: 0.56,
          y2: 0.64,
          kind: 'moving',
          moveDx: 0,
          moveDy: 0.14,
          moveSpeed: r3(1.1 + tier * 0.9),
          movePhase: r3(rng() * 6.28),
        },
        { x1: 0.74, y1: 0.46, x2: 0.74, y2: 0.88, kind: 'wood' }
      );
      targets.push(
        { x: 0.48, y: 0.22, radius: 0.03 },
        { x: 0.84, y: 0.28, radius: 0.031, armored: true },
        { x: 0.84, y: 0.74, radius: 0.031 },
        { x: 0.38, y: 0.78, radius: 0.029 }
      );
    }

    if (chapter >= 4 && id % 2 === 0) {
      targets.push({
        x: r3(0.76 + rng() * 0.1),
        y: r3(0.48 + (rng() - 0.5) * 0.24),
        radius: 0.028,
        patrolDy: 0.08,
        patrolSpeed: r3(1.1 + tier * 0.8),
      });
    }

    out.push({
      id,
      gameId: 'bladeboomerang',
      name: `${BLADE_BOOMERANG_NAMES[(id - 1) % BLADE_BOOMERANG_NAMES.length]} ${id}`,
      chapterLabel: `Sawmill Sector ${chapter}`,
      shooter,
      maxShots: 3,
      maxBounces: 5,
      defaultCurveDir,
      hint: 'Shred straight through Wooden Barricades & tap mid-flight (or Space / Split) to fan into Twin Razor Blades!',
      walls,
      targets,
    });
  }

  return out;
}

const outDir = path.resolve(process.cwd(), 'src/trickshot');
fs.mkdirSync(outDir, { recursive: true });

const whistle = generateWhistleLevels(120);
const prism = generatePrismLevels(120);
const portal = generatePortalLevels(120);
const boomerang = generateBoomerangLevels(120);
const bladeboomerang = generateBladeBoomerangLevels(120);
const pinball = generatePinballLevels(120);
const sonar = generateSonarLevels(120);

fs.writeFileSync(
  path.join(outDir, 'seededWhistleLevels.json'),
  JSON.stringify(whistle, null, 2)
);
fs.writeFileSync(
  path.join(outDir, 'seededPrismLevels.json'),
  JSON.stringify(prism, null, 2)
);
fs.writeFileSync(
  path.join(outDir, 'seededPortalLevels.json'),
  JSON.stringify(portal, null, 2)
);
fs.writeFileSync(
  path.join(outDir, 'seededBoomerangLevels.json'),
  JSON.stringify(boomerang, null, 2)
);
fs.writeFileSync(
  path.join(outDir, 'seededBladeBoomerangLevels.json'),
  JSON.stringify(bladeboomerang, null, 2)
);
fs.writeFileSync(
  path.join(outDir, 'seededPinballLevels.json'),
  JSON.stringify(pinball, null, 2)
);
fs.writeFileSync(
  path.join(outDir, 'seededSonarLevels.json'),
  JSON.stringify(sonar, null, 2)
);

console.log(
  `Seeded Trick-Shot Pack: Whistle=${whistle.length}, Prism=${prism.length}, Portal=${portal.length}, Boomerang=${boomerang.length}, BladeBoomerang=${bladeboomerang.length}, Pinball=${pinball.length}, Sonar=${sonar.length} (840 stages total)`
);


