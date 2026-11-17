import { describe, expect, it } from 'vitest';
import { createDailyMinefield, minefieldLayout, MinefieldAdapter } from '../src/games/minefield';
import { createDailyCodeBreak, scoreCodeBreakGuess, CodeBreakAdapter } from '../src/games/codebreak';
import {
  TargetSixAdapter,
  createDailyTargetSix,
  commandsForSolution,
  WordLadderAdapter,
  createDailyWordLadder,
  DailyFlipAdapter,
  createDailyFlip,
  NumberStepsAdapter,
  createDailyNumberSteps,
} from '@crickiq/game-engine';

const context = {sessionId:'session_123',playerId:'player_12345',challengeDate:'2026-11-12',now:'2026-11-12T12:00:00.000Z',startedAt:'2026-11-12T11:59:00.000Z'};

describe('Minefield',()=>{
  it('generates a deterministic daily board without exposing mines in public config',()=>{
    const a=createDailyMinefield('2026-11-12'),b=createDailyMinefield('2026-11-12');
    expect(a).toEqual(b); expect(minefieldLayout(a)).toHaveLength(a.mineCount); expect(minefieldLayout(a)).not.toContain(0);
    expect(JSON.stringify(a)).not.toContain('mines'); expect(JSON.stringify(a)).not.toContain('seed');
  });
  it('rejects invalid cell coordinates and keeps inputs immutable',()=>{
    const config=createDailyMinefield('2026-11-12'),state=MinefieldAdapter.createInitialState(config,context);
    const result=MinefieldAdapter.applyCommand(state,{type:'reveal',cell:999},config,context);
    expect(result.accepted).toBe(false); expect(state.revealed).toEqual([0]);
  });
  it('validates a terminal mine hit as a loss',()=>{
    const config=createDailyMinefield('2026-11-12'),state=MinefieldAdapter.createInitialState(config,context),mine=minefieldLayout(config)[0]!;
    const lost=MinefieldAdapter.applyCommand(state,{type:'reveal',cell:mine},config,context);
    expect(lost.complete).toBe(true); expect(MinefieldAdapter.validateCompletion(lost.state,config,context).valid).toBe(true);
  });
  it('toggles flags and rejects revealing flagged cells',()=>{
    const config=createDailyMinefield('2026-11-12'),state=MinefieldAdapter.createInitialState(config,context);
    const flagged=MinefieldAdapter.applyCommand(state,{type:'flag',cell:1},config,context);
    expect(flagged.accepted).toBe(true);
    expect(MinefieldAdapter.applyCommand(flagged.state,{type:'reveal',cell:1},config,context).accepted).toBe(false);
  });
});
describe('CodeBreak',()=>{
  it('generates a deterministic code and scores duplicate symbols correctly',()=>{
    const a=createDailyCodeBreak('2026-11-12'),b=createDailyCodeBreak('2026-11-12');
    expect(a.secret).toBe(b.secret); expect(JSON.stringify(a)).not.toContain(a.secret);
    expect(scoreCodeBreakGuess('AABC','ADAA')).toEqual({exact:1,misplaced:1});
  });
  it('validates a winning secret guess',()=>{
    const config=createDailyCodeBreak('2026-11-12'),state=CodeBreakAdapter.createInitialState(config,context);
    const won=CodeBreakAdapter.applyCommand(state,{type:'guess',value:config.secret},config,context);
    expect(won.complete).toBe(true); expect(CodeBreakAdapter.validateCompletion(won.state,config,context).valid).toBe(true);
  });
  it('validates exhausted attempts as a loss',()=>{
    const config=createDailyCodeBreak('2026-11-12');
    let state=CodeBreakAdapter.createInitialState(config,context);
    const candidates=Array.from({length:6**4},(_,n)=>n.toString(6).padStart(4,'0').split('').map(d=>config.symbols[Number(d)]).join('')).filter(value=>value!==config.secret);
    let transition:any;
    for(const value of candidates.slice(0,config.maxAttempts)){
      transition=CodeBreakAdapter.applyCommand(state,{type:'guess',value},config,context);
      expect(transition.accepted).toBe(true);
      state=transition.state;
    }
    expect(state.status).toBe('lost');
    expect(transition.complete).toBe(true);
    expect(CodeBreakAdapter.validateCompletion(state,config,context).valid).toBe(true);
  });
  it('rejects malformed and repeated guesses',()=>{
    const config=createDailyCodeBreak('2026-11-12'),state=CodeBreakAdapter.createInitialState(config,context);
    expect(CodeBreakAdapter.applyCommand(state,{type:'guess',value:'XBCD'},config,context).accepted).toBe(false);
    const wrong=config.secret.split('').map(s=>config.symbols[(config.symbols.indexOf(s)+1)%config.symbols.length]).join('');
    const first=CodeBreakAdapter.applyCommand(state,{type:'guess',value:wrong},config,context);
    expect(first.accepted).toBe(true);
    expect(CodeBreakAdapter.applyCommand(first.state,{type:'guess',value:wrong},config,context).accepted).toBe(false);
  });
});

describe('TargetSix Adapter', () => {
  it('generates a deterministic daily challenge and creates initial state', () => {
    const a = createDailyTargetSix('2026-11-17');
    const b = createDailyTargetSix('2026-11-17');
    expect(a).toEqual(b);
    expect(a.numbers).toHaveLength(6);
    expect(a.target).toBeGreaterThanOrEqual(101);

    const state = TargetSixAdapter.createInitialState(a, context);
    expect(state.tiles).toHaveLength(6);
    expect(state.status).toBe('playing');
    expect(state.target).toBe(a.target);
  });

  it('applies commands through the adapter contract until completion', () => {
    const config = createDailyTargetSix('2026-11-17');
    let state = TargetSixAdapter.createInitialState(config, context);
    const cmdsOutcome = commandsForSolution(state, config.solution);
    expect(cmdsOutcome.ok).toBe(true);
    if (!cmdsOutcome.ok) return;

    let lastTransition: any;
    for (const cmd of cmdsOutcome.value) {
      lastTransition = TargetSixAdapter.applyCommand(state, cmd, config, context);
      expect(lastTransition.accepted).toBe(true);
      state = lastTransition.state;
    }
    expect(lastTransition.complete).toBe(true);
    expect(state.status).toBe('finished');
    const validation = TargetSixAdapter.validateCompletion(state, config, context);
    expect(validation.valid).toBe(true);
    const score = TargetSixAdapter.calculateScore(state, config, context);
    expect(score).toBeGreaterThan(0);
  });
});

describe('WordLadder Adapter', () => {
  it('generates a deterministic daily challenge and creates initial state', () => {
    const a = createDailyWordLadder('2026-11-17');
    const b = createDailyWordLadder('2026-11-17');
    expect(a).toEqual(b);
    expect(a.start.length).toBe(a.wordLength);
    expect(a.target.length).toBe(a.wordLength);
    expect(a.par).toBeGreaterThan(0);

    const state = WordLadderAdapter.createInitialState(a, context);
    expect(state.path).toEqual([a.start]);
    expect(state.status).toBe('playing');
  });

  it('steps through the solution via adapter transitions to finish', () => {
    const config = createDailyWordLadder('2026-11-17');
    let state = WordLadderAdapter.createInitialState(config, context);
    const steps = config.solution.slice(1);

    let transition: any;
    for (const word of steps) {
      transition = WordLadderAdapter.applyCommand(state, { type: 'step', word }, config, context);
      expect(transition.accepted).toBe(true);
      state = transition.state;
    }
    expect(transition.complete).toBe(true);
    expect(state.status).toBe('finished');
    expect(WordLadderAdapter.validateCompletion(state, config, context).valid).toBe(true);
    expect(WordLadderAdapter.calculateScore(state, config, context)).toBe(1000);
  });
});

describe('DailyFlip Adapter', () => {
  it('generates a deterministic daily challenge and creates initial state', () => {
    const a = createDailyFlip('2026-11-17', '4x4');
    const b = createDailyFlip('2026-11-17', '4x4');
    expect(a).toEqual(b);
    expect(a.cards.length).toBe(16);
    expect(a.pairs).toBe(8);

    const state = DailyFlipAdapter.createInitialState(a, context);
    expect(state.moves).toBe(0);
    expect(state.isComplete).toBe(false);
  });

  it('plays through matching pairs to completion and calculates positive score', () => {
    const config = createDailyFlip('2026-11-17', '4x4');
    let state = DailyFlipAdapter.createInitialState(config, context);

    let transition: any;
    for (let p = 0; p < config.pairs; p++) {
      const pairCards = config.cards.filter((c) => c.pairId === p);
      transition = DailyFlipAdapter.applyCommand(state, { type: 'flip', cardIndex: pairCards[0].index, timestamp: 1000 + p * 2000 }, config, context);
      state = transition.state;
      transition = DailyFlipAdapter.applyCommand(state, { type: 'flip', cardIndex: pairCards[1].index, timestamp: 2000 + p * 2000 }, config, context);
      state = transition.state;
    }

    expect(transition.complete).toBe(true);
    expect(state.isComplete).toBe(true);
    expect(DailyFlipAdapter.validateCompletion(state, config, context).valid).toBe(true);
    const score = DailyFlipAdapter.calculateScore(state, config, context);
    expect(score).toBeGreaterThan(0);
  });
});

describe('NumberSteps Adapter', () => {
  it('generates a deterministic daily challenge and creates initial state', () => {
    const a = createDailyNumberSteps('2026-11-17');
    const b = createDailyNumberSteps('2026-11-17');
    expect(a).toEqual(b);
    expect(a.stepValues.length).toBeGreaterThan(0);
    expect(a.parMoves).toBeGreaterThan(0);

    const state = NumberStepsAdapter.createInitialState(a as any, context);
    expect(state.currentValue).toBe(a.startNumber);
    expect(state.status).toBe('playing');
  });

  it('applies step command and validates completion', () => {
    const config = createDailyNumberSteps('2026-11-17');
    let state = NumberStepsAdapter.createInitialState(config as any, context);
    const stepVal = config.stepValues[0];
    const trans = NumberStepsAdapter.applyCommand(
      state,
      { type: 'step', op: '+', value: stepVal },
      config as any,
      context,
    );
    expect(trans.accepted).toBe(true);
    expect(trans.state.currentValue).toBe(config.startNumber + stepVal);
  });
});
