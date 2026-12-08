import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bot,
  Coins,
  Eye,
  Flame,
  Gift,
  Globe,
  Loader2,
  Lock,
  Play,
  PlusCircle,
  Sliders,
  Smartphone,
  Trophy,
  User,
  Zap,
} from 'lucide-react';
import {
  clampBootAmount,
  formatCoins,
  MIN_BOOT,
  REFILL_BONUS,
} from '../engine/economy';
import { buildSeatTiers } from '../engine/gameEngine';
import {
  AnimationSpeed,
  clampPaceSeconds,
  DEFAULT_PACE_SECONDS,
  GameConfig,
  GameDifficulty,
  GameType,
  MAX_PACE_SECONDS,
  MIN_PACE_SECONDS,
  RungVariant,
  SeatMode,
} from '../engine/types';
import { getSavedDisplayName } from '../hooks/useMultiplayerRoom';
import type { PlayerProfile } from '../hooks/usePlayerProfile';
import type { LobbySummary } from '../multiplayer/types';
import { BootSlider } from './BootSlider';
import { PlayingCard } from './PlayingCard';

interface MainMenuProps {
  activeGame: GameType;
  onSelectGame: (game: GameType) => void;
  config: GameConfig;
  profile: PlayerProfile;
  lobby: LobbySummary;
  devMode: boolean;
  canInstallPWA: boolean;
  onClaimRefill: () => void;
  onUpdateConfig: (next: GameConfig) => void;
  onStartGame: (configToRun: GameConfig) => void;
  onCreatePublicMatch: (displayName: string, configToUse: GameConfig) => void;
  onWatchPublicMatch: (code: string, displayName: string) => void;
  onCreateRoom: (displayName: string, configToUse: GameConfig) => Promise<void>;
  onOpenJoinRoom: (code: string) => void;
  onDisplayNameChange?: (name: string) => void;
  roomConnecting: boolean;
  roomError: string | null;
  onOpenSetup: () => void;
  onOpenBenchmark: () => void;
  onOpenPWA: () => void;
}

const SHOWCASE_CARDS = [
  { id: 'AS', suit: 'S' as const, rank: 14 as const, rot: -14, ty: 8 },
  { id: 'KH', suit: 'H' as const, rank: 13 as const, rot: -4, ty: 0 },
  { id: 'QD', suit: 'D' as const, rank: 12 as const, rot: 5, ty: 2 },
  { id: '10C', suit: 'C' as const, rank: 10 as const, rot: 14, ty: 10 },
];

export const MainMenu: React.FC<MainMenuProps> = ({
  activeGame,
  onSelectGame,
  config,
  profile,
  lobby,
  devMode,
  canInstallPWA,
  onClaimRefill,
  onUpdateConfig,
  onStartGame,
  onCreatePublicMatch,
  onWatchPublicMatch,
  onCreateRoom,
  onOpenJoinRoom,
  onDisplayNameChange,
  roomConnecting,
  roomError,
  onOpenSetup,
  onOpenBenchmark,
  onOpenPWA,
}) => {
  const [tab, setTab] = useState<'solo' | 'public' | 'private'>('solo');
  const [displayName, setDisplayName] = useState(() => getSavedDisplayName());
  const [joinCode, setJoinCode] = useState('');
  const [creating, setCreating] = useState(false);

  const isRung = activeGame === 'rung';
  const currentRungVariant: RungVariant = config.rungVariant ?? 'single_sar';
  const canAffordMinBoot = profile.coins >= MIN_BOOT;
  const effectiveBoot = clampBootAmount(config.bootAmount, profile.coins);

  // Keep config.bootAmount clamped whenever player balance drops below previous selection
  useEffect(() => {
    if (config.bootAmount !== effectiveBoot) {
      onUpdateConfig({ ...config, bootAmount: effectiveBoot });
    }
  }, [config, effectiveBoot, onUpdateConfig]);

  const handleNameInput = (raw: string) => {
    const clean = raw.slice(0, 18);
    setDisplayName(clean);
    onDisplayNameChange?.(clean);
  };

  const setPlayerCount = (count: number) => {
    onUpdateConfig({
      ...config,
      playerCount: count,
      seatTiers: buildSeatTiers(count, config.expertisePreset),
    });
  };

  const setSeat0Mode = (mode: SeatMode) => {
    onUpdateConfig({ ...config, seat0Mode: mode });
  };

  const setDifficulty = (difficulty: GameDifficulty) => {
    onUpdateConfig({
      ...config,
      difficulty,
      useDifficultyMode: true,
    });
  };

  const setSpeed = (speed: AnimationSpeed) => {
    onUpdateConfig({ ...config, speed });
  };

  const setPaceSeconds = (raw: number) => {
    onUpdateConfig({
      ...config,
      speed: 'normal',
      paceSeconds: clampPaceSeconds(raw),
    });
  };

  const setBootAmount = (bootAmount: number) => {
    onUpdateConfig({
      ...config,
      bootAmount: clampBootAmount(bootAmount, profile.coins),
    });
  };

  const setRungVariant = (rungVariant: RungVariant) => {
    onUpdateConfig({
      ...config,
      rungVariant,
    });
  };

  const handleCreatePrivateClick = async () => {
    setCreating(true);
    try {
      await onCreateRoom(displayName, { ...config, bootAmount: effectiveBoot });
    } finally {
      setCreating(false);
    }
  };

  const handleAutoMatchClick = () => {
    onCreatePublicMatch(displayName, { ...config, bootAmount: effectiveBoot });
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onOpenJoinRoom(joinCode.trim().toUpperCase());
  };

  const currentPace = clampPaceSeconds(config.paceSeconds ?? DEFAULT_PACE_SECONDS);
  const pacePct =
    ((currentPace - MIN_PACE_SECONDS) / (MAX_PACE_SECONDS - MIN_PACE_SECONDS)) *
    100;

  const otherAvailablePlayers = Math.max(0, lobby.availableCount - 1);

  return (
    <main className="relative flex-1 min-h-0 flex flex-col items-center justify-start overflow-y-auto drawer-scroll px-4 pt-5 pb-8 sm:py-6">
      {/* Subtle emerald felt ambient radial */}
      <div
        className="pointer-events-none fixed inset-0 opacity-45"
        style={{
          background:
            'radial-gradient(ellipse 65% 55% at 50% 42%, rgba(22, 106, 63, 0.35), transparent 72%)',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-4xl my-auto grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 items-center">
        {/* Left Column: Brand Hero & Bankroll / Win Streak */}
        <div className="md:col-span-5 flex flex-col items-center md:items-start text-center md:text-left">
          <div className="flex items-center justify-center mb-4 h-24 sm:h-28">
            {SHOWCASE_CARDS.map((c, idx) => (
              <div
                key={c.id}
                style={{
                  transform: `rotate(${c.rot}deg) translateY(${c.ty}px)`,
                  marginLeft: idx === 0 ? 0 : '-24px',
                  zIndex: idx + 1,
                }}
              >
                <PlayingCard
                  card={{ id: c.id, suit: c.suit, rank: c.rank }}
                  className="w-[56px] h-[78px] sm:w-[66px] sm:h-[92px]"
                  highlighted={c.id === 'AS'}
                />
              </div>
            ))}
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-amber-100 text-balance">
            {isRung ? 'Rung' : 'Getaway'}
          </h1>
          <p className="mt-2.5 text-sm text-stone-300 leading-relaxed max-w-sm">
            {isRung
              ? 'Classic South Asian 4-player partnership trump game — 5–4–4 deal, Single Sar or Double Sar, shared coins & streaks.'
              : 'Classic South Asian Bhabhi card game for 2 to 8 players — play solo, auto-match online, or host private tables with friends.'}
          </p>

          <div className="mt-3.5 flex flex-wrap items-center justify-center md:justify-start gap-x-2.5 gap-y-1 text-xs text-stone-400">
            <span>{isRung ? '5–4–4 Trump Call' : 'A♠ Opening Lead'}</span>
            <span aria-hidden="true">·</span>
            <span>{isRung ? '2v2 Partnerships' : 'Thulla Interrupts'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {lobby.onlineCount > 0
                ? `${lobby.onlineCount} Online`
                : `Min Boot ${formatCoins(MIN_BOOT)}`}
            </span>
          </div>

          {/* Persistent Win Streak & Coins Bankroll Card */}
          <div className="mt-5 w-full max-w-sm rounded-2xl border border-amber-300/20 bg-[#111714]/90 p-3.5 shadow-lg">
            <div className="grid grid-cols-2 gap-3">
              {/* Coins Balance */}
              <div className="rounded-xl bg-stone-950/80 border border-stone-800/90 px-3 py-2.5 text-left">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-stone-400">
                  <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Coins</span>
                </div>
                <div
                  title={`${profile.coins.toLocaleString('en-US')} coins`}
                  className="mt-1 font-mono-tabular text-lg font-bold text-amber-200 leading-none"
                >
                  {formatCoins(profile.coins)}
                </div>
                <div className="mt-1 text-[10px] text-stone-500 font-mono-tabular">
                  Min boot {formatCoins(MIN_BOOT)}
                </div>
              </div>

              {/* Current Win Streak */}
              <div className="rounded-xl bg-stone-950/80 border border-stone-800/90 px-3 py-2.5 text-left">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-stone-400">
                  <Flame
                    className={`w-3.5 h-3.5 shrink-0 ${
                      profile.currentStreak > 0
                        ? 'text-amber-400'
                        : 'text-stone-500'
                    }`}
                  />
                  <span>Win Streak</span>
                </div>
                <div className="mt-1 font-mono-tabular text-lg font-bold text-emerald-300 leading-none">
                  {profile.currentStreak}
                </div>
                <div className="mt-1 flex items-center gap-1 text-[10px] text-stone-500 font-mono-tabular">
                  <Trophy className="w-2.5 h-2.5 text-amber-400/80 shrink-0" />
                  <span>Best {profile.bestStreak} · 3+ bonus</span>
                </div>
              </div>
            </div>

            {!canAffordMinBoot && (
              <button
                type="button"
                onClick={onClaimRefill}
                className="mt-2.5 w-full min-h-[40px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
              >
                <Gift className="w-3.5 h-3.5" />
                Low Coins — Claim +{formatCoins(REFILL_BONUS)} Free Refill
              </button>
            )}
          </div>
        </div>

        {/* Right Column: Game Switcher + 3-Mode Table Launcher (Solo / Public / Private) */}
        <div className="md:col-span-7 rounded-2xl bg-[#111714]/95 border border-amber-200/15 p-5 sm:p-6 shadow-2xl space-y-4">
          {/* Game Switcher Tabs: Getaway | Rung */}
          <div
            role="tablist"
            aria-label="Choose card game"
            className="grid grid-cols-2 gap-1.5 bg-stone-950/95 p-1 rounded-xl border border-amber-200/15"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isRung}
              onClick={() => onSelectGame('getaway')}
              className={`min-h-[42px] flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-display font-bold transition-all whitespace-nowrap ${
                !isRung
                  ? 'bg-gradient-to-b from-amber-400 to-amber-500 text-stone-950 shadow-sm'
                  : 'text-stone-400 hover:text-stone-100 hover:bg-stone-900/70'
              }`}
            >
              <span>♠ Getaway</span>
              <span
                className={`text-[10px] font-sans font-semibold ${
                  !isRung ? 'text-stone-900/80' : 'text-stone-500'
                }`}
              >
                2–8P
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRung}
              onClick={() => onSelectGame('rung')}
              className={`min-h-[42px] flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-display font-bold transition-all whitespace-nowrap ${
                isRung
                  ? 'bg-gradient-to-b from-amber-400 to-amber-500 text-stone-950 shadow-sm'
                  : 'text-stone-400 hover:text-stone-100 hover:bg-stone-900/70'
              }`}
            >
              <span>♥ Rung</span>
              <span
                className={`text-[10px] font-sans font-semibold ${
                  isRung ? 'text-stone-900/80' : 'text-stone-500'
                }`}
              >
                2v2
              </span>
            </button>
          </div>

          {/* Mode Switcher */}
          <div className="grid grid-cols-3 gap-1 bg-stone-950/90 p-1 rounded-xl border border-stone-800">
            <button
              type="button"
              onClick={() => setTab('solo')}
              className={`min-h-[40px] flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                tab === 'solo'
                  ? 'bg-amber-500 text-stone-950 shadow-sm'
                  : 'text-stone-400 hover:text-stone-100'
              }`}
            >
              <Bot className="w-3.5 h-3.5 shrink-0" />
              <span>Solo</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('public')}
              className={`min-h-[40px] flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                tab === 'public'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-stone-400 hover:text-stone-100'
              }`}
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span>Public</span>
              {lobby.ongoingMatches.length > 0 && (
                <span
                  className={`font-mono-tabular text-[11px] ${
                    tab === 'public' ? 'text-emerald-100' : 'text-emerald-400'
                  }`}
                >
                  ({lobby.ongoingMatches.length})
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab('private')}
              className={`min-h-[40px] flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                tab === 'private'
                  ? 'bg-amber-500 text-stone-950 shadow-sm'
                  : 'text-stone-400 hover:text-stone-100'
              }`}
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Private</span>
            </button>
          </div>

          {tab === 'solo' && (
            <>
              {/* Player Count (Getaway) OR Rung Rule Variant (Single Sar / Double Sar) */}
              {isRung ? (
                <div>
                  <div className="flex items-baseline justify-between mb-1.5">
                    <span className="text-xs font-semibold text-stone-200">
                      Rule Variant
                    </span>
                    <span className="text-xs font-mono-tabular text-stone-400">
                      4 Players (2v2) · 13 cards
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 bg-stone-950/80 p-1 rounded-xl border border-stone-800">
                    {(
                      [
                        { id: 'single_sar', label: 'Single Sar (Classic)' },
                        { id: 'double_sar', label: 'Double Sar' },
                      ] as { id: RungVariant; label: string }[]
                    ).map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setRungVariant(v.id)}
                        className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          currentRungVariant === v.id
                            ? 'bg-amber-500 text-stone-950 shadow-sm'
                            : 'text-stone-300 hover:bg-stone-800 hover:text-stone-100'
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex items-baseline justify-between mb-1.5">
                    <span className="text-xs font-semibold text-stone-200">
                      Players at Table
                    </span>
                    <span className="text-xs font-mono-tabular text-stone-400">
                      {config.playerCount} seats · ~
                      {Math.floor(52 / config.playerCount)} cards each
                    </span>
                  </div>
                  <div className="grid grid-cols-7 gap-1 bg-stone-950/80 p-1 rounded-xl border border-stone-800">
                    {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setPlayerCount(n)}
                        className={`py-2 rounded-lg text-xs sm:text-sm font-mono-tabular font-semibold transition-colors ${
                          config.playerCount === n
                            ? 'bg-amber-500 text-stone-950 shadow-sm'
                            : 'text-stone-300 hover:bg-stone-800 hover:text-stone-100'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Difficulty & Throw Pace */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-7">
                  <span className="block text-xs font-semibold text-stone-200 mb-1.5">
                    Difficulty
                  </span>
                  <div className="grid grid-cols-3 gap-1 bg-stone-950/80 p-1 rounded-xl border border-stone-800">
                    {(
                      [
                        { id: 'easy', label: 'Easy' },
                        { id: 'medium', label: 'Medium' },
                        { id: 'hard', label: 'Hard' },
                      ] as { id: GameDifficulty; label: string }[]
                    ).map((lvl) => {
                      const active =
                        config.useDifficultyMode && config.difficulty === lvl.id;
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => setDifficulty(lvl.id)}
                          className={`flex items-center justify-center py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-amber-500 text-stone-950 shadow-sm'
                              : 'text-stone-400 hover:text-stone-100 hover:bg-stone-800/70'
                          }`}
                        >
                          {lvl.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-5">
                  <div className="flex items-baseline justify-between mb-1.5">
                    <label
                      htmlFor="menu-pace-slider"
                      className="text-xs font-semibold text-stone-200"
                    >
                      Card Pace
                    </label>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-mono-tabular font-bold text-emerald-300">
                        {config.speed === 'instant' ? 'Max' : `${currentPace}s`}
                      </span>
                      {devMode && (
                        <button
                          type="button"
                          onClick={() =>
                            setSpeed(
                              config.speed === 'instant' ? 'normal' : 'instant'
                            )
                          }
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border transition-colors ${
                            config.speed === 'instant'
                              ? 'bg-emerald-600 border-emerald-400 text-white'
                              : 'bg-stone-900 border-stone-700 text-stone-400'
                          }`}
                        >
                          Instant
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="rounded-xl bg-stone-950/80 border border-stone-800 px-3 py-2">
                    <input
                      id="menu-pace-slider"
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
                  </div>
                </div>
              </div>

              {/* Dev-only Seat 0 Bot Watch Simulation Toggle */}
              {devMode && (
                <div>
                  <span className="block text-xs font-semibold text-stone-200 mb-1.5">
                    Seat 0 Mode (Dev)
                  </span>
                  <div className="grid grid-cols-2 gap-1 bg-stone-950/80 p-1 rounded-xl border border-stone-800">
                    <button
                      type="button"
                      onClick={() => setSeat0Mode('human')}
                      className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        config.seat0Mode === 'human'
                          ? 'bg-emerald-700 text-white'
                          : 'text-stone-400 hover:text-stone-100'
                      }`}
                    >
                      <User className="w-3.5 h-3.5" />
                      Human
                    </button>
                    <button
                      type="button"
                      onClick={() => setSeat0Mode('bot')}
                      className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        config.seat0Mode === 'bot'
                          ? 'bg-emerald-700 text-white'
                          : 'text-stone-400 hover:text-stone-100'
                      }`}
                    >
                      <Bot className="w-3.5 h-3.5" />
                      Watch AI
                    </button>
                  </div>
                </div>
              )}

              {/* Balance-Capped Boot Slider (Human Mode) */}
              {(!devMode || config.seat0Mode === 'human') && (
                <BootSlider
                  value={effectiveBoot}
                  maxBalance={profile.coins}
                  playerCount={isRung ? 4 : config.playerCount}
                  gameType={activeGame}
                  disabled={!canAffordMinBoot}
                  onChange={setBootAmount}
                />
              )}

              {/* Primary Play CTA */}
              {(!devMode || config.seat0Mode === 'human') && !canAffordMinBoot ? (
                <button
                  type="button"
                  onClick={onClaimRefill}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition-colors shadow-[0_8px_24px_rgba(16,185,129,0.28)] whitespace-nowrap"
                >
                  <Gift className="w-4 h-4" />
                  Need {formatCoins(MIN_BOOT)} to Boot — Claim +
                  {formatCoins(REFILL_BONUS)} Free
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    onStartGame({
                      ...config,
                      seat0Mode: devMode ? config.seat0Mode : 'human',
                      bootAmount: effectiveBoot,
                    })
                  }
                  className="w-full min-h-[44px] flex items-center justify-center gap-2.5 py-3 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-sm font-bold transition-colors shadow-[0_8px_24px_rgba(245,158,11,0.3)] whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {!devMode || config.seat0Mode === 'human'
                    ? `Deal & Play (${formatCoins(effectiveBoot)} Boot)`
                    : 'Watch AI Table (Free)'}
                </button>
              )}
            </>
          )}

          {tab === 'public' && (
            <div className="space-y-4">
              {/* Live Online Presence Summary (Unboxed clean metadata) */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-300">
                <div className="flex items-center gap-2 font-mono-tabular">
                  <span className="font-semibold text-emerald-300">
                    {lobby.onlineCount} online
                  </span>
                  <span aria-hidden="true" className="text-stone-600">
                    ·
                  </span>
                  <span className="text-stone-400">
                    {otherAvailablePlayers}{' '}
                    {otherAvailablePlayers === 1 ? 'player' : 'players'} ready to
                    match
                  </span>
                </div>
                <span className="text-[11px] text-stone-500">
                  Invites go to idle players who can afford boot
                </span>
              </div>

              {/* Display Name */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-6">
                  <label
                    htmlFor="public-display-name"
                    className="block text-xs font-semibold text-stone-200 mb-1"
                  >
                    Your Name
                  </label>
                  <input
                    id="public-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => handleNameInput(e.target.value)}
                    placeholder="Enter your name"
                    maxLength={18}
                    className="w-full rounded-xl bg-stone-950 border border-stone-700/80 focus:border-amber-400 focus:outline-none px-3 py-2 text-sm text-stone-100 placeholder:text-stone-500"
                  />
                </div>

                <div className="sm:col-span-6">
                  {isRung ? (
                    <>
                      <span className="block text-xs font-semibold text-stone-200 mb-1">
                        Rung Variant (4P 2v2)
                      </span>
                      <div className="grid grid-cols-2 gap-1 bg-stone-950/80 p-1 rounded-xl border border-stone-800">
                        {(
                          [
                            { id: 'single_sar', label: 'Single Sar' },
                            { id: 'double_sar', label: 'Double Sar' },
                          ] as { id: RungVariant; label: string }[]
                        ).map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => setRungVariant(v.id)}
                            className={`py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                              currentRungVariant === v.id
                                ? 'bg-emerald-600 text-white'
                                : 'text-stone-400 hover:text-stone-100'
                            }`}
                          >
                            {v.label}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="block text-xs font-semibold text-stone-200 mb-1">
                        Max Table Seats ({config.playerCount})
                      </span>
                      <div className="grid grid-cols-7 gap-0.5 bg-stone-950/80 p-1 rounded-xl border border-stone-800">
                        {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setPlayerCount(n)}
                            className={`py-1.5 rounded-lg text-xs font-mono-tabular font-semibold transition-colors ${
                              config.playerCount === n
                                ? 'bg-emerald-600 text-white'
                                : 'text-stone-400 hover:text-stone-100'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Balance-Capped Boot Slider for Auto-Match */}
              <BootSlider
                value={effectiveBoot}
                maxBalance={profile.coins}
                playerCount={isRung ? 4 : config.playerCount}
                gameType={activeGame}
                disabled={!canAffordMinBoot}
                label="Match Boot"
                onChange={setBootAmount}
              />

              {/* Auto-Match Primary CTA */}
              {!canAffordMinBoot ? (
                <button
                  type="button"
                  onClick={onClaimRefill}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition-colors whitespace-nowrap"
                >
                  <Gift className="w-4 h-4" />
                  Claim +{formatCoins(REFILL_BONUS)} Coins to Auto-Match
                </button>
              ) : (
                <button
                  type="button"
                  disabled={roomConnecting}
                  onClick={handleAutoMatchClick}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-stone-800 disabled:text-stone-500 text-white text-sm font-bold transition-colors shadow-[0_8px_22px_rgba(16,185,129,0.28)] whitespace-nowrap"
                >
                  <Zap className="w-4 h-4" />
                  Auto-Match {isRung ? 'Rung' : 'Online'} ({formatCoins(effectiveBoot)} Boot)
                </button>
              )}

              {/* Live Ongoing Public Matches (Spectate as Guest) */}
              <div className="pt-2 border-t border-stone-800/90 space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-stone-200 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    Ongoing Public Matches
                  </span>
                  <span className="text-[11px] font-mono-tabular text-stone-500">
                    {lobby.ongoingMatches.length === 0
                      ? 'None live'
                      : `${lobby.ongoingMatches.length} live`}
                  </span>
                </div>

                {lobby.ongoingMatches.length === 0 ? (
                  <p className="text-xs text-stone-500 py-2">
                    No public matches are underway right now. Click Auto-Match
                    above to invite online players.
                  </p>
                ) : (
                  <div className="max-h-40 overflow-y-auto drawer-scroll space-y-1.5 pr-0.5">
                    {lobby.ongoingMatches.map((m) => (
                      <div
                        key={m.code}
                        className="flex items-center justify-between gap-3 rounded-xl border border-stone-800/90 bg-stone-950/75 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs text-stone-100 font-semibold truncate">
                            <span className="text-emerald-300 shrink-0">
                              {m.gameType === 'rung'
                                ? m.rungVariant === 'double_sar'
                                  ? 'Rung 2×'
                                  : 'Rung'
                                : 'Getaway'}
                            </span>
                            <span aria-hidden="true" className="text-stone-600">
                              ·
                            </span>
                            <span className="font-mono-tabular text-amber-200">
                              {m.code}
                            </span>
                            <span aria-hidden="true" className="text-stone-600">
                              ·
                            </span>
                            <span className="truncate">{m.hostName}</span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono-tabular text-stone-400">
                            <span>{m.playerCount}P</span>
                            <span aria-hidden="true">·</span>
                            <span>T{m.trickNumber}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-300/90">
                              {formatCoins(m.bootAmount)} Boot
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>Pot {formatCoins(m.potAmount)}</span>
                            {m.guestCount > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-sky-300">
                                  {m.guestCount}{' '}
                                  {m.guestCount === 1 ? 'guest' : 'guests'}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onWatchPublicMatch(m.code, displayName)}
                          className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 text-sky-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Watch
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {roomError && (
                <div className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs text-red-200">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-300" />
                  <span>{roomError}</span>
                </div>
              )}
            </div>
          )}

          {tab === 'private' && (
            <div className="space-y-3.5">
              {/* Display Name */}
              <div>
                <label
                  htmlFor="online-display-name"
                  className="block text-xs font-semibold text-stone-200 mb-1"
                >
                  Your Display Name
                </label>
                <input
                  id="online-display-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => handleNameInput(e.target.value)}
                  placeholder="Enter your name (e.g. Kabir)"
                  maxLength={18}
                  className="w-full rounded-xl bg-stone-950 border border-stone-700/80 focus:border-amber-400 focus:outline-none px-3.5 py-2 text-sm text-stone-100 placeholder:text-stone-500"
                />
              </div>

              {/* Seats (Getaway) or Rung Variant & Bot Difficulty for private room */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  {isRung ? (
                    <>
                      <span className="block text-xs font-semibold text-stone-200 mb-1">
                        Rung Variant (4P 2v2)
                      </span>
                      <div className="grid grid-cols-2 gap-1 bg-stone-950/80 p-1 rounded-xl border border-stone-800">
                        {(
                          [
                            { id: 'single_sar', label: 'Single Sar' },
                            { id: 'double_sar', label: 'Double Sar' },
                          ] as { id: RungVariant; label: string }[]
                        ).map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => setRungVariant(v.id)}
                            className={`py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                              currentRungVariant === v.id
                                ? 'bg-amber-500 text-stone-950'
                                : 'text-stone-400 hover:text-stone-100'
                            }`}
                          >
                            {v.label}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="block text-xs font-semibold text-stone-200 mb-1">
                        Table Size ({config.playerCount} seats)
                      </span>
                      <div className="grid grid-cols-7 gap-0.5 bg-stone-950/80 p-1 rounded-xl border border-stone-800">
                        {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setPlayerCount(n)}
                            className={`py-1.5 rounded-lg text-xs font-mono-tabular font-semibold transition-colors ${
                              config.playerCount === n
                                ? 'bg-amber-500 text-stone-950'
                                : 'text-stone-400 hover:text-stone-100'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                <div>
                  <span className="block text-xs font-semibold text-stone-200 mb-1">
                    Bot Difficulty
                  </span>
                  <div className="grid grid-cols-3 gap-1 bg-stone-950/80 p-1 rounded-xl border border-stone-800">
                    {(
                      [
                        { id: 'easy', label: 'Easy' },
                        { id: 'medium', label: 'Medium' },
                        { id: 'hard', label: 'Hard' },
                      ] as { id: GameDifficulty; label: string }[]
                    ).map((lvl) => (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => setDifficulty(lvl.id)}
                        className={`py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          config.difficulty === lvl.id
                            ? 'bg-amber-500 text-stone-950'
                            : 'text-stone-400 hover:text-stone-100'
                        }`}
                      >
                        {lvl.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Balance-Capped Boot Slider for Private Room */}
              <BootSlider
                value={effectiveBoot}
                maxBalance={profile.coins}
                playerCount={isRung ? 4 : config.playerCount}
                gameType={activeGame}
                disabled={!canAffordMinBoot}
                label="Private Room Boot"
                onChange={setBootAmount}
              />

              {/* Create Private Room CTA */}
              <button
                type="button"
                disabled={creating || roomConnecting || !canAffordMinBoot}
                onClick={handleCreatePrivateClick}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 text-sm font-bold transition-colors shadow-[0_8px_22px_rgba(245,158,11,0.25)] whitespace-nowrap"
              >
                {creating || roomConnecting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating Private Room...
                  </>
                ) : (
                  <>
                    <PlusCircle className="w-4 h-4" />
                    Create {isRung ? 'Rung' : 'Private'} Room ({formatCoins(effectiveBoot)} Boot)
                  </>
                )}
              </button>

              {/* Divider */}
              <div className="relative flex items-center py-0.5">
                <div className="flex-1 border-t border-stone-800" />
                <span className="px-3 text-[11px] font-medium text-stone-500">
                  or join a friend&apos;s room
                </span>
                <div className="flex-1 border-t border-stone-800" />
              </div>

              {/* Join by Room Code */}
              <form
                onSubmit={handleJoinSubmit}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) =>
                    setJoinCode(
                      e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, '')
                        .slice(0, 6)
                    )
                  }
                  placeholder="Room code (e.g. K7M2)"
                  aria-label="Room code"
                  className="flex-1 rounded-xl bg-stone-950 border border-stone-700/80 focus:border-amber-400 focus:outline-none px-3.5 py-2.5 font-mono-tabular text-sm font-semibold tracking-wider text-amber-200 placeholder:text-stone-500 placeholder:tracking-normal placeholder:font-normal"
                />
                <button
                  type="submit"
                  className="min-h-[42px] flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
                >
                  <span>Join</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              {roomError && (
                <div className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs text-red-200">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-300" />
                  <span>{roomError}</span>
                </div>
              )}
            </div>
          )}

          {/* Secondary Utility Actions (Dev tools gated behind ?dev=1) */}
          <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs border-t border-stone-800/70">
            <button
              type="button"
              onClick={onOpenSetup}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-800 bg-stone-900/70 text-stone-200 hover:border-amber-300/40 transition-colors whitespace-nowrap"
            >
              <Sliders className="w-3.5 h-3.5 text-amber-400" />
              House Rules
            </button>

            <div className="flex items-center gap-2">
              {devMode && (
                <button
                  type="button"
                  onClick={onOpenBenchmark}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-800 bg-stone-900/70 text-stone-200 hover:border-sky-400/40 transition-colors whitespace-nowrap"
                >
                  <BarChart3 className="w-3.5 h-3.5 text-sky-400" />
                  Benchmark Lab
                </button>
              )}

              {(canInstallPWA || devMode) && (
                <button
                  type="button"
                  onClick={onOpenPWA}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-800 bg-stone-900/70 text-stone-200 hover:border-emerald-400/40 transition-colors whitespace-nowrap"
                >
                  <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                  Install App
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};
