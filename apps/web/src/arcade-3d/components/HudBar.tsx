import { useEffect, useState } from 'react';
import {
  Clock,
  Gamepad2,
  Heart,
  LogOut,
  Music,
  Palette,
  RefreshCw,
  Settings,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { InfoGlyph } from '../../components/hud/StandardGameHud';
import { CARTRIDGE_META } from '../game/waterGenerator';
import { ShellTheme, WaterHudSnapshot } from '../game/waterTypes';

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

/**
 * Standardized Game HUD v2 for Aqua Arcade.
 * Collapses cartridge, theme, audio, restart, and status controls behind the tiny `i` button.
 */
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
  const [menuOpen, setMenuOpen] = useState(false);
  const cartMeta = CARTRIDGE_META[hud.cartridge];
  const timerColor =
    hud.timeRemainingSec <= 8
      ? 'text-rose-400'
      : hud.timeRemainingSec <= 15
        ? 'text-amber-300'
        : 'text-cyan-200';

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <header className="pointer-events-none absolute top-0 left-0 right-0 z-20 px-2.5 pt-2.5 sm:px-4">
      <div className="flex items-center justify-between gap-2">
        {/* Top-Left: Tiny circular `i` toggle (Bhaabi pattern) */}
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Hide game controls' : 'Show game controls'}
          title={menuOpen ? 'Hide controls' : 'Aqua Arcade controls'}
          className={`pointer-events-auto flex p-0 aspect-square h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border backdrop-blur-md shadow-lg transition active:scale-95 shrink-0 cursor-pointer ${
            menuOpen
              ? 'border-[#7CEEFF] bg-[#08BCEB] text-[#070B1E] shadow-[0_0_18px_rgba(8,188,235,0.45)]'
              : 'border-[#28376B] bg-[#101733]/85 text-[#F8FAFF] hover:bg-[#18224A]/95'
          }`}
        >
          {menuOpen ? <X className="h-4 w-4" /> : <InfoGlyph className="h-4 w-4" />}
        </button>

        {/* Top-Center: Compact Score + Time capsule */}
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-[#2BE4FF]/30 bg-[#101733]/88 px-3.5 py-1 shadow-lg backdrop-blur-md">
          <div className="flex items-center gap-1.5 leading-none">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400 shrink-0" />
            <span className="font-mono-num text-sm font-extrabold text-white">
              {hud.score.toLocaleString()}
            </span>
          </div>

          <span className="h-3.5 w-px bg-white/15 shrink-0" aria-hidden="true" />

          <div className="flex items-center gap-1 leading-none" title="Remaining tank time">
            <Clock className={`h-3 w-3 ${timerColor}`} />
            <span className={`font-mono-num text-xs font-extrabold ${timerColor}`}>
              {formatTime(hud.timeRemainingSec)}
            </span>
          </div>

          <span className="hidden sm:block h-3.5 w-px bg-white/15 shrink-0" aria-hidden="true" />
          <div className="hidden sm:flex items-center gap-1 leading-none text-rose-300">
            <Heart className="h-3 w-3 fill-current" />
            <span className="font-mono-num text-xs font-bold">
              {hud.lives}/{hud.maxLives}
            </span>
          </div>
        </div>

        {/* Top-Right: Tiny circular Settings gear */}
        <button
          type="button"
          onClick={() => {
            setMenuOpen(false);
            onOpenSettings();
          }}
          aria-label="Open Settings"
          title="Settings"
          className="pointer-events-auto flex p-0 aspect-square h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-[#28376B] bg-[#101733]/85 text-[#F8FAFF] shadow-lg backdrop-blur-md transition hover:bg-[#18224A]/95 active:scale-95 shrink-0 cursor-pointer"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>

      {/* Collapsible `i` Control Bar */}
      {menuOpen && (
        <div
          role="toolbar"
          aria-label="Aqua Arcade controls"
          className="pointer-events-auto mt-1.5 inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[#2BE4FF]/28 bg-[#101733]/95 px-2 py-1.5 shadow-2xl backdrop-blur-md max-w-full"
        >
          {onBackToHub && (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onBackToHub();
              }}
              className="flex h-7 items-center gap-1 rounded-lg border border-[#28376B] bg-[#18224A]/90 px-2.5 text-[11px] font-semibold text-[#F8FAFF] hover:border-[#FF4D5A]/60 hover:bg-[#FF4D5A]/20 hover:text-rose-100 whitespace-nowrap cursor-pointer"
            >
              <LogOut className="h-3 w-3" />
              <span>Exit</span>
            </button>
          )}

          <button
            type="button"
            onClick={onCycleCartridge}
            className="flex h-7 items-center gap-1 rounded-lg border border-[#08BCEB]/55 bg-[#08BCEB]/18 px-2.5 text-[11px] font-semibold text-[#7CEEFF] hover:bg-[#08BCEB]/28 whitespace-nowrap cursor-pointer"
          >
            <Gamepad2 className="h-3 w-3" />
            <span>{cartMeta.shortLabel}</span>
          </button>

          <button
            type="button"
            onClick={onCycleTheme}
            className="flex h-7 items-center gap-1 rounded-lg border border-[#28376B] bg-[#18224A]/90 px-2.5 text-[11px] font-semibold text-[#F8FAFF] hover:bg-[#1F2D60] whitespace-nowrap cursor-pointer"
          >
            <Palette className="h-3 w-3 text-[#2BE4FF]" />
            <span>{THEME_LABELS[hud.theme]}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={hud.musicOn ? 'Mute Music' : 'Enable Music'}
            className="flex h-7 items-center gap-1 rounded-lg border border-[#28376B] bg-[#18224A]/90 px-2 text-[11px] font-semibold text-[#F8FAFF] hover:bg-[#1F2D60] whitespace-nowrap cursor-pointer"
          >
            <Music className={`h-3 w-3 ${hud.musicOn ? 'text-[#2BE4FF]' : 'text-[#9FB0D9]/60'}`} />
            <span>{hud.musicOn ? 'Music On' : 'Music Off'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleSfx}
            aria-label={hud.sfxOn ? 'Mute Sound Effects' : 'Enable Sound Effects'}
            className="flex h-7 items-center gap-1 rounded-lg border border-[#28376B] bg-[#18224A]/90 px-2 text-[11px] font-semibold text-[#F8FAFF] hover:bg-[#1F2D60] whitespace-nowrap cursor-pointer"
          >
            {hud.sfxOn ? (
              <Volume2 className="h-3 w-3 text-[#2BE4FF]" />
            ) : (
              <VolumeX className="h-3 w-3 text-[#9FB0D9]/60" />
            )}
            <span>SFX</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onRestart();
            }}
            className="flex h-7 items-center gap-1 rounded-lg border border-[#28376B] bg-[#18224A]/90 px-2.5 text-[11px] font-semibold text-[#F8FAFF] hover:bg-[#1F2D60] whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="h-3 w-3 text-[#2BE4FF]" />
            <span>Reset</span>
          </button>

          <span className="h-4 w-px bg-[#9FB0D9]/25 shrink-0" aria-hidden="true" />
          <span className="px-1 text-[11px] font-mono-num text-[#9FB0D9] whitespace-nowrap">
            Lv {hud.level} · {hud.goalLabel} {hud.goalProgress}/{hud.goalTarget}
            {hud.gateStatus !== 'NONE'
              ? ` · ${hud.gateStatus === 'OPEN' ? 'Vault Open' : 'Vault Locked'}`
              : ''}
          </span>
        </div>
      )}
    </header>
  );
}
