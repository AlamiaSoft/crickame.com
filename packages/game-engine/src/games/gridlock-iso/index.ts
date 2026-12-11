/**
 * GridLock Isometric 3D — Pure Domain Logic & Bounded BFS Solver
 *
 * 3D sliding-block puzzle: clear blockers and slide the glowing cyan Key Cube
 * onto the golden Exit Pad in minimum moves.
 */

export type GridlockIsoBlockType = 'key' | 'royal' | 'violet' | 'cyan' | 'amber';

export interface GridlockIsoBlock {
  id: string;
  type: GridlockIsoBlockType;
  r: number;
  c: number;
  w: number;
  h: number;
}

export interface GridlockIsoMove {
  blockId: string;
  toR: number;
  toC: number;
}

export interface GridlockIsoLevel {
  id: number;
  name: string;
  size: number;
  exit: { r: number; c: number };
  par: number;
  blocks: GridlockIsoBlock[];
  solution: GridlockIsoMove[];
}

export interface GridlockIsoValidMove {
  r: number;
  c: number;
  steps: number;
}

export interface GridlockIsoSolveResult {
  distance: number;
  firstMove: GridlockIsoMove | null;
}

export const GRIDLOCK_ISO_LEVELS: readonly GridlockIsoLevel[] = [
  {
    id: 1,
    name: 'Icon Core',
    size: 3,
    exit: { r: 2, c: 2 },
    par: 8,
    blocks: [
      { id: 'key', type: 'key', r: 0, c: 0, w: 1, h: 1 },
      { id: 'b1', type: 'royal', r: 1, c: 0, w: 1, h: 1 },
      { id: 'b2', type: 'cyan', r: 2, c: 0, w: 1, h: 1 },
      { id: 'b3', type: 'violet', r: 0, c: 1, w: 1, h: 1 },
      { id: 'b4', type: 'cyan', r: 0, c: 2, w: 1, h: 1 },
      { id: 'amb1', type: 'amber', r: 2, c: 1, w: 2, h: 1 },
    ],
    solution: [
      { blockId: 'b1', toR: 1, toC: 1 },
      { blockId: 'key', toR: 1, toC: 0 },
      { blockId: 'b3', toR: 0, toC: 0 },
      { blockId: 'b1', toR: 0, toC: 1 },
      { blockId: 'key', toR: 1, toC: 2 },
      { blockId: 'b2', toR: 1, toC: 0 },
      { blockId: 'amb1', toR: 2, toC: 0 },
      { blockId: 'key', toR: 2, toC: 2 },
    ],
  },
  {
    id: 2,
    name: 'Twin Shift',
    size: 4,
    exit: { r: 3, c: 3 },
    par: 5,
    blocks: [
      { id: 'key', type: 'key', r: 0, c: 0, w: 1, h: 1 },
      { id: 'amb1', type: 'amber', r: 1, c: 0, w: 2, h: 1 },
      { id: 'vio1', type: 'violet', r: 0, c: 2, w: 1, h: 2 },
      { id: 'b1', type: 'royal', r: 2, c: 1, w: 1, h: 1 },
      { id: 'amb2', type: 'amber', r: 3, c: 1, w: 2, h: 1 },
      { id: 'b2', type: 'cyan', r: 2, c: 3, w: 1, h: 1 },
    ],
    solution: [
      { blockId: 'vio1', toR: 1, toC: 2 },
      { blockId: 'key', toR: 0, toC: 3 },
      { blockId: 'vio1', toR: 0, toC: 2 },
      { blockId: 'b2', toR: 2, toC: 2 },
      { blockId: 'key', toR: 3, toC: 3 },
    ],
  },
  {
    id: 3,
    name: 'Prism Lock',
    size: 4,
    exit: { r: 3, c: 2 },
    par: 9,
    blocks: [
      { id: 'key', type: 'key', r: 0, c: 1, w: 1, h: 1 },
      { id: 'amb1', type: 'amber', r: 1, c: 0, w: 2, h: 1 },
      { id: 'vio1', type: 'violet', r: 0, c: 2, w: 1, h: 2 },
      { id: 'b1', type: 'royal', r: 2, c: 2, w: 1, h: 1 },
      { id: 'amb2', type: 'amber', r: 3, c: 1, w: 2, h: 1 },
      { id: 'b2', type: 'cyan', r: 2, c: 0, w: 1, h: 1 },
      { id: 'b3', type: 'royal', r: 0, c: 3, w: 1, h: 1 },
    ],
    solution: [
      { blockId: 'b1', toR: 2, toC: 1 },
      { blockId: 'vio1', toR: 1, toC: 2 },
      { blockId: 'amb2', toR: 3, toC: 0 },
      { blockId: 'b3', toR: 2, toC: 3 },
      { blockId: 'key', toR: 0, toC: 3 },
      { blockId: 'vio1', toR: 0, toC: 2 },
      { blockId: 'b3', toR: 2, toC: 2 },
      { blockId: 'key', toR: 3, toC: 3 },
      { blockId: 'key', toR: 3, toC: 2 },
    ],
  },
  {
    id: 4,
    name: 'Orbital Cross',
    size: 4,
    exit: { r: 3, c: 3 },
    par: 14,
    blocks: [
      { id: 'key', type: 'key', r: 0, c: 0, w: 1, h: 1 },
      { id: 'vio1', type: 'violet', r: 0, c: 1, w: 1, h: 2 },
      { id: 'amb1', type: 'amber', r: 2, c: 0, w: 2, h: 1 },
      { id: 'b1', type: 'cyan', r: 1, c: 2, w: 1, h: 1 },
      { id: 'vio2', type: 'violet', r: 1, c: 3, w: 1, h: 2 },
      { id: 'amb2', type: 'amber', r: 3, c: 1, w: 2, h: 1 },
      { id: 'b2', type: 'royal', r: 0, c: 3, w: 1, h: 1 },
    ],
    solution: [
      { blockId: 'key', toR: 1, toC: 0 },
      { blockId: 'amb2', toR: 3, toC: 2 },
      { blockId: 'b2', toR: 0, toC: 2 },
      { blockId: 'vio2', toR: 0, toC: 3 },
      { blockId: 'amb1', toR: 2, toC: 2 },
      { blockId: 'vio1', toR: 2, toC: 1 },
      { blockId: 'b2', toR: 0, toC: 0 },
      { blockId: 'b1', toR: 0, toC: 2 },
      { blockId: 'key', toR: 1, toC: 2 },
      { blockId: 'vio1', toR: 0, toC: 1 },
      { blockId: 'amb1', toR: 2, toC: 0 },
      { blockId: 'amb2', toR: 3, toC: 0 },
      { blockId: 'key', toR: 3, toC: 2 },
      { blockId: 'key', toR: 3, toC: 3 },
    ],
  },
  {
    id: 5,
    name: 'Grand Gridlock',
    size: 5,
    exit: { r: 4, c: 4 },
    par: 8,
    blocks: [
      { id: 'key', type: 'key', r: 0, c: 0, w: 1, h: 1 },
      { id: 'amb1', type: 'amber', r: 1, c: 0, w: 2, h: 1 },
      { id: 'vio1', type: 'violet', r: 0, c: 2, w: 1, h: 2 },
      { id: 'b1', type: 'royal', r: 2, c: 1, w: 1, h: 1 },
      { id: 'amb2', type: 'amber', r: 2, c: 2, w: 2, h: 1 },
      { id: 'vio2', type: 'violet', r: 1, c: 4, w: 1, h: 2 },
      { id: 'b2', type: 'cyan', r: 3, c: 0, w: 1, h: 1 },
      { id: 'amb3', type: 'amber', r: 3, c: 2, w: 2, h: 1 },
      { id: 'b3', type: 'royal', r: 4, c: 1, w: 1, h: 1 },
      { id: 'b4', type: 'cyan', r: 4, c: 3, w: 1, h: 1 },
    ],
    solution: [
      { blockId: 'b1', toR: 3, toC: 1 },
      { blockId: 'amb2', toR: 2, toC: 0 },
      { blockId: 'vio1', toR: 1, toC: 2 },
      { blockId: 'key', toR: 0, toC: 3 },
      { blockId: 'key', toR: 2, toC: 3 },
      { blockId: 'vio2', toR: 0, toC: 4 },
      { blockId: 'key', toR: 2, toC: 4 },
      { blockId: 'key', toR: 4, toC: 4 },
    ],
  },
];

export function solveGridlockIsoBFS(
  gridSize: number,
  exitPos: { r: number; c: number },
  blocks: readonly Pick<GridlockIsoBlock, 'id' | 'type' | 'r' | 'c' | 'w' | 'h'>[],
  maxStates = 60000,
): GridlockIsoSolveResult {
  try {
    const keyIdx = blocks.findIndex((b) => b.type === 'key');
    if (keyIdx === -1) return { distance: Infinity, firstMove: null };

    const encode = (coords: readonly { r: number; c: number }[]): string => {
      let s = '';
      for (let i = 0; i < coords.length; i++) {
        const pt = coords[i];
        if (!pt) continue;
        s += `${pt.r},${pt.c};`;
      }
      return s;
    };

    const startCoords = blocks.map((b) => ({ r: b.r, c: b.c }));
    const startKey = startCoords[keyIdx];
    if (startKey && startKey.r === exitPos.r && startKey.c === exitPos.c) {
      return { distance: 0, firstMove: null };
    }

    const visited = new Set<string>([encode(startCoords)]);
    const queue: { coords: { r: number; c: number }[]; firstMove: GridlockIsoMove | null; depth: number }[] = [
      { coords: startCoords, firstMove: null, depth: 0 },
    ];
    let head = 0;
    const occ: number[][] = Array.from({ length: gridSize }, () => Array<number>(gridSize).fill(-1));

    while (head < queue.length && visited.size < maxStates) {
      const curr = queue[head++];
      if (!curr) break;

      for (let r = 0; r < gridSize; r++) {
        const row = occ[r];
        if (!row) continue;
        for (let c = 0; c < gridSize; c++) row[c] = -1;
      }
      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        const pos = curr.coords[i];
        if (!b || !pos) continue;
        for (let dr = 0; dr < b.h; dr++) {
          const row = occ[pos.r + dr];
          if (!row) continue;
          for (let dc = 0; dc < b.w; dc++) {
            row[pos.c + dc] = i;
          }
        }
      }

      for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        const pos = curr.coords[i];
        if (!b || !pos) continue;
        const allowR = (b.w === 1 && b.h === 1) || b.h > 1;
        const allowC = (b.w === 1 && b.h === 1) || b.w > 1;
        const dirs: [number, number][] = [];
        if (allowR) dirs.push([-1, 0], [1, 0]);
        if (allowC) dirs.push([0, -1], [0, 1]);

        for (const [dr, dc] of dirs) {
          for (let step = 1; step < gridSize; step++) {
            const nr = pos.r + dr * step;
            const nc = pos.c + dc * step;
            if (nr < 0 || nc < 0 || nr + b.h > gridSize || nc + b.w > gridSize) break;

            let blocked = false;
            for (let rr = 0; rr < b.h; rr++) {
              const row = occ[nr + rr];
              if (!row) {
                blocked = true;
                break;
              }
              for (let cc = 0; cc < b.w; cc++) {
                const cellOcc = row[nc + cc];
                if (cellOcc !== -1 && cellOcc !== i) {
                  blocked = true;
                  break;
                }
              }
              if (blocked) break;
            }
            if (blocked) break;

            const moveObj = curr.firstMove || { blockId: b.id, toR: nr, toC: nc };
            if (i === keyIdx && nr === exitPos.r && nc === exitPos.c) {
              return { distance: curr.depth + 1, firstMove: moveObj };
            }

            const nextCoords = curr.coords.map((p, idx) => (idx === i ? { r: nr, c: nc } : p));
            const sig = encode(nextCoords);
            if (!visited.has(sig)) {
              visited.add(sig);
              queue.push({ coords: nextCoords, firstMove: moveObj, depth: curr.depth + 1 });
            }
          }
        }
      }
    }
  } catch {
    // Graceful fallback if malformed geometry is passed
  }
  return { distance: Infinity, firstMove: null };
}

export function validateGridlockIsoLevel(lvl: GridlockIsoLevel): boolean {
  if (!lvl || !Array.isArray(lvl.blocks) || lvl.blocks.length === 0) return false;
  const keyBlock = lvl.blocks.find((b) => b.type === 'key');
  if (!keyBlock) return false;
  for (const b of lvl.blocks) {
    if (b.r < 0 || b.c < 0 || b.r + b.h > lvl.size || b.c + b.w > lvl.size) return false;
  }
  const res = solveGridlockIsoBFS(lvl.size, lvl.exit, lvl.blocks, 60000);
  return Number.isFinite(res.distance) && res.distance > 0;
}

export function isGridlockIsoAreaFree(
  gridSize: number,
  blocks: readonly Pick<GridlockIsoBlock, 'id' | 'r' | 'c' | 'w' | 'h'>[],
  r: number,
  c: number,
  w: number,
  h: number,
  ignoreId: string,
): boolean {
  if (r < 0 || c < 0 || r + h > gridSize || c + w > gridSize) return false;
  for (const b of blocks) {
    if (b.id === ignoreId) continue;
    const overlapR = r < b.r + b.h && r + h > b.r;
    const overlapC = c < b.c + b.w && c + w > b.c;
    if (overlapR && overlapC) return false;
  }
  return true;
}

export function getGridlockIsoValidMoves(
  gridSize: number,
  blocks: readonly Pick<GridlockIsoBlock, 'id' | 'r' | 'c' | 'w' | 'h'>[],
  block: Pick<GridlockIsoBlock, 'id' | 'r' | 'c' | 'w' | 'h'> | undefined,
): GridlockIsoValidMove[] {
  if (!block) return [];
  const moves: GridlockIsoValidMove[] = [];
  const is1x1 = block.w === 1 && block.h === 1;
  const allowRow = is1x1 || block.h > 1;
  const allowCol = is1x1 || block.w > 1;

  const dirs: [number, number][] = [];
  if (allowRow) dirs.push([-1, 0], [1, 0]);
  if (allowCol) dirs.push([0, -1], [0, 1]);

  for (const [dr, dc] of dirs) {
    for (let step = 1; step < gridSize; step++) {
      const nr = block.r + dr * step;
      const nc = block.c + dc * step;
      if (isGridlockIsoAreaFree(gridSize, blocks, nr, nc, block.w, block.h, block.id)) {
        moves.push({ r: nr, c: nc, steps: step });
      } else {
        break;
      }
    }
  }
  return moves;
}

export function getGridlockIsoOptimalDistance(
  lvl: GridlockIsoLevel,
  blocksSnapshot: readonly Pick<GridlockIsoBlock, 'id' | 'type' | 'r' | 'c' | 'w' | 'h'>[],
): number {
  if (lvl.solution && lvl.solution.length > 0) {
    const sim = lvl.blocks.map((b) => ({ id: b.id, r: b.r, c: b.c }));
    const matches = (): boolean =>
      sim.every((sb) => {
        const cur = blocksSnapshot.find((cb) => cb.id === sb.id);
        return Boolean(cur && cur.r === sb.r && cur.c === sb.c);
      });
    if (matches()) return lvl.solution.length;
    for (let k = 0; k < lvl.solution.length; k++) {
      const step = lvl.solution[k];
      if (!step) continue;
      const target = sim.find((sb) => sb.id === step.blockId);
      if (target) {
        target.r = step.toR;
        target.c = step.toC;
      }
      if (matches()) return lvl.solution.length - (k + 1);
    }
  }
  return solveGridlockIsoBFS(lvl.size, lvl.exit, blocksSnapshot, 60000).distance;
}

export function getGridlockIsoNextHint(
  lvl: GridlockIsoLevel,
  blocksSnapshot: readonly Pick<GridlockIsoBlock, 'id' | 'type' | 'r' | 'c' | 'w' | 'h'>[],
): GridlockIsoMove | null {
  const solved = solveGridlockIsoBFS(lvl.size, lvl.exit, blocksSnapshot, 60000);
  if (solved.firstMove) return solved.firstMove;

  if (lvl.solution && lvl.solution.length > 0) {
    const sim = lvl.blocks.map((b) => ({ id: b.id, r: b.r, c: b.c }));
    const matches = (): boolean =>
      sim.every((sb) => {
        const cur = blocksSnapshot.find((cb) => cb.id === sb.id);
        return Boolean(cur && cur.r === sb.r && cur.c === sb.c);
      });
    if (matches()) return lvl.solution[0] ?? null;
    for (let k = 0; k < lvl.solution.length; k++) {
      const step = lvl.solution[k];
      if (!step) continue;
      const target = sim.find((sb) => sb.id === step.blockId);
      if (target) {
        target.r = step.toR;
        target.c = step.toC;
      }
      const nextStep = lvl.solution[k + 1];
      if (matches() && nextStep) {
        return nextStep;
      }
    }
  }
  return null;
}

export function getDailyGridlockIsoLevelIndex(dateStr: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    hash ^= dateStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % GRIDLOCK_ISO_LEVELS.length;
}

export function computeGridlockIsoScore(moves: number, par: number, elapsedSeconds: number): number {
  const safeMoves = Math.max(1, moves);
  const parDiff = Math.max(0, safeMoves - par);
  const efficiencyBonus = Math.max(0, 600 - parDiff * 110);
  const speedBonus = Math.max(0, 350 - Math.round(Math.max(0, elapsedSeconds) * 2.5));
  return Math.min(2000, Math.round(1050 + efficiencyBonus + speedBonus));
}
