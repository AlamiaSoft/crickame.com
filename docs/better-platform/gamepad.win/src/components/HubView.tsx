import { Calendar, Check, Coins, Edit3, Flag, Infinity as InfinityIcon, Pencil, Play, ShoppingBag, Swords, Volume2, VolumeX, X } from 'lucide-react';
import { useState } from 'react';
import { getGameLabel } from '../game/duel';
import { GolfUgcCourse } from '../game/golfUgc';
import { SNACK_TIERS } from '../game/mergeEngine';
import { DuelChallenge, GameId, GameMode, SavedProgress } from '../game/types';

interface HubViewProps {
  progress: SavedProgress;
  dailyNumber: number;
  dailyDate: string;
  incomingDuel: DuelChallenge | null;
  incomingGolfUgc: GolfUgcCourse | null;
  myGolfCoursesCount: number;
  onAcceptDuel: (duel: DuelChallenge) => void;
  onDismissDuel: () => void;
  onPlayGolfUgc: (course: GolfUgcCourse) => void;
  onRemixGolfUgc: (course: GolfUgcCourse) => void;
  onDismissGolfUgc: () => void;
  onOpenGolfMaker: () => void;
  onLaunchGame: (game: GameId, mode: GameMode) => void;
  onRematch: (game: GameId, seed: number, opponent: string, opponentScore: number) => void;
  onUpdatePlayerName: (name: string) => void;
  onToggleMute: () => void;
  onOpenShop: () => void;
}

export function HubView({
  progress,
  dailyNumber,
  dailyDate,
  incomingDuel,
  incomingGolfUgc,
  myGolfCoursesCount,
  onAcceptDuel,
  onDismissDuel,
  onPlayGolfUgc,
  onRemixGolfUgc,
  onDismissGolfUgc,
  onOpenGolfMaker,
  onLaunchGame,
  onRematch,
  onUpdatePlayerName,
  onToggleMute,
  onOpenShop,
}: HubViewProps) {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(progress.playerName);

  const orbitDailyBest = progress.dailyBestScores[dailyDate] ?? 0;
  const hordeDailyBest = progress.hordeDailyBestScores[dailyDate] ?? 0;
  const signalDailyBest = progress.signalDailyBestScores[dailyDate] ?? 0;
  const stackDailyBest = progress.stackDailyBestScores[dailyDate] ?? 0;
  const mergeDailyBest = progress.mergeDailyBestScores[dailyDate] ?? 0;
  const sliceDailyBest = progress.sliceDailyBestScores[dailyDate] ?? 0;
  const flipDailyBest = progress.flipDailyBestScores[dailyDate] ?? 0;
  const golfDailyBest = progress.golfDailyBestScores[dailyDate] ?? 0;
  const mergeBestTierSpec = SNACK_TIERS[progress.mergeBestTier];

  const commitName = () => {
    const cleaned = draftName.trim().slice(0, 18) || 'Player';
    setDraftName(cleaned);
    onUpdatePlayerName(cleaned);
    setEditingName(false);
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#060914] text-slate-100">
      {/* Top Bar Contract: Brand — Quiet Context — Primary Player / Audio Control */}
      <header
        className="border-b border-white/10 px-4 sm:px-8 py-3.5"
        style={{ paddingTop: 'max(0.875rem, env(safe-area-inset-top))' }}
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
            gamepad.win
          </span>

          <div className="hidden md:flex items-center gap-6 text-sm text-slate-400">
            <span className="whitespace-nowrap">Daily #{dailyNumber}</span>
            <span className="whitespace-nowrap font-mono-tabular">
              {progress.duelHistory.filter((d) => d.outcome === 'won').length} Duels Won
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenShop}
              aria-label="Open Arcade Shop"
              className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-white/10 text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="font-mono-tabular text-amber-300">
                {progress.arcadeCoins.toLocaleString()}
              </span>
              <span className="text-slate-500 hidden sm:inline" aria-hidden="true">·</span>
              <ShoppingBag className="w-3.5 h-3.5 text-cyan-400 hidden sm:inline shrink-0" />
              <span className="hidden sm:inline">
                {progress.adFreePass ? 'Shop (Ad-Free)' : 'Shop'}
              </span>
            </button>

            {editingName ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  commitName();
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  maxLength={18}
                  autoFocus
                  aria-label="Your player name"
                  className="w-24 sm:w-32 h-10 px-3 rounded-xl bg-slate-900 border border-amber-500/60 text-sm text-white focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Save name"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-amber-500 text-slate-950 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDraftName(progress.playerName);
                  setEditingName(true);
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-white/10 text-xs sm:text-sm font-medium text-slate-200 inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                <span className="max-w-[84px] sm:max-w-[110px] truncate">{progress.playerName}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={progress.muted ? 'Unmute sound' : 'Mute sound'}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              {progress.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-10 space-y-8 pb-16">
        {/* Incoming 1v1 Duel Banner from WhatsApp / Share Link */}
        {incomingDuel && (
          <section className="rounded-3xl bg-[#0F182E] border border-amber-500/40 p-5 sm:p-6 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                  <Swords className="w-4 h-4" />
                  <span>Incoming 1v1 Duel Challenge</span>
                </div>
                <h2 className="font-display text-2xl font-extrabold text-white">
                  {incomingDuel.challenger} challenged you in {getGameLabel(incomingDuel.game)}
                </h2>
                <p className="text-sm text-slate-300 font-mono-tabular">
                  Target to beat: {incomingDuel.targetScore.toLocaleString()} pts
                  <span className="mx-2" aria-hidden="true">·</span>
                  Same exact seed
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onAcceptDuel(incomingDuel)}
                  className="flex-1 sm:flex-none min-h-[48px] px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Accept Duel</span>
                </button>
                <button
                  type="button"
                  onClick={onDismissDuel}
                  aria-label="Dismiss duel"
                  className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Incoming Shared Pocket Golf Custom Course */}
        {incomingGolfUgc && (
          <section className="rounded-3xl bg-[#0F182E] border border-teal-400/40 p-5 sm:p-6 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-teal-400">
                  <Flag className="w-4 h-4" />
                  <span>Shared Pocket Golf Course</span>
                </div>
                <h2 className="font-display text-2xl font-extrabold text-white">
                  {incomingGolfUgc.title}
                </h2>
                <p className="text-sm text-slate-300 font-mono-tabular">
                  By {incomingGolfUgc.author}
                  <span className="mx-2" aria-hidden="true">·</span>
                  Par {incomingGolfUgc.par}
                  <span className="mx-2" aria-hidden="true">·</span>
                  {incomingGolfUgc.verified ? 'Verified Clear' : 'Community Draft'}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onPlayGolfUgc(incomingGolfUgc)}
                  className="flex-1 sm:flex-none min-h-[48px] px-5 py-3 rounded-xl bg-teal-400 hover:bg-teal-300 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Play Course</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemixGolfUgc(incomingGolfUgc)}
                  className="min-h-[48px] px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Pencil className="w-4 h-4 text-teal-300" />
                  <span>Remix</span>
                </button>
                <button
                  type="button"
                  onClick={onDismissGolfUgc}
                  aria-label="Dismiss shared course"
                  className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Intro Hero */}
        <section className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white text-balance">
            Pick a game, run the seed, challenge friends.
          </h1>
          <p className="text-sm sm:text-base text-slate-400 max-w-2xl">
            Instant arcade runs built for one thumb on mobile and crisp controls on desktop. Every run creates a deterministic 1v1 duel link you can send straight to WhatsApp.
          </p>
        </section>

        {/* Eight-Game Picker Grid (2x4 Symmetrical Grid) */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {/* Card 1: Slice & Balance */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-6 sm:p-7">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-cyan-400">01 · Precision Polygon Slicing</p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                    Slice &amp; Balance
                  </h2>
                </div>

                {/* Custom Cheese Wedge & Laser Slice Scale Emblem */}
                <svg
                  viewBox="0 0 64 64"
                  className="w-14 h-14 shrink-0"
                  aria-hidden="true"
                >
                  <polygon points="10,40 31,40 28,16 14,24" fill="#FBBF24" />
                  <polygon points="35,40 54,40 48,14 32,16" fill="#F59E0B" />
                  <line x1="29" y1="10" x2="35" y2="48" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
                  <rect x="12" y="48" width="40" height="7" rx="3" fill="#1E293B" stroke="rgba(148,163,184,0.45)" strokeWidth="1.5" />
                </svg>
              </div>

              <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                Swipe once across quirky shapes to slice off the exact target weight on the digital scale. Land within 1.5% for slow-motion combos and Wordle-style accuracy grids.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 font-mono-tabular">
                <span>Daily #{dailyNumber}: {sliceDailyBest > 0 ? sliceDailyBest.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Best Score: {progress.sliceBestScore > 0 ? progress.sliceBestScore.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Blades: {progress.sliceUnlockedBlades.length}/4</span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-white/10 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onLaunchGame('slice', 'daily')}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                <span>Play Daily #{dailyNumber}</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onLaunchGame('slice', 'endless')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <InfinityIcon className="w-4 h-4 text-cyan-400" />
                  <span>Endless</span>
                </button>

                <button
                  type="button"
                  onClick={() => onLaunchGame('slice', 'duel')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Swords className="w-4 h-4 text-emerald-400" />
                  <span>1v1 Duel</span>
                </button>
              </div>
            </div>
          </article>

          {/* Card 2: Snack Drop (Physics Merge & Overflow) */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-6 sm:p-7">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-amber-400">02 · Physics Merge &amp; Overflow</p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                    Snack Drop
                  </h2>
                </div>

                {/* Custom Container & Merge Orbs Emblem */}
                <svg
                  viewBox="0 0 64 64"
                  className="w-14 h-14 shrink-0"
                  aria-hidden="true"
                >
                  <path d="M14 14 L14 48 Q14 54 20 54 L44 54 Q50 54 50 48 L50 14" fill="none" stroke="rgba(148,163,184,0.45)" strokeWidth="2.5" strokeLinecap="round" />
                  <line x1="16" y1="22" x2="48" y2="22" stroke="#FB7185" strokeWidth="1.5" strokeDasharray="3 3" />
                  <circle cx="26" cy="43" r="9" fill="#10B981" />
                  <circle cx="40" cy="44" r="7.5" fill="#F59E0B" />
                  <circle cx="34" cy="31" r="6" fill="#FB7185" />
                  <circle cx="34" cy="14" r="4.5" fill="#6366F1" />
                </svg>
              </div>

              <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                Drop matching treats into a tight glass jar so colliding twins fuse up the chain into giant Crown Melons. Keep the stack beneath the danger rim or trigger chain saves.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 font-mono-tabular">
                <span>Daily #{dailyNumber}: {mergeDailyBest > 0 ? mergeDailyBest.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Best Score: {progress.mergeBestScore > 0 ? progress.mergeBestScore.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Top Snack: {progress.mergeBestScore > 0 && mergeBestTierSpec ? `${mergeBestTierSpec.emoji} ${mergeBestTierSpec.name}` : '—'}
                </span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-white/10 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onLaunchGame('merge', 'daily')}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                <span>Play Daily #{dailyNumber}</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onLaunchGame('merge', 'endless')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <InfinityIcon className="w-4 h-4 text-amber-400" />
                  <span>Endless</span>
                </button>

                <button
                  type="button"
                  onClick={() => onLaunchGame('merge', 'duel')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Swords className="w-4 h-4 text-emerald-400" />
                  <span>1v1 Duel</span>
                </button>
              </div>
            </div>
          </article>

          {/* Card 3: Orbit Snap */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-6 sm:p-7">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-amber-400">03 · One-Tap Slingshot</p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                    Orbit Snap
                  </h2>
                </div>

                {/* Custom Geometric Orbital Emblem */}
                <svg
                  viewBox="0 0 64 64"
                  className="w-14 h-14 shrink-0"
                  aria-hidden="true"
                >
                  <circle cx="32" cy="32" r="22" fill="none" stroke="rgba(56,189,248,0.28)" strokeWidth="1.5" strokeDasharray="4 4" />
                  <circle cx="32" cy="32" r="14" fill="none" stroke="rgba(245,158,11,0.5)" strokeWidth="1.5" />
                  <circle cx="32" cy="32" r="7" fill="#60A5FA" />
                  <circle cx="46" cy="24" r="3.5" fill="#FDE047" />
                </svg>
              </div>

              <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                Tap to launch along your orbit tangent. Land near planet cores to ignite streak trails or shave past rims for risky near-miss graze points.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 font-mono-tabular">
                <span>Daily #{dailyNumber}: {orbitDailyBest > 0 ? orbitDailyBest.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Endless Best: {progress.endlessBestScore > 0 ? progress.endlessBestScore.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Day Streak: {progress.dailyCurrentStreak}</span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-white/10 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onLaunchGame('orbit', 'daily')}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                <span>Play Daily #{dailyNumber}</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onLaunchGame('orbit', 'endless')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <InfinityIcon className="w-4 h-4 text-sky-400" />
                  <span>Endless</span>
                </button>

                <button
                  type="button"
                  onClick={() => onLaunchGame('orbit', 'duel')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Swords className="w-4 h-4 text-emerald-400" />
                  <span>1v1 Duel</span>
                </button>
              </div>
            </div>
          </article>

          {/* Card 2: Tiny Horde */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-6 sm:p-7">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-sky-400">04 · One-Thumb Auto-Shooter</p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                    Tiny Horde
                  </h2>
                </div>

                {/* Custom Starfighter & Horde Emblem */}
                <svg
                  viewBox="0 0 64 64"
                  className="w-14 h-14 shrink-0"
                  aria-hidden="true"
                >
                  <path d="M32 14 L46 42 L36 37 L32 45 L28 37 L18 42 Z" fill="#F59E0B" />
                  <ellipse cx="32" cy="28" rx="3" ry="5.5" fill="#38BDF8" />
                  <path d="M10 14 L19 18 L14 26 L12 20 Z" fill="#FB7185" />
                  <path d="M54 16 L45 20 L50 28 L52 22 Z" fill="#FB7185" />
                  <polygon points="48,44 54,48 52,55 44,55 42,48" fill="#6366F1" />
                  <polygon points="14,46 18,50 14,54 10,50" fill="#38BDF8" />
                </svg>
              </div>

              <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                Steer with a floating thumbstick or WASD while your core auto-fires. Collect shards, draft chaining synergies, and outlast escalating waves.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 font-mono-tabular">
                <span>Daily #{dailyNumber}: {hordeDailyBest > 0 ? hordeDailyBest.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Best Score: {progress.hordeBestScore > 0 ? progress.hordeBestScore.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Top Wave: {progress.hordeBestWave > 0 ? progress.hordeBestWave : '—'}</span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-white/10 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onLaunchGame('horde', 'daily')}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-sky-400 hover:bg-sky-300 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                <span>Play Daily #{dailyNumber}</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onLaunchGame('horde', 'endless')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <InfinityIcon className="w-4 h-4 text-amber-400" />
                  <span>Endless</span>
                </button>

                <button
                  type="button"
                  onClick={() => onLaunchGame('horde', 'duel')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Swords className="w-4 h-4 text-emerald-400" />
                  <span>1v1 Duel</span>
                </button>
              </div>
            </div>
          </article>

          {/* Card 3: Signal Zero */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-6 sm:p-7">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-emerald-400">05 · Laser-Bounce Puzzle</p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                    Signal Zero
                  </h2>
                </div>

                {/* Custom Laser Routing Emblem */}
                <svg
                  viewBox="0 0 64 64"
                  className="w-14 h-14 shrink-0"
                  aria-hidden="true"
                >
                  <rect x="8" y="8" width="48" height="48" rx="10" fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth="1.5" />
                  <polyline points="16,46 16,20 46,20 46,44" fill="none" stroke="#22D3EE" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="16" cy="46" r="5" fill="#F59E0B" />
                  <line x1="11" y1="25" x2="21" y2="15" stroke="#E0F2FE" strokeWidth="3" strokeLinecap="round" />
                  <line x1="41" y1="15" x2="51" y2="25" stroke="#E0F2FE" strokeWidth="3" strokeLinecap="round" />
                  <circle cx="46" cy="44" r="5" fill="#10B981" />
                </svg>
              </div>

              <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                Tap mirrors, prism splitters, and corner elbows on a 6×6 grid to route live laser beams to every receiver in minimal moves.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 font-mono-tabular">
                <span>Daily #{dailyNumber}: {signalDailyBest > 0 ? signalDailyBest.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Blitz Best: {progress.signalBestScore > 0 ? progress.signalBestScore.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Top Circuits: {progress.signalBestBoards > 0 ? progress.signalBestBoards : '—'}</span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-white/10 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onLaunchGame('signal', 'daily')}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                <span>Play Daily #{dailyNumber}</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onLaunchGame('signal', 'endless')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <InfinityIcon className="w-4 h-4 text-cyan-400" />
                  <span>60s Blitz</span>
                </button>

                <button
                  type="button"
                  onClick={() => onLaunchGame('signal', 'duel')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Swords className="w-4 h-4 text-emerald-400" />
                  <span>1v1 Duel</span>
                </button>
              </div>
            </div>
          </article>

          {/* Card 4: Stack & Crush */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-6 sm:p-7">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-rose-400">06 · Precision Drop &amp; Crush</p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                    Stack &amp; Crush
                  </h2>
                </div>

                {/* Custom Stacked Slabs & Crush Shockwave Emblem */}
                <svg
                  viewBox="0 0 64 64"
                  className="w-14 h-14 shrink-0"
                  aria-hidden="true"
                >
                  <rect x="12" y="46" width="40" height="8" rx="2" fill="#38BDF8" />
                  <rect x="14" y="36" width="36" height="8" rx="2" fill="#818CF8" />
                  <rect x="16" y="26" width="32" height="8" rx="2" fill="#F59E0B" />
                  <rect x="20" y="14" width="24" height="8" rx="2" fill="#FB7185" />
                  <line x1="12" y1="22" x2="17" y2="18" stroke="#FDE047" strokeWidth="2" strokeLinecap="round" />
                  <line x1="52" y1="22" x2="47" y2="18" stroke="#FDE047" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </div>

              <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                Tap to slam moving slabs onto your rising tower. Overhangs slice off into debris while perfect streaks trigger golden Crush shockwaves that widen your ledge.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 font-mono-tabular">
                <span>Daily #{dailyNumber}: {stackDailyBest > 0 ? stackDailyBest.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Best Score: {progress.stackBestScore > 0 ? progress.stackBestScore.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Top Floors: {progress.stackBestFloors > 0 ? progress.stackBestFloors : '—'}</span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-white/10 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onLaunchGame('stack', 'daily')}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-rose-400 hover:bg-rose-300 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                <span>Play Daily #{dailyNumber}</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onLaunchGame('stack', 'endless')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <InfinityIcon className="w-4 h-4 text-rose-400" />
                  <span>Endless</span>
                </button>

                <button
                  type="button"
                  onClick={() => onLaunchGame('stack', 'duel')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Swords className="w-4 h-4 text-emerald-400" />
                  <span>1v1 Duel</span>
                </button>
              </div>
            </div>
          </article>

          {/* Card 7: Flip & Stick */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-6 sm:p-7">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-indigo-400">07 · Gravity-Flip Chaos Runner</p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                    Flip &amp; Stick
                  </h2>
                </div>

                {/* Custom Gravity Flip Corridor Emblem */}
                <svg
                  viewBox="0 0 64 64"
                  className="w-14 h-14 shrink-0"
                  aria-hidden="true"
                >
                  <line x1="10" y1="14" x2="54" y2="14" stroke="#818CF8" strokeWidth="2.5" strokeLinecap="round" />
                  <line x1="10" y1="50" x2="54" y2="50" stroke="#818CF8" strokeWidth="2.5" strokeLinecap="round" />
                  <rect x="16" y="34" width="12" height="12" rx="3" fill="#38BDF8" />
                  <path d="M26 30 L38 20" stroke="#7DD3FC" strokeWidth="2" strokeDasharray="3 3" strokeLinecap="round" />
                  <polygon points="40,50 46,39 52,50" fill="#FB7185" />
                  <circle cx="44" cy="22" r="5" fill="#FACC15" />
                </svg>
              </div>

              <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                Tap or press Space to snap gravity between floor and ceiling rails. Dodge patrolling robot vacuums, saws, and laser gates across 365+ daily stages.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 font-mono-tabular">
                <span>Daily #{dailyNumber}: {flipDailyBest > 0 ? flipDailyBest.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Best Score: {progress.flipBestScore > 0 ? progress.flipBestScore.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Top Stage: {progress.flipBestLevel > 0 ? progress.flipBestLevel : '—'}</span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-white/10 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onLaunchGame('flip', 'daily')}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-indigo-400 hover:bg-indigo-300 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                <span>Play Daily #{dailyNumber}</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onLaunchGame('flip', 'endless')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <InfinityIcon className="w-4 h-4 text-indigo-400" />
                  <span>Endless</span>
                </button>

                <button
                  type="button"
                  onClick={() => onLaunchGame('flip', 'duel')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Swords className="w-4 h-4 text-emerald-400" />
                  <span>1v1 Duel</span>
                </button>
              </div>
            </div>
          </article>

          {/* Card 8: Pocket Golf */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-6 sm:p-7">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-teal-400">08 · One-Swipe Trickshot Golf</p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                    Pocket Golf
                  </h2>
                </div>

                {/* Custom Trickshot Golf Cup & Bank Line Emblem */}
                <svg
                  viewBox="0 0 64 64"
                  className="w-14 h-14 shrink-0"
                  aria-hidden="true"
                >
                  <rect x="10" y="10" width="44" height="44" rx="10" fill="none" stroke="rgba(45,212,191,0.4)" strokeWidth="2" />
                  <circle cx="42" cy="21" r="6" fill="#030712" stroke="#34D399" strokeWidth="2" />
                  <line x1="42" y1="21" x2="42" y2="11" stroke="#E2E8F0" strokeWidth="1.8" />
                  <polygon points="42,11 50,14 42,17" fill="#FB7185" />
                  <polyline points="20,45 14,30 37,22" fill="none" stroke="#38BDF8" strokeWidth="2" strokeDasharray="3 3" strokeLinecap="round" />
                  <circle cx="20" cy="45" r="4.5" fill="#F8FAFC" />
                </svg>
              </div>

              <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                Pull back anywhere to slingshot bank shots off bumpers, angled rails, and warp portals. Sink Aces to restore hearts across 365+ daily courses.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 font-mono-tabular">
                <span>Daily #{dailyNumber}: {golfDailyBest > 0 ? golfDailyBest.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Best Score: {progress.golfBestScore > 0 ? progress.golfBestScore.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Aces: {progress.golfBestAces > 0 ? progress.golfBestAces : '—'}</span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-white/10 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onLaunchGame('golf', 'daily')}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-teal-400 hover:bg-teal-300 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                <span>Play Daily #{dailyNumber}</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onLaunchGame('golf', 'endless')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <InfinityIcon className="w-4 h-4 text-teal-400" />
                  <span>Endless</span>
                </button>

                <button
                  type="button"
                  onClick={() => onLaunchGame('golf', 'duel')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Swords className="w-4 h-4 text-emerald-400" />
                  <span>1v1 Duel</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenGolfMaker}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-teal-400/30 text-teal-300 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="w-4 h-4" />
                <span>
                  Course Maker{myGolfCoursesCount > 0 ? ` (${myGolfCoursesCount})` : ''}
                </span>
              </button>
            </div>
          </article>
        </section>

        {/* Recent 1v1 Duels */}
        {progress.duelHistory.length > 0 && (
          <section className="space-y-3">
            <h3 className="font-display text-lg font-bold text-white">Recent 1v1 Duels</h3>
            <div className="divide-y divide-white/10 rounded-2xl bg-[#0D1426] border border-white/10 overflow-hidden">
              {progress.duelHistory.slice(0, 5).map((d) => (
                <div
                  key={d.id}
                  className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <span
                        className={
                          d.outcome === 'won'
                            ? 'text-emerald-400'
                            : d.outcome === 'tied'
                            ? 'text-amber-400'
                            : 'text-rose-400'
                        }
                      >
                        {d.outcome === 'won' ? 'Won' : d.outcome === 'tied' ? 'Tied' : 'Lost'}
                      </span>
                      <span className="text-slate-500" aria-hidden="true">·</span>
                      <span className="truncate">vs {d.opponent}</span>
                      <span className="text-slate-500 hidden sm:inline" aria-hidden="true">·</span>
                      <span className="text-slate-400 font-normal hidden sm:inline">
                        {getGameLabel(d.game)}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 font-mono-tabular mt-0.5">
                      You {d.myScore.toLocaleString()} vs {d.opponentScore.toLocaleString()}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRematch(d.game, d.seed, d.opponent, d.opponentScore)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white shrink-0 transition-colors cursor-pointer"
                  >
                    Rematch
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
