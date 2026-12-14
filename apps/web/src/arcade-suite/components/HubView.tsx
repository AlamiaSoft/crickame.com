import { Calendar, Check, Coins, Edit3, Flag, Flame, Infinity as InfinityIcon, Pencil, Play, Settings, ShoppingBag, Sliders, Sparkles, Swords, Users, Volume2, VolumeX, X } from 'lucide-react';
import { useState } from 'react';
import { ArcadeUgcCreation, getUgcStudioMeta, UgcGameId } from '../game/arcadeUgc';
import { getGameLabel } from '../game/duel';
import { type GameSpecV1, MECHANIC_META } from '../game/gameSpec';
import { GolfUgcCourse } from '../game/golfUgc';
import { SNACK_TIERS } from '../game/mergeEngine';
import { DuelChallenge, GameId, GameMode, SavedProgress } from '../game/types';

interface HubViewProps {
  progress: SavedProgress;
  dailyNumber: number;
  dailyDate: string;
  incomingDuel: DuelChallenge | null;
  incomingGolfUgc: GolfUgcCourse | null;
  incomingArcadeUgc: ArcadeUgcCreation | null;
  myGolfCoursesCount: number;
  ugcCountsByGame: Partial<Record<UgcGameId, number>>;
  onAcceptDuel: (duel: DuelChallenge) => void;
  onDismissDuel: () => void;
  onPlayGolfUgc: (course: GolfUgcCourse) => void;
  onRemixGolfUgc: (course: GolfUgcCourse) => void;
  onDismissGolfUgc: () => void;
  onOpenGolfMaker: () => void;
  onPlayArcadeUgc: (creation: ArcadeUgcCreation) => void;
  onRemixArcadeUgc: (creation: ArcadeUgcCreation) => void;
  onDismissArcadeUgc: () => void;
  onOpenArcadeStudio: (game: UgcGameId) => void;
  onOpenClassicLudoSetup: () => void;
  onLaunchGame: (game: GameId, mode: GameMode) => void;
  onRematch: (game: GameId, seed: number, opponent: string, opponentScore: number) => void;
  onUpdatePlayerName: (name: string) => void;
  onToggleMute: () => void;
  onOpenShop: () => void;
  myAiGamesCount?: number;
  incomingGameSpec?: GameSpecV1 | null;
  onOpenAiBuilder?: () => void;
  onOpenAdminAi?: () => void;
  onPlayGameSpec?: (spec: GameSpecV1) => void;
  onRemixGameSpec?: (spec: GameSpecV1) => void;
  onDismissGameSpec?: () => void;
}

export function HubView({
  progress,
  dailyNumber,
  dailyDate,
  incomingDuel,
  incomingGolfUgc,
  incomingArcadeUgc,
  myGolfCoursesCount,
  ugcCountsByGame,
  onAcceptDuel,
  onDismissDuel,
  onPlayGolfUgc,
  onRemixGolfUgc,
  onDismissGolfUgc,
  onOpenGolfMaker,
  onPlayArcadeUgc,
  onRemixArcadeUgc,
  onDismissArcadeUgc,
  onOpenArcadeStudio,
  onOpenClassicLudoSetup,
  onLaunchGame,
  onRematch,
  onUpdatePlayerName,
  onToggleMute,
  onOpenShop,
  myAiGamesCount = 0,
  incomingGameSpec = null,
  onOpenAiBuilder,
  onOpenAdminAi,
  onPlayGameSpec,
  onRemixGameSpec,
  onDismissGameSpec,
}: HubViewProps) {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(progress.playerName);

  const orbitDailyBest = progress.dailyBestScores[dailyDate] ?? 0;
  const hordeDailyBest = progress.hordeDailyBestScores[dailyDate] ?? 0;
  const ricochetDailyBest = progress.ricochetDailyBestScores[dailyDate] ?? 0;
  const stackDailyBest = progress.stackDailyBestScores[dailyDate] ?? 0;
  const mergeDailyBest = progress.mergeDailyBestScores[dailyDate] ?? 0;
  const sliceDailyBest = progress.sliceDailyBestScores[dailyDate] ?? 0;
  const flipDailyBest = progress.flipDailyBestScores[dailyDate] ?? 0;
  const golfDailyBest = progress.golfDailyBestScores[dailyDate] ?? 0;
  const carromDailyBest = progress.carromDailyBestScores[dailyDate] ?? 0;
  const ludoDailyBest = progress.ludoDailyBestScores[dailyDate] ?? 0;
  const classicLudoDailyBest = progress.classicLudoDailyBestScores[dailyDate] ?? 0;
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
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <a
              href="/arcade"
              className="text-xs font-semibold text-slate-400 hover:text-cyan-300 transition-colors whitespace-nowrap"
            >
              ← Arcade
            </a>
            <a href="/" className="flex items-center shrink-0" aria-label="GAMEPAD.win Home">
              <img
                src="/assets/gamepad-logo.webp"
                alt="GAMEPAD.win"
                className="h-7 sm:h-8 w-auto max-w-[128px] object-contain drop-shadow"
              />
            </a>
          </div>

          <div className="hidden md:flex items-center gap-6 text-sm text-slate-400">
            <span className="whitespace-nowrap">Daily #{dailyNumber}</span>
            <span className="whitespace-nowrap font-mono-tabular">
              {progress.duelHistory.filter((d) => d.outcome === 'won').length} Duels Won
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/labs/luminous-gridlock"
              aria-label="Open Luminous GridLock Lab"
              className="min-h-[44px] px-3 py-2 rounded-xl bg-gradient-to-b from-cyan-500/20 to-indigo-500/20 hover:from-cyan-500/30 hover:to-indigo-500/30 border border-cyan-400/40 text-xs sm:text-sm font-semibold text-cyan-200 inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap no-underline"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span className="hidden sm:inline">Luminous Lab</span>
            </a>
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

      <main className="max-w-6xl mx-auto px-3.5 sm:px-8 py-4 sm:py-8 space-y-5 sm:space-y-8 pb-16">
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

        {/* Incoming Shared Arcade UGC Creation */}
        {incomingArcadeUgc && (
          <section className="rounded-3xl bg-[#0F182E] border border-cyan-400/40 p-5 sm:p-6 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400">
                  <Sliders className="w-4 h-4" />
                  <span>Shared {getGameLabel(incomingArcadeUgc.game)} · {getUgcStudioMeta(incomingArcadeUgc.game).studioTitle}</span>
                </div>
                <h2 className="font-display text-2xl font-extrabold text-white">
                  {incomingArcadeUgc.title}
                </h2>
                <p className="text-sm text-slate-300 font-mono-tabular">
                  By {incomingArcadeUgc.author}
                  <span className="mx-2" aria-hidden="true">·</span>
                  {incomingArcadeUgc.verified ? 'Verified Clear' : 'Community Draft'}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onPlayArcadeUgc(incomingArcadeUgc)}
                  className="flex-1 sm:flex-none min-h-[48px] px-5 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Play Creation</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemixArcadeUgc(incomingArcadeUgc)}
                  className="min-h-[48px] px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Pencil className="w-4 h-4 text-cyan-300" />
                  <span>Remix</span>
                </button>
                <button
                  type="button"
                  onClick={onDismissArcadeUgc}
                  aria-label="Dismiss shared creation"
                  className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Incoming Shared AI GameSpec Creation */}
        {incomingGameSpec && onPlayGameSpec && onRemixGameSpec && onDismissGameSpec && (
          <section className="rounded-3xl bg-[#0F182E] border border-cyan-400/40 p-5 sm:p-6 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400">
                  <Sparkles className="w-4 h-4" />
                  <span>Shared AI Game · {MECHANIC_META[incomingGameSpec.mechanic].label}</span>
                </div>
                <h2 className="font-display text-2xl font-extrabold text-white">
                  {incomingGameSpec.title}
                </h2>
                <p className="text-sm text-slate-300">
                  By {incomingGameSpec.author}
                  <span className="mx-2" aria-hidden="true">·</span>
                  {incomingGameSpec.tagline}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onPlayGameSpec(incomingGameSpec)}
                  className="flex-1 sm:flex-none min-h-[48px] px-5 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Play Game</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemixGameSpec(incomingGameSpec)}
                  className="min-h-[48px] px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Pencil className="w-4 h-4 text-cyan-300" />
                  <span>Remix</span>
                </button>
                <button
                  type="button"
                  onClick={onDismissGameSpec}
                  aria-label="Dismiss shared AI game"
                  className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Featured New Arcade Release: Hellfire Rider */}
        {(() => {
          let bestScore = 0;
          let starsTotal = 0;
          try {
            const raw = window.localStorage.getItem('gpad_hellfire_rider_stats_v2');
            if (raw) {
              const parsed = JSON.parse(raw) as { bestScore?: number; worldStars?: Record<string, number> };
              bestScore = Number(parsed.bestScore) || 0;
              starsTotal = Object.values(parsed.worldStars ?? {}).reduce((s, v) => s + (Number(v) || 0), 0);
            }
          } catch {
            // Ignore blocked storage
          }
          return (
            <section className="rounded-3xl bg-gradient-to-br from-[#1A0D1E] via-[#12102B] to-[#0B122B] border border-orange-400/35 p-5 sm:p-6 shadow-[0_18px_48px_rgba(249,115,22,0.16)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden shrink-0 bg-[#050816] border border-orange-400/45 shadow-[0_10px_28px_rgba(249,115,22,0.42)]">
                    <img
                      src="/assets/aistudio/hellfire-bike-optimized_39633e2e.webp"
                      alt="Hellfire Rider chopper artwork"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-amber-300 font-mono-tabular">
                      5 Worlds · 4 Chopper Skins · Daily #{dailyNumber}
                      {starsTotal > 0 ? ` · ${starsTotal}/15 ★` : ''}
                      {bestScore > 0 ? ` · Best ${bestScore.toLocaleString()} pts` : ''}
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-0.5">
                      Hellfire Rider
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl leading-relaxed">
                      Blaze across Midnight Highway, Obsidian Skyscraper, Brimstone Bridge, Cursed Catacombs, and Hell&apos;s Citadel—deflect Demon Warden fireballs and share 1v1 challenge links.
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  <a
                    href="/arcade/hellfire-rider"
                    className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-b from-[#FEF08A] via-[#F97316] to-[#EA580C] hover:brightness-105 active:scale-[0.98] text-[#1A0802] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-[0_10px_26px_rgba(249,115,22,0.38)] transition-all cursor-pointer whitespace-nowrap no-underline"
                  >
                    <Flame className="w-4 h-4 fill-current" />
                    <span>Ride Now</span>
                  </a>
                </div>
              </div>
            </section>
          );
        })()}

        {/* Intro Hero + AI Game Builder Launcher */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white text-balance">
              12 Instant Arcade Games
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-400">
              Daily seeds · 1v1 Bot Duels · AI Game Builder
            </p>
            <div className="mt-1.5 flex md:hidden items-center gap-3 text-xs text-slate-400 font-mono-tabular">
              <span>Daily #{dailyNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{progress.duelHistory.filter((d) => d.outcome === 'won').length} Wins</span>
            </div>
          </div>

          {onOpenAiBuilder && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenAiBuilder}
                className="flex-1 md:flex-none min-h-[46px] px-4 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  AI Game Builder{myAiGamesCount > 0 ? ` (${myAiGamesCount})` : ''}
                </span>
              </button>

              {onOpenAdminAi && (
                <button
                  type="button"
                  onClick={onOpenAdminAi}
                  aria-label="Admin AI Provider Settings"
                  title="Admin AI Provider Settings"
                  className="min-h-[46px] min-w-[46px] px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Settings className="w-4 h-4 text-amber-400" />
                  <span className="hidden sm:inline">Admin AI</span>
                </button>
              )}
            </div>
          )}
        </section>

        {/* Eleven-Game Picker Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 items-stretch">
          {/* Card 1: Slice & Balance */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-5 sm:p-7">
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

              <p className="mt-2.5 text-xs sm:text-sm text-slate-400 leading-snug">
                Swipe once to slice the exact target weight on the scale.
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
                  <span>vs Bot · 1v1</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenArcadeStudio('slice')}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-400/30 text-cyan-300 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="w-4 h-4" />
                <span>
                  Shape Studio{(ugcCountsByGame.slice ?? 0) > 0 ? ` (${ugcCountsByGame.slice})` : ''}
                </span>
              </button>
            </div>
          </article>

          {/* Card 2: Snack Drop (Physics Merge & Overflow) */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-5 sm:p-7">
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

              <p className="mt-2.5 text-xs sm:text-sm text-slate-400 leading-snug">
                Drop matching treats to fuse giant Crown Melons below the rim.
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
                  <span>vs Bot · 1v1</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenArcadeStudio('merge')}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-400/30 text-amber-300 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sliders className="w-4 h-4" />
                <span>
                  Challenge Designer{(ugcCountsByGame.merge ?? 0) > 0 ? ` (${ugcCountsByGame.merge})` : ''}
                </span>
              </button>
            </div>
          </article>

          {/* Card 3: Orbit Snap */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-5 sm:p-7">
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

              <p className="mt-2.5 text-xs sm:text-sm text-slate-400 leading-snug">
                Tap to slingshot between planets for core streaks and grazes.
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
                  <span>vs Bot · 1v1</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenArcadeStudio('orbit')}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-400/30 text-amber-300 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="w-4 h-4" />
                <span>
                  Constellation Editor{(ugcCountsByGame.orbit ?? 0) > 0 ? ` (${ugcCountsByGame.orbit})` : ''}
                </span>
              </button>
            </div>
          </article>

          {/* Card 4: Tiny Horde */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-5 sm:p-7">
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

              <p className="mt-2.5 text-xs sm:text-sm text-slate-400 leading-snug">
                Drag to steer while auto-firing, draft upgrades, outlast every sector.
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
                  <span>vs Bot · 1v1</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenArcadeStudio('horde')}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-sky-400/30 text-sky-300 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="w-4 h-4" />
                <span>
                  Sector Architect{(ugcCountsByGame.horde ?? 0) > 0 ? ` (${ugcCountsByGame.horde})` : ''}
                </span>
              </button>
            </div>
          </article>

          {/* Card 5: Ricochet Shot */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-5 sm:p-7">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-emerald-400">05 · Bank-Shot Tactical Shooter</p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                    Ricochet Shot
                  </h2>
                </div>

                {/* Custom Bank-Shot Laser Ricochet Emblem */}
                <svg
                  viewBox="0 0 64 64"
                  className="w-14 h-14 shrink-0"
                  aria-hidden="true"
                >
                  <rect x="8" y="8" width="48" height="48" rx="10" fill="none" stroke="rgba(148,163,184,0.28)" strokeWidth="2" />
                  <rect x="20" y="28" width="24" height="5" rx="2" fill="#64748B" />
                  <polyline points="20,49 12,30 46,16" fill="none" stroke="#38BDF8" strokeWidth="2.5" strokeDasharray="4 3" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="46" cy="16" r="5.5" fill="#FB7185" stroke="#FFE4E6" strokeWidth="1.5" />
                  <circle cx="20" cy="49" r="4.5" fill="#10B981" />
                </svg>
              </div>

              <p className="mt-2.5 text-xs sm:text-sm text-slate-400 leading-snug">
                Bank laser bolts off bunkers and chain barrels to clear bots.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 font-mono-tabular">
                <span>Daily #{dailyNumber}: {ricochetDailyBest > 0 ? ricochetDailyBest.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Best Score: {progress.ricochetBestScore > 0 ? progress.ricochetBestScore.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Top Stages: {progress.ricochetBestStages > 0 ? progress.ricochetBestStages : '—'}</span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-white/10 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onLaunchGame('ricochet', 'daily')}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                <span>Play Daily #{dailyNumber}</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onLaunchGame('ricochet', 'endless')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <InfinityIcon className="w-4 h-4 text-emerald-400" />
                  <span>Endless</span>
                </button>

                <button
                  type="button"
                  onClick={() => onLaunchGame('ricochet', 'duel')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Swords className="w-4 h-4 text-emerald-400" />
                  <span>vs Bot · 1v1</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenArcadeStudio('ricochet')}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-emerald-400/30 text-emerald-300 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="w-4 h-4" />
                <span>
                  Puzzle Maker{(ugcCountsByGame.ricochet ?? 0) > 0 ? ` (${ugcCountsByGame.ricochet})` : ''}
                </span>
              </button>
            </div>
          </article>

          {/* Card 6: Stack & Crush */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-5 sm:p-7">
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

              <p className="mt-2.5 text-xs sm:text-sm text-slate-400 leading-snug">
                Tap to slam moving slabs and chain golden Crush streaks.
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
                  <span>vs Bot · 1v1</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenArcadeStudio('stack')}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-rose-400/30 text-rose-300 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sliders className="w-4 h-4" />
                <span>
                  Challenge Designer{(ugcCountsByGame.stack ?? 0) > 0 ? ` (${ugcCountsByGame.stack})` : ''}
                </span>
              </button>
            </div>
          </article>

          {/* Card 7: Flip & Stick */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-5 sm:p-7">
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

              <p className="mt-2.5 text-xs sm:text-sm text-slate-400 leading-snug">
                Tap to flip gravity between rails and dodge corridor hazards.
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
                  <span>vs Bot · 1v1</span>
                </button>
              </div>
            </div>
          </article>

          {/* Card 8: Pocket Golf */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-5 sm:p-7">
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

              <p className="mt-2.5 text-xs sm:text-sm text-slate-400 leading-snug">
                Pull back to bank trickshots off bumpers and portals for Aces.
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
                  <span>vs Bot · 1v1</span>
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

          {/* Card 9: Carrom Strike */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-5 sm:p-7">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-amber-400">09 · Disc Flick Board Clash</p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                    Carrom Strike
                  </h2>
                </div>

                {/* Custom Carrom Board & Queen Emblem */}
                <svg
                  viewBox="0 0 64 64"
                  className="w-14 h-14 shrink-0"
                  aria-hidden="true"
                >
                  <rect x="8" y="8" width="48" height="48" rx="8" fill="#CEB07E" stroke="#6B3B25" strokeWidth="4" />
                  <circle cx="15" cy="15" r="3.5" fill="#090D16" />
                  <circle cx="49" cy="15" r="3.5" fill="#090D16" />
                  <circle cx="15" cy="49" r="3.5" fill="#090D16" />
                  <circle cx="49" cy="49" r="3.5" fill="#090D16" />
                  <circle cx="32" cy="30" r="4.5" fill="#E11D48" />
                  <circle cx="24" cy="30" r="4" fill="#FFFBEB" />
                  <circle cx="40" cy="30" r="4" fill="#1E293B" />
                  <circle cx="32" cy="46" r="5" fill="#FFFDF7" stroke="#F59E0B" strokeWidth="2" />
                </svg>
              </div>

              <p className="mt-2.5 text-xs sm:text-sm text-slate-400 leading-snug">
                Slide the striker, flick pockets, and cover the Red Queen.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 font-mono-tabular">
                <span>Daily #{dailyNumber}: {carromDailyBest > 0 ? carromDailyBest.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Best Score: {progress.carromBestScore > 0 ? progress.carromBestScore.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Racks: {progress.carromBestRacks > 0 ? progress.carromBestRacks : '—'}</span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-white/10 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onLaunchGame('carrom', 'daily')}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                <span>Play Daily #{dailyNumber}</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onLaunchGame('carrom', 'endless')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <InfinityIcon className="w-4 h-4 text-amber-400" />
                  <span>Endless</span>
                </button>

                <button
                  type="button"
                  onClick={() => onLaunchGame('carrom', 'duel')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Swords className="w-4 h-4 text-emerald-400" />
                  <span>vs Bot · 1v1</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenArcadeStudio('carrom')}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-400/30 text-amber-300 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="w-4 h-4" />
                <span>
                  Trickshot Maker{(ugcCountsByGame.carrom ?? 0) > 0 ? ` (${ugcCountsByGame.carrom})` : ''}
                </span>
              </button>
            </div>
          </article>

          {/* Card 10: Turbo Ludo */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-white/10 p-5 sm:p-7">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-sky-400">10 · Fast Dice &amp; Capture Race</p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                    Turbo Ludo
                  </h2>
                </div>

                {/* Custom Ludo Crown & Dice Emblem */}
                <svg
                  viewBox="0 0 64 64"
                  className="w-14 h-14 shrink-0"
                  aria-hidden="true"
                >
                  <rect x="8" y="8" width="48" height="48" rx="10" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
                  <rect x="14" y="34" width="16" height="16" rx="4" fill="rgba(56,189,248,0.28)" stroke="#38BDF8" strokeWidth="1.5" />
                  <rect x="34" y="14" width="16" height="16" rx="4" fill="rgba(245,158,11,0.28)" stroke="#F59E0B" strokeWidth="1.5" />
                  <circle cx="32" cy="32" r="7" fill="#1E293B" stroke="#FACC15" strokeWidth="2" />
                  <circle cx="22" cy="42" r="4" fill="#38BDF8" />
                  <circle cx="42" cy="22" r="4" fill="#F59E0B" />
                </svg>
              </div>

              <p className="mt-2.5 text-xs sm:text-sm text-slate-400 leading-snug">
                Roll dice, capture rivals for bonus turns, race to the crown.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 font-mono-tabular">
                <span>Daily #{dailyNumber}: {ludoDailyBest > 0 ? ludoDailyBest.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Best Score: {progress.ludoBestScore > 0 ? progress.ludoBestScore.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Wins: {progress.ludoMatchesWon > 0 ? progress.ludoMatchesWon : '—'}</span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-white/10 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onLaunchGame('ludo', 'daily')}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-sky-400 hover:bg-sky-300 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                <span>Play Daily #{dailyNumber}</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onLaunchGame('ludo', 'endless')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <InfinityIcon className="w-4 h-4 text-sky-400" />
                  <span>Endless</span>
                </button>

                <button
                  type="button"
                  onClick={() => onLaunchGame('ludo', 'duel')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Swords className="w-4 h-4 text-emerald-400" />
                  <span>vs Bot · 1v1</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenArcadeStudio('ludo')}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-sky-400/30 text-sky-300 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sliders className="w-4 h-4" />
                <span>
                  House Rules Lab{(ugcCountsByGame.ludo ?? 0) > 0 ? ` (${ugcCountsByGame.ludo})` : ''}
                </span>
              </button>
            </div>
          </article>

          {/* Card 11: Classic Ludo */}
          <article className="flex flex-col justify-between rounded-3xl bg-[#0D1426] border border-emerald-400/20 p-5 sm:p-7">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-emerald-400">11 · Traditional 15×15 Ludo</p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                    Classic Ludo
                  </h2>
                </div>

                {/* Custom Traditional 4-Corner 15x15 Ludo Board Emblem */}
                <svg
                  viewBox="0 0 64 64"
                  className="w-14 h-14 shrink-0"
                  aria-hidden="true"
                >
                  <rect x="6" y="6" width="52" height="52" rx="8" fill="#FAF5EA" stroke="#D4A553" strokeWidth="1.8" />
                  <rect x="9" y="9" width="18" height="18" rx="3" fill="#168A53" />
                  <rect x="37" y="9" width="18" height="18" rx="3" fill="#EAB308" />
                  <rect x="9" y="37" width="18" height="18" rx="3" fill="#D9383A" />
                  <rect x="37" y="37" width="18" height="18" rx="3" fill="#2563EB" />
                  <polygon points="32,32 25,25 39,25" fill="#168A53" />
                  <polygon points="32,32 39,25 39,39" fill="#EAB308" />
                  <polygon points="32,32 25,39 39,39" fill="#D9383A" />
                  <polygon points="32,32 25,25 25,39" fill="#2563EB" />
                  <circle cx="32" cy="32" r="4.2" fill="#1E140E" stroke="#FACC15" strokeWidth="1.5" />
                </svg>
              </div>

              <p className="mt-2.5 text-xs sm:text-sm text-slate-400 leading-snug">
                Full 15×15 board with 4 tokens, safe stars, and 2P–4P / 2v2 modes.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 font-mono-tabular">
                <span>Daily #{dailyNumber}: {classicLudoDailyBest > 0 ? classicLudoDailyBest.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Best Score: {progress.classicLudoBestScore > 0 ? progress.classicLudoBestScore.toLocaleString() : '—'}</span>
                <span aria-hidden="true">·</span>
                <span>Wins: {progress.classicLudoMatchesWon > 0 ? progress.classicLudoMatchesWon : '—'}</span>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-white/10 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onLaunchGame('classic_ludo', 'daily')}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                <span>Play Daily 4P #{dailyNumber}</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onOpenClassicLudoSetup}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Users className="w-4 h-4 text-emerald-400" />
                  <span>2P–4P / 2v2</span>
                </button>

                <button
                  type="button"
                  onClick={() => onLaunchGame('classic_ludo', 'duel')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Swords className="w-4 h-4 text-amber-400" />
                  <span>vs Bot · 1v1</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenArcadeStudio('classic_ludo')}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-emerald-400/30 text-emerald-300 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sliders className="w-4 h-4" />
                <span>
                  House Rules Lab{(ugcCountsByGame.classic_ludo ?? 0) > 0 ? ` (${ugcCountsByGame.classic_ludo})` : ''}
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
