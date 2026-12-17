import { mulberry32, hashSeed } from '../prng';
import { randomHamiltonianPath } from '../games/circuit-run/generator';
import {
  applyGameCommand,
  check,
  createInitialState,
  isSolved,
  lastNumber,
  nextNumber,
  wallKey,
} from '../games/circuit-run/rules';
import { solvePaths } from '../games/circuit-run/solver';
import type { CircuitRunPuzzle, CircuitRunState, Wall } from '../games/circuit-run/types';
import { evaluateBehaviorRules } from './behavior-rules';
import { validateCapabilityGraph } from './capability-registry';
import { getMechanicPlugin } from './plugin-registry';
import { buildGridPuzzleSceneIR, getGridBoardGeometry } from './scene-ir';
import type {
  BehaviorRuleNode,
  GamePackageV2,
  MechanicPlugin,
  StudioGridCommand,
  StudioGridPuzzleSnapshot,
  StudioGridThemeVariant,
  StudioHeadlessBotResult,
  StudioScenePalette,
  StudioSimulationEvent,
  StudioSimulationInput,
  StudioSimulationInternalState,
  StudioSimulationOptions,
  StudioSimulationSnapshot,
  StudioWorldBackdrop,
  StudioWorldRuntimeInstance,
  StudioWorldSpec,
} from './types';

const SIM_DT = 1 / 60;

interface ResolvedGridPuzzleConfig {
  gridSize: number;
  waypointCount: number;
  wallCount: number;
  themeVariant: StudioGridThemeVariant;
  allowPartialCoverage: boolean;
  minCoverageRatio: number;
  showHeroToken: boolean;
  allowDragTrace: boolean;
  allowUndo: boolean;
  maxHints: number;
  allowCutBacktrack: boolean;
  enforceUniqueSolution: boolean;
  maxSolverNodes: number;
  botStepDelayTicks: number;
  viewportWidth: number;
  viewportHeight: number;
}

function readNum(
  map: Record<string, Record<string, number | boolean | string>>,
  capId: string,
  key: string,
  fallback: number
): number {
  const val = map[capId]?.[key];
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

function readBool(
  map: Record<string, Record<string, number | boolean | string>>,
  capId: string,
  key: string,
  fallback: boolean
): boolean {
  const val = map[capId]?.[key];
  return typeof val === 'boolean' ? val : fallback;
}

function readThemeVariant(
  map: Record<string, Record<string, number | boolean | string>>
): StudioGridThemeVariant {
  const raw = String(map['world.grid_path_board']?.themeVariant ?? 'circuit_amber');
  if (
    raw === 'star_trail' ||
    raw === 'frost_prism' ||
    raw === 'bot_meadow' ||
    raw === 'circuit_amber'
  ) {
    return raw;
  }
  return 'circuit_amber';
}

function buildGridConfig(
  pkg: GamePackageV2,
  overrideWidth?: number,
  overrideHeight?: number
): ResolvedGridPuzzleConfig {
  const graph = validateCapabilityGraph(pkg.spec.capabilities);
  const p = graph.resolvedParams;
  const gridSize = Math.max(4, Math.min(8, Math.round(readNum(p, 'world.grid_path_board', 'gridSize', 6))));
  const n = gridSize * gridSize;

  return {
    gridSize,
    waypointCount: Math.max(
      3,
      Math.min(n - 2, Math.round(readNum(p, 'world.grid_path_board', 'waypointCount', 7)))
    ),
    wallCount: Math.max(0, Math.min(16, Math.round(readNum(p, 'world.grid_path_board', 'wallCount', 4)))),
    themeVariant: readThemeVariant(p),
    allowPartialCoverage: readBool(p, 'world.grid_path_board', 'allowPartialCoverage', false),
    minCoverageRatio: Math.max(
      0.5,
      Math.min(1, readNum(p, 'world.grid_path_board', 'minCoverageRatio', 1))
    ),
    showHeroToken: readBool(p, 'world.grid_path_board', 'showHeroToken', false),
    allowDragTrace: readBool(p, 'controls.grid_trace_input', 'allowDragTrace', true),
    allowUndo: readBool(p, 'controls.grid_trace_input', 'allowUndo', true),
    maxHints: Math.max(0, Math.min(10, Math.round(readNum(p, 'controls.grid_trace_input', 'maxHints', 3)))),
    allowCutBacktrack: readBool(p, 'controls.grid_trace_input', 'allowCutBacktrack', true),
    enforceUniqueSolution: readBool(p, 'intelligence.grid_path_solver', 'enforceUniqueSolution', true),
    maxSolverNodes: Math.max(
      10000,
      Math.min(120000, Math.round(readNum(p, 'intelligence.grid_path_solver', 'maxSolverNodes', 40000)))
    ),
    botStepDelayTicks: Math.max(
      1,
      Math.min(30, Math.round(readNum(p, 'intelligence.grid_path_solver', 'botStepDelayTicks', 6)))
    ),
    viewportWidth: overrideWidth ?? 420,
    viewportHeight: overrideHeight ?? 520,
  };
}

/**
 * Shared layout geometry for 2D rendering and pointer hit-testing.
 */
export function getGridBoardRect(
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
  return getGridBoardGeometry(viewportWidth, viewportHeight, rows, cols);
}

function buildNumbersFromIndices(
  path: readonly number[],
  indices: Iterable<number>,
  totalCells: number
): number[] {
  const order = [...new Set(indices)].sort((a, b) => a - b);
  const numbers = new Array<number>(totalCells).fill(0);
  order.forEach((idx, k) => {
    const cell = path[idx];
    if (cell !== undefined) numbers[cell] = k + 1;
  });
  return numbers;
}

function isGridPuzzleSolved(
  puzzle: CircuitRunPuzzle,
  path: readonly number[],
  allowPartialCoverage: boolean,
  minCoverageRatio: number
): boolean {
  if (!allowPartialCoverage || minCoverageRatio >= 0.999) {
    return isSolved(puzzle, path as number[]);
  }
  const n = puzzle.rows * puzzle.cols;
  const minCells = Math.ceil(n * minCoverageRatio);
  if (path.length < minCells) return false;
  if (new Set(path).size !== path.length) return false;

  const walls = new Set(puzzle.walls.map(([a, b]) => wallKey(a, b)));
  const totalCheckpoints = lastNumber(puzzle);
  let next = 1;
  for (let i = 0; i < path.length; i++) {
    const c = path[i]!;
    if (i > 0) {
      const prev = path[i - 1]!;
      const dist =
        Math.abs(Math.floor(prev / puzzle.cols) - Math.floor(c / puzzle.cols)) +
        Math.abs((prev % puzzle.cols) - (c % puzzle.cols));
      if (dist !== 1 || walls.has(wallKey(prev, c))) return false;
    }
    const cp = puzzle.numbers[c] ?? 0;
    if (cp > 0) {
      if (cp !== next) return false;
      next++;
    }
  }
  return puzzle.numbers[path[path.length - 1]!] === totalCheckpoints && next > totalCheckpoints;
}

function generateParameterizedGridPuzzle(
  cfg: ResolvedGridPuzzleConfig,
  seedStr: string
): { puzzle: CircuitRunPuzzle; uniqueSolutionVerified: boolean } {
  const rows = cfg.gridSize;
  const cols = cfg.gridSize;
  const n = rows * cols;
  const rng = mulberry32(hashSeed(seedStr));
  const maxAttempts = n <= 36 ? 8 : 4;
  const solverCap = Math.min(cfg.maxSolverNodes, n <= 36 ? 25000 : 12000);

  let fallbackPuzzle: CircuitRunPuzzle | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const path = randomHamiltonianPath(rows, cols, rng);
    const pos = new Int32Array(n);
    path.forEach((cell, i) => {
      pos[cell] = i;
    });

    const way = new Set<number>([0, n - 1]);
    const gaps = Math.max(2, cfg.waypointCount - 1);
    for (let g = 1; g < gaps; g++) {
      const center = Math.round((g * (n - 1)) / gaps);
      const jitter = Math.round((rng() - 0.5) * ((n - 1) / gaps) * 0.5);
      way.add(Math.min(n - 2, Math.max(1, center + jitter)));
    }

    const walls: Wall[] = [];
    const wallSet = new Set<string>();

    // Collect legal candidate wall edges not traversed by the true solution
    const nonSolutionEdges: Wall[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * cols + c;
        if (c + 1 < cols) {
          const b = a + 1;
          if (Math.abs((pos[a] ?? 0) - (pos[b] ?? 0)) !== 1) nonSolutionEdges.push([a, b]);
        }
        if (r + 1 < rows) {
          const b = a + cols;
          if (Math.abs((pos[a] ?? 0) - (pos[b] ?? 0)) !== 1) nonSolutionEdges.push([a, b]);
        }
      }
    }

    // Seed initial requested walls deterministically
    for (let wIdx = 0; wIdx < cfg.wallCount && nonSolutionEdges.length > 0; wIdx++) {
      const pick = Math.floor(rng() * nonSolutionEdges.length);
      const edge = nonSolutionEdges.splice(pick, 1)[0]!;
      const k = wallKey(edge[0], edge[1]);
      if (!wallSet.has(k)) {
        wallSet.add(k);
        walls.push(edge);
      }
    }

    const initialNumbers = buildNumbersFromIndices(path, way, n);
    fallbackPuzzle = {
      game: 'circuit-run',
      level: rows <= 5 ? 'easy' : rows === 6 ? 'medium' : 'hard',
      seed: hashSeed(seedStr),
      rows,
      cols,
      numbers: initialNumbers,
      walls: walls.slice(),
      solution: path,
    };

    if (!cfg.enforceUniqueSolution) {
      return { puzzle: fallbackPuzzle, uniqueSolutionVerified: false };
    }

    for (let step = 0; step < 14; step++) {
      const numbers = buildNumbersFromIndices(path, way, n);
      const res = solvePaths(rows, cols, numbers, wallSet, 2, solverCap);

      if (!res.timeout && res.paths.length === 1) {
        return {
          puzzle: {
            game: 'circuit-run',
            level: rows <= 5 ? 'easy' : rows === 6 ? 'medium' : 'hard',
            seed: hashSeed(seedStr),
            rows,
            cols,
            numbers,
            walls,
            solution: path,
          },
          uniqueSolutionVerified: true,
        };
      }

      if (res.timeout || res.paths.length === 0) {
        const order = [...way].sort((a, b) => a - b);
        let bestGap = 0;
        let at = -1;
        for (let k = 1; k < order.length; k++) {
          const prev = order[k - 1]!;
          const curr = order[k]!;
          if (curr - prev > bestGap) {
            bestGap = curr - prev;
            at = Math.floor((curr + prev) / 2);
          }
        }
        if (at <= 0 || way.has(at)) break;
        way.add(at);
        continue;
      }

      const rival = res.paths.find((p) => p.some((cell, idx) => cell !== path[idx]));
      if (!rival) break;
      const diffIdx = rival.findIndex((cell, idx) => cell !== path[idx]);
      if (diffIdx > 0 && diffIdx < n - 1) {
        way.add(diffIdx);
        const rivalCell = rival[diffIdx];
        const rivalPos = rivalCell !== undefined ? pos[rivalCell] : undefined;
        if (rivalPos !== undefined && rivalPos > 0 && rivalPos < n - 1) {
          way.add(rivalPos);
        }
      } else {
        break;
      }
    }
  }

  return {
    puzzle: fallbackPuzzle!,
    uniqueSolutionVerified: false,
  };
}

export class GridPathPuzzleRuntime implements StudioWorldRuntimeInstance {
  private readonly cfg: ResolvedGridPuzzleConfig;
  private readonly rules: readonly BehaviorRuleNode[];
  private readonly plugins: readonly MechanicPlugin[];
  private readonly customPalette?: Partial<StudioScenePalette>;
  private readonly customBackdrop?: StudioWorldBackdrop;
  private readonly customWorld?: StudioWorldSpec;
  private readonly puzzle: CircuitRunPuzzle;
  private readonly uniqueSolutionVerified: boolean;
  private circuitState: CircuitRunState;
  private readonly state: StudioSimulationInternalState;
  private recentEvents: StudioSimulationEvent[] = [];

  constructor(pkg: GamePackageV2, options?: StudioSimulationOptions) {
    const stage = Math.max(1, Math.round(options?.stage ?? 1));
    this.cfg = buildGridConfig(pkg, options?.viewportWidth, options?.viewportHeight);
    this.rules = pkg.spec.behaviorRules ?? [];
    this.plugins = (pkg.spec.plugins ?? [])
      .map((ref) => getMechanicPlugin(ref.pluginId))
      .filter((p): p is MechanicPlugin => Boolean(p));
    this.customPalette = pkg.spec.assets.customPalette;
    this.customBackdrop = pkg.spec.assets.backdrop;
    this.customWorld = pkg.spec.assets.world;

    const seedStr = options?.seed ?? `${pkg.slug}:grid:stage-${stage}`;
    const generated = generateParameterizedGridPuzzle(this.cfg, seedStr);
    this.puzzle = generated.puzzle;
    this.uniqueSolutionVerified = generated.uniqueSolutionVerified;
    this.circuitState = createInitialState(this.puzzle);

    const rect = getGridBoardRect(
      this.cfg.viewportWidth,
      this.cfg.viewportHeight,
      this.puzzle.rows,
      this.puzzle.cols
    );
    const startCell = this.circuitState.path[0] ?? 0;
    const startCol = startCell % this.puzzle.cols;
    const startRow = Math.floor(startCell / this.puzzle.cols);

    this.state = {
      tick: 0,
      elapsedSec: 0,
      status: 'PLAYING',
      stage,
      score: 0,
      combo: 0,
      maxCombo: 0,
      perfectLandings: 0,
      barsCleared: 0,
      summitTargetBars: this.puzzle.rows * this.puzzle.cols,
      feverActive: false,
      feverRemainingTicks: 0,
      shieldCount: 0,
      viewportWidth: this.cfg.viewportWidth,
      viewportHeight: this.cfg.viewportHeight,
      cameraY: 0,
      hero: {
        x: rect.boardX + (startCol + 0.5) * rect.cellSize,
        y: rect.boardY + (startRow + 0.5) * rect.cellSize,
        vx: 0,
        vy: 0,
        width: Math.max(24, Math.round(rect.cellSize * 0.65)),
        height: Math.max(24, Math.round(rect.cellSize * 0.65)),
        state: 'idle',
        facing: 1,
        clawTimerMs: 0,
        tumbleAngleDeg: 0,
        onBarId: null,
      },
      coyoteRemainingMs: 0,
      jumpBufferRemainingMs: 0,
      bars: [],
      events: [],
      cues: [],
      outOfBoundsCount: 0,
      minObservedReactionMs: 350,
      nextBarId: 1,
      worldMode: 'grid_puzzle',
      gridPuzzle: null,
    };
  }

  private emit(type: string, payload?: Record<string, number | string | boolean>): void {
    this.state.events.push({ type, tick: this.state.tick, payload });
  }

  private syncHeroToPathHead(): void {
    const rect = getGridBoardRect(
      this.cfg.viewportWidth,
      this.cfg.viewportHeight,
      this.puzzle.rows,
      this.puzzle.cols
    );
    const path = this.circuitState.path;
    const head = path[path.length - 1] ?? 0;
    const prev = path[path.length - 2];
    const col = head % this.puzzle.cols;
    const row = Math.floor(head / this.puzzle.cols);
    const targetX = rect.boardX + (col + 0.5) * rect.cellSize;
    const targetY = rect.boardY + (row + 0.5) * rect.cellSize;
    if (prev !== undefined && col !== prev % this.puzzle.cols) {
      this.state.hero.facing = col > prev % this.puzzle.cols ? 1 : -1;
    }
    this.state.hero.x = targetX;
    this.state.hero.y = targetY;
  }

  private buildGridSnapshot(): StudioGridPuzzleSnapshot {
    const n = this.puzzle.rows * this.puzzle.cols;
    const problem =
      this.circuitState.status === 'stuck'
        ? check(this.puzzle, this.circuitState.path)
        : null;
    return {
      rows: this.puzzle.rows,
      cols: this.puzzle.cols,
      numbers: this.puzzle.numbers,
      walls: this.puzzle.walls,
      path: this.circuitState.path,
      solutionLength: this.puzzle.solution.length,
      uniqueSolutionVerified: this.uniqueSolutionVerified,
      nextCheckpoint: nextNumber(this.puzzle, this.circuitState.path),
      totalCheckpoints: lastNumber(this.puzzle),
      hintsUsed: this.circuitState.hintsUsed,
      maxHints: this.cfg.maxHints,
      moveCount: this.circuitState.moveCount,
      stuckMessage: problem?.message ?? null,
      stuckCells: problem?.cells ?? [],
      themeVariant: this.cfg.themeVariant,
      showHeroToken: this.cfg.showHeroToken,
      allowUndo: this.cfg.allowUndo,
      allowCutBacktrack: this.cfg.allowCutBacktrack,
      coverageRatio: Number((this.circuitState.path.length / Math.max(1, n)).toFixed(3)),
      minCoverageRatio: this.cfg.allowPartialCoverage ? this.cfg.minCoverageRatio : 1,
    };
  }

  public step(input: StudioSimulationInput = {}, dt = SIM_DT): StudioSimulationSnapshot {
    if (this.state.status !== 'PLAYING') {
      return this.getSnapshot();
    }

    this.state.tick += 1;
    this.state.elapsedSec = Number((this.state.tick * dt).toFixed(4));
    this.state.events = [];
    this.state.cues = [];

    for (const plugin of this.plugins) {
      plugin.onBeforeStep?.(this.state, dt);
    }

    if (this.state.feverRemainingTicks > 0) {
      this.state.feverRemainingTicks -= 1;
      this.state.feverActive = this.state.feverRemainingTicks > 0;
    }

    const cmd: StudioGridCommand | undefined = input.gridCommand;
    if (cmd) {
      const prevLen = this.circuitState.path.length;
      const prevCheckpoint = nextNumber(this.puzzle, this.circuitState.path);

      if (cmd.type === 'UNDO' && !this.cfg.allowUndo) {
        // Undo disabled by creator capability settings
      } else if (cmd.type === 'CUT' && !this.cfg.allowCutBacktrack) {
        // Direct backtrack cut disabled by creator capability settings
      } else if (cmd.type === 'HINT' && this.circuitState.hintsUsed >= this.cfg.maxHints) {
        // Max hints reached
      } else {
        const nextCircuit = applyGameCommand(this.circuitState, this.puzzle, cmd);
        this.circuitState = nextCircuit;

        if (cmd.type === 'STEP' && nextCircuit.path.length > prevLen) {
          this.state.score += 20;
          this.emit('puzzle.step_made', { cell: cmd.cell, length: nextCircuit.path.length });

          const newNextCp = nextNumber(this.puzzle, nextCircuit.path);
          if (newNextCp > prevCheckpoint) {
            this.state.combo = Math.min(8, this.state.combo + 1);
            this.state.maxCombo = Math.max(this.state.maxCombo, this.state.combo);
            this.state.score += 80 * Math.max(1, this.state.combo);
            this.emit('puzzle.checkpoint_linked', {
              checkpoint: prevCheckpoint,
              combo: this.state.combo,
            });
          }

          if (nextCircuit.status === 'stuck') {
            this.state.combo = 0;
            this.emit('puzzle.dead_end');
          }
        } else if (cmd.type === 'HINT' && nextCircuit.hintsUsed > 0) {
          this.state.combo = 0;
          this.emit('puzzle.hint_used', { hintsUsed: nextCircuit.hintsUsed });
        } else if (cmd.type === 'RESET') {
          this.state.score = 0;
          this.state.combo = 0;
        }

        const solvedNow = isGridPuzzleSolved(
          this.puzzle,
          this.circuitState.path,
          this.cfg.allowPartialCoverage,
          this.cfg.minCoverageRatio
        );
        if (solvedNow) {
          const hintBonus = Math.max(0, 200 - this.circuitState.hintsUsed * 60);
          this.state.score += 400 + hintBonus;
          this.state.status = 'WON';
          this.state.hero.state = 'celebrate';
          this.circuitState = { ...this.circuitState, status: 'won' };
          this.emit('puzzle.solved', {
            moves: this.circuitState.moveCount,
            hintsUsed: this.circuitState.hintsUsed,
          });
        }
      }
    }

    this.state.barsCleared = this.circuitState.path.length;
    this.syncHeroToPathHead();

    // Evaluate Level-2 Behavior Rules
    if (this.rules.length > 0 && this.state.events.length > 0) {
      const effects = evaluateBehaviorRules(
        this.state.events,
        {
          score: this.state.score,
          combo: this.state.combo,
          barsCleared: this.state.barsCleared,
          stage: this.state.stage,
          shieldCount: this.state.shieldCount,
        },
        this.rules
      );
      for (const eff of effects) {
        if (eff.type === 'add_score') {
          this.state.score += Math.max(0, Math.round(Number(eff.params.points) || 0));
        } else if (eff.type === 'increment_combo') {
          this.state.combo = Math.min(8, this.state.combo + 1);
          this.state.maxCombo = Math.max(this.state.maxCombo, this.state.combo);
        } else if (eff.type === 'reset_combo') {
          this.state.combo = 0;
        } else if (eff.type === 'emit_cue') {
          this.state.cues.push(String(eff.params.cue || 'cue'));
        } else if (eff.type === 'grant_shield') {
          this.state.shieldCount += Math.max(1, Math.round(Number(eff.params.count) || 1));
        } else if (eff.type === 'trigger_fever') {
          this.state.feverActive = true;
          this.state.feverRemainingTicks = Math.max(
            60,
            Math.round(Number(eff.params.ticks) || 180)
          );
        }
      }
    }

    for (const plugin of this.plugins) {
      plugin.onAfterStep?.(this.state, dt);
    }

    if (this.state.events.length > 0) {
      this.recentEvents = [...this.recentEvents, ...this.state.events].slice(-24);
    }

    return this.getSnapshot();
  }

  public getReplayHash(): string {
    const head = this.circuitState.path[this.circuitState.path.length - 1] ?? 0;
    const raw = [
      this.state.tick,
      this.state.status,
      this.state.score,
      this.circuitState.path.length,
      this.circuitState.moveCount,
      head,
    ].join(':');
    return hashSeed(raw).toString(16).padStart(8, '0');
  }

  public getSnapshot(): StudioSimulationSnapshot {
    const gridSnapshot = this.buildGridSnapshot();
    const snap: StudioSimulationSnapshot = {
      tick: this.state.tick,
      elapsedSec: this.state.elapsedSec,
      status: this.state.status,
      stage: this.state.stage,
      score: this.state.score,
      combo: this.state.combo,
      maxCombo: this.state.maxCombo,
      perfectLandings: this.state.perfectLandings,
      barsCleared: this.state.barsCleared,
      summitTargetBars: this.state.summitTargetBars,
      feverActive: this.state.feverActive,
      shieldCount: this.state.shieldCount,
      viewportWidth: this.state.viewportWidth,
      viewportHeight: this.state.viewportHeight,
      cameraY: 0,
      hero: { ...this.state.hero },
      bars: [],
      recentEvents: this.recentEvents,
      cues: [...this.state.cues],
      worldMode: 'grid_puzzle',
      driverId: 'grid_puzzle',
      controlProfile: 'grid_puzzle',
      gridPuzzle: gridSnapshot,
    };
    snap.scene = buildGridPuzzleSceneIR(
      snap,
      this.customPalette,
      this.customBackdrop,
      this.customWorld
    );
    return snap;
  }

  public getCoPilotInput(): StudioSimulationInput | undefined {
    if (this.state.tick % this.cfg.botStepDelayTicks !== 0) {
      return undefined;
    }
    const cmd = this.getCoPilotNextCommand();
    return cmd ? { gridCommand: cmd } : undefined;
  }

  public getCoPilotNextCommand(): StudioGridCommand | undefined {
    const current = this.circuitState.path;
    let k = 0;
    while (k < current.length && current[k] === this.puzzle.solution[k]) {
      k++;
    }
    if (k < current.length) {
      return { type: 'UNDO' };
    }
    const nextCell = this.puzzle.solution[k];
    return nextCell !== undefined ? { type: 'STEP', cell: nextCell } : undefined;
  }

  public runHeadlessBot(
    durationSec = 60,
    skillTier: 'novice' | 'skilled' = 'skilled'
  ): StudioHeadlessBotResult {
    const totalTicks = Math.max(60, Math.round(durationSec / SIM_DT));
    const stepCadence =
      skillTier === 'skilled'
        ? Math.max(1, Math.min(8, this.cfg.botStepDelayTicks))
        : Math.max(2, Math.min(10, this.cfg.botStepDelayTicks + 2));

    for (let t = 0; t < totalTicks && this.state.status === 'PLAYING'; t++) {
      let cmd: StudioGridCommand | undefined;
      if (t % stepCadence === 0) {
        if (skillTier === 'novice' && t > 0 && t % (stepCadence * 7) === 0 && this.circuitState.history.length > 2) {
          cmd = { type: 'UNDO' };
        } else {
          cmd = this.getCoPilotNextCommand();
        }
      }
      this.step(cmd ? { gridCommand: cmd } : {}, SIM_DT);
    }

    const solved = this.state.status === 'WON';
    const failureReasons: string[] = [];
    if (!Number.isFinite(this.state.score)) {
      failureReasons.push('NaN detected in grid puzzle score.');
    }

    return {
      ticks: this.state.tick,
      elapsedSec: this.state.elapsedSec,
      status: this.state.status,
      score: this.state.score,
      barsCleared: this.circuitState.path.length,
      maxCombo: this.state.maxCombo,
      perfectLandings: 0,
      minObservedReactionMs: this.state.minObservedReactionMs,
      outOfBoundsCount: 0,
      nanDetected: !Number.isFinite(this.state.score),
      replayHash: this.getReplayHash(),
      failureReasons,
      worldMode: 'grid_puzzle',
      puzzleSolved: solved,
      uniqueSolutionVerified: this.uniqueSolutionVerified,
      movesTaken: this.circuitState.moveCount,
    };
  }
}
