import React from 'react';
import {
  ArrowLeft,
  Monitor,
  Settings,
  Smartphone,
  Star,
  type LucideIcon,
} from 'lucide-react';

export type HudOrientation = 'landscape' | 'portrait';
export type LandscapeDockPosition = 'bottom' | 'right';

export interface HudToolItem {
  id: string;
  label: string;
  icon: LucideIcon;
  count?: number;
  disabled?: boolean;
  accent?: 'amber' | 'cyan' | 'neutral';
  onClick: () => void;
}

export interface StandardGameHudProps {
  orientation: HudOrientation;
  onToggleOrientation: () => void;
  score: number;
  secondaryMetric?: {
    label: string;
    value: string;
  } | null;
  onBack: () => void;
  showSettings?: boolean;
  onOpenSettings?: () => void;
  tools?: HudToolItem[];
  landscapeDockPosition?: LandscapeDockPosition;
  children: React.ReactNode;
}

/**
 * Standardized platform Game HUD for Web & Google Play Store.
 * Minimal, consistent layout across both Landscape (16:9) and Portrait (9:16):
 * - Top-Left: Back to launch screen
 * - Top-Center: Score (+ optional secondary counter)
 * - Top-Right: Layout Switch + optional Settings gear
 * - Bottom (or Right Rail in Landscape): Tools / Items dock
 */
export const StandardGameHud: React.FC<StandardGameHudProps> = ({
  orientation,
  onToggleOrientation,
  score,
  secondaryMetric = null,
  onBack,
  showSettings = true,
  onOpenSettings,
  tools = [],
  landscapeDockPosition = 'bottom',
  children,
}) => {
  const isPortrait = orientation === 'portrait';
  const useRightRail = !isPortrait && landscapeDockPosition === 'right';

  return (
    <div className="relative w-full h-full overflow-hidden rounded-2xl border border-stone-700/80 bg-[#0b1316] shadow-2xl select-none">
      {/* Unobstructed Central Gameplay Layer (80%+ open) */}
      <div className="absolute inset-0">{children}</div>

      {/* ── STANDARDIZED TOP HUD BAR ────────────────────────────────────────── */}
      <div
        className={`absolute top-0 inset-x-0 z-20 pointer-events-none flex items-center justify-between gap-2 ${
          isPortrait ? 'p-3' : 'px-4 py-3'
        }`}
      >
        {/* Top-Left: Back to Launch Screen */}
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to game launch screen"
          title="Back to Launch Screen"
          className="pointer-events-auto h-10 w-10 sm:h-11 sm:w-11 rounded-xl border border-white/15 bg-slate-900/80 backdrop-blur-md hover:bg-slate-800/90 active:scale-95 text-stone-100 flex items-center justify-center shadow-lg transition-all"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        {/* Top-Center: Score (+ optional compact secondary counter) */}
        <div className="pointer-events-auto rounded-xl border border-amber-300/30 bg-slate-900/82 backdrop-blur-md px-4 py-1.5 shadow-lg flex items-center gap-3.5">
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-400 fill-amber-400 shrink-0" />
            <div className="leading-tight">
              <div className="text-[9px] font-semibold uppercase tracking-widest text-stone-400">
                Score
              </div>
              <div className="font-mono-tabular text-base sm:text-lg font-bold text-white leading-none mt-0.5">
                {score.toLocaleString('en-US')}
              </div>
            </div>
          </div>

          {secondaryMetric && (
            <>
              <span className="h-6 w-px bg-white/15 shrink-0" aria-hidden="true" />
              <div className="leading-tight text-right">
                <div className="text-[9px] font-semibold uppercase tracking-widest text-stone-400">
                  {secondaryMetric.label}
                </div>
                <div className="font-mono-tabular text-sm sm:text-base font-bold text-amber-200 leading-none mt-0.5">
                  {secondaryMetric.value}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Top-Right: Layout Switch + Optional Settings */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleOrientation}
            aria-label={`Switch to ${isPortrait ? 'landscape' : 'portrait'} layout`}
            title={`Switch to ${isPortrait ? 'Landscape' : 'Portrait'}`}
            className="h-10 px-2.5 sm:h-11 sm:px-3 rounded-xl border border-white/15 bg-slate-900/80 backdrop-blur-md hover:bg-slate-800/90 active:scale-95 text-stone-100 flex items-center gap-1.5 shadow-lg transition-all"
          >
            {isPortrait ? (
              <Monitor className="w-4 h-4 text-amber-300 shrink-0" />
            ) : (
              <Smartphone className="w-4 h-4 text-amber-300 shrink-0" />
            )}
            <span className="hidden sm:inline text-[11px] font-semibold text-stone-200 whitespace-nowrap">
              {isPortrait ? 'Landscape' : 'Portrait'}
            </span>
          </button>

          {showSettings && onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Game settings"
              title="Game Settings"
              className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl border border-white/15 bg-slate-900/80 backdrop-blur-md hover:bg-slate-800/90 active:scale-95 text-stone-100 flex items-center justify-center shadow-lg transition-all"
            >
              <Settings className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* ── STANDARDIZED TOOLS / ITEMS DOCK ─────────────────────────────────── */}
      {tools.length > 0 && (
        <div
          className={`absolute z-20 pointer-events-none flex justify-center ${
            useRightRail
              ? 'right-4 top-1/2 -translate-y-1/2'
              : isPortrait
              ? 'bottom-3 inset-x-3'
              : 'bottom-3.5 inset-x-0'
          }`}
        >
          <div
            className={`pointer-events-auto rounded-2xl border border-white/15 bg-slate-900/82 backdrop-blur-md p-2 shadow-2xl flex ${
              useRightRail ? 'flex-col gap-2' : 'flex-row items-center gap-2 sm:gap-2.5'
            }`}
          >
            {tools.map((tool) => {
              const Icon = tool.icon;
              const depleted =
                tool.disabled || (typeof tool.count === 'number' && tool.count <= 0);
              const accentClass =
                tool.accent === 'amber'
                  ? 'border-amber-400/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                  : tool.accent === 'cyan'
                  ? 'border-cyan-400/45 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                  : 'border-white/15 bg-slate-800/80 text-stone-100 hover:bg-slate-700/85';

              return (
                <button
                  key={tool.id}
                  type="button"
                  disabled={depleted}
                  onClick={tool.onClick}
                  className={`relative rounded-xl border transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed flex flex-col items-center justify-center ${
                    isPortrait ? 'w-16 h-16 gap-1' : 'w-14 h-14 gap-0.5'
                  } ${accentClass}`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="text-[10px] font-semibold tracking-wide uppercase leading-none">
                    {tool.label}
                  </span>
                  {typeof tool.count === 'number' && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-amber-400 text-slate-950 font-mono-tabular text-[11px] font-bold flex items-center justify-center shadow">
                      {tool.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
