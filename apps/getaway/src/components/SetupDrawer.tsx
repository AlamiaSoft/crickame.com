import React, { useEffect, useState } from 'react';
import { Bot, Check, Play, RotateCcw, Sliders, User, X } from 'lucide-react';
import { BOT_SEAT0_NAME, PLAYER_NAMES } from '../engine/deck';
import { clampBootAmount, MIN_BOOT } from '../engine/economy';
import { buildSeatTiers } from '../engine/gameEngine';
import {
  AnimationSpeed,
  BotTier,
  clampPaceSeconds,
  DEFAULT_PACE_SECONDS,
  ExpertisePreset,
  GameConfig,
  GameDifficulty,
  GameType,
  LastCardEscapeRule,
  MAX_PACE_SECONDS,
  MIN_PACE_SECONDS,
  RungVariant,
  SeatMode,
  ThullaLeadRule,
} from '../engine/types';
import { BootSlider } from './BootSlider';

interface SetupDrawerProps {
  open: boolean;
  activeGame?: GameType;
  config: GameConfig;
  maxBalance: number;
  devMode: boolean;
  onClose: () => void;
  onApplyAndDeal: (nextConfig: GameConfig) => void;
  onSpeedChangeImmediate: (speed: AnimationSpeed) => void;
  onPaceChangeImmediate: (paceSeconds: number) => void;
}

const TIER_OPTIONS: { value: BotTier; label: string }[] = [
  { value: 'casual', label: 'Casual' },
  { value: 'tactical', label: 'Tactical' },
  { value: 'grandmaster', label: 'GM' },
];

export const SetupDrawer: React.FC<SetupDrawerProps> = ({
  open,
  activeGame = 'getaway',
  config,
  maxBalance,
  devMode,
  onClose,
  onApplyAndDeal,
  onSpeedChangeImmediate,
  onPaceChangeImmediate,
}) => {
  const [draft, setDraft] = useState<GameConfig>(config);
  const isRung = activeGame === 'rung';

  useEffect(() => {
    if (open) {
      setDraft({
        ...config,
        paceSeconds: clampPaceSeconds(config.paceSeconds ?? DEFAULT_PACE_SECONDS),
        bootAmount: clampBootAmount(config.bootAmount, maxBalance),
        seatTiers: [...config.seatTiers],
        rules: { ...config.rules },
      });
    }
  }, [open, config, maxBalance]);

  if (!open) return null;

  const setPlayerCount = (count: number) => {
    setDraft((prev) => ({
      ...prev,
      playerCount: count,
      seatTiers: buildSeatTiers(count, prev.expertisePreset),
    }));
  };

  const setDifficulty = (difficulty: GameDifficulty) => {
    setDraft((prev) => ({
      ...prev,
      difficulty,
      useDifficultyMode: true,
    }));
  };

  const setPreset = (preset: ExpertisePreset) => {
    setDraft((prev) => ({
      ...prev,
      useDifficultyMode: false,
      expertisePreset: preset,
      seatTiers: buildSeatTiers(prev.playerCount, preset),
    }));
  };

  const setSeatTier = (seatId: number, tier: BotTier) => {
    setDraft((prev) => {
      const nextTiers = [...prev.seatTiers];
      nextTiers[seatId] = tier;
      return {
        ...prev,
        useDifficultyMode: false,
        expertisePreset: 'mixed',
        seatTiers: nextTiers,
      };
    });
  };

  const setSeat0Mode = (mode: SeatMode) => {
    setDraft((prev) => ({ ...prev, seat0Mode: mode }));
  };

  const setThullaRule = (rule: ThullaLeadRule) => {
    setDraft((prev) => ({
      ...prev,
      rules: { ...prev.rules, thullaLeadRule: rule },
    }));
  };

  const setLastCardRule = (rule: LastCardEscapeRule) => {
    setDraft((prev) => ({
      ...prev,
      rules: { ...prev.rules, lastCardEscapeRule: rule },
    }));
  };

  const setSpeed = (speed: AnimationSpeed) => {
    setDraft((prev) => ({ ...prev, speed }));
    onSpeedChangeImmediate(speed);
  };

  const setPaceSeconds = (raw: number) => {
    const clean = clampPaceSeconds(raw);
    setDraft((prev) => ({ ...prev, speed: 'normal', paceSeconds: clean }));
    onPaceChangeImmediate(clean);
  };

  const currentPace = clampPaceSeconds(draft.paceSeconds ?? DEFAULT_PACE_SECONDS);
  const pacePct =
    ((currentPace - MIN_PACE_SECONDS) / (MAX_PACE_SECONDS - MIN_PACE_SECONDS)) *
    100;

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
        aria-label="Game and Rules Setup"
        className="relative z-10 w-full max-w-md h-full bg-[#111513] border-l border-amber-200/15 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-800">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-lg font-semibold text-stone-100">
              House Rules &amp; Table
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup drawer"
            className="p-2 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto drawer-scroll px-5 py-5 space-y-6">
          {/* 1. Player Count (Getaway) or 2v2 Partnership Info (Rung) */}
          {isRung ? (
            <section>
              <div className="flex items-baseline justify-between mb-2">
                <label className="text-sm font-semibold text-stone-200">
                  Rung Rule Variant
                </label>
                <span className="text-xs text-stone-400 font-mono-tabular">
                  4 seats (2v2) · 5–4–4 deal
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 bg-stone-900/90 p-1 rounded-xl border border-stone-800">
                {(
                  [
                    { id: 'single_sar', label: 'Single Sar' },
                    { id: 'double_sar', label: 'Double Sar' },
                  ] as { id: RungVariant; label: string }[]
                ).map((v) => {
                  const active = (draft.rungVariant ?? 'single_sar') === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, rungVariant: v.id }))
                      }
                      className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-amber-500 text-stone-950 shadow-sm'
                          : 'text-stone-300 hover:bg-stone-800 hover:text-stone-100'
                      }`}
                    >
                      {v.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-stone-400 mt-1.5 leading-relaxed">
                {(draft.rungVariant ?? 'single_sar') === 'double_sar'
                  ? 'Double Sar (Court Piece): Tricks stack in the center until one team wins 2 consecutive tricks to sweep the pile. First team to 7+ collected tricks wins.'
                  : 'Classic Single Sar: Every trick immediately scores +1 for the winning partnership. First team to 7 tricks wins (7–0 earns Kot).'}
              </p>
            </section>
          ) : (
            <section>
              <div className="flex items-baseline justify-between mb-2">
                <label className="text-sm font-semibold text-stone-200">
                  Players at Table
                </label>
                <span className="text-xs text-stone-400 font-mono-tabular">
                  {draft.playerCount} seats · ~{Math.floor(52 / draft.playerCount)}{' '}
                  cards each
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5 bg-stone-900/90 p-1 rounded-xl border border-stone-800">
                {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPlayerCount(n)}
                    className={`py-2 rounded-lg text-sm font-mono-tabular font-semibold transition-colors ${
                      draft.playerCount === n
                        ? 'bg-amber-500 text-stone-950 shadow-sm'
                        : 'text-stone-300 hover:bg-stone-800 hover:text-stone-100'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* 2. Balance-Capped Boot Slider */}
          {(!devMode || draft.seat0Mode === 'human') && (
            <section>
              <BootSlider
                value={draft.bootAmount}
                maxBalance={maxBalance}
                playerCount={isRung ? 4 : draft.playerCount}
                gameType={activeGame}
                onChange={(nextBoot) =>
                  setDraft((prev) => ({ ...prev, bootAmount: nextBoot }))
                }
              />
            </section>
          )}

          {/* Dev-only Seat 0 Bot Watch Mode */}
          {devMode && (
            <section>
              <label className="block text-sm font-semibold text-stone-200 mb-2">
                Seat 0 Control (Dev)
              </label>
              <div className="grid grid-cols-2 gap-1.5 bg-stone-900/90 p-1 rounded-xl border border-stone-800">
                <button
                  type="button"
                  onClick={() => setSeat0Mode('human')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    draft.seat0Mode === 'human'
                      ? 'bg-emerald-700 text-white'
                      : 'text-stone-400 hover:text-stone-100 hover:bg-stone-800'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  Human Player
                </button>
                <button
                  type="button"
                  onClick={() => setSeat0Mode('bot')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    draft.seat0Mode === 'bot'
                      ? 'bg-emerald-700 text-white'
                      : 'text-stone-400 hover:text-stone-100 hover:bg-stone-800'
                  }`}
                >
                  <Bot className="w-3.5 h-3.5" />
                  Bot AI (Watch)
                </button>
              </div>
            </section>
          )}

          {/* 3. Game Difficulty (Easy / Medium / Hard) */}
          <section>
            <div className="flex items-baseline justify-between mb-2">
              <label className="text-sm font-semibold text-stone-200">
                Game Difficulty
              </label>
              {!draft.useDifficultyMode && devMode && (
                <span className="text-xs text-stone-400 font-mono-tabular">
                  Custom Per-Seat Tiers
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5 bg-stone-900/90 p-1 rounded-xl border border-stone-800">
              {(
                [
                  { id: 'easy', label: 'Easy' },
                  { id: 'medium', label: 'Medium' },
                  { id: 'hard', label: 'Hard' },
                ] as { id: GameDifficulty; label: string }[]
              ).map((lvl) => {
                const active =
                  draft.useDifficultyMode && draft.difficulty === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setDifficulty(lvl.id)}
                    className={`flex items-center justify-center py-2.5 px-2 rounded-lg text-xs font-bold transition-colors ${
                      active
                        ? 'bg-amber-500 text-stone-950 shadow-sm'
                        : 'text-stone-300 hover:bg-stone-800 hover:text-stone-100'
                    }`}
                  >
                    {lvl.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Dev-only Advanced Bot Expertise Presets & Per-Seat Overrides */}
          {devMode && (
            <section className="pt-2 border-t border-stone-800">
              <div className="flex items-baseline justify-between mb-2">
                <label className="text-sm font-semibold text-stone-200">
                  Custom AI Tier Presets (Dev)
                </label>
                <span className="text-[11px] text-stone-500">
                  For Mixed Table / Lab
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    {
                      id: 'casual',
                      title: 'Casual',
                      desc: 'Greedy heuristic, no void tracking',
                    },
                    {
                      id: 'tactical',
                      title: 'Tactical',
                      desc: 'N-player card counter & void matrix',
                    },
                    {
                      id: 'grandmaster',
                      title: 'Grandmaster',
                      desc: 'Tactical + Alpha-Beta endgame solver',
                    },
                    {
                      id: 'mixed',
                      title: 'Mixed Table',
                      desc: 'GM seats vs Tactical & Casual bots',
                    },
                  ] as { id: ExpertisePreset; title: string; desc: string }[]
                ).map((item) => {
                  const active =
                    !draft.useDifficultyMode && draft.expertisePreset === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPreset(item.id)}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        active
                          ? 'bg-amber-500/15 border-amber-400/70 text-stone-100'
                          : 'bg-stone-900/70 border-stone-800 text-stone-300 hover:border-stone-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">
                          {item.title}
                        </span>
                        {active && (
                          <Check className="w-3.5 h-3.5 text-amber-400" />
                        )}
                      </div>
                      <p className="text-[11px] text-stone-400 mt-1 leading-snug">
                        {item.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 pt-3 border-t border-stone-800/80 space-y-2">
                <div className="text-xs font-medium text-stone-400">
                  Per-Seat AI Assignment (Benchmark Lab)
                </div>
                <div className="space-y-1.5">
                  {Array.from({ length: draft.playerCount }).map((_, seatId) => {
                    const seatName =
                      seatId === 0
                        ? draft.seat0Mode === 'human'
                          ? `${PLAYER_NAMES[0]} (Bench Bot)`
                          : BOT_SEAT0_NAME
                        : PLAYER_NAMES[seatId] ?? `Seat ${seatId + 1}`;
                    return (
                      <div
                        key={seatId}
                        className="flex items-center justify-between gap-2 py-1"
                      >
                        <span className="text-xs text-stone-300 truncate">
                          Seat {seatId + 1} · {seatName}
                        </span>
                        <div className="flex items-center gap-1 bg-stone-900 p-0.5 rounded-lg border border-stone-800 shrink-0">
                          {TIER_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => setSeatTier(seatId, opt.value)}
                              className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                                draft.seatTiers[seatId] === opt.value
                                  ? opt.value === 'grandmaster'
                                    ? 'bg-amber-500 text-stone-950 font-semibold'
                                    : opt.value === 'tactical'
                                    ? 'bg-sky-600 text-white'
                                    : 'bg-stone-700 text-stone-100'
                                  : 'text-stone-400 hover:text-stone-200'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* 4. Getaway House Rules */}
          {!isRung && (
            <section className="space-y-4 pt-2 border-t border-stone-800">
              <div>
                <label className="block text-sm font-semibold text-stone-200 mb-1.5">
                  Thulla Lead Rule
                </label>
                <div className="grid grid-cols-2 gap-1.5 bg-stone-900/90 p-1 rounded-xl border border-stone-800">
                  <button
                    type="button"
                    onClick={() => setThullaRule('victim')}
                    className={`py-2 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      draft.rules.thullaLeadRule === 'victim'
                        ? 'bg-amber-500 text-stone-950'
                        : 'text-stone-400 hover:text-stone-100'
                    }`}
                  >
                    Victim Leads
                  </button>
                  <button
                    type="button"
                    onClick={() => setThullaRule('highest')}
                    className={`py-2 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      draft.rules.thullaLeadRule === 'highest'
                        ? 'bg-amber-500 text-stone-950'
                        : 'text-stone-400 hover:text-stone-100'
                    }`}
                  >
                    Highest Card Leads
                  </button>
                </div>
                <p className="text-[11px] text-stone-400 mt-1.5 leading-relaxed">
                  {draft.rules.thullaLeadRule === 'victim'
                    ? 'The player who picked up the Thulla pile leads the next trick (classic South Asian rule).'
                    : 'The player holding the highest led-suit card (who absorbed the pile) leads next.'}
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-stone-200 mb-1.5">
                  Last Card Escape Rule
                </label>
                <div className="grid grid-cols-2 gap-1.5 bg-stone-900/90 p-1 rounded-xl border border-stone-800">
                  <button
                    type="button"
                    onClick={() => setLastCardRule('immediate')}
                    className={`py-2 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      draft.rules.lastCardEscapeRule === 'immediate'
                        ? 'bg-amber-500 text-stone-950'
                        : 'text-stone-400 hover:text-stone-100'
                    }`}
                  >
                    Immediate Escape
                  </button>
                  <button
                    type="button"
                    onClick={() => setLastCardRule('mustLead')}
                    className={`py-2 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      draft.rules.lastCardEscapeRule === 'mustLead'
                        ? 'bg-amber-500 text-stone-950'
                        : 'text-stone-400 hover:text-stone-100'
                    }`}
                  >
                    Must Lead (Draw 1)
                  </button>
                </div>
                <p className="text-[11px] text-stone-400 mt-1.5 leading-relaxed">
                  {draft.rules.lastCardEscapeRule === 'immediate'
                    ? 'Shedding your final card on a clean trick immediately makes you Safe; lead passes clockwise.'
                    : 'If you win a clean trick with your last card, you must lead next by drawing the lowest card from that trick.'}
                </p>
              </div>
            </section>
          )}

          {/* 5. Configurable Card Throw Pace (1s – 20s, Normal default 3s) */}
          <section className="pt-2 border-t border-stone-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="setup-pace-slider"
                className="text-sm font-semibold text-stone-200"
              >
                Card Throw Pace
              </label>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-mono-tabular font-bold text-emerald-300">
                  {draft.speed === 'instant'
                    ? 'Instant'
                    : currentPace === DEFAULT_PACE_SECONDS
                    ? `${currentPace}s (Normal)`
                    : `${currentPace}s`}
                </span>
                {devMode && (
                  <button
                    type="button"
                    onClick={() =>
                      setSpeed(draft.speed === 'instant' ? 'normal' : 'instant')
                    }
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors ${
                      draft.speed === 'instant'
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-stone-900 border-stone-700 text-stone-400 hover:text-stone-100'
                    }`}
                  >
                    Instant
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-stone-800 bg-stone-950/75 px-3.5 py-3 space-y-2">
              <input
                id="setup-pace-slider"
                type="range"
                min={MIN_PACE_SECONDS}
                max={MAX_PACE_SECONDS}
                step={1}
                value={currentPace}
                onChange={(e) => setPaceSeconds(Number(e.target.value))}
                style={{
                  background: `linear-gradient(to right, #10b981 0%, #10b981 ${pacePct}%, #292524 ${pacePct}%, #292524 100%)`,
                }}
                className="boot-slider w-full"
              />
              <div className="flex items-center justify-between text-[10px] font-mono-tabular text-stone-500">
                <span>{MIN_PACE_SECONDS}s (Fast)</span>
                <span>{DEFAULT_PACE_SECONDS}s (Default)</span>
                <span>10s</span>
                <span>{MAX_PACE_SECONDS}s</span>
              </div>
            </div>
          </section>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-stone-800 bg-[#0d110f] flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setPaceSeconds(DEFAULT_PACE_SECONDS);
              setDraft({
                playerCount: 4,
                seat0Mode: 'human',
                difficulty: 'medium',
                useDifficultyMode: true,
                expertisePreset: 'mixed',
                seatTiers: buildSeatTiers(4, 'mixed'),
                rules: {
                  thullaLeadRule: 'victim',
                  lastCardEscapeRule: 'immediate',
                },
                speed: 'normal',
                paceSeconds: DEFAULT_PACE_SECONDS,
                bootAmount: MIN_BOOT,
              });
            }}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-stone-700 text-xs font-medium text-stone-300 hover:bg-stone-800 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              onApplyAndDeal({
                ...draft,
                seat0Mode: devMode ? draft.seat0Mode : 'human',
              });
              onClose();
            }}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-colors whitespace-nowrap shadow-lg"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Apply &amp; Deal New Hand
          </button>
        </div>
      </aside>
    </div>
  );
};
