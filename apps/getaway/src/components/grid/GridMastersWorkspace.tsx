import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Cpu,
  Crown,
  Grid3x3,
  Lock,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type { Difficulty as CircuitDifficulty } from '../../engine/circuitRunEngine';
import { GRIDLOCK_ISO_LEVELS } from '@grid-engine/gridlock-iso';
import {
  generatePrismPulseBoard,
  PRISM_PULSE_TIERS,
} from '@grid-engine/prism-pulse';
import {
  buildDailyBundle,
  buildSafeCircuitPuzzle,
  customRecordToGridlockLevel,
  getLast7UtcDates,
  getUtcDateString,
  useGridMasters,
} from '../../hooks/useGridMasters';
import type {
  CustomGridPuzzleRecord,
  CustomPrismPayload,
  GridChallengeRecord,
  GridGameId,
} from '../../server/gridStore';
import { CircuitRunBoard } from './CircuitRunBoard';
import { GridLockBoard, type GridSolvePayload } from './GridLockBoard';
import { PrismPulseBoard } from './PrismPulseBoard';
import { PuzzleCreatorView } from './PuzzleCreatorView';

export type GridMastersTab = 'daily' | 'gridlock' | 'prism' | 'circuit' | 'create';

interface GridMastersWorkspaceProps {
  activeTab: GridMastersTab;
  onSelectTab: (tab: GridMastersTab) => void;
  clientId: string;
  playerName: string;
  hasClubPass: boolean;
  incomingCode: string | null;
  onClearIncomingCode: () => void;
  onOpenPass: () => void;
}

export const GridMastersWorkspace: React.FC<GridMastersWorkspaceProps> = ({
  activeTab,
  onSelectTab,
  clientId,
  playerName,
  hasClubPass,
  incomingCode,
  onClearIncomingCode,
  onOpenPass,
}) => {
  const gm = useGridMasters(clientId, playerName);

  const [dailySlot, setDailySlot] = useState<GridGameId>('gridlock');
  const [gridlockIdx, setGridlockIdx] = useState(0);
  const [prismTierIdx, setPrismTierIdx] = useState(0);
  const [prismSeedCounter, setPrismSeedCounter] = useState(1);
  const [circuitDifficulty, setCircuitDifficulty] = useState<CircuitDifficulty>('easy');
  const [circuitSeed, setCircuitSeed] = useState(104729);

  const [activeCustomPuzzle, setActiveCustomPuzzle] =
    useState<CustomGridPuzzleRecord | null>(null);
  const [activeChallenge, setActiveChallenge] = useState<GridChallengeRecord | null>(null);
  const [challengeError, setChallengeError] = useState<string | null>(null);

  const todayUtc = getUtcDateString(0);
  const archiveDates = useMemo(() => getLast7UtcDates(), []);

  useEffect(() => {
    if (!incomingCode) return;
    let cancelled = false;
    setChallengeError(null);

    void gm.resolveCode(incomingCode).then((resolved) => {
      if (cancelled) return;
      if (!resolved) {
        setChallengeError(`Code "${incomingCode}" was not found or has expired.`);
        return;
      }

      if (resolved.kind === 'custom') {
        setActiveChallenge(null);
        setActiveCustomPuzzle(resolved.puzzle);
        onSelectTab(resolved.puzzle.gameId === 'gridlock' ? 'gridlock' : 'prism');
        return;
      }

      const ch = resolved.challenge;
      setActiveChallenge(ch);
      if (resolved.customPuzzle) {
        setActiveCustomPuzzle(resolved.customPuzzle);
        onSelectTab(ch.gameId === 'gridlock' ? 'gridlock' : 'prism');
        return;
      }

      setActiveCustomPuzzle(null);
      if (ch.gameId === 'gridlock') {
        const parsedIdx = Number(ch.seedOrLevel);
        if (Number.isInteger(parsedIdx) && parsedIdx >= 0 && parsedIdx < GRIDLOCK_ISO_LEVELS.length) {
          setGridlockIdx(parsedIdx);
        }
        onSelectTab('gridlock');
      } else if (ch.gameId === 'prism') {
        const [tierPart, seedPart] = ch.seedOrLevel.split('|');
        const tIdx = Number(tierPart);
        if (Number.isInteger(tIdx) && tIdx >= 0 && tIdx < PRISM_PULSE_TIERS.length) {
          setPrismTierIdx(tIdx);
        }
        if (seedPart) {
          const numSeed = Number(seedPart.replace(/\D/g, ''));
          if (numSeed > 0) setPrismSeedCounter(numSeed);
        }
        onSelectTab('prism');
      } else {
        const [diffPart, seedPart] = ch.seedOrLevel.split('|');
        if (diffPart === 'easy' || diffPart === 'medium' || diffPart === 'hard') {
          setCircuitDifficulty(diffPart);
        }
        const parsedSeed = Number(seedPart || ch.seedOrLevel);
        if (Number.isFinite(parsedSeed) && parsedSeed > 0) {
          setCircuitSeed(parsedSeed);
        }
        onSelectTab('circuit');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [incomingCode, gm.resolveCode, onSelectTab]);

  const dailyBundle = useMemo(
    () => buildDailyBundle(gm.dailyDateUtc),
    [gm.dailyDateUtc]
  );
  const dailyDayProgress = gm.progress.daily[gm.dailyDateUtc] ?? {};
  const dailyTotalLocalScore =
    (dailyDayProgress.gridlock?.score ?? 0) +
    (dailyDayProgress.prism?.score ?? 0) +
    (dailyDayProgress.circuit?.score ?? 0);

  const activePrismTier = PRISM_PULSE_TIERS[prismTierIdx] ?? PRISM_PULSE_TIERS[0];
  const standalonePrismSeed =
    activePrismTier.daily
      ? `DAILY-${todayUtc}`
      : `GM-PRISM-${activePrismTier.id}-${prismSeedCounter}`;
  const standalonePrismBoard = useMemo(
    () => generatePrismPulseBoard(activePrismTier, standalonePrismSeed),
    [activePrismTier, standalonePrismSeed]
  );

  const standaloneCircuitPuzzle = useMemo(
    () => buildSafeCircuitPuzzle(circuitDifficulty, circuitSeed),
    [circuitDifficulty, circuitSeed]
  );

  const activeGridlockLevel = useMemo(() => {
    if (activeCustomPuzzle && activeCustomPuzzle.gameId === 'gridlock') {
      const converted = customRecordToGridlockLevel(activeCustomPuzzle);
      if (converted) return converted;
    }
    return GRIDLOCK_ISO_LEVELS[gridlockIdx] ?? GRIDLOCK_ISO_LEVELS[0];
  }, [activeCustomPuzzle, gridlockIdx]);

  const challengeTarget = activeChallenge
    ? {
        creatorName: activeChallenge.creatorName,
        moves: activeChallenge.creatorMoves,
        seconds: activeChallenge.creatorSeconds,
        score: activeChallenge.creatorScore,
      }
    : null;

  const clearOverrides = () => {
    setActiveCustomPuzzle(null);
    setActiveChallenge(null);
    setChallengeError(null);
    onClearIncomingCode();
  };

  const handlePlayCustomPuzzle = (puzzle: CustomGridPuzzleRecord) => {
    setActiveChallenge(null);
    setActiveCustomPuzzle(puzzle);
    onSelectTab(puzzle.gameId === 'gridlock' ? 'gridlock' : 'prism');
  };

  const handleShareSolved = async (
    gameId: GridGameId,
    title: string,
    seedOrLevel: string,
    result: GridSolvePayload,
    customCode?: string
  ): Promise<string | null> => {
    const created = await gm.createFriendChallenge({
      gameId,
      title,
      seedOrLevel,
      customPuzzleCode: customCode,
      moves: result.moves,
      par: result.par,
      seconds: result.seconds,
      score: result.score,
    });
    return created?.url ?? null;
  };

  const handleRecordChallengeIfActive = (
    gameId: GridGameId,
    result: GridSolvePayload
  ) => {
    if (activeChallenge && activeChallenge.gameId === gameId) {
      void gm
        .submitChallengeAttempt(activeChallenge.code, {
          moves: result.moves,
          seconds: result.seconds,
          score: result.score,
        })
        .then((updated) => {
          if (updated) setActiveChallenge(updated);
        });
    }
  };

  return (
    <main className="flex-1 min-h-0 overflow-y-auto drawer-scroll px-4 sm:px-6 py-5">
      <div className="max-w-6xl mx-auto space-y-5">
        {challengeError && (
          <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-4 py-2.5 flex items-center justify-between text-xs text-amber-200">
            <span>{challengeError}</span>
            <button
              type="button"
              onClick={clearOverrides}
              className="text-amber-300 hover:text-white"
              aria-label="Dismiss challenge notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {(activeCustomPuzzle || activeChallenge) && activeTab !== 'daily' && activeTab !== 'create' && (
          <div className="rounded-xl border border-amber-400/35 bg-[#121815] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-stone-200">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              {activeChallenge ? (
                <span>
                  Friend Challenge <strong className="font-mono-tabular text-amber-300">{activeChallenge.code}</strong> ·{' '}
                  {activeChallenge.title}
                </span>
              ) : (
                <span>
                  Community Grid <strong className="font-mono-tabular text-amber-300">{activeCustomPuzzle?.code}</strong> ·{' '}
                  by {activeCustomPuzzle?.authorName}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={clearOverrides}
              className="text-xs font-semibold text-stone-400 hover:text-stone-100"
            >
              Return to Standard Levels
            </button>
          </div>
        )}

        {activeTab === 'daily' && (
          <div className="space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-stone-800 pb-4">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-stone-100 tracking-tight">
                  Daily Grid Gauntlet
                </h1>
                <p className="text-xs sm:text-sm text-stone-400 mt-1">
                  Three synchronized UTC puzzles — GridLock, Prism Pulse, and Circuit Run. Clear all three to post your combined score.
                </p>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <Calendar className="w-4 h-4 text-amber-400 shrink-0 mr-1" />
                {archiveDates.map((d, idx) => {
                  const isToday = idx === 0;
                  const locked = !isToday && !hasClubPass;
                  const selected = gm.dailyDateUtc === d;
                  const label = isToday ? 'Today' : d.slice(5);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        if (locked) {
                          onOpenPass();
                          return;
                        }
                        gm.setDailyDateUtc(d);
                      }}
                      className={`h-8 px-2.5 rounded-lg font-mono-tabular text-xs font-semibold border flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                        selected
                          ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                          : locked
                          ? 'border-stone-800 bg-[#0d110f] text-stone-500 hover:border-amber-400/40 hover:text-amber-200'
                          : 'border-stone-800 bg-[#101412] text-stone-300 hover:border-stone-600'
                      }`}
                    >
                      {locked && <Lock className="w-3 h-3 text-amber-400/80" />}
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {(
                [
                  {
                    id: 'gridlock' as const,
                    title: 'Stage 1 · GridLock',
                    subtitle: `${dailyBundle.gridlock.name} · Par ${dailyBundle.gridlock.par}`,
                    icon: Grid3x3,
                    result: dailyDayProgress.gridlock,
                  },
                  {
                    id: 'prism' as const,
                    title: 'Stage 2 · Prism Pulse',
                    subtitle: `${dailyBundle.prism.size}×${dailyBundle.prism.size} Matrix · Par ${dailyBundle.prism.par}`,
                    icon: Sparkles,
                    result: dailyDayProgress.prism,
                  },
                  {
                    id: 'circuit' as const,
                    title: 'Stage 3 · Circuit Run',
                    subtitle: `${dailyBundle.circuit.puzzle.rows}×${dailyBundle.circuit.puzzle.cols} Conduit`,
                    icon: Cpu,
                    result: dailyDayProgress.circuit,
                  },
                ] as const
              ).map((stage) => {
                const Icon = stage.icon;
                const active = dailySlot === stage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setDailySlot(stage.id)}
                    className={`text-left rounded-xl border p-4 transition-colors flex items-start justify-between gap-3 ${
                      active
                        ? 'border-amber-400 bg-amber-500/10'
                        : 'border-stone-800 bg-[#101412] hover:border-stone-700'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{stage.title}</span>
                      </div>
                      <div className="text-xs text-stone-400 truncate">{stage.subtitle}</div>
                    </div>
                    <div className="text-right shrink-0 font-mono-tabular">
                      {stage.result ? (
                        <div className="flex flex-col items-end">
                          <span className="text-emerald-300 text-xs font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {stage.result.score}
                          </span>
                          <span className="text-[10px] text-stone-500">
                            {stage.result.moves}m · {stage.result.seconds}s
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-stone-500">Play →</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <section className="lg:col-span-8 rounded-xl border border-amber-200/18 bg-[#101412] p-4 sm:p-5">
                {dailySlot === 'gridlock' ? (
                  <GridLockBoard
                    level={dailyBundle.gridlock}
                    badgeLabel={`Daily ${gm.dailyDateUtc}`}
                    onSolved={(res) => {
                      void gm.recordDailySolve({
                        dateUtc: gm.dailyDateUtc,
                        gameId: 'gridlock',
                        score: res.score,
                        moves: res.moves,
                        seconds: res.seconds,
                      });
                    }}
                    onShareChallenge={(res) =>
                      handleShareSolved(
                        'gridlock',
                        `Daily GridLock · ${dailyBundle.gridlock.name}`,
                        String(
                          GRIDLOCK_ISO_LEVELS.findIndex((l) => l.id === dailyBundle.gridlock.id)
                        ),
                        res
                      )
                    }
                    onNextLevel={() => setDailySlot('prism')}
                  />
                ) : dailySlot === 'prism' ? (
                  <PrismPulseBoard
                    title={dailyBundle.prism.title}
                    size={dailyBundle.prism.size}
                    initialGrid={dailyBundle.prism.initialGrid}
                    par={dailyBundle.prism.par}
                    badgeLabel={`Daily ${gm.dailyDateUtc}`}
                    onSolved={(res) => {
                      void gm.recordDailySolve({
                        dateUtc: gm.dailyDateUtc,
                        gameId: 'prism',
                        score: res.score,
                        moves: res.moves,
                        seconds: res.seconds,
                      });
                    }}
                    onShareChallenge={(res) =>
                      handleShareSolved(
                        'prism',
                        dailyBundle.prism.title,
                        `3|${dailyBundle.prism.seed}`,
                        res
                      )
                    }
                    onNewBoard={() => setDailySlot('circuit')}
                  />
                ) : (
                  <CircuitRunBoard
                    puzzle={dailyBundle.circuit.puzzle}
                    title={dailyBundle.circuit.title}
                    badgeLabel={`Daily ${gm.dailyDateUtc}`}
                    onSolved={(res) => {
                      void gm.recordDailySolve({
                        dateUtc: gm.dailyDateUtc,
                        gameId: 'circuit',
                        score: res.score,
                        moves: res.moves,
                        seconds: res.seconds,
                      });
                    }}
                    onShareChallenge={(res) =>
                      handleShareSolved(
                        'circuit',
                        dailyBundle.circuit.title,
                        `easy|${dailyBundle.circuit.seed}`,
                        res
                      )
                    }
                    onNewPuzzle={() => setDailySlot('gridlock')}
                  />
                )}
              </section>

              <aside className="lg:col-span-4 rounded-xl border border-stone-800 bg-[#101412] p-4 sm:p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-stone-800 pb-2.5">
                    <h2 className="font-display text-lg font-bold text-stone-100 flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-amber-400" />
                      Daily Standings
                    </h2>
                    <span className="font-mono-tabular text-[11px] text-stone-400">
                      {gm.dailyDateUtc}
                    </span>
                  </div>

                  <div className="rounded-lg border border-stone-800 bg-[#0b0f0d] px-3.5 py-2.5 flex items-center justify-between text-xs font-mono-tabular">
                    <span className="text-stone-400">Your Total</span>
                    <span className="text-amber-300 font-bold text-sm">
                      {dailyTotalLocalScore.toLocaleString('en-US')} pts
                    </span>
                  </div>

                  {gm.dailyLoading && gm.dailyLeaderboard.length === 0 ? (
                    <p className="text-xs text-stone-500 py-6 text-center">
                      Loading standings...
                    </p>
                  ) : gm.dailyLeaderboard.length === 0 ? (
                    <p className="text-xs text-stone-500 py-6 text-center">
                      Solve any Daily stage to claim #1 on today&apos;s board.
                    </p>
                  ) : (
                    <div className="divide-y divide-stone-800/80 text-xs">
                      {gm.dailyLeaderboard.slice(0, 12).map((entry, idx) => (
                        <div
                          key={entry.clientId}
                          className={`py-2 flex items-center justify-between gap-2 ${
                            entry.clientId === clientId ? 'text-amber-200 font-semibold' : 'text-stone-300'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono-tabular text-stone-500 w-5 shrink-0">
                              #{idx + 1}
                            </span>
                            <span className="truncate">{entry.playerName}</span>
                          </div>
                          <div className="font-mono-tabular text-right shrink-0">
                            <span className="text-stone-100 font-semibold">
                              {entry.totalScore.toLocaleString('en-US')}
                            </span>
                            <span className="text-stone-500 ml-1.5">
                              {entry.puzzlesSolved}/3
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {!hasClubPass && (
                  <button
                    type="button"
                    onClick={onOpenPass}
                    className="w-full h-9 rounded-lg border border-amber-400/40 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-semibold text-amber-200 flex items-center justify-center gap-1.5"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    Unlock 7-Day Archive with Pass
                  </button>
                )}
              </aside>
            </div>
          </div>
        )}

        {activeTab === 'gridlock' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-8 rounded-xl border border-amber-200/18 bg-[#101412] p-4 sm:p-5">
              <GridLockBoard
                level={activeGridlockLevel}
                badgeLabel={
                  activeCustomPuzzle?.gameId === 'gridlock'
                    ? `Custom · ${activeCustomPuzzle.code}`
                    : `Level ${gridlockIdx + 1} of ${GRIDLOCK_ISO_LEVELS.length}`
                }
                challengeTarget={
                  activeChallenge?.gameId === 'gridlock' ? challengeTarget : null
                }
                onSolved={(res) => {
                  if (activeCustomPuzzle?.gameId === 'gridlock') {
                    void gm.recordCustomPuzzleSolve(
                      activeCustomPuzzle.code,
                      res.moves,
                      res.seconds
                    );
                  } else {
                    gm.recordStandardSolve(activeGridlockLevel.id);
                  }
                  handleRecordChallengeIfActive('gridlock', res);
                }}
                onShareChallenge={(res) =>
                  handleShareSolved(
                    'gridlock',
                    activeGridlockLevel.name,
                    String(gridlockIdx),
                    res,
                    activeCustomPuzzle?.gameId === 'gridlock'
                      ? activeCustomPuzzle.code
                      : undefined
                  )
                }
                onNextLevel={() => {
                  clearOverrides();
                  setGridlockIdx((i) => (i + 1) % GRIDLOCK_ISO_LEVELS.length);
                }}
              />
            </section>

            <aside className="lg:col-span-4 rounded-xl border border-stone-800 bg-[#101412] p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-stone-800 pb-2.5">
                <h2 className="font-display text-lg font-bold text-stone-100">
                  GridLock Vault
                </h2>
                <span className="font-mono-tabular text-xs text-stone-400">
                  {gm.progress.solvedGridlockIds.length}/{GRIDLOCK_ISO_LEVELS.length} cleared
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 max-h-[420px] overflow-y-auto drawer-scroll pr-1">
                {GRIDLOCK_ISO_LEVELS.map((lvl, idx) => {
                  const selected = !activeCustomPuzzle && gridlockIdx === idx;
                  const cleared = gm.progress.solvedGridlockIds.includes(lvl.id);
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => {
                        clearOverrides();
                        setGridlockIdx(idx);
                      }}
                      className={`text-left rounded-lg border p-2.5 transition-colors ${
                        selected
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-stone-800 bg-[#0b0f0d] hover:border-stone-600'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono-tabular text-[11px]">
                        <span className="text-stone-400">#{lvl.id}</span>
                        {cleared ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <span className="text-stone-500">Par {lvl.par}</span>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-stone-100 truncate mt-0.5">
                        {lvl.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>
          </div>
        )}

        {activeTab === 'prism' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-8 rounded-xl border border-amber-200/18 bg-[#101412] p-4 sm:p-5">
              {activeCustomPuzzle && activeCustomPuzzle.gameId === 'prism' ? (
                <PrismPulseBoard
                  title={activeCustomPuzzle.title}
                  size={(activeCustomPuzzle.payload as CustomPrismPayload).size}
                  initialGrid={(activeCustomPuzzle.payload as CustomPrismPayload).initialGrid}
                  par={activeCustomPuzzle.par}
                  badgeLabel={`Custom · ${activeCustomPuzzle.code}`}
                  challengeTarget={
                    activeChallenge?.gameId === 'prism' ? challengeTarget : null
                  }
                  onSolved={(res) => {
                    void gm.recordCustomPuzzleSolve(
                      activeCustomPuzzle.code,
                      res.moves,
                      res.seconds
                    );
                    handleRecordChallengeIfActive('prism', res);
                  }}
                  onShareChallenge={(res) =>
                    handleShareSolved(
                      'prism',
                      activeCustomPuzzle.title,
                      `custom|${activeCustomPuzzle.code}`,
                      res,
                      activeCustomPuzzle.code
                    )
                  }
                  onNewBoard={() => {
                    clearOverrides();
                    setPrismSeedCounter((n) => n + 1);
                  }}
                />
              ) : (
                <PrismPulseBoard
                  title={`${activePrismTier.name} (${activePrismTier.label})`}
                  size={activePrismTier.size}
                  initialGrid={standalonePrismBoard.initialGrid}
                  par={standalonePrismBoard.par}
                  badgeLabel={`Seed #${prismSeedCounter}`}
                  challengeTarget={
                    activeChallenge?.gameId === 'prism' ? challengeTarget : null
                  }
                  onSolved={(res) => {
                    gm.recordStandardSolve();
                    handleRecordChallengeIfActive('prism', res);
                  }}
                  onShareChallenge={(res) =>
                    handleShareSolved(
                      'prism',
                      `${activePrismTier.name} (${activePrismTier.label})`,
                      `${prismTierIdx}|${prismSeedCounter}`,
                      res
                    )
                  }
                  onNewBoard={() => {
                    clearOverrides();
                    setPrismSeedCounter((n) => n + 1);
                  }}
                />
              )}
            </section>

            <aside className="lg:col-span-4 rounded-xl border border-stone-800 bg-[#101412] p-4 sm:p-5 space-y-3">
              <div className="border-b border-stone-800 pb-2.5">
                <h2 className="font-display text-lg font-bold text-stone-100">
                  Optical Tiers
                </h2>
                <p className="text-xs text-stone-400 mt-0.5">
                  Every matrix has an exact GF(2) optimal Par and hint solver.
                </p>
              </div>
              <div className="space-y-2">
                {PRISM_PULSE_TIERS.map((tier, idx) => {
                  const selected = !activeCustomPuzzle && prismTierIdx === idx;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => {
                        clearOverrides();
                        setPrismTierIdx(idx);
                      }}
                      className={`w-full text-left rounded-lg border p-3 flex items-center justify-between transition-colors ${
                        selected
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-stone-800 bg-[#0b0f0d] hover:border-stone-600'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-stone-100">
                          {tier.name}
                        </div>
                        <div className="text-xs text-stone-400">
                          {tier.size}×{tier.size} grid · {tier.scrambleMin}–{tier.scrambleMax} scramble
                        </div>
                      </div>
                      <span className="font-mono-tabular text-xs font-semibold text-amber-300">
                        {tier.label}
                      </span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => {
                  clearOverrides();
                  setPrismSeedCounter((n) => n + 1);
                }}
                className="w-full h-9 rounded-lg border border-stone-700 bg-stone-900 hover:bg-stone-800 text-xs font-semibold text-stone-200"
              >
                Generate Fresh Seed
              </button>
            </aside>
          </div>
        )}

        {activeTab === 'circuit' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-8 rounded-xl border border-amber-200/18 bg-[#101412] p-4 sm:p-5">
              <CircuitRunBoard
                puzzle={standaloneCircuitPuzzle}
                title={`Circuit Run · ${circuitDifficulty.charAt(0).toUpperCase() + circuitDifficulty.slice(1)}`}
                badgeLabel={`Seed #${circuitSeed}`}
                challengeTarget={
                  activeChallenge?.gameId === 'circuit' ? challengeTarget : null
                }
                onSolved={(res) => {
                  gm.recordStandardSolve();
                  handleRecordChallengeIfActive('circuit', res);
                }}
                onShareChallenge={(res) =>
                  handleShareSolved(
                    'circuit',
                    `Circuit Run (${circuitDifficulty})`,
                    `${circuitDifficulty}|${circuitSeed}`,
                    res
                  )
                }
                onNewPuzzle={() => {
                  clearOverrides();
                  setCircuitSeed((s) => s + 17);
                }}
              />
            </section>

            <aside className="lg:col-span-4 rounded-xl border border-stone-800 bg-[#101412] p-4 sm:p-5 space-y-3">
              <div className="border-b border-stone-800 pb-2.5">
                <h2 className="font-display text-lg font-bold text-stone-100">
                  Conduit Complexity
                </h2>
                <p className="text-xs text-stone-400 mt-0.5">
                  Uniquely solvable Hamiltonian circuits verified by backtracking solver.
                </p>
              </div>
              <div className="space-y-2">
                {(
                  [
                    { id: 'easy' as const, name: '6×6 Standard Conduit', meta: 'No walls · 8 checkpoints' },
                    { id: 'medium' as const, name: '7×7 Barrier Grid', meta: '6 amber barriers · 7 checkpoints' },
                    { id: 'hard' as const, name: '8×8 Master Matrix', meta: '12 amber barriers · 6 checkpoints' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      clearOverrides();
                      setCircuitDifficulty(item.id);
                    }}
                    className={`w-full text-left rounded-lg border p-3 transition-colors ${
                      circuitDifficulty === item.id
                        ? 'border-amber-400 bg-amber-500/15'
                        : 'border-stone-800 bg-[#0b0f0d] hover:border-stone-600'
                    }`}
                  >
                    <div className="text-sm font-semibold text-stone-100">{item.name}</div>
                    <div className="text-xs text-stone-400 mt-0.5">{item.meta}</div>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  clearOverrides();
                  setCircuitSeed((s) => s + 17);
                }}
                className="w-full h-9 rounded-lg border border-stone-700 bg-stone-900 hover:bg-stone-800 text-xs font-semibold text-stone-200"
              >
                New Circuit Seed
              </button>
            </aside>
          </div>
        )}

        {activeTab === 'create' && (
          <PuzzleCreatorView
            customPuzzles={gm.customPuzzles}
            loading={gm.puzzlesLoading}
            hasClubPass={hasClubPass}
            createdCount={gm.progress.customCreatedCount}
            onRefresh={() => void gm.refreshCustomPuzzles()}
            onPublish={gm.publishCustomPuzzle}
            onPlayCustomPuzzle={handlePlayCustomPuzzle}
            onOpenPass={onOpenPass}
          />
        )}
      </div>
    </main>
  );
};
