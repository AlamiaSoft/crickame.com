import type {
  StudioHeroState,
  StudioSceneIR,
  StudioSceneNode,
  StudioScenePalette,
  StudioSimulationSnapshot,
  StudioGridThemeVariant,
} from './types';

export const HERO_STATE_FRAME_MAP: Record<StudioHeroState, readonly number[]> = {
  idle: [0, 1],
  run: [0, 1],
  jump: [2],
  fall: [3],
  wall_slide: [4, 5],
  dash: [4],
  claw_hang: [4, 5],
  tumble: [6],
  hurt: [6],
  celebrate: [7],
};

export interface StudioPaletteFieldMeta {
  key: keyof StudioScenePalette;
  label: string;
  role: string;
}

export interface StudioPalettePreset {
  id: string;
  name: string;
  palette: StudioScenePalette;
}

export const STUDIO_PALETTE_FIELDS: readonly StudioPaletteFieldMeta[] = [
  { key: 'bgTop', label: 'Sky Top', role: 'Upper backdrop gradient' },
  { key: 'bgBottom', label: 'Sky Bottom', role: 'Lower backdrop horizon' },
  { key: 'surface', label: 'Stage Surface', role: 'Bars, tiles & platforms' },
  { key: 'primary', label: 'Primary Glow', role: 'Active beams, nodes & trail' },
  { key: 'accent', label: 'Accent Pop', role: 'Gems, targets & perfect zones' },
  { key: 'danger', label: 'Hazard', role: 'Spikes, novas & alerts' },
  { key: 'text', label: 'HUD Ink', role: 'Scores & labels' },
] as const;

export const STUDIO_PALETTE_PRESETS: readonly StudioPalettePreset[] = [
  {
    id: 'cosmic-sapphire',
    name: 'Cosmic Sapphire',
    palette: {
      bgTop: '#081022',
      bgBottom: '#091124',
      surface: '#1E293B',
      primary: '#2BE4FF',
      accent: '#FACC15',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
  },
  {
    id: 'emerald-sky',
    name: 'Emerald Sky',
    palette: {
      bgTop: '#0B1B2B',
      bgBottom: '#060D17',
      surface: '#132A40',
      primary: '#34D399',
      accent: '#FBBF24',
      danger: '#F43F5E',
      text: '#FFFFFF',
    },
  },
  {
    id: 'starlight-magenta',
    name: 'Starlight Magenta',
    palette: {
      bgTop: '#120826',
      bgBottom: '#070B19',
      surface: '#161133',
      primary: '#E879F9',
      accent: '#FACC15',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
  },
  {
    id: 'amber-circuit',
    name: 'Amber Circuit',
    palette: {
      bgTop: '#0B1328',
      bgBottom: '#060A15',
      surface: '#101A36',
      primary: '#FFB81C',
      accent: '#FDE047',
      danger: '#F43F5E',
      text: '#FFFFFF',
    },
  },
  {
    id: 'frost-prism',
    name: 'Frost Prism',
    palette: {
      bgTop: '#071D2E',
      bgBottom: '#050C1A',
      surface: '#0D263D',
      primary: '#67E8F9',
      accent: '#4ADE80',
      danger: '#F472B6',
      text: '#FFFFFF',
    },
  },
  {
    id: 'solar-inferno',
    name: 'Solar Inferno',
    palette: {
      bgTop: '#240B1A',
      bgBottom: '#11060D',
      surface: '#3B142B',
      primary: '#FB923C',
      accent: '#FDE047',
      danger: '#EF4444',
      text: '#FFFFFF',
    },
  },
] as const;

export function getDefaultPaletteForDriver(driverId: string): StudioScenePalette {
  switch (driverId) {
    case 'side_scroll':
      return {
        bgTop: '#081022',
        bgBottom: '#091124',
        surface: '#1E3A8A',
        primary: '#38BDF8',
        accent: '#FACC15',
        danger: '#FB7185',
        text: '#FFFFFF',
      };
    case 'grid_puzzle':
      return getGridThemeBasePalette('circuit_amber');
    case 'orbital_slingshot':
      return {
        bgTop: '#070E24',
        bgBottom: '#050814',
        surface: '#122042',
        primary: '#2BE4FF',
        accent: '#FACC15',
        danger: '#FB7185',
        text: '#FFFFFF',
      };
    case 'vertical_climb':
    default:
      return {
        bgTop: '#081022',
        bgBottom: '#091124',
        surface: '#1E293B',
        primary: '#2BE4FF',
        accent: '#FACC15',
        danger: '#FB7185',
        text: '#FFFFFF',
      };
  }
}

export function resolveScenePalette(
  base: StudioScenePalette,
  customPalette?: Partial<StudioScenePalette>
): StudioScenePalette {
  if (!customPalette) return base;
  return {
    bgTop: customPalette.bgTop ?? base.bgTop,
    bgBottom: customPalette.bgBottom ?? base.bgBottom,
    surface: customPalette.surface ?? base.surface,
    primary: customPalette.primary ?? base.primary,
    accent: customPalette.accent ?? base.accent,
    danger: customPalette.danger ?? base.danger,
    text: customPalette.text ?? base.text,
  };
}

export function getGridThemeBasePalette(variant: StudioGridThemeVariant): StudioScenePalette {
  switch (variant) {
    case 'star_trail':
      return {
        bgTop: '#120826',
        bgBottom: '#070B19',
        surface: '#161133',
        primary: '#E879F9',
        accent: '#FACC15',
        danger: '#FB7185',
        text: '#FFFFFF',
      };
    case 'frost_prism':
      return {
        bgTop: '#071D2E',
        bgBottom: '#050C1A',
        surface: '#0D263D',
        primary: '#67E8F9',
        accent: '#4ADE80',
        danger: '#F472B6',
        text: '#FFFFFF',
      };
    case 'bot_meadow':
      return {
        bgTop: '#082026',
        bgBottom: '#071019',
        surface: '#0E2D33',
        primary: '#34D399',
        accent: '#FBBF24',
        danger: '#FB7185',
        text: '#FFFFFF',
      };
    case 'circuit_amber':
    default:
      return {
        bgTop: '#0B1328',
        bgBottom: '#060A15',
        surface: '#101A36',
        primary: '#FFB81C',
        accent: '#FDE047',
        danger: '#F43F5E',
        text: '#FFFFFF',
      };
  }
}

export function getGridBoardGeometry(
  viewportWidth: number,
  viewportHeight: number,
  rows: number,
  cols: number
): {
  boardX: number;
  boardY: number;
  boardW: number;
  boardH: number;
  cellSize: number;
  pad: number;
} {
  const pad = 18;
  const maxBoardW = Math.max(180, viewportWidth - pad * 2);
  const maxBoardH = Math.max(180, viewportHeight - 104);
  const cellSize = Math.floor(Math.min(maxBoardW / Math.max(1, cols), maxBoardH / Math.max(1, rows)));
  const boardW = cellSize * cols;
  const boardH = cellSize * rows;
  const boardX = Math.round((viewportWidth - boardW) / 2);
  const boardY = Math.round((viewportHeight - boardH) / 2 + 6);
  return { boardX, boardY, boardW, boardH, cellSize, pad };
}

function pickHeroFrame(state: StudioHeroState, elapsedSec: number, fps = 7): number {
  const frames = HERO_STATE_FRAME_MAP[state] ?? [0];
  return frames[Math.floor(elapsedSec * fps) % frames.length] ?? 0;
}

export function buildVerticalClimbSceneIR(
  snapshot: StudioSimulationSnapshot,
  customPalette?: Partial<StudioScenePalette>
): StudioSceneIR {
  const palette = resolveScenePalette(
    {
      bgTop: snapshot.feverActive ? '#170E36' : '#081022',
      bgBottom: '#091124',
      surface: '#1E293B',
      primary: snapshot.feverActive ? '#E879F9' : '#2BE4FF',
      accent: '#FACC15',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
    customPalette
  );

  const nodes: StudioSceneNode[] = [];
  const summitY = snapshot.viewportHeight - 110 - snapshot.summitTargetBars * 24 - 36;

  nodes.push({
    kind: 'ring',
    id: 'summit-beacon',
    x: snapshot.viewportWidth / 2,
    y: summitY,
    radius: 70,
    color: palette.accent,
    lineWidth: 4,
    glow: 0.9,
    tilt3D: Math.PI * 0.42,
    rotationZ: snapshot.elapsedSec * 1.4,
    z: 0,
  });

  nodes.push({
    kind: 'text',
    id: 'summit-label',
    x: snapshot.viewportWidth / 2,
    y: summitY + 4,
    text: '★ SUMMIT GOAL ★',
    color: palette.accent,
    fontSize: 11,
    align: 'center',
    z: 0.2,
  });

  for (const bar of snapshot.bars) {
    const color =
      bar.floorIndex === 0
        ? '#334155'
        : bar.landed
          ? '#38BDF8'
          : palette.primary;
    const colorBottom =
      bar.floorIndex === 0
        ? palette.surface
        : bar.landed
          ? '#1D4ED8'
          : snapshot.feverActive
            ? '#A21CAF'
            : '#1E3A8A';

    nodes.push({
      kind: 'box',
      id: `bar-${bar.id}`,
      x: bar.x,
      y: bar.y,
      width: bar.width,
      height: bar.height,
      color,
      colorBottom,
      radius: Math.min(9, bar.height / 2),
      glow: !bar.landed && bar.floorIndex > 0 ? 0.75 : 0.2,
      highlightTop: true,
      z: 0,
      depth3D: 1.5,
    });

    if (bar.floorIndex > 0 && bar.perfectZoneWidth > 0) {
      nodes.push({
        kind: 'box',
        id: `bar-perf-${bar.id}`,
        x: bar.x + (bar.width - bar.perfectZoneWidth) / 2,
        y: bar.y + 1,
        width: bar.perfectZoneWidth,
        height: 4.5,
        color: palette.accent,
        radius: 2,
        glow: bar.landed ? 0.2 : 0.85,
        z: 0,
        elevation3D: bar.height * 0.42,
        depth3D: 1.56,
      });
    }
  }

  const hero = snapshot.hero;
  if (snapshot.shieldCount > 0) {
    nodes.push({
      kind: 'ring',
      id: 'hero-shield',
      x: hero.x,
      y: hero.y,
      radius: hero.width * 0.65,
      color: '#2BE4FF',
      lineWidth: 2.5,
      glow: 0.7,
      z: 0.95,
    });
  }

  nodes.push({
    kind: 'sprite',
    id: 'hero',
    sheetRole: 'hero',
    x: hero.x,
    y: hero.y,
    width: hero.width * 1.32,
    height: hero.height * 1.32,
    frame: pickHeroFrame(hero.state, snapshot.elapsedSec, 7),
    facing: hero.facing,
    rotationDeg: hero.state === 'tumble' ? hero.tumbleAngleDeg : 0,
    fallbackColor: hero.state === 'tumble' ? palette.danger : '#FB923C',
    z: 0.95,
  });

  return {
    camera: {
      x: 0,
      y: snapshot.cameraY,
      viewportWidth: snapshot.viewportWidth,
      viewportHeight: snapshot.viewportHeight,
      showTowerRails: true,
    },
    palette,
    nodes,
    hudSubtitle: `Stage ${snapshot.stage} • Floor ${snapshot.barsCleared}/${snapshot.summitTargetBars}`,
  };
}

export function buildSideScrollerSceneIR(
  snapshot: StudioSimulationSnapshot,
  customPalette?: Partial<StudioScenePalette>
): StudioSceneIR {
  const palette = resolveScenePalette(
    {
      bgTop: snapshot.feverActive ? '#170E36' : '#081022',
      bgBottom: '#091124',
      surface: '#1E3A8A',
      primary: '#38BDF8',
      accent: '#FACC15',
      danger: '#FB7185',
      text: '#FFFFFF',
    },
    customPalette
  );

  const nodes: StudioSceneNode[] = [];

  for (const plat of snapshot.platforms ?? []) {
    if (plat.collapsed) continue;
    const color =
      plat.kind === 'ground'
        ? palette.surface
        : plat.kind === 'bouncy'
          ? palette.accent
          : plat.kind === 'moving'
            ? '#A855F7'
            : palette.primary;
    const colorBottom =
      plat.kind === 'ground'
        ? '#0F172A'
        : plat.kind === 'bouncy'
          ? '#EA580C'
          : plat.kind === 'moving'
            ? '#7E22CE'
            : '#0284C7';

    nodes.push({
      kind: 'box',
      id: `plat-${plat.id}`,
      x: plat.x,
      y: plat.y,
      width: plat.width,
      height: plat.height,
      color,
      colorBottom,
      radius: plat.kind === 'ground' ? 6 : 8,
      glow: plat.kind === 'ground' ? 0.2 : 0.6,
      highlightTop: true,
      z: 0,
      depth3D: 1.8,
    });
  }

  for (const haz of snapshot.hazards ?? []) {
    nodes.push({
      kind: 'polygon',
      id: `haz-${haz.id}`,
      x: haz.x,
      y: haz.y,
      points: [
        { x: haz.x, y: haz.y + haz.height },
        { x: haz.x + haz.width / 2, y: haz.y },
        { x: haz.x + haz.width, y: haz.y + haz.height },
      ],
      color: palette.danger,
      glow: 0.45,
      shape3D: 'cone',
      z: 0.2,
    });
  }

  const cp = snapshot.checkpoint;
  if (cp) {
    nodes.push({
      kind: 'box',
      id: 'checkpoint-post',
      x: cp.x + 8,
      y: cp.y,
      width: 6,
      height: cp.height,
      color: '#CBD5E1',
      z: 0.15,
      depth3D: 0.6,
    });
    nodes.push({
      kind: 'box',
      id: 'checkpoint-flag',
      x: cp.x + 14,
      y: cp.y + 4,
      width: 18,
      height: 14,
      color: cp.activated ? '#4ADE80' : palette.accent,
      glow: cp.activated ? 0.9 : 0.3,
      z: 0.2,
      depth3D: 0.4,
    });
  }

  const goal = snapshot.goal;
  if (goal) {
    nodes.push({
      kind: 'ring',
      id: 'goal-portal',
      x: goal.x + goal.width / 2,
      y: goal.y + goal.height / 2,
      radius: 26,
      color: snapshot.hasKey ? '#22D3EE' : palette.danger,
      lineWidth: 5,
      glow: 0.9,
      rotationZ: snapshot.elapsedSec * 1.8,
      z: 0.2,
    });
  }

  for (const item of snapshot.collectibles ?? []) {
    if (item.collected) continue;
    const bobY = item.y + Math.sin(snapshot.elapsedSec * 5 + item.id) * 4;
    nodes.push({
      kind: 'circle',
      id: `item-${item.id}`,
      x: item.x,
      y: bobY,
      radius: item.kind === 'key' ? item.radius * 1.25 : item.radius,
      color: item.kind === 'key' ? '#FDE047' : palette.accent,
      glow: 0.75,
      label: item.kind === 'key' ? 'KEY' : undefined,
      labelColor: '#070B16',
      shape3D: 'octahedron',
      spin3D: snapshot.elapsedSec * 3 + item.id,
      z: 0.45,
    });
  }

  for (const en of snapshot.enemies ?? []) {
    if (!en.alive) continue;
    nodes.push({
      kind: 'sprite',
      id: `enemy-${en.id}`,
      sheetRole: 'enemy',
      x: en.x + en.width / 2,
      y: en.y + en.height / 2,
      width: en.width * 1.28,
      height: en.height * 1.28,
      frame: Math.floor(snapshot.elapsedSec * 8 + en.id) % 4,
      facing: en.vx >= 0 ? 1 : -1,
      fallbackColor: palette.danger,
      z: 0.4,
    });
  }

  const hero = snapshot.hero;
  const invulnFlicker =
    (snapshot.invulnMs ?? 0) > 0 && Math.floor((snapshot.invulnMs ?? 0) / 80) % 2 === 0;
  if (snapshot.shieldCount > 0) {
    nodes.push({
      kind: 'ring',
      id: 'hero-shield',
      x: hero.x,
      y: hero.y,
      radius: hero.width * 0.65,
      color: '#2BE4FF',
      lineWidth: 2.5,
      glow: 0.7,
      z: 0.95,
    });
  }

  nodes.push({
    kind: 'sprite',
    id: 'hero',
    sheetRole: 'hero',
    x: hero.x,
    y: hero.y,
    width: hero.width * 1.35,
    height: hero.height * 1.35,
    frame: pickHeroFrame(hero.state, snapshot.elapsedSec, 9),
    facing: hero.facing,
    opacity: invulnFlicker ? 0.35 : 1,
    fallbackColor: '#FB923C',
    z: 0.95,
  });

  return {
    camera: {
      x: snapshot.cameraX ?? 0,
      y: 0,
      viewportWidth: snapshot.viewportWidth,
      viewportHeight: snapshot.viewportHeight,
      showTowerRails: false,
    },
    palette,
    nodes,
    hudSubtitle: `Stage ${snapshot.stage} • Lives ${snapshot.lives ?? 3} • Gems ${snapshot.collectiblesCollected ?? 0}/${snapshot.collectiblesTotal ?? 0}`,
  };
}

export function buildGridPuzzleSceneIR(
  snapshot: StudioSimulationSnapshot,
  customPalette?: Partial<StudioScenePalette>
): StudioSceneIR | undefined {
  const gp = snapshot.gridPuzzle;
  if (!gp) return undefined;

  const base = getGridThemeBasePalette(gp.themeVariant);
  const palette = resolveScenePalette(
    {
      ...base,
      bgTop: snapshot.feverActive ? '#1C0E3D' : base.bgTop,
    },
    customPalette
  );

  const { boardX, boardY, boardW, boardH, cellSize } = getGridBoardGeometry(
    snapshot.viewportWidth,
    snapshot.viewportHeight,
    gp.rows,
    gp.cols
  );

  const nodes: StudioSceneNode[] = [];
  const visitedSet = new Set(gp.path);
  const stuckSet = new Set(gp.stuckCells);
  const headCell = gp.path[gp.path.length - 1] ?? 0;

  nodes.push({
    kind: 'box',
    id: 'board-frame',
    x: boardX - 10,
    y: boardY - 10,
    width: boardW + 20,
    height: boardH + 20,
    color: palette.surface,
    radius: 18,
    glow: 0.5,
    z: -0.25,
    depth3D: 0.25,
  });

  const inset = 3;
  for (let r = 0; r < gp.rows; r++) {
    for (let c = 0; c < gp.cols; c++) {
      const cell = r * gp.cols + c;
      const visited = visitedSet.has(cell);
      const isStuck = stuckSet.has(cell);
      nodes.push({
        kind: 'box',
        id: `cell-${cell}`,
        x: boardX + c * cellSize + inset,
        y: boardY + r * cellSize + inset,
        width: cellSize - inset * 2,
        height: cellSize - inset * 2,
        color: isStuck
          ? '#4C1D2D'
          : visited
            ? gp.themeVariant === 'star_trail'
              ? '#2E1F63'
              : '#1F345C'
            : gp.themeVariant === 'star_trail'
              ? '#1F1A45'
              : '#172347',
        radius: Math.min(10, (cellSize - inset * 2) * 0.22),
        glow: visited ? 0.55 : 0.15,
        highlightTop: true,
        z: visited ? 0.06 : 0,
        depth3D: visited ? 0.36 : 0.24,
      });
    }
  }

  if (gp.path.length >= 2) {
    const pts = gp.path.map((cell) => ({
      x: boardX + ((cell % gp.cols) + 0.5) * cellSize,
      y: boardY + (Math.floor(cell / gp.cols) + 0.5) * cellSize,
    }));
    nodes.push({
      kind: 'polyline',
      id: 'trace-path',
      points: pts,
      color: snapshot.feverActive ? '#E879F9' : palette.primary,
      innerColor: '#FFFFFF',
      width: Math.max(6, Math.round(cellSize * 0.24)),
      glow: 0.75,
      z: 0.3,
    });
  }

  gp.walls.forEach(([a, b], idx) => {
    const ar = Math.floor(a / gp.cols);
    const ac = a % gp.cols;
    const br = Math.floor(b / gp.cols);
    const bc = b % gp.cols;
    const horizontalSep = ar === br;
    nodes.push({
      kind: 'box',
      id: `wall-${idx}`,
      x: horizontalSep ? boardX + Math.max(ac, bc) * cellSize - 3 : boardX + ac * cellSize + 5,
      y: horizontalSep ? boardY + ar * cellSize + 5 : boardY + Math.max(ar, br) * cellSize - 3,
      width: horizontalSep ? 6 : cellSize - 10,
      height: horizontalSep ? cellSize - 10 : 6,
      color: palette.danger,
      radius: 3,
      glow: 0.8,
      z: 0.36,
      depth3D: 0.45,
    });
  });

  for (let i = 0; i < gp.numbers.length; i++) {
    const num = gp.numbers[i] ?? 0;
    if (num <= 0) continue;
    const r = Math.floor(i / gp.cols);
    const c = i % gp.cols;
    const reached = visitedSet.has(i);
    const isNext = num === gp.nextCheckpoint;
    nodes.push({
      kind: 'circle',
      id: `cp-${num}`,
      x: boardX + (c + 0.5) * cellSize,
      y: boardY + (r + 0.5) * cellSize,
      radius: cellSize * (isNext ? 0.33 : 0.29),
      color: reached ? palette.accent : '#2BE4FF',
      glow: isNext || reached ? 0.85 : 0.35,
      label: String(num),
      labelColor: '#070B16',
      shape3D: 'cylinder',
      z: 0.32,
    });
  }

  const hx = boardX + ((headCell % gp.cols) + 0.5) * cellSize;
  const hy = boardY + (Math.floor(headCell / gp.cols) + 0.5) * cellSize;
  if (gp.showHeroToken) {
    nodes.push({
      kind: 'sprite',
      id: 'hero',
      sheetRole: 'hero',
      x: hx,
      y: hy - 2,
      width: cellSize * 0.78,
      height: cellSize * 0.78,
      frame: pickHeroFrame(snapshot.hero.state, snapshot.elapsedSec, 7),
      facing: snapshot.hero.facing,
      fallbackColor: '#FB923C',
      z: 0.85,
    });
  } else {
    nodes.push({
      kind: 'ring',
      id: 'path-head-ring',
      x: hx,
      y: hy,
      radius: cellSize * 0.24 + Math.sin(snapshot.elapsedSec * 6) * 1.5,
      color: '#FFFFFF',
      lineWidth: 2.5,
      glow: 0.7,
      z: 0.45,
    });
  }

  return {
    camera: {
      x: 0,
      y: 0,
      viewportWidth: snapshot.viewportWidth,
      viewportHeight: snapshot.viewportHeight,
      tilt3D: -0.32,
      showTowerRails: false,
    },
    palette,
    nodes,
    hitGrid: {
      boardX,
      boardY,
      boardW,
      boardH,
      rows: gp.rows,
      cols: gp.cols,
      cellSize,
    },
    hudSubtitle: `Stage ${snapshot.stage} • Cells ${gp.path.length}/${gp.rows * gp.cols} • Node ${Math.min(gp.nextCheckpoint, gp.totalCheckpoints)}/${gp.totalCheckpoints}`,
    bannerMessage: gp.stuckMessage,
  };
}
