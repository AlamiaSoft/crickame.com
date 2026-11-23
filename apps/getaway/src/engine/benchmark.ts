import { sharedBotEngine } from './botEngine';
import { TableMemoryManager } from './botMemory';
import { createSeededRng } from './deck';
import { applyMove, createGameState } from './gameEngine';
import {
  BenchmarkReport,
  BotTier,
  GameConfig,
  SeatBenchmarkStats,
  TierBenchmarkSummary,
} from './types';

export interface BenchmarkProgress {
  completed: number;
  total: number;
}

const MAX_TURNS_SAFETY = 450;

/**
 * Runs a single headless Bhabhi game to completion using deterministic bots
 * for all seats (Seat 0 runs as a bot using seatTiers[0]).
 */
export function runSingleHeadlessGame(
  config: GameConfig,
  seed: number
): {
  bhabhiId: number;
  firstEscapeId: number | null;
  escapeTurns: (number | null)[];
  thullasDelivered: number[];
  seatNames: string[];
  seatTiers: BotTier[];
} {
  const simConfig: GameConfig = {
    ...config,
    seat0Mode: 'bot',
  };

  const rng = createSeededRng(seed);
  let state = createGameState(simConfig, rng);
  const memoryManager = new TableMemoryManager(simConfig.playerCount);

  let guard = 0;
  while (!state.isGameOver && guard < MAX_TURNS_SAFETY) {
    guard += 1;
    const actorId = state.currentTurnId;
    const player = state.players[actorId];
    const mem = memoryManager.getSeatMemory(actorId);
    const decision = sharedBotEngine.chooseMove(
      state,
      actorId,
      player.tier,
      mem,
      player.expertisePct
    );
    const nextState = applyMove(state, decision.card.id);
    memoryManager.observeMove(state, decision.card, nextState);
    state = nextState;
  }

  let bhabhiId = state.bhabhiId;
  if (bhabhiId === null) {
    // Safety fallback if turn limit reached (extremely rare cyclic draw under Must-Lead)
    let maxCards = -1;
    bhabhiId = 0;
    for (const p of state.players) {
      if (!p.escaped && p.hand.length > maxCards) {
        maxCards = p.hand.length;
        bhabhiId = p.id;
      }
    }
  }

  const firstEscaper = state.players.find((p) => p.escapeOrder === 1);

  return {
    bhabhiId,
    firstEscapeId: firstEscaper ? firstEscaper.id : null,
    escapeTurns: state.players.map((p) => p.escapeTurn),
    thullasDelivered: state.players.map((p) => p.thullasDelivered),
    seatNames: state.players.map((p) => p.name),
    seatTiers: state.players.map((p) => p.tier),
  };
}

/**
 * Runs a batch headless benchmark (50, 200, or 500 games) in small non-blocking chunks
 * so the browser remains smoothly interactive and reports live progress.
 */
export async function runBenchmarkBatch(
  config: GameConfig,
  totalGames: number,
  onProgress?: (progress: BenchmarkProgress) => void,
  signal?: AbortSignal
): Promise<BenchmarkReport> {
  const startTime = performance.now();
  const n = config.playerCount;
  const bhabhiLosses = new Array<number>(n).fill(0);
  const firstEscapes = new Array<number>(n).fill(0);
  const escapeTurnSums = new Array<number>(n).fill(0);
  const escapeCounts = new Array<number>(n).fill(0);
  const thullasDelivered = new Array<number>(n).fill(0);
  let seatNames: string[] = [];
  let seatTiers: BotTier[] = [];

  const baseSeed = Date.now() & 0x7fffffff;
  const chunkSize = totalGames >= 200 ? 10 : 5;
  let completed = 0;

  while (completed < totalGames) {
    if (signal?.aborted) {
      throw new DOMException('Benchmark cancelled', 'AbortError');
    }

    const end = Math.min(totalGames, completed + chunkSize);
    for (let i = completed; i < end; i++) {
      const res = runSingleHeadlessGame(config, baseSeed + i * 7919);
      if (seatNames.length === 0) {
        seatNames = res.seatNames;
        seatTiers = res.seatTiers;
      }
      bhabhiLosses[res.bhabhiId] += 1;
      if (res.firstEscapeId !== null) {
        firstEscapes[res.firstEscapeId] += 1;
      }
      for (let s = 0; s < n; s++) {
        const et = res.escapeTurns[s];
        if (et !== null) {
          escapeTurnSums[s] += et;
          escapeCounts[s] += 1;
        }
        thullasDelivered[s] += res.thullasDelivered[s];
      }
    }

    completed = end;
    onProgress?.({ completed, total: totalGames });

    // Yield back to browser paint cycle
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  const seats: SeatBenchmarkStats[] = Array.from({ length: n }, (_, s) => ({
    seatId: s,
    name: seatNames[s] ?? `Seat ${s + 1}`,
    tier: seatTiers[s] ?? config.seatTiers[s] ?? 'tactical',
    gamesPlayed: totalGames,
    bhabhiLosses: bhabhiLosses[s],
    bhabhiLossPct: (bhabhiLosses[s] / totalGames) * 100,
    firstEscapes: firstEscapes[s],
    firstEscapePct: (firstEscapes[s] / totalGames) * 100,
    avgTurnsToEscape:
      escapeCounts[s] > 0 ? escapeTurnSums[s] / escapeCounts[s] : 0,
    totalThullasDelivered: thullasDelivered[s],
  }));

  // Aggregate by BotTier
  const tiersOrder: BotTier[] = ['grandmaster', 'tactical', 'casual'];
  const byTier: TierBenchmarkSummary[] = [];

  for (const tier of tiersOrder) {
    const group = seats.filter((s) => s.tier === tier);
    if (group.length === 0) continue;
    byTier.push({
      tier,
      seatCount: group.length,
      avgBhabhiLossPct:
        group.reduce((sum, s) => sum + s.bhabhiLossPct, 0) / group.length,
      avgFirstEscapePct:
        group.reduce((sum, s) => sum + s.firstEscapePct, 0) / group.length,
      avgTurnsToEscape:
        group.reduce((sum, s) => sum + s.avgTurnsToEscape, 0) / group.length,
    });
  }

  return {
    totalGames,
    playerCount: n,
    rules: { ...config.rules },
    durationMs: Math.round(performance.now() - startTime),
    seats,
    byTier,
  };
}
