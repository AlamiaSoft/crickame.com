import { mulberry32 } from './prng';

export type Dir = 0 | 1 | 2 | 3; // 0: Up, 1: Right, 2: Down, 3: Left

export type SignalTileKind = 'empty' | 'emitter' | 'receiver' | 'mirror' | 'splitter' | 'elbow' | 'wall';

export interface SignalTile {
  row: number;
  col: number;
  kind: SignalTileKind;
  rot: number; // emitter: 0..3, mirror: 0(/)|1(\), splitter: 0(-)|1(|), elbow: 0..3
  locked?: boolean;
}

export interface BeamSegment {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

export interface TraceResult {
  segments: BeamSegment[];
  litReceivers: Set<string>;
  totalReceivers: number;
  litTileKeys: Set<string>;
  solved: boolean;
}

export interface SignalBoard {
  size: number;
  tiles: SignalTile[][];
  parMoves: number;
  stageNumber: number;
}

const DR = [-1, 0, 1, 0];
const DC = [0, 1, 0, -1];

function keyOf(r: number, c: number): string {
  return `${r},${c}`;
}

export function getMirrorOutDir(inDir: Dir, rot: number): Dir {
  // rot % 2 === 0 -> '/' (0<->1, 2<->3)
  // rot % 2 === 1 -> '\' (0<->3, 1<->2)
  if (rot % 2 === 0) {
    return (inDir ^ 1) as Dir;
  }
  return (3 - inDir) as Dir;
}

export function getElbowOutDir(inDir: Dir, rot: number): Dir | null {
  // rot 0: open Right(1) & Down(2) -> enter moving Left(3) exits Down(2); enter moving Up(0) exits Right(1)
  // rot 1: open Down(2) & Left(3)  -> enter moving Up(0) exits Left(3); enter moving Right(1) exits Down(2)
  // rot 2: open Left(3) & Up(0)    -> enter moving Right(1) exits Up(0); enter moving Down(2) exits Left(3)
  // rot 3: open Up(0) & Right(1)   -> enter moving Down(2) exits Right(1); enter moving Left(3) exits Up(0)
  const r = ((rot % 4) + 4) % 4;
  if (r === 0) {
    if (inDir === 3) return 2;
    if (inDir === 0) return 1;
    return null;
  }
  if (r === 1) {
    if (inDir === 0) return 3;
    if (inDir === 1) return 2;
    return null;
  }
  if (r === 2) {
    if (inDir === 1) return 0;
    if (inDir === 2) return 3;
    return null;
  }
  // r === 3
  if (inDir === 2) return 1;
  if (inDir === 3) return 0;
  return null;
}

function getSolvedMirrorRot(inDir: Dir, outDir: Dir): number {
  if ((inDir ^ 1) === outDir) return 0; // '/'
  return 1; // '\'
}

function getSolvedElbowRot(inDir: Dir, outDir: Dir): number | null {
  for (let r = 0; r < 4; r++) {
    if (getElbowOutDir(inDir, r) === outDir) return r;
  }
  return null;
}

export function traceSignalBoard(board: SignalBoard): TraceResult {
  const size = board.size;
  const segments: BeamSegment[] = [];
  const litReceivers = new Set<string>();
  const litTileKeys = new Set<string>();
  let totalReceivers = 0;

  const queue: Array<{ r: number; c: number; dir: Dir }> = [];
  const visitedStates = new Set<string>();

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const tile = board.tiles[r][c];
      if (tile.kind === 'receiver') {
        totalReceivers += 1;
      } else if (tile.kind === 'emitter') {
        litTileKeys.add(keyOf(r, c));
        queue.push({ r, c, dir: (tile.rot % 4) as Dir });
      }
    }
  }

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const stateKey = `${curr.r},${curr.c},${curr.dir}`;
    if (visitedStates.has(stateKey)) continue;
    visitedStates.add(stateKey);

    let r = curr.r + DR[curr.dir];
    let c = curr.c + DC[curr.dir];
    let prevR = curr.r;
    let prevC = curr.c;

    while (r >= 0 && r < size && c >= 0 && c < size) {
      const tile = board.tiles[r][c];
      segments.push({ r1: prevR, c1: prevC, r2: r, c2: c });
      litTileKeys.add(keyOf(r, c));

      if (tile.kind === 'empty') {
        prevR = r;
        prevC = c;
        r += DR[curr.dir];
        c += DC[curr.dir];
        continue;
      }

      if (tile.kind === 'receiver') {
        litReceivers.add(keyOf(r, c));
        break;
      }

      if (tile.kind === 'wall' || tile.kind === 'emitter') {
        break;
      }

      if (tile.kind === 'mirror') {
        const outDir = getMirrorOutDir(curr.dir, tile.rot);
        queue.push({ r, c, dir: outDir });
        break;
      }

      if (tile.kind === 'elbow') {
        const outDir = getElbowOutDir(curr.dir, tile.rot);
        if (outDir !== null) {
          queue.push({ r, c, dir: outDir });
        }
        break;
      }

      if (tile.kind === 'splitter') {
        // rot % 2 === 0 -> horizontal splitter '—' (splits Up/Down beams into Left+Right; passes Left/Right straight)
        // rot % 2 === 1 -> vertical splitter '|' (splits Left/Right beams into Up+Down; passes Up/Down straight)
        const isHorizontal = tile.rot % 2 === 0;
        const beamIsVertical = curr.dir === 0 || curr.dir === 2;
        if (isHorizontal === beamIsVertical) {
          const d1 = ((curr.dir + 1) % 4) as Dir;
          const d2 = ((curr.dir + 3) % 4) as Dir;
          queue.push({ r, c, dir: d1 });
          queue.push({ r, c, dir: d2 });
          break;
        } else {
          prevR = r;
          prevC = c;
          r += DR[curr.dir];
          c += DC[curr.dir];
          continue;
        }
      }
    }

    // If beam exited the grid edge, draw a stub out to edge
    if (r < 0 || r >= size || c < 0 || c >= size) {
      segments.push({
        r1: prevR,
        c1: prevC,
        r2: prevR + DR[curr.dir] * 0.48,
        c2: prevC + DC[curr.dir] * 0.48,
      });
    }
  }

  return {
    segments,
    litReceivers,
    totalReceivers,
    litTileKeys,
    solved: totalReceivers > 0 && litReceivers.size === totalReceivers,
  };
}

function createEmptyGrid(size: number): SignalTile[][] {
  const tiles: SignalTile[][] = [];
  for (let r = 0; r < size; r++) {
    const row: SignalTile[] = [];
    for (let c = 0; c < size; c++) {
      row.push({ row: r, col: c, kind: 'empty', rot: 0 });
    }
    tiles.push(row);
  }
  return tiles;
}

export function generateSignalBoard(seed: number, stageNumber: number): SignalBoard {
  const size = 6;
  const rng = mulberry32((seed + stageNumber * 7919) >>> 0);
  const targetTurns = Math.min(6, 3 + Math.floor(stageNumber / 2));
  const wantSplitter = stageNumber >= 2;

  for (let attempt = 0; attempt < 48; attempt++) {
    const tiles = createEmptyGrid(size);
    const occupied = new Set<string>();
    const corridor = new Set<string>();

    // Choose emitter position on outer ring pointing inward
    const edge = Math.floor(rng() * 4);
    let startR = 0;
    let startC = 0;
    let dir: Dir = 1;
    if (edge === 0) {
      startR = 0;
      startC = 1 + Math.floor(rng() * (size - 2));
      dir = 2;
    } else if (edge === 1) {
      startR = 1 + Math.floor(rng() * (size - 2));
      startC = size - 1;
      dir = 3;
    } else if (edge === 2) {
      startR = size - 1;
      startC = 1 + Math.floor(rng() * (size - 2));
      dir = 0;
    } else {
      startR = 1 + Math.floor(rng() * (size - 2));
      startC = 0;
      dir = 1;
    }

    tiles[startR][startC] = { row: startR, col: startC, kind: 'emitter', rot: dir, locked: true };
    occupied.add(keyOf(startR, startC));
    corridor.add(keyOf(startR, startC));

    let curR = startR;
    let curC = startC;
    let curDir: Dir = dir;
    const interactiveCoords: Array<{ r: number; c: number; solvedRot: number; mod: number }> = [];
    let validWalk = true;
    let splitterUsed = false;

    for (let turn = 0; turn < targetTurns; turn++) {
      // Find candidate step distances along curDir
      const candidates: Array<{ r: number; c: number; steps: number; cells: string[] }> = [];
      let sr = curR + DR[curDir];
      let sc = curC + DC[curDir];
      const stepCells: string[] = [];
      let steps = 1;

      while (sr >= 0 && sr < size && sc >= 0 && sc < size) {
        const k = keyOf(sr, sc);
        if (occupied.has(k)) break;
        stepCells.push(k);
        if (steps >= 1) {
          candidates.push({ r: sr, c: sc, steps, cells: [...stepCells] });
        }
        sr += DR[curDir];
        sc += DC[curDir];
        steps += 1;
      }

      if (candidates.length === 0) {
        validWalk = false;
        break;
      }

      const pick = candidates[Math.floor(rng() * candidates.length)];
      for (const cellKey of pick.cells) {
        corridor.add(cellKey);
      }

      curR = pick.r;
      curC = pick.c;
      occupied.add(keyOf(curR, curC));

      const isLastNode = turn === targetTurns - 1;
      if (isLastNode) {
        tiles[curR][curC] = { row: curR, col: curC, kind: 'receiver', rot: 0, locked: true };
        break;
      }

      // Check perpendicular directions that have at least 1 free cell
      const leftDir = ((curDir + 3) % 4) as Dir;
      const rightDir = ((curDir + 1) % 4) as Dir;
      const canLeft =
        curR + DR[leftDir] >= 0 &&
        curR + DR[leftDir] < size &&
        curC + DC[leftDir] >= 0 &&
        curC + DC[leftDir] < size &&
        !occupied.has(keyOf(curR + DR[leftDir], curC + DC[leftDir]));
      const canRight =
        curR + DR[rightDir] >= 0 &&
        curR + DR[rightDir] < size &&
        curC + DC[rightDir] >= 0 &&
        curC + DC[rightDir] < size &&
        !occupied.has(keyOf(curR + DR[rightDir], curC + DC[rightDir]));

      if (!canLeft && !canRight) {
        // End early as receiver
        tiles[curR][curC] = { row: curR, col: curC, kind: 'receiver', rot: 0, locked: true };
        break;
      }

      // Optional splitter fork on eligible turn
      if (wantSplitter && !splitterUsed && canLeft && canRight && turn >= 1 && turn < targetTurns - 1) {
        const branchDir = rng() < 0.5 ? leftDir : rightDir;
        const mainDir = branchDir === leftDir ? rightDir : leftDir;

        // Place branch receiver 1 or 2 steps along branchDir
        const br1R = curR + DR[branchDir];
        const br1C = curC + DC[branchDir];
        const br2R = br1R + DR[branchDir];
        const br2C = br1C + DC[branchDir];
        let recR = br1R;
        let recC = br1C;
        if (
          br2R >= 0 &&
          br2R < size &&
          br2C >= 0 &&
          br2C < size &&
          !occupied.has(keyOf(br2R, br2C)) &&
          rng() < 0.65
        ) {
          corridor.add(keyOf(br1R, br1C));
          recR = br2R;
          recC = br2C;
        }
        corridor.add(keyOf(recR, recC));
        occupied.add(keyOf(recR, recC));
        tiles[recR][recC] = { row: recR, col: recC, kind: 'receiver', rot: 0, locked: true };

        const solvedSplitterRot = curDir === 0 || curDir === 2 ? 0 : 1;
        tiles[curR][curC] = { row: curR, col: curC, kind: 'splitter', rot: solvedSplitterRot };
        interactiveCoords.push({ r: curR, c: curC, solvedRot: solvedSplitterRot, mod: 2 });
        splitterUsed = true;
        curDir = mainDir;
        continue;
      }

      const nextDir: Dir =
        canLeft && canRight ? (rng() < 0.5 ? leftDir : rightDir) : canLeft ? leftDir : rightDir;

      const useElbow = stageNumber >= 3 && rng() < 0.35;
      const elbowRot = useElbow ? getSolvedElbowRot(curDir, nextDir) : null;
      if (elbowRot !== null) {
        tiles[curR][curC] = { row: curR, col: curC, kind: 'elbow', rot: elbowRot };
        interactiveCoords.push({ r: curR, c: curC, solvedRot: elbowRot, mod: 4 });
      } else {
        const mirrorRot = getSolvedMirrorRot(curDir, nextDir);
        tiles[curR][curC] = { row: curR, col: curC, kind: 'mirror', rot: mirrorRot };
        interactiveCoords.push({ r: curR, c: curC, solvedRot: mirrorRot, mod: 2 });
      }
      curDir = nextDir;
    }

    if (!validWalk || interactiveCoords.length < 2) continue;

    // Verify solved board actually lights all receivers
    const solvedCheck = traceSignalBoard({ size, tiles, parMoves: 0, stageNumber });
    if (!solvedCheck.solved) continue;

    // Add 2-4 wall blockers off the beam corridor
    let wallsPlaced = 0;
    const wallTarget = 2 + Math.min(3, Math.floor(stageNumber / 2));
    for (let tries = 0; tries < 24 && wallsPlaced < wallTarget; tries++) {
      const wr = Math.floor(rng() * size);
      const wc = Math.floor(rng() * size);
      const k = keyOf(wr, wc);
      if (!corridor.has(k) && !occupied.has(k)) {
        tiles[wr][wc] = { row: wr, col: wc, kind: 'wall', rot: 0, locked: true };
        occupied.add(k);
        wallsPlaced += 1;
      }
    }

    // Add 1-2 off-path decoy mirrors on later stages
    if (stageNumber >= 2) {
      let decoys = 0;
      const decoyTarget = stageNumber >= 4 ? 2 : 1;
      for (let tries = 0; tries < 18 && decoys < decoyTarget; tries++) {
        const dr = Math.floor(rng() * size);
        const dc = Math.floor(rng() * size);
        const k = keyOf(dr, dc);
        if (!corridor.has(k) && !occupied.has(k)) {
          tiles[dr][dc] = { row: dr, col: dc, kind: 'mirror', rot: Math.floor(rng() * 2) };
          occupied.add(k);
          decoys += 1;
        }
      }
    }

    // Scramble interactive path nodes so puzzle does not start solved
    let parMoves = 0;
    for (const item of interactiveCoords) {
      const tile = tiles[item.r][item.c];
      const delta = item.mod === 2 ? 1 : 1 + Math.floor(rng() * 3);
      tile.rot = (item.solvedRot + delta) % item.mod;
      const tapsToSolve = (item.solvedRot - tile.rot + item.mod) % item.mod;
      parMoves += tapsToSolve;
    }

    const scrambledCheck = traceSignalBoard({ size, tiles, parMoves, stageNumber });
    if (scrambledCheck.solved) continue;

    return {
      size,
      tiles,
      parMoves: Math.max(2, parMoves),
      stageNumber,
    };
  }

  // Deterministic guaranteed fallback board
  const fallbackTiles = createEmptyGrid(size);
  fallbackTiles[0][1] = { row: 0, col: 1, kind: 'emitter', rot: 2, locked: true };
  fallbackTiles[3][1] = { row: 3, col: 1, kind: 'mirror', rot: 0 };
  fallbackTiles[3][4] = { row: 3, col: 4, kind: 'mirror', rot: 1 };
  fallbackTiles[1][4] = { row: 1, col: 4, kind: 'receiver', rot: 0, locked: true };
  fallbackTiles[2][2] = { row: 2, col: 2, kind: 'wall', rot: 0, locked: true };
  return {
    size,
    tiles: fallbackTiles,
    parMoves: 2,
    stageNumber,
  };
}
