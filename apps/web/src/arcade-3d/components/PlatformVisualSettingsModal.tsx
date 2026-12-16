import React, { useEffect } from 'react';
import { SlidersHorizontal, Sparkles, X } from 'lucide-react';
import {
  PLATFORM_STUDIO_PRESETS,
  type PlatformVisualSettings,
  resetPlatformVisualSettings,
  updatePlatformVisualSettings,
} from '../../services/platform-visual-settings';

export interface PlatformVisualSettingsModalProps {
  open: boolean;
  settings: PlatformVisualSettings;
  onClose: () => void;
}

/**
 * Compact, translucent floating panel for global Neon & 3D Studio Lighting settings.
 * Updates `platform-visual-settings` live so changes immediately preview on the active canvas.
 */
export function PlatformVisualSettingsModal({
  open,
  settings,
  onClose,
}: PlatformVisualSettingsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const { visualStyle, studio } = settings;

  return (
    <div
      id="platform-visual-settings-modal"
      role="dialog"
      aria-label="Global Neon & 3D Studio Settings"
      onClick={(e) => e.stopPropagation()}
      className="fixed top-[94px] right-2.5 z-50 w-[min(320px,calc(100vw-20px))] max-h-[calc(100dvh-110px)] overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-cyan-400/35 bg-[#0A1022]/94 p-4 text-slate-100 shadow-2xl backdrop-blur-xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 text-cyan-400" />
          <span className="text-xs font-black tracking-wide text-white">
            Neon &amp; 3D Studio
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => resetPlatformVisualSettings()}
            className="text-[11px] font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Studio Settings"
            className="flex h-6 w-6 items-center justify-center rounded-md border border-white/15 bg-slate-900/80 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <p className="mt-2 text-[10px] leading-snug text-slate-400">
        Applies platform-wide across all 3D games and visual stages.
      </p>

      {/* Visual Style */}
      <div className="mt-3 space-y-1.5">
        <div className="text-[11px] font-semibold text-slate-300">Visual Style</div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => updatePlatformVisualSettings({ visualStyle: 'gamepad_neon' })}
            className={`rounded-lg border py-1.5 text-[11px] font-bold transition cursor-pointer ${
              visualStyle === 'gamepad_neon'
                ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200'
                : 'border-white/10 bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            GAMEPAD Neon
          </button>
          <button
            type="button"
            onClick={() => updatePlatformVisualSettings({ visualStyle: 'classic_club' })}
            className={`rounded-lg border py-1.5 text-[11px] font-bold transition cursor-pointer ${
              visualStyle === 'classic_club'
                ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                : 'border-white/10 bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            Classic Club
          </button>
        </div>
      </div>

      {/* Presets */}
      <div className="mt-3 space-y-1.5 border-t border-white/10 pt-3">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
          <SlidersHorizontal className="h-3 w-3 text-cyan-400" />
          <span>3D Studio Presets</span>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {PLATFORM_STUDIO_PRESETS.map((preset) => {
            const isActive =
              Math.abs(studio.neonGlow - preset.studio.neonGlow) < 0.02 &&
              Math.abs(studio.glowBlur - preset.studio.glowBlur) < 0.02 &&
              Math.abs(studio.lighting - preset.studio.lighting) < 0.02 &&
              Math.abs(studio.neonRim - preset.studio.neonRim) < 0.02;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => updatePlatformVisualSettings({ studio: { ...preset.studio } })}
                className={`rounded-lg border px-1.5 py-1.5 text-[10px] font-bold transition cursor-pointer ${
                  isActive
                    ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200'
                    : 'border-white/10 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sliders */}
      <div className="mt-3 space-y-2.5 border-t border-white/10 pt-3">
        <label className="block space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-300">Neon Glow</span>
            <span className="font-mono-num font-bold text-cyan-300">
              {Math.round(studio.neonGlow * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={studio.neonGlow}
            onChange={(e) =>
              updatePlatformVisualSettings({ studio: { neonGlow: Number(e.target.value) } })
            }
            className="h-1.5 w-full cursor-pointer accent-cyan-400"
          />
        </label>

        <label className="block space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-300">Glow Blur</span>
            <span className="font-mono-num font-bold text-cyan-300">
              {Math.round(studio.glowBlur * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={studio.glowBlur}
            onChange={(e) =>
              updatePlatformVisualSettings({ studio: { glowBlur: Number(e.target.value) } })
            }
            className="h-1.5 w-full cursor-pointer accent-cyan-400"
          />
        </label>

        <label className="block space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-300">Studio Lighting</span>
            <span className="font-mono-num font-bold text-amber-300">
              {Math.round(studio.lighting * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.7}
            max={1.4}
            step={0.02}
            value={studio.lighting}
            onChange={(e) =>
              updatePlatformVisualSettings({ studio: { lighting: Number(e.target.value) } })
            }
            className="h-1.5 w-full cursor-pointer accent-amber-400"
          />
        </label>

        <label className="block space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-300">Neon Rim Light</span>
            <span className="font-mono-num font-bold text-fuchsia-300">
              {Math.round(studio.neonRim * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={studio.neonRim}
            onChange={(e) =>
              updatePlatformVisualSettings({ studio: { neonRim: Number(e.target.value) } })
            }
            className="h-1.5 w-full cursor-pointer accent-fuchsia-400"
          />
        </label>
      </div>
    </div>
  );
}
