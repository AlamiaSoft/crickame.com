import type { GameAdapter, GameContext, GameManifest } from '@crickiq/game-engine';

export interface MinefieldConfig {
  id: string; schemaVersion: number; date: string; rows: number; columns: number;
  mineCount: number; difficulty: 'easy' | 'medium' | 'hard'; seed: number;
}
export interface MinefieldState { revealed: number[]; flagged: number[]; clues: Record<string, number>; status: 'playing' | 'won' | 'lost'; }
export type MinefieldCommand = { type: 'reveal'; cell: number } | { type: 'flag'; cell: number };

export const MINEFIELD_MANIFEST: GameManifest = {
  id: 'minefield', slug: 'minefield', name: 'Minefield',
  description: 'Reveal the safe cells. Use number clues to avoid the hidden mines.',
  version: '1.0.0', contractVersion: 1, status: 'active', mode: 'daily',
  audience: 'general', category: 'logic',
  difficulty: ['easy', 'medium', 'hard'], estimatedMinutes: 4
};

function hash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619) >>> 0;
  return h || 1;
}
function random(seed: number) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
}
export function createDailyMinefield(date: string): MinefieldConfig {
  const parsed = new Date(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0,10) !== date) throw new Error('Invalid UTC challenge date.');
  const seed = hash('minefield:' + date);
  const config = { id: 'minefield-' + date, schemaVersion: 1, date, rows: 8, columns: 8, mineCount: 10, difficulty: 'medium' as const } as MinefieldConfig;
  Object.defineProperty(config, 'seed', { value: seed, enumerable: false, writable: false });
  return config;
}
export function minefieldLayout(config: MinefieldConfig): number[] {
  const total = config.rows * config.columns;
  const values = Array.from({length: total-1}, (_, i) => i+1);
  const rng = random(config.seed);
  for (let i = values.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [values[i], values[j]] = [values[j]!, values[i]!]; }
  return values.slice(0, config.mineCount).sort((a,b) => a-b);
}
export function adjacentMineCount(config: MinefieldConfig, mines: number[], cell: number): number {
  const row = Math.floor(cell / config.columns), col = cell % config.columns;
  let count = 0;
  for (let r = Math.max(0,row-1); r <= Math.min(config.rows-1,row+1); r++)
    for (let c = Math.max(0,col-1); c <= Math.min(config.columns-1,col+1); c++)
      if ((r !== row || c !== col) && mines.includes(r * config.columns + c)) count++;
  return count;
}
export function validateMinefieldState(config: MinefieldConfig, state: MinefieldState, complete = false) {
  const errors: string[] = [], total = config.rows * config.columns;
  if (!state || !Array.isArray(state.revealed) || !Array.isArray(state.flagged) || !state.clues || typeof state.clues !== 'object') return {valid:false, errors:['Invalid game state.']};
  if (state.revealed.length > total || state.flagged.length > total) errors.push('Too many cells in state.');
  if (new Set(state.revealed).size !== state.revealed.length || new Set(state.flagged).size !== state.flagged.length) errors.push('Duplicate cells are not allowed.');
  for (const cell of [...state.revealed, ...state.flagged]) if (!Number.isInteger(cell) || cell < 0 || cell >= total) errors.push('Cell is outside the board.');
  if (state.revealed.some((cell) => state.flagged.includes(cell))) errors.push('A cell cannot be both revealed and flagged.');
  if (!['playing','won','lost'].includes(state.status)) errors.push('Invalid game status.');
  if (complete && state.status === 'playing') errors.push('The board is not finished.');
  return {valid: errors.length === 0, errors};
}
export const MinefieldAdapter: GameAdapter<MinefieldConfig, MinefieldState, MinefieldCommand> = {
  manifest: MINEFIELD_MANIFEST,
  createInitialState: (config) => ({revealed:[0], flagged:[], clues:{'0':adjacentMineCount(config,minefieldLayout(config),0)}, status:'playing'}),
  applyCommand: (state, command, config) => {
    if (state.status !== 'playing') return {accepted:false,state,complete:false,reason:'This board is already finished.'};
    const cell = command.cell, total = config.rows * config.columns;
    if (!Number.isInteger(cell) || cell < 0 || cell >= total) return {accepted:false,state,complete:false,reason:'Cell is outside the board.'};
    if (command.type === 'flag') {
      if (state.revealed.includes(cell)) return {accepted:false,state,complete:false,reason:'A revealed cell cannot be flagged.'};
      const flagged = state.flagged.includes(cell) ? state.flagged.filter(x=>x!==cell) : [...state.flagged,cell];
      return {accepted:true,state:{...state,flagged},complete:false};
    }
    if (state.revealed.includes(cell) || state.flagged.includes(cell)) return {accepted:false,state,complete:false,reason:'That cell is not available.'};
    const mines = minefieldLayout(config);
    if (mines.includes(cell)) return {accepted:true,state:{...state,revealed:[...state.revealed,cell],status:'lost'},complete:true};
    const revealed = [...state.revealed,cell];
    const clues = {...state.clues, [String(cell)]: adjacentMineCount(config, mines, cell)};
    const safeTotal = total - config.mineCount;
    const won = revealed.length === safeTotal;
    return {accepted:true,state:{revealed,flagged:state.flagged.filter(x=>x!==cell),clues,status:won?'won':'playing'},complete:won};
  },
  validateProgress: (state,config) => {
    const base = validateMinefieldState(config,state,false);
    if (!base.valid) return base;
    const mines = minefieldLayout(config);
    const safeRevealed = state.revealed.filter(cell => !mines.includes(cell));
    if (Object.keys(state.clues).length !== safeRevealed.length || safeRevealed.some(cell => state.clues[String(cell)] !== adjacentMineCount(config,mines,cell))) return {valid:false,errors:['Minefield clue data is invalid.']};
    if (state.status === 'playing' && state.revealed.some(cell=>mines.includes(cell))) return {valid:false,errors:['A revealed cell cannot contain a mine while the game is active.']};
    if (state.status === 'lost' && !state.revealed.some(cell=>mines.includes(cell))) return {valid:false,errors:['A lost game must reveal a mine.']};
    return base;
  },
  validateCompletion: (state,config) => {
    const base = validateMinefieldState(config,state,true);
    if (!base.valid) return base;
    const mines = minefieldLayout(config);
    const safeRevealed = state.revealed.filter(cell => !mines.includes(cell));
    if (Object.keys(state.clues).length !== safeRevealed.length || safeRevealed.some(cell => state.clues[String(cell)] !== adjacentMineCount(config,mines,cell))) return {valid:false,errors:['Minefield clue data is invalid.']};
    if (state.status === 'won' && (state.revealed.some(cell=>mines.includes(cell)) || state.revealed.length !== config.rows*config.columns-config.mineCount)) return {valid:false,errors:['Not all safe cells have been revealed.']};
    if (state.status === 'lost' && !state.revealed.some(cell=>mines.includes(cell))) return {valid:false,errors:['The loss state is not valid.']};
    return base;
  },
  calculateScore: (state,_config,context:GameContext) => {
    const seconds = Math.max(0,Math.min(86400,(Date.parse(context.now)-Date.parse(context.startedAt||context.now))/1000));
    return state.status === 'lost' ? 0 : Math.max(100,1000-Math.floor(seconds)*2-state.flagged.length*2);
  }
};
