import {
  ArrowLeft,
  Clock,
  Gamepad2,
  Heart,
  Music,
  Palette,
  RefreshCw,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CARTRIDGE_META } from '../game/waterGenerator';
import { ShellTheme, WaterHudSnapshot } from '../game/waterTypes';
import { BrandEmblem } from './BrandEmblem';

interface HudBarProps {
  hud: WaterHudSnapshot;
  onBackToHub?: () => void;
  onCycleCartridge: () => void;
  onCycleTheme: () => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
}

const THEME_LABELS: Record<ShellTheme, string> = {
  CRYSTAL_ARCADE: 'Crystal',
  RETRO_TOYBOX: 'Toybox',
  ABYSS_GLOW: 'Abyss',
};

function formatTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export function HudBar({
  hud,
  onBackToHub,
  onCycleCartridge,
  onCycleTheme,
  onToggleMusic,
  onToggleSfx,
  onRestart,
  onOpenSettings,
}: HudBarProps) {
  const cartMeta = CARTRIDGE_META[hud.cartridge];
  const timerColor =
    hud.timeRemainingSec <= 8
      ? 'text-rose-400'
      : hud.timeRemainingSec <= 15
        ? 'text-amber-300'
        : 'text-cyan-200';

  const livesColor =
    hud.lives <= 1 ? 'text-rose-400' : hud.lives === 2 ? 'text-amber-300' : 'text-rose-300';

  return (
    <header className="pointer-events-none absolute top-0 left-0 right-0 z-20 flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 sm:px-4">
      {/* Left: Back to Index, Brand Lockup & Cartridge / Shell Controls */}
      <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
        {onBackToHub && (
          <button
            type="button"
            onClick={onBackToHub}
            title="Back to All Games Index"
            className="flex h-8 items-center gap-1 rounded-xl border border-white/15 bg-slate-900/90 px-2 text-xs font-bold text-slate-100 transition hover:border-cyan-400/70 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-400 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Games</span>
          </button>
        )}
        <div className="glass-surface flex items-center gap-2 rounded-xl px-2.5 py-1.5">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg border border-white/15 bg-gradient-to-br from-cyan-400/25 to-blue-600/25">
            <BrandEmblem size={13} />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-[9px] font-extrabold tracking-[0.12em] text-white/85 whitespace-nowrap">
              GAMEPAD<span className="text-cyan-400">.win</span>
            </span>
            <span className="font-display mt-0.5 bg-gradient-to-r from-cyan-300 via-sky-200 to-amber-300 bg-clip-text text-[12px] font-black tracking-tight text-transparent whitespace-nowrap">
              AQUA ARCADE
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onCycleCartridge}
          title="Swap Cartridge (Remix, Pinball, Rings, Hoops, Vertical Climb, Horizontal Reef Run, Daily)"
          className="flex h-8 items-center gap-1.5 rounded-xl border border-cyan-400/25 bg-slate-900/90 px-2.5 text-xs font-bold text-slate-100 transition hover:border-cyan-400/75 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-400 whitespace-nowrap shrink-0"
        >
          <Gamepad2 className="h-3.5 w-3.5 text-cyan-400" />
          <span>{cartMeta.shortLabel}</span>
        </button>

        <button
          type="button"
          onClick={onCycleTheme}
          title="Switch Handheld Shell Theme"
          className="hidden h-8 items-center gap-1.5 rounded-xl border border-white/12 bg-slate-900/90 px-2.5 text-xs font-bold text-slate-100 transition hover:border-cyan-400/70 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-400 md:inline-flex whitespace-nowrap shrink-0"
        >
          <Palette className="h-3.5 w-3.5 text-amber-400" />
          <span>{THEME_LABELS[hud.theme]}</span>
        </button>
      </div>

      {/* Center: Level, Goal, Countdown Timer, Lives & Score */}
      <div className="glass-surface pointer-events-auto flex items-center gap-2.5 rounded-xl px-3 py-1.5 sm:gap-3.5">
        <div className="hidden flex-col items-center leading-none lg:flex">
          <span className="text-[9px] font-semibold tracking-wider text-slate-400">
            Level {hud.level}
          </span>
          <span className="mt-0.5 max-w-[116px] truncate text-xs font-extrabold text-cyan-300">
            {hud.boardKindLabel}
          </span>
        </div>

        <div className="hidden h-5 w-px bg-white/12 lg:block" />

        <div className="flex flex-col items-center leading-none">
          <span className="text-[9px] font-semibold tracking-wider text-slate-400">
            {hud.goalLabel}
          </span>
          <span className="font-mono-num mt-0.5 text-xs font-extrabold text-emerald-300 sm:text-sm">
            {hud.goalProgress}/{hud.goalTarget}
          </span>
        </div>

        <div className="h-5 w-px bg-white/12" />

        <div className="flex flex-col items-center leading-none" title="Remaining tank time">
          <span className="flex items-center gap-1 text-[9px] font-semibold tracking-wider text-slate-400">
            <Clock className="h-2.5 w-2.5" />
            <span>Time</span>
          </span>
          <span className={`font-mono-num mt-0.5 text-xs font-extrabold sm:text-sm ${timerColor}`}>
            {formatTime(hud.timeRemainingSec)}
          </span>
        </div>

        <div className="h-5 w-px bg-white/12" />

        <div className="flex flex-col items-center leading-none" title="Pearl lives remaining">
          <span className="text-[9px] font-semibold tracking-wider text-slate-400">Lives</span>
          <span
            className={`font-mono-num mt-0.5 flex items-center gap-1 text-xs font-extrabold sm:text-sm ${livesColor}`}
          >
            <Heart className="h-3 w-3 fill-current" />
            <span>
              {hud.lives}/{hud.maxLives}
            </span>
          </span>
        </div>

        <div className="hidden h-5 w-px bg-white/12 sm:block" />

        <div className="hidden flex-col items-center leading-none sm:flex">
          <span className="text-[9px] font-semibold tracking-wider text-slate-400">Score</span>
          <span className="font-mono-num mt-0.5 text-xs font-extrabold text-white sm:text-sm">
            {hud.score.toLocaleString()}
          </span>
        </div>

        {hud.gateStatus !== 'NONE' && (
          <>
            <div className="hidden h-5 w-px bg-white/12 xl:block" />
            <span
              className={`font-mono-num hidden text-[11px] font-extrabold xl:inline whitespace-nowrap ${
                hud.gateStatus === 'OPEN' ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {hud.gateStatus === 'OPEN' ? 'Vault Open' : 'Vault Locked'}
            </span>
          </>
        )}
      </div>

      {/* Right: Audio, Restart, Settings */}
      <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onToggleMusic}
          title="Toggle Ambient Soundtrack"
          aria-label={hud.musicOn ? 'Mute Music' : 'Enable Music'}
          className="flex h-8 items-center gap-1.5 rounded-xl border border-white/12 bg-slate-900/90 px-2 text-xs font-bold text-slate-100 transition hover:border-cyan-400/70 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-400 whitespace-nowrap shrink-0"
        >
          <Music className={`h-3.5 w-3.5 ${hud.musicOn ? 'text-cyan-400' : 'text-slate-500'}`} />
          <span className="hidden xl:inline">{hud.trackName}</span>
        </button>

        <button
          type="button"
          onClick={onToggleSfx}
          title="Toggle Underwater Sound Effects"
          aria-label={hud.sfxOn ? 'Mute Sound Effects' : 'Enable Sound Effects'}
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/12 bg-slate-900/90 text-slate-100 transition hover:border-cyan-400/70 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-400 shrink-0"
        >
          {hud.sfxOn ? (
            <Volume2 className="h-3.5 w-3.5 text-cyan-400" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 text-slate-500" />
          )}
        </button>

        <button
          type="button"
          onClick={onRestart}
          title="Reset Tank (R)"
          className="flex h-8 items-center gap-1.5 rounded-xl border border-white/12 bg-slate-900/90 px-2 text-xs font-bold text-slate-100 transition hover:border-cyan-400/70 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-400 whitespace-nowrap shrink-0"
        >
          <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
          <span className="hidden sm:inline">Reset</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          title="Open Settings"
          className="flex h-8 items-center gap-1.5 rounded-xl border border-white/12 bg-slate-900/90 px-2 text-xs font-bold text-slate-100 transition hover:border-cyan-400/70 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-400 whitespace-nowrap shrink-0"
        >
          <Settings className="h-3.5 w-3.5 text-slate-300" />
          <span className="hidden md:inline">Settings</span>
        </button>
      </div>
    </header>
  );
}
