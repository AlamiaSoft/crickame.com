import React, { useEffect, useState } from 'react';
import {
  Info,
  LogOut,
  Maximize,
  Minimize,
  Monitor,
  RotateCcw,
  Settings,
  Smartphone,
  Star,
  X,
  type LucideIcon,
} from 'lucide-react';
import type {
  GameOrientationPolicy,
  HudOrientation,
  LandscapeDockPosition,
} from '@crickiq/game-engine';

export type { GameOrientationPolicy, HudOrientation, LandscapeDockPosition };

export interface HudToolItem {
  id: string;
  label: string;
  icon: LucideIcon;
  count?: number;
  disabled?: boolean;
  accent?: 'amber' | 'cyan' | 'neutral';
  onClick: () => void;
}

export interface HudMenuAction {
  id: string;
  label: string;
  icon?: LucideIcon;
  active?: boolean;
  onClick: () => void;
}

export interface HudThemeTokens {
  bgHex?: string;
  surfaceHex?: string;
  primaryHex?: string;
  secondaryHex?: string;
  isLight?: boolean;
}

export interface StandardGameHudProps {
  orientation: HudOrientation;
  onToggleOrientation?: () => void;
  allowOrientationSwitch?: boolean;
  score: number;
  secondaryMetric?: {
    label: string;
    value: string;
  } | null;
  onBack: () => void;
  backLabel?: string;
  onRestart?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  statusSummary?: string | null;
  menuActions?: HudMenuAction[];
  showSettings?: boolean;
  settingsOpen?: boolean;
  onOpenSettings?: () => void;
  onCloseSettings?: () => void;
  settingsTitle?: string;
  settingsContent?: React.ReactNode;
  tools?: HudToolItem[];
  landscapeDockPosition?: LandscapeDockPosition;
  themeTokens?: HudThemeTokens;
  children: React.ReactNode;
}

/**
 * Standardized platform Game HUD v2 for Web & Google Play Store.
 * Maximizes unobstructed playfield (88–92%+) with a Bhaabi-inspired collapsed `i` control bar:
 * - Top-Left: Tiny circular `i` toggle (expands Exit, Layout Switch, Restart, Fullscreen, Mode/Status)
 * - Top-Center: Compact Score capsule (+ at most 1 optional secondary metric)
 * - Top-Right: Optional tiny circular Settings gear (opens unified Settings dialog)
 * - Bottom (or Right Rail in Landscape): Optional Tools / Items dock
 */
export const StandardGameHud: React.FC<StandardGameHudProps> = ({
  orientation,
  onToggleOrientation,
  allowOrientationSwitch = true,
  score,
  secondaryMetric = null,
  onBack,
  backLabel = 'Exit',
  onRestart,
  isFullscreen = false,
  onToggleFullscreen,
  statusSummary = null,
  menuActions = [],
  showSettings = true,
  settingsOpen = false,
  onOpenSettings,
  onCloseSettings,
  settingsTitle = 'Game Settings',
  settingsContent,
  tools = [],
  landscapeDockPosition = 'bottom',
  themeTokens,
  children,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const isPortrait = orientation === 'portrait';
  const useRightRail = !isPortrait && landscapeDockPosition === 'right';
  const isLight = Boolean(themeTokens?.isLight);
  const accentHex = themeTokens?.primaryHex;
  const secondaryHex = themeTokens?.secondaryHex;

  useEffect(() => {
    if (settingsOpen && menuOpen) {
      setMenuOpen(false);
    }
  }, [settingsOpen, menuOpen]);

  useEffect(() => {
    if (!menuOpen && !settingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (settingsOpen && onCloseSettings) {
          onCloseSettings();
        } else if (menuOpen) {
          setMenuOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen, settingsOpen, onCloseSettings]);

  const glassStyle: React.CSSProperties | undefined = themeTokens?.surfaceHex
    ? {
        backgroundColor: isLight ? `${themeTokens.surfaceHex}e6` : `${themeTokens.surfaceHex}cc`,
        borderColor: isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(255, 255, 255, 0.16)',
      }
    : undefined;

  const scoreCapsuleStyle: React.CSSProperties | undefined = themeTokens?.surfaceHex
    ? {
        backgroundColor: isLight ? `${themeTokens.surfaceHex}ec` : `${themeTokens.surfaceHex}d4`,
        borderColor: accentHex ? `${accentHex}55` : 'rgba(251, 191, 36, 0.28)',
      }
    : undefined;

  const iconTextClass = isLight ? 'text-slate-900' : 'text-stone-100';
  const mutedLabelClass = isLight ? 'text-slate-500' : 'text-stone-400';

  return (
    <div
      className={`relative w-full h-full overflow-hidden rounded-2xl border shadow-2xl select-none ${
        isLight ? 'border-slate-300/80 bg-slate-100' : 'border-stone-700/80 bg-[#0b1316]'
      }`}
      style={themeTokens?.bgHex ? { backgroundColor: themeTokens.bgHex } : undefined}
    >
      {/* Unobstructed Central Gameplay Layer (88–92%+ open) */}
      <div
        className="absolute inset-0"
        onPointerDown={() => {
          if (menuOpen) setMenuOpen(false);
        }}
      >
        {children}
      </div>

      {/* ── STANDARDIZED TOP MICRO-HUD BAR ──────────────────────────────────── */}
      <div
        className={`absolute top-0 inset-x-0 z-20 pointer-events-none flex items-center justify-between gap-2 ${
          isPortrait ? 'px-3 pt-2.5' : 'px-4 pt-2.5'
        }`}
      >
        {/* Top-Left: Tiny circular `i` toggle (Bhaabi pattern) */}
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Hide game controls' : 'Show game controls'}
          title={menuOpen ? 'Hide controls' : 'Game info & controls'}
          style={menuOpen ? (accentHex ? { backgroundColor: accentHex, borderColor: accentHex } : undefined) : glassStyle}
          className={`pointer-events-auto flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border backdrop-blur-md shadow-lg transition-all active:scale-95 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            menuOpen
              ? 'bg-amber-400 border-amber-200 text-slate-950'
              : isLight
              ? 'bg-white/85 hover:bg-white border-slate-300/80 text-slate-900'
              : 'bg-slate-900/75 hover:bg-slate-800/90 border-white/15 text-stone-100'
          }`}
        >
          {menuOpen ? <X className="w-4 h-4" /> : <Info className="w-4 h-4" />}
        </button>

        {/* Top-Center: Compact Score Capsule (+ optional single secondary metric) */}
        <div
          style={scoreCapsuleStyle}
          className={`pointer-events-auto rounded-full border backdrop-blur-md px-3.5 py-1 shadow-lg flex items-center gap-2.5 ${
            isLight
              ? 'border-amber-500/35 bg-white/88'
              : 'border-amber-300/25 bg-slate-900/78'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <Star
              className="w-3.5 h-3.5 shrink-0 fill-current text-amber-400"
              style={accentHex ? { color: accentHex } : undefined}
            />
            <div className="flex items-baseline gap-1.5 leading-none">
              <span className={`text-[9px] font-semibold uppercase tracking-widest ${mutedLabelClass}`}>
                Score
              </span>
              <span className={`font-mono-tabular text-sm sm:text-base font-bold ${iconTextClass}`}>
                {score.toLocaleString('en-US')}
              </span>
            </div>
          </div>

          {secondaryMetric && (
            <>
              <span
                className={`h-3.5 w-px shrink-0 ${isLight ? 'bg-slate-300' : 'bg-white/15'}`}
                aria-hidden="true"
              />
              <div className="flex items-baseline gap-1 leading-none">
                <span className={`text-[9px] font-semibold uppercase tracking-widest ${mutedLabelClass}`}>
                  {secondaryMetric.label}
                </span>
                <span
                  className={`font-mono-tabular text-xs sm:text-sm font-bold ${
                    isLight ? 'text-amber-700' : 'text-amber-200'
                  }`}
                  style={secondaryHex ? { color: secondaryHex } : undefined}
                >
                  {secondaryMetric.value}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Top-Right: Optional tiny circular Settings gear (spacer keeps Score centered when hidden) */}
        <div className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 flex items-center justify-end">
          {showSettings && onOpenSettings && (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenSettings();
              }}
              aria-label="Game settings"
              title="Game Settings"
              style={glassStyle}
              className={`pointer-events-auto flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border backdrop-blur-md active:scale-95 shadow-lg transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                isLight
                  ? 'bg-white/85 hover:bg-white border-slate-300/80 text-slate-900'
                  : 'bg-slate-900/75 hover:bg-slate-800/90 border-white/15 text-stone-100'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* ── COLLAPSIBLE `i` CONTROL BAR (Wraps cleanly in Portrait — zero scrollbar) ── */}
      {menuOpen && (
        <div
          role="toolbar"
          aria-label="Game controls menu"
          className={`absolute top-12 z-30 max-w-[calc(100%-24px)] ${
            isPortrait ? 'left-3 right-3' : 'left-4'
          }`}
        >
          <div
            style={glassStyle}
            className={`flex items-center gap-1.5 rounded-xl border px-2 py-1.5 shadow-2xl backdrop-blur-md ${
              isPortrait ? 'flex-wrap' : 'flex-nowrap overflow-x-auto [scrollbar-width:none]'
            } ${
              isLight
                ? 'border-slate-300/90 bg-white/94'
                : 'border-amber-200/20 bg-[#0e1311]/94'
            }`}
          >
            {/* Back / Exit to Launch Screen */}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onBack();
              }}
              aria-label="Exit to launch screen"
              title="Exit to Launch Screen"
              className={`flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold active:scale-95 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isLight
                  ? 'border-slate-300 bg-slate-100 hover:bg-rose-50 hover:border-rose-300 text-slate-800 hover:text-rose-700'
                  : 'border-stone-700/70 bg-slate-900/90 hover:bg-red-950/80 hover:border-red-400/50 text-stone-200 hover:text-red-100'
              }`}
            >
              <LogOut className="w-3 h-3" />
              <span>{backLabel}</span>
            </button>

            {/* Landscape / Portrait Layout Switch */}
            {allowOrientationSwitch && onToggleOrientation && (
              <button
                type="button"
                onClick={onToggleOrientation}
                aria-label={`Switch to ${isPortrait ? 'landscape' : 'portrait'} layout`}
                title={`Switch to ${isPortrait ? 'Landscape' : 'Portrait'}`}
                className="flex items-center gap-1 h-7 px-2.5 rounded-lg border border-amber-400/35 bg-amber-500/15 hover:bg-amber-500/25 text-[11px] font-semibold text-amber-300 active:scale-95 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={
                  accentHex
                    ? {
                        borderColor: `${accentHex}66`,
                        backgroundColor: `${accentHex}22`,
                        color: isLight ? '#0f172a' : accentHex,
                      }
                    : undefined
                }
              >
                {isPortrait ? <Monitor className="w-3 h-3" /> : <Smartphone className="w-3 h-3" />}
                <span>{isPortrait ? 'Landscape' : 'Portrait'}</span>
              </button>
            )}

            {/* Optional Restart */}
            {onRestart && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onRestart();
                }}
                aria-label="Restart game"
                title="Restart"
                className={`flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold active:scale-95 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isLight
                    ? 'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-800'
                    : 'border-stone-700/70 bg-slate-900/90 hover:bg-slate-800 text-stone-200'
                }`}
              >
                <RotateCcw className="w-3 h-3 text-cyan-400" />
                <span>Restart</span>
              </button>
            )}

            {/* Optional Fullscreen Toggle */}
            {onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                className={`flex items-center justify-center w-7 h-7 rounded-lg border transition-colors active:scale-95 shrink-0 cursor-pointer ${
                  isFullscreen
                    ? 'border-amber-300/50 bg-amber-500/20 text-amber-300'
                    : isLight
                    ? 'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700'
                    : 'border-stone-700/70 bg-slate-900/90 hover:bg-slate-800 text-stone-200'
                }`}
              >
                {isFullscreen ? (
                  <Minimize className="w-3.5 h-3.5" />
                ) : (
                  <Maximize className="w-3.5 h-3.5" />
                )}
              </button>
            )}

            {/* Optional Custom Menu Chips (Mode / Level toggles) */}
            {menuActions.map((action) => {
              const ActionIcon = action.icon;
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={action.onClick}
                  className={`flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold active:scale-95 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    action.active
                      ? isLight
                        ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-800'
                        : 'border-cyan-400/45 bg-cyan-500/18 text-cyan-200'
                      : isLight
                      ? 'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700'
                      : 'border-stone-700/70 bg-slate-900/90 hover:bg-slate-800 text-stone-300'
                  }`}
                >
                  {ActionIcon && <ActionIcon className="w-3 h-3" />}
                  <span>{action.label}</span>
                </button>
              );
            })}

            {/* Optional Compact Status Readout */}
            {statusSummary && (
              <>
                <span
                  className={`h-4 w-px shrink-0 ${isLight ? 'bg-slate-300' : 'bg-white/15'}`}
                  aria-hidden="true"
                />
                <span
                  className={`px-1 text-[11px] font-mono-tabular whitespace-nowrap shrink-0 ${
                    isLight ? 'text-slate-600' : 'text-stone-300'
                  }`}
                >
                  {statusSummary}
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── STANDARDIZED OPTIONAL TOOLS / ITEMS DOCK ────────────────────────── */}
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
            style={glassStyle}
            className={`pointer-events-auto rounded-2xl border backdrop-blur-md p-1.5 shadow-2xl flex ${
              useRightRail ? 'flex-col gap-2' : 'flex-row items-center gap-2 sm:gap-2.5'
            } ${isLight ? 'border-slate-300/80 bg-white/85' : 'border-white/15 bg-slate-900/80'}`}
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
                  : isLight
                  ? 'border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200'
                  : 'border-white/15 bg-slate-800/80 text-stone-100 hover:bg-slate-700/85';

              return (
                <button
                  key={tool.id}
                  type="button"
                  disabled={depleted}
                  onClick={tool.onClick}
                  className={`relative rounded-xl border transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed flex flex-col items-center justify-center cursor-pointer ${
                    isPortrait ? 'w-14 h-14 gap-0.5' : 'w-14 h-14 gap-0.5'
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

      {/* ── OPTIONAL BUILT-IN SETTINGS DIALOG (behind tiny `⚙` button) ─────── */}
      {settingsOpen && settingsContent && (
        <div
          className="absolute inset-0 z-40 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget && onCloseSettings) {
              onCloseSettings();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={settingsTitle}
            className={`w-full max-w-xs rounded-2xl border p-4 space-y-4 shadow-2xl ${
              isLight
                ? 'border-slate-300 bg-white/95 text-slate-900'
                : 'border-white/15 bg-slate-900/95 text-white'
            }`}
          >
            <div
              className={`flex items-center justify-between border-b pb-2.5 ${
                isLight ? 'border-slate-200' : 'border-white/10'
              }`}
            >
              <div className="flex items-center gap-2 font-display text-base font-bold">
                <Settings
                  className="w-4 h-4 text-amber-400"
                  style={accentHex ? { color: accentHex } : undefined}
                />
                {settingsTitle}
              </div>
              {onCloseSettings && (
                <button
                  type="button"
                  onClick={onCloseSettings}
                  aria-label="Close settings"
                  className={`h-7 w-7 rounded-lg flex items-center justify-center cursor-pointer ${
                    isLight ? 'hover:bg-slate-200 text-slate-600' : 'hover:bg-white/10 text-stone-300'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            {settingsContent}
          </div>
        </div>
      )}
    </div>
  );
};
