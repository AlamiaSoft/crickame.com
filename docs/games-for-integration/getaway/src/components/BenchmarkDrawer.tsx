import React, { useEffect, useRef, useState } from 'react';
import { BarChart3, Play, Square, Trophy, X, Zap } from 'lucide-react';
import { BenchmarkProgress, runBenchmarkBatch } from '../engine/benchmark';
import { buildSeatTiers } from '../engine/gameEngine';
import { BenchmarkReport, BotTier, GameConfig } from '../engine/types';

interface BenchmarkDrawerProps {
  open: boolean;
  config: GameConfig;
  onClose: () => void;
  onApplyMixedPreset: (nextConfig: GameConfig) => void;
}

const TIER_LABEL: Record<BotTier, string> = {
  grandmaster: 'Grandmaster',
  tactical: 'Tactical',
  casual: 'Casual',
};

const TIER_BAR_COLOR: Record<BotTier, string> = {
  grandmaster: 'bg-amber-400',
  tactical: 'bg-sky-400',
  casual: 'bg-stone-500',
};

export const BenchmarkDrawer: React.FC<BenchmarkDrawerProps> = ({
  open,
  config,
  onClose,
  onApplyMixedPreset,
}) => {
  const [batchSize, setBatchSize] = useState<50 | 200 | 500>(200);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<BenchmarkProgress | null>(null);
  const [report, setReport] = useState<BenchmarkReport | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  if (!open) return null;

  const uniqueTiers = new Set(config.seatTiers.slice(0, config.playerCount));
  const isHomogeneous = uniqueTiers.size === 1;

  const handleRun = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setRunning(true);
    setProgress({ completed: 0, total: batchSize });
    try {
      const res = await runBenchmarkBatch(
        config,
        batchSize,
        (p) => setProgress(p),
        controller.signal
      );
      setReport(res);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        console.error(err);
      }
    } finally {
      setRunning(false);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setRunning(false);
  };

  const handleLoadMixed = () => {
    const nextConfig: GameConfig = {
      ...config,
      useDifficultyMode: false,
      expertisePreset: 'mixed',
      seatTiers: buildSeatTiers(config.playerCount, 'mixed'),
    };
    onApplyMixedPreset(nextConfig);
  };

  const maxSeatLossPct = report
    ? Math.max(25, ...report.seats.map((s) => s.bhabhiLossPct))
    : 100;
  const bestLossPct = report
    ? Math.min(...report.seats.map((s) => s.bhabhiLossPct))
    : 0;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Bot Performance Benchmark Lab"
        className="relative z-10 w-full max-w-lg h-full bg-[#111513] border-l border-amber-200/15 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-800">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-lg font-semibold text-stone-100">
              Bot Benchmark Lab
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close benchmark lab"
            className="p-2 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto drawer-scroll px-5 py-5 space-y-5">
          {/* Active Configuration Summary */}
          <section className="rounded-xl bg-stone-900/90 border border-stone-800 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-stone-200">
                Active Table Config
              </span>
              <span className="font-mono-tabular text-stone-400">
                {config.playerCount} Players ·{' '}
                {config.rules.lastCardEscapeRule === 'immediate'
                  ? 'Immediate Escape'
                  : 'Must Lead'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px] text-stone-300">
              {config.useDifficultyMode ? (
                <span className="px-2.5 py-0.5 rounded bg-stone-800 font-mono-tabular text-amber-200">
                  All Bots: {config.difficulty.toUpperCase()} (
                  {config.difficulty === 'easy'
                    ? '25%'
                    : config.difficulty === 'medium'
                    ? '50%'
                    : '90%'}{' '}
                  Expertise)
                </span>
              ) : (
                config.seatTiers.slice(0, config.playerCount).map((tier, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded bg-stone-800 font-mono-tabular"
                  >
                    S{idx + 1}:{' '}
                    <strong
                      className={
                        tier === 'grandmaster'
                          ? 'text-amber-300'
                          : tier === 'tactical'
                          ? 'text-sky-300'
                          : 'text-stone-400'
                      }
                    >
                      {tier === 'grandmaster'
                        ? 'GM'
                        : tier === 'tactical'
                        ? 'Tac'
                        : 'Cas'}
                    </strong>
                  </span>
                ))
              )}
            </div>
            {(isHomogeneous || config.useDifficultyMode) && (
              <div className="pt-2 border-t border-stone-800 flex items-center justify-between gap-2">
                <span className="text-[11px] text-stone-400">
                  All seats share the same tier. Load a Mixed Table to compare tiers head-to-head.
                </span>
                <button
                  type="button"
                  onClick={handleLoadMixed}
                  className="shrink-0 px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-[11px] font-semibold text-amber-200 transition-colors whitespace-nowrap"
                >
                  Use Mixed Table
                </button>
              </div>
            )}
          </section>

          {/* Batch Size & Run Controls */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1 bg-stone-900 p-1 rounded-xl border border-stone-800">
                {([50, 200, 500] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={running}
                    onClick={() => setBatchSize(n)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono-tabular font-semibold transition-colors whitespace-nowrap ${
                      batchSize === n
                        ? 'bg-emerald-700 text-white'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {n} Games
                  </button>
                ))}
              </div>

              {running ? (
                <button
                  type="button"
                  onClick={handleStop}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleRun}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-colors whitespace-nowrap shadow"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Run Simulation
                </button>
              )}
            </div>

            {running && progress && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-stone-300 font-mono-tabular">
                  <span>Simulating headless games...</span>
                  <span>
                    {progress.completed} / {progress.total}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-stone-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-100"
                    style={{
                      width: `${Math.round(
                        (progress.completed / progress.total) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </section>

          {/* Benchmark Results */}
          {report ? (
            <>
              {/* Summary Strip */}
              <div className="flex items-center justify-between text-xs text-stone-400 border-b border-stone-800 pb-2">
                <span className="flex items-center gap-1.5 text-stone-200 font-semibold">
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  {report.totalGames} Headless Games Completed
                </span>
                <span className="font-mono-tabular">
                  {(report.durationMs / 1000).toFixed(2)}s ·{' '}
                  {Math.round(
                    report.totalGames / Math.max(0.01, report.durationMs / 1000)
                  )}{' '}
                  games/s
                </span>
              </div>

              {/* Tier Comparison Bar Chart */}
              <section className="space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-sm font-semibold text-stone-200">
                    Bhabhi Loss Rate by AI Tier
                  </h3>
                  <span className="text-[11px] text-emerald-400">
                    Lower % = Stronger AI
                  </span>
                </div>
                <div className="space-y-2.5 rounded-xl border border-stone-800 bg-stone-900/60 p-3.5">
                  {report.byTier.map((row) => {
                    const widthPct = Math.min(
                      100,
                      Math.max(4, (row.avgBhabhiLossPct / maxSeatLossPct) * 100)
                    );
                    return (
                      <div key={row.tier} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-stone-200">
                            {TIER_LABEL[row.tier]}{' '}
                            <span className="text-stone-500 font-normal">
                              ({row.seatCount}{' '}
                              {row.seatCount === 1 ? 'seat' : 'seats'})
                            </span>
                          </span>
                          <span className="font-mono-tabular font-bold text-stone-100">
                            {row.avgBhabhiLossPct.toFixed(1)}% loss
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-stone-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              TIER_BAR_COLOR[row.tier]
                            }`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Per-Seat Detailed Table */}
              <section>
                <h3 className="text-sm font-semibold text-stone-200 mb-2">
                  Seat-by-Seat Telemetry
                </h3>
                <div className="rounded-xl border border-stone-800 overflow-x-auto bg-stone-950/60">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-stone-800 bg-stone-900/90 text-stone-400 text-left">
                        <th className="py-2.5 px-3 font-medium">Seat</th>
                        <th className="py-2.5 px-2 font-medium text-right">
                          Games
                        </th>
                        <th className="py-2.5 px-2 font-medium text-right">
                          Bhabhi %
                        </th>
                        <th className="py-2.5 px-2 font-medium text-right">
                          1st Safe %
                        </th>
                        <th className="py-2.5 px-3 font-medium text-right">
                          Avg Turns
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-800/70">
                      {report.seats.map((seat) => {
                        const isBest =
                          Math.abs(seat.bhabhiLossPct - bestLossPct) < 0.05;
                        return (
                          <tr
                            key={seat.seatId}
                            className={isBest ? 'bg-amber-500/5' : ''}
                          >
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                {isBest && (
                                  <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                )}
                                <span className="font-semibold text-stone-200">
                                  {seat.name}
                                </span>
                                <span
                                  className={`text-[10px] font-medium ${
                                    seat.tier === 'grandmaster'
                                      ? 'text-amber-300'
                                      : seat.tier === 'tactical'
                                      ? 'text-sky-300'
                                      : 'text-stone-400'
                                  }`}
                                >
                                  {seat.tier === 'grandmaster'
                                    ? 'GM'
                                    : seat.tier === 'tactical'
                                    ? 'Tac'
                                    : 'Cas'}
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-tabular text-stone-400">
                              {seat.gamesPlayed}
                            </td>
                            <td
                              className={`py-2.5 px-2 text-right font-mono-tabular font-bold ${
                                isBest ? 'text-emerald-400' : 'text-stone-100'
                              }`}
                            >
                              {seat.bhabhiLossPct.toFixed(1)}%
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono-tabular text-stone-200">
                              {seat.firstEscapePct.toFixed(1)}%
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular text-stone-300">
                              {seat.avgTurnsToEscape.toFixed(1)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="text-[11px] text-stone-500 mt-2">
                  Expected random baseline for {report.playerCount} players is{' '}
                  {(100 / report.playerCount).toFixed(1)}% Bhabhi loss rate per seat.
                </p>
              </section>
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-stone-800 p-8 text-center space-y-2">
              <BarChart3 className="w-7 h-7 text-stone-600 mx-auto" />
              <p className="text-sm font-medium text-stone-300">
                Run a headless batch simulation
              </p>
              <p className="text-xs text-stone-500 max-w-xs mx-auto leading-relaxed">
                Evaluate how Grandmaster (Alpha-Beta Endgame Solver) and Tactical
                (Card Counter) bots crush Casual bots across 50 to 500 full deals.
              </p>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
