import { fail, ok, type Outcome } from '../shared/result';
import type {
  AppliedStep, Operator, SolutionStep, TargetSixCommand, TargetSixPuzzle, TargetSixState, Tile,
} from './types';

/** All tile values are positive integers. Invalid operations return null. */
export function applyOperator(a: number, b: number, op: Operator): number | null {
  switch (op) {
    case '+': return a + b;
    case '*': return a * b;
    case '-': return a - b > 0 ? a - b : null;
    case '/': return b !== 0 && a % b === 0 ? a / b : null;
  }
}

export function createInitialState(puzzle: TargetSixPuzzle): TargetSixState {
  const tiles: Tile[] = puzzle.numbers.map((value, i) => ({ id: i + 1, value }));
  let bestValue = tiles[0]?.value ?? 0;
  let bestDistance = Math.abs(bestValue - puzzle.target);
  for (const t of tiles) {
    const d = Math.abs(t.value - puzzle.target);
    if (d < bestDistance) { bestDistance = d; bestValue = t.value; }
  }
  return {
    seed: puzzle.seed, difficulty: puzzle.difficulty, numbers: [...puzzle.numbers],
    target: puzzle.target, parSteps: puzzle.parSteps, tiles, nextTileId: tiles.length + 1,
    steps: [], bestValue, bestDistance, status: 'playing',
  };
}

export function reduce(state: TargetSixState, cmd: TargetSixCommand): Outcome<TargetSixState> {
  if (state.status === 'finished') return fail('finished', 'This puzzle is already finished.');

  switch (cmd.type) {
    case 'combine': {
      const ta = state.tiles.find((t) => t.id === cmd.a);
      const tb = state.tiles.find((t) => t.id === cmd.b);
      if (!ta || !tb) return fail('unknown-tile', 'Tile not found.');
      if (ta.id === tb.id) return fail('same-tile', 'Pick two different tiles.');
      const result = applyOperator(ta.value, tb.value, cmd.op);
      if (result === null) {
        return fail('invalid-operation', `${ta.value} ${cmd.op} ${tb.value} is not allowed.`);
      }
      const resultId = state.nextTileId;
      const step: AppliedStep = {
        aId: ta.id, bId: tb.id, aValue: ta.value, bValue: tb.value, op: cmd.op, result, resultId,
      };
      const distance = Math.abs(result - state.target);
      const improved = distance < state.bestDistance;
      const exact = result === state.target;
      return ok({
        ...state,
        tiles: [...state.tiles.filter((t) => t.id !== ta.id && t.id !== tb.id), { id: resultId, value: result }],
        nextTileId: resultId + 1,
        steps: [...state.steps, step],
        bestValue: improved ? result : state.bestValue,
        bestDistance: improved ? distance : state.bestDistance,
        status: exact ? 'finished' : 'playing',
        ...(exact ? { finishedBy: 'exact' as const } : {}),
      });
    }
    case 'undo': {
      const last = state.steps[state.steps.length - 1];
      if (!last) return fail('nothing-to-undo', 'Nothing to undo.');
      const tiles = [
        ...state.tiles.filter((t) => t.id !== last.resultId),
        { id: last.aId, value: last.aValue },
        { id: last.bId, value: last.bValue },
      ].sort((x, y) => x.id - y.id);
      return ok({ ...state, tiles, nextTileId: last.resultId, steps: state.steps.slice(0, -1) });
    }
    case 'reset': {
      if (state.steps.length === 0) return fail('nothing-to-reset', 'Already at the start.');
      const tiles = state.numbers.map((value, i) => ({ id: i + 1, value }));
      return ok({ ...state, tiles, nextTileId: tiles.length + 1, steps: [] });
    }
    case 'submit':
      return ok({ ...state, status: 'finished', finishedBy: 'submit' });
  }
}

/** Number of steps that actually contributed to tile `finalId` (ignores dead-end experiments). */
export function chainLength(steps: readonly AppliedStep[], finalId: number): number {
  const byResult = new Map(steps.map((s) => [s.resultId, s]));
  const seen = new Set<number>();
  const stack = [finalId];
  while (stack.length) {
    const id = stack.pop() as number;
    const s = byResult.get(id);
    if (s && !seen.has(id)) { seen.add(id); stack.push(s.aId, s.bId); }
  }
  return seen.size;
}

/** Turn a value-based solution into tile-id commands for this state (hints, tests, replays). */
export function commandsForSolution(
  initial: TargetSixState, solution: readonly SolutionStep[],
): Outcome<TargetSixCommand[]> {
  let state = initial;
  const commands: TargetSixCommand[] = [];
  for (const s of solution) {
    const ta = state.tiles.find((t) => t.value === s.a);
    const tb = state.tiles.find((t) => t.value === s.b && t.id !== ta?.id);
    if (!ta || !tb) return fail('bad-solution', 'Solution does not fit this state.');
    const cmd: TargetSixCommand = { type: 'combine', a: ta.id, b: tb.id, op: s.op };
    const next = reduce(state, cmd);
    if (!next.ok) return next;
    state = next.value;
    commands.push(cmd);
  }
  return ok(commands);
}
