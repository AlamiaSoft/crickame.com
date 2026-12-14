import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  RotateCcw,
  Share2,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { TRACK_PLAYLIST } from '../game/waterAudio';
import { CARTRIDGE_META } from '../game/waterGenerator';
import { ShellTheme, WaterCartridge, WaterHudSnapshot } from '../game/waterTypes';
import { BrandEmblem } from './BrandEmblem';

interface OverlaysProps {
  hud: WaterHudSnapshot;
  settingsOpen: boolean;
  onStart: () => void;
  onRestart: () => void;
  onNextLevel: () => void;
  onCloseSettings: () => void;
  onSetCartridge: (cart: WaterCartridge) => void;
  onSetTheme: (theme: ShellTheme) => void;
  onSelectLevel: (level: number) => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onSetTrack: (trackId: string) => void;
}

const FEATURED_MODES: WaterCartridge[] = ['REMIX', 'DAILY'];
const DEDICATED_CARTRIDGES: WaterCartridge[] = ['PINBALL', 'RINGS', 'HOOPS', 'CLIMB', 'REEF_RUN'];

const THEME_LIST: { id: ShellTheme; label: string }[] = [
  { id: 'CRYSTAL_ARCADE', label: 'Crystal Arcade' },
  { id: 'RETRO_TOYBOX', label: 'Retro Toybox' },
  { id: 'ABYSS_GLOW', label: 'Abyss Glow' },
];

const QUICK_LEVELS = [1, 2, 3, 4, 5, 6];

export function Overlays({
  hud,
  settingsOpen,
  onStart,
  onRestart,
  onNextLevel,
  onCloseSettings,
  onSetCartridge,
  onSetTheme,
  onSelectLevel,
  onToggleMusic,
  onToggleSfx,
  onSetTrack,
}: OverlaysProps) {
  const [copied, setCopied] = useState(false);

  const handleShare = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      {/* START OVERLAY */}
      {hud.phase === 'START' && !settingsOpen && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#070910]/64 p-4 backdrop-blur-sm">
          <div
            onClick={onStart}
            className="glass-surface relative w-full max-w-md max-h-full cursor-pointer overflow-y-auto overscroll-contain touch-pan-y rounded-3xl border border-cyan-400/35 p-5 text-center sm:p-6"
          >
            <div className="pointer-events-none absolute -top-20 left-1/2 h-36 w-64 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(34,211,238,0.26),rgba(59,130,246,0.16),transparent_70%)]" />

            <div className="mb-2 flex items-center justify-center gap-2 text-xs font-extrabold tracking-[0.12em] text-slate-200">
              <BrandEmblem size={13} />
              <span>
                GAMEPAD<span className="text-cyan-400">.win</span> · HANDHELD WATER ARCADE
              </span>
            </div>

            <h1 className="font-display mb-1.5 text-4xl font-black tracking-tight text-white [text-wrap:balance]">
              AQUA{' '}
              <span className="bg-gradient-to-r from-cyan-300 via-sky-300 to-emerald-300 bg-clip-text text-transparent">
                ARCADE
              </span>
            </h1>

            <p className="mb-4 text-sm leading-relaxed text-slate-300">
              Blast twin water jets through <strong className="text-cyan-300">Pinball</strong>,{' '}
              <strong className="text-amber-300">Rings</strong>,{' '}
              <strong className="text-emerald-300">Vertical Climb</strong> &amp;{' '}
              <strong className="text-sky-300">Horizontal Reef Run</strong> — alive with{' '}
              <strong className="text-fuchsia-300">jellyfish, pufferfish &amp; crabs</strong>.
            </p>

            {/* Cartridge Picker: Featured Campaign/Daily + 5 Dedicated Cartridges */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="mb-4 space-y-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-1.5"
            >
              <div className="grid grid-cols-2 gap-1.5">
                {FEATURED_MODES.map((cart) => {
                  const meta = CARTRIDGE_META[cart];
                  const active = hud.cartridge === cart;
                  return (
                    <button
                      key={cart}
                      type="button"
                      onClick={() => onSetCartridge(cart)}
                      className={`rounded-xl px-2.5 py-2 text-center transition ${
                        active
                          ? 'bg-cyan-400/20 text-cyan-200 ring-1 ring-cyan-400/65'
                          : 'text-slate-300 hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="text-xs font-extrabold whitespace-nowrap">{meta.label}</div>
                      <div className="mt-0.5 truncate text-[10px] text-slate-400">
                        {cart === 'REMIX' ? 'All 5 Modes Mixed' : 'Global Daily Seed'}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-5 gap-1">
                {DEDICATED_CARTRIDGES.map((cart) => {
                  const meta = CARTRIDGE_META[cart];
                  const active = hud.cartridge === cart;
                  return (
                    <button
                      key={cart}
                      type="button"
                      onClick={() => onSetCartridge(cart)}
                      className={`rounded-xl px-1 py-2 text-center transition ${
                        active
                          ? 'bg-cyan-400/20 text-cyan-200 ring-1 ring-cyan-400/65'
                          : 'text-slate-300 hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="text-[10px] font-extrabold sm:text-[11px] whitespace-nowrap">
                        {meta.shortLabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mb-5 grid grid-cols-3 gap-2 text-left">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-2.5">
                <div className="font-mono-num mb-1 text-[11px] font-bold text-cyan-400">
                  01. Tap &amp; Drag Jets
                </div>
                <p className="text-[11px] leading-snug text-slate-400">
                  Tap or drag anywhere in the tank—or tilt the rubber domes—to aim water jets in
                  any direction (A/D on keyboard).
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-2.5">
                <div className="font-mono-num mb-1 text-[11px] font-bold text-amber-400">
                  02. Wave Slosh
                </div>
                <p className="text-[11px] leading-snug text-slate-400">
                  Tap the center wave dimple, flick quickly across the glass, or press Space to
                  slosh pieces.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-2.5">
                <div className="font-mono-num mb-1 text-[11px] font-bold text-emerald-400">
                  03. Dodge &amp; Clear
                </div>
                <p className="text-[11px] leading-snug text-slate-400">
                  Bounce off jellyfish, unlock gates, dodge sea urchins &amp; beat the countdown!
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStart();
              }}
              className="cta-gradient w-full rounded-2xl px-6 py-3.5 text-sm font-black tracking-wider text-[#070910] uppercase transition active:scale-[0.98]"
            >
              Start {CARTRIDGE_META[hud.cartridge].label}
            </button>

            <div className="font-mono-num mt-3 flex items-center justify-center gap-2 text-[11px] text-slate-400">
              <span>Day {hud.dailyStreak} Streak</span>
              {hud.bestScore > 0 && (
                <>
                  <span>·</span>
                  <span className="text-cyan-300">Best {hud.bestScore.toLocaleString()}</span>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* LEVEL CLEAR CELEBRATION MODAL */}
      {hud.phase === 'LEVEL_CLEAR' && !settingsOpen && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#070910]/62 p-4 backdrop-blur-md">
          <div className="glass-surface relative w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-3xl border border-emerald-400/50 p-5 text-center shadow-[0_0_70px_rgba(16,185,129,0.28)] sm:p-7">
            <div className="pointer-events-none absolute -top-24 left-1/2 h-44 w-72 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(52,211,153,0.34),rgba(34,211,238,0.22),transparent_70%)]" />

            <div className="mb-2 flex items-center justify-center gap-1.5 text-xs font-extrabold tracking-[0.14em] text-emerald-300 uppercase">
              <Trophy className="h-3.5 w-3.5 text-amber-300" />
              <span>
                Level {hud.level} Cleared · {hud.boardKindLabel}
              </span>
            </div>

            {/* 1-3 Earned Gold Stars */}
            <div className="my-3 flex items-center justify-center gap-3">
              {[1, 2, 3].map((idx) => {
                const earned = idx <= hud.levelStars;
                return (
                  <div
                    key={idx}
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl border transition ${
                      earned
                        ? 'scale-105 border-amber-300/70 bg-amber-400/20 shadow-[0_0_24px_rgba(245,158,11,0.45)]'
                        : 'border-white/10 bg-white/[0.03]'
                    }`}
                  >
                    <Star
                      className={`h-7 w-7 ${
                        earned ? 'fill-amber-400 text-amber-200' : 'text-slate-600'
                      }`}
                    />
                  </div>
                );
              })}
            </div>

            <h2 className="font-display mb-1.5 text-3xl font-black tracking-tight text-white [text-wrap:balance]">
              {hud.boardTitle}
            </h2>

            <p className="mb-5 text-sm text-slate-300">
              {hud.levelStars === 3
                ? 'Crystal-clear mastery! Ready for the next underwater stage?'
                : `Cleared in ${Math.round(hud.levelTimeSec)}s! Beat ${hud.parTimeSec}s & save pearl lives for 3 stars.`}
            </p>

            <div className="mb-5 grid grid-cols-4 gap-2">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-2 py-3">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">Score</div>
                <div className="font-mono-num mt-1 text-base font-black text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-2 py-3">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">Time</div>
                <div className="font-mono-num mt-1 text-base font-black text-cyan-300">
                  {Math.round(hud.levelTimeSec)}s
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-2 py-3">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                  Pearls
                </div>
                <div className="font-mono-num mt-1 text-base font-black text-amber-300">
                  {hud.bonusesCollected}/{hud.bonusesTotal}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-2 py-3">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">Best</div>
                <div className="font-mono-num mt-1 text-base font-black text-emerald-300">
                  {hud.bestScore.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onNextLevel}
                className="cta-gradient flex items-center justify-center gap-1.5 rounded-2xl px-4 py-3.5 text-xs font-black tracking-wider text-[#070910] uppercase transition active:scale-[0.98] whitespace-nowrap"
              >
                <span>Level {hud.level + 1}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleShare(hud.shareText)}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-cyan-400/35 bg-slate-900/90 px-4 py-3.5 text-xs font-extrabold tracking-wider text-cyan-200 uppercase transition hover:border-cyan-300 hover:text-white whitespace-nowrap"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" />
                )}
                <span>{copied ? 'Copied!' : 'Share Run'}</span>
              </button>
            </div>

            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex items-center gap-1 font-semibold text-slate-300 transition hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Replay Level {hud.level}</span>
              </button>
              <span className="font-mono-num">Space / Enter → Next Tank</span>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER / TANK FAILED MODAL */}
      {hud.phase === 'GAME_OVER' && !settingsOpen && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#070910]/68 p-4 backdrop-blur-md">
          <div className="glass-surface relative w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-3xl border border-rose-400/50 p-5 text-center shadow-[0_0_70px_rgba(244,63,94,0.25)] sm:p-7">
            <div className="pointer-events-none absolute -top-24 left-1/2 h-44 w-72 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(244,63,94,0.3),rgba(245,158,11,0.16),transparent_70%)]" />

            <div className="mb-2 flex items-center justify-center gap-1.5 text-xs font-extrabold tracking-[0.14em] text-rose-300 uppercase">
              {hud.failReason === 'TIME_UP' ? (
                <Clock className="h-3.5 w-3.5 text-amber-300" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
              )}
              <span>
                {hud.failReason === 'TIME_UP' ? 'Tank Timer Expired' : 'All Pearls Lost'} · Level{' '}
                {hud.level}
              </span>
            </div>

            <h2 className="font-display mb-1.5 text-3xl font-black tracking-tight text-white [text-wrap:balance]">
              {hud.failReason === 'TIME_UP' ? "Time's Up!" : 'Tank Failed!'}
            </h2>

            <p className="mb-5 text-sm text-slate-300">
              {hud.failReason === 'TIME_UP'
                ? 'Use quick taps for micro-aiming, ride jellyfish lifts, and swipe to slosh stuck pieces.'
                : 'Watch out for spiky sea urchins, red drain vents, and patrolling hermit crabs!'}
            </p>

            <div className="mb-5 grid grid-cols-4 gap-2">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-2 py-3">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">Goal</div>
                <div className="font-mono-num mt-1 text-base font-black text-emerald-300">
                  {hud.goalProgress}/{hud.goalTarget}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-2 py-3">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">Score</div>
                <div className="font-mono-num mt-1 text-base font-black text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-2 py-3">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">Lives</div>
                <div className="font-mono-num mt-1 text-base font-black text-rose-300">
                  {hud.lives}/{hud.maxLives}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-2 py-3">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">Best</div>
                <div className="font-mono-num mt-1 text-base font-black text-cyan-300">
                  {hud.bestScore.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onRestart}
                className="cta-gradient flex items-center justify-center gap-1.5 rounded-2xl px-4 py-3.5 text-xs font-black tracking-wider text-[#070910] uppercase transition active:scale-[0.98] whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Retry Level {hud.level}</span>
              </button>
              <button
                type="button"
                onClick={() => handleShare(hud.shareText)}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-cyan-400/35 bg-slate-900/90 px-4 py-3.5 text-xs font-extrabold tracking-wider text-cyan-200 uppercase transition hover:border-cyan-300 hover:text-white whitespace-nowrap"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" />
                )}
                <span>{copied ? 'Copied!' : 'Share Run'}</span>
              </button>
            </div>

            <div className="font-mono-num mt-3 text-center text-[11px] text-slate-400">
              Space / Enter → Retry Tank
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {settingsOpen && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#070910]/76 p-4 backdrop-blur-md">
          <div className="glass-surface w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-3xl border border-cyan-400/35 p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-extrabold text-white">
                  Cartridge, Shell &amp; Audio
                </h2>
                <p className="text-xs text-slate-400">
                  GAMEPAD.win · Daily Seed {hud.dailyDate}
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseSettings}
                aria-label="Close Settings"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-slate-900 text-slate-200 transition hover:border-cyan-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Cartridge Selector */}
            <div className="mb-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
              <div className="mb-2 text-xs font-bold text-white">Game Cartridge / Mode</div>
              <div className="mb-1.5 grid grid-cols-2 gap-1.5">
                {FEATURED_MODES.map((cart) => (
                  <button
                    key={cart}
                    type="button"
                    onClick={() => onSetCartridge(cart)}
                    className={`rounded-lg border py-1.5 text-[11px] font-bold transition whitespace-nowrap ${
                      hud.cartridge === cart
                        ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200'
                        : 'border-white/10 bg-slate-900/80 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {CARTRIDGE_META[cart].label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-5 gap-1">
                {DEDICATED_CARTRIDGES.map((cart) => (
                  <button
                    key={cart}
                    type="button"
                    onClick={() => onSetCartridge(cart)}
                    className={`rounded-lg border py-1.5 text-[10px] font-bold transition sm:text-[11px] whitespace-nowrap ${
                      hud.cartridge === cart
                        ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200'
                        : 'border-white/10 bg-slate-900/80 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {CARTRIDGE_META[cart].shortLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Jump to Level */}
            {hud.cartridge !== 'DAILY' && (
              <div className="mb-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
                <div className="mb-2 text-xs font-bold text-white">Jump to Level</div>
                <div className="grid grid-cols-6 gap-1.5">
                  {QUICK_LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => onSelectLevel(lvl)}
                      className={`font-mono-num rounded-lg border py-1.5 text-xs font-bold transition ${
                        hud.level === lvl
                          ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                          : 'border-white/10 bg-slate-900/80 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      L{lvl}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Handheld Shell Theme */}
            <div className="mb-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
              <div className="mb-2 text-xs font-bold text-white">Handheld Shell Theme</div>
              <div className="grid grid-cols-3 gap-1.5">
                {THEME_LIST.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSetTheme(t.id)}
                    className={`rounded-lg border py-1.5 text-[11px] font-bold transition whitespace-nowrap ${
                      hud.theme === t.id
                        ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200'
                        : 'border-white/10 bg-slate-900/80 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Soundtrack & Hydro SFX */}
            <div className="mb-4 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">Lounge Audio &amp; Hydro SFX</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={onToggleMusic}
                    className={`font-mono-num rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                      hud.musicOn
                        ? 'border-cyan-400/60 bg-cyan-400/15 text-cyan-300'
                        : 'border-white/10 bg-slate-900 text-slate-400'
                    }`}
                  >
                    Music: {hud.musicOn ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleSfx}
                    className={`font-mono-num rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                      hud.sfxOn
                        ? 'border-cyan-400/60 bg-cyan-400/15 text-cyan-300'
                        : 'border-white/10 bg-slate-900 text-slate-400'
                    }`}
                  >
                    SFX: {hud.sfxOn ? 'On' : 'Off'}
                  </button>
                </div>
              </div>

              <select
                value={hud.trackId}
                onChange={(e) => onSetTrack(e.target.value)}
                className="font-mono-num w-full rounded-lg border border-cyan-400/30 bg-slate-950 px-3 py-2 text-xs font-bold text-white outline-none focus:border-cyan-400"
              >
                {TRACK_PLAYLIST.map((track) => (
                  <option key={track.id} value={track.id}>
                    {track.name} ({track.bpm} BPM)
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={onCloseSettings}
              className="cta-gradient w-full rounded-2xl py-3 text-xs font-black tracking-wider text-[#070910] uppercase transition active:scale-[0.98]"
            >
              Resume Playing
            </button>
          </div>
        </div>
      )}
    </>
  );
}
