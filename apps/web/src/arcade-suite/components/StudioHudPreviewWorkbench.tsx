import React, { useEffect, useState } from 'react';
import {
  Bomb,
  Flame,
  Monitor,
  Play,
  RotateCcw,
  Smartphone,
  Sparkles,
  Undo2,
  Volume2,
  VolumeX,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  StandardGameHud,
  type HudOrientation,
  type HudToolItem,
  type LandscapeDockPosition,
} from '../../components/hud/StandardGameHud';

type SecondaryMode = 'none' | 'moves' | 'timer';
type ToolPreset = 'four' | 'two' | 'none';

export interface StudioHudThemeConfig {
  name: string;
  bgHex: string;
  surfaceHex: string;
  primaryHex: string;
  secondaryHex: string;
  neonGlow?: number;
}

export interface StudioHudPreviewWorkbenchProps {
  themeConfig?: StudioHudThemeConfig;
}

export const StudioHudPreviewWorkbench: React.FC<StudioHudPreviewWorkbenchProps> = ({
  themeConfig,
}) => {
  const [orientation, setOrientation] = useState<HudOrientation>('landscape');
  const [landscapeDock, setLandscapeDock] = useState<LandscapeDockPosition>('bottom');
  const [showSettingsBtn, setShowSettingsBtn] = useState(true);
  const [secondaryMode, setSecondaryMode] = useState<SecondaryMode>('none');
  const [toolPreset, setToolPreset] = useState<ToolPreset>('four');

  const [viewMode, setViewMode] = useState<'playing' | 'launch'>('playing');
  const [score, setScore] = useState(12450);
  const [movesLeft, setMovesLeft] = useState(18);
  const [elapsedSec, setElapsedSec] = useState(84);
  const [toolCounts, setToolCounts] = useState({ hint: 3, bomb: 2, boost: 1 });
  const [lastAction, setLastAction] = useState(
    'Tap any target orb, expand `i`, or open `⚙` Settings'
  );

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [musicTrack, setMusicTrack] = useState<'off' | 'ambient' | 'synth'>('ambient');
  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const [glowPreset, setGlowPreset] = useState<'subtle' | 'arcade' | 'vivid'>('arcade');
  const [difficulty, setDifficulty] = useState<'casual' | 'normal' | 'pro'>('normal');
  const [gameMode, setGameMode] = useState<'daily' | 'endless'>('daily');
  const [simFullscreen, setSimFullscreen] = useState(false);

  const isLight = Boolean(themeConfig?.bgHex?.toLowerCase().startsWith('#f'));
  const accentHex = themeConfig?.primaryHex ?? '#2BE4FF';
  const secondaryHex = themeConfig?.secondaryHex ?? '#FACC15';

  useEffect(() => {
    if (viewMode !== 'playing' || settingsOpen || secondaryMode !== 'timer') return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [viewMode, settingsOpen, secondaryMode]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const secondaryMetric =
    secondaryMode === 'moves'
      ? { label: 'Moves', value: String(movesLeft) }
      : secondaryMode === 'timer'
      ? { label: 'Time', value: formatTimer(elapsedSec) }
      : null;

  const allTools: HudToolItem[] = [
    {
      id: 'hint',
      label: 'Hint',
      icon: Wand2,
      count: toolCounts.hint,
      accent: 'amber',
      onClick: () => {
        setToolCounts((prev) => ({ ...prev, hint: Math.max(0, prev.hint - 1) }));
        setLastAction('Used Hint tool');
      },
    },
    {
      id: 'undo',
      label: 'Undo',
      icon: Undo2,
      accent: 'neutral',
      onClick: () => {
        setScore((s) => Math.max(0, s - 150));
        setLastAction('Reverted last move (Undo)');
      },
    },
    {
      id: 'bomb',
      label: 'Blast',
      icon: Bomb,
      count: toolCounts.bomb,
      accent: 'amber',
      onClick: () => {
        setToolCounts((prev) => ({ ...prev, bomb: Math.max(0, prev.bomb - 1) }));
        setScore((s) => s + 600);
        setLastAction('Triggered Blast tool (+600)');
      },
    },
    {
      id: 'boost',
      label: 'Boost',
      icon: Zap,
      count: toolCounts.boost,
      accent: 'cyan',
      onClick: () => {
        setToolCounts((prev) => ({ ...prev, boost: Math.max(0, prev.boost - 1) }));
        setScore((s) => s + 950);
        setLastAction('Activated Boost tool (+950)');
      },
    },
  ];

  const activeTools =
    toolPreset === 'none'
      ? []
      : toolPreset === 'two'
      ? allTools.slice(0, 2)
      : allTools;

  const handleResetDemo = () => {
    setScore(12450);
    setMovesLeft(18);
    setElapsedSec(84);
    setToolCounts({ hint: 3, bomb: 2, boost: 1 });
    setViewMode('playing');
    setSettingsOpen(false);
    setSimFullscreen(false);
    setLastAction('Demo reset — tap the tiny `i` button or `⚙` icon');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-widest text-cyan-300">
            Canonical Web &amp; Play Store HUD v2
            {themeConfig ? ` · ${themeConfig.name}` : ''}
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Collapsed <strong className="text-cyan-300">i</strong> bar (Exit, Layout Switch, Restart, Fullscreen, Mode/Status), compact Score capsule, tiny <strong className="text-cyan-300">⚙</strong> Settings dialog, and optional Tools dock.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-white/15 bg-[#0D1528] p-0.5">
            <button
              type="button"
              onClick={() => setOrientation('landscape')}
              className={`h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                orientation === 'landscape'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              Landscape 16:9
            </button>
            <button
              type="button"
              onClick={() => setOrientation('portrait')}
              className={`h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                orientation === 'portrait'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              Portrait 9:16
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetDemo}
            className="h-9 px-3 rounded-xl border border-white/15 bg-[#0D1528] hover:bg-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Live HUD Configuration Toggles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-2xl border border-white/10 bg-[#0B1325] p-3.5 text-xs">
        <div className="space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Tools / Boosters Dock
          </div>
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'four', label: '4 Tools' },
                { id: 'two', label: '2 Tools' },
                { id: 'none', label: 'None' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setToolPreset(opt.id)}
                className={`flex-1 h-7 rounded-lg font-semibold border transition-colors cursor-pointer ${
                  toolPreset === opt.id
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                    : 'border-white/10 bg-[#070E1E] text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Top Counter
          </div>
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'none', label: 'Score Only' },
                { id: 'moves', label: '+ Moves' },
                { id: 'timer', label: '+ Time' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSecondaryMode(opt.id)}
                className={`flex-1 h-7 rounded-lg font-semibold border transition-colors cursor-pointer ${
                  secondaryMode === opt.id
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                    : 'border-white/10 bg-[#070E1E] text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Settings Button
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowSettingsBtn(true)}
              className={`flex-1 h-7 rounded-lg font-semibold border transition-colors cursor-pointer ${
                showSettingsBtn
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                  : 'border-white/10 bg-[#070E1E] text-slate-400 hover:text-slate-200'
              }`}
            >
              Shown
            </button>
            <button
              type="button"
              onClick={() => {
                setShowSettingsBtn(false);
                setSettingsOpen(false);
              }}
              className={`flex-1 h-7 rounded-lg font-semibold border transition-colors cursor-pointer ${
                !showSettingsBtn
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                  : 'border-white/10 bg-[#070E1E] text-slate-400 hover:text-slate-200'
              }`}
            >
              Hidden
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Landscape Dock
          </div>
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'bottom', label: 'Bottom' },
                { id: 'right', label: 'Right Rail' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={orientation !== 'landscape'}
                onClick={() => setLandscapeDock(opt.id)}
                className={`flex-1 h-7 rounded-lg font-semibold border transition-colors disabled:opacity-40 cursor-pointer ${
                  landscapeDock === opt.id
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                    : 'border-white/10 bg-[#070E1E] text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Interactive HUD v2 Preview Frame */}
      <div className="flex flex-col items-center gap-3 py-2">
        <div
          className={`w-full transition-all duration-300 ${
            orientation === 'landscape'
              ? 'max-w-[920px] aspect-video min-h-[320px]'
              : 'max-w-[380px] aspect-[9/16] min-h-[540px]'
          }`}
        >
          {viewMode === 'launch' ? (
            <div
              className={`relative w-full h-full rounded-2xl border shadow-2xl flex flex-col items-center justify-center p-6 text-center gap-5 ${
                isLight
                  ? 'border-slate-300 bg-gradient-to-b from-slate-100 to-slate-200 text-slate-900'
                  : 'border-white/15 bg-gradient-to-b from-[#0E1E38] via-[#0B1326] to-[#070C18] text-white'
              }`}
            >
              <div className="space-y-1.5">
                <div
                  className="font-mono-tabular text-[11px] uppercase tracking-widest"
                  style={{ color: accentHex }}
                >
                  Game Launch Screen
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold">Sample Game</h2>
                <p className={`text-xs sm:text-sm max-w-xs mx-auto ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  You tapped <strong style={{ color: secondaryHex }}>i → Exit</strong> inside the collapsed control bar.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setViewMode('playing');
                  setLastAction('Returned to gameplay from Launch Screen');
                }}
                style={{ backgroundColor: accentHex }}
                className="h-11 px-7 rounded-xl text-slate-950 font-bold text-sm flex items-center gap-2 shadow-lg active:scale-95 transition-transform cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Game
              </button>
            </div>
          ) : (
            <StandardGameHud
              orientation={orientation}
              onToggleOrientation={() => {
                const next = orientation === 'landscape' ? 'portrait' : 'landscape';
                setOrientation(next);
                setLastAction(`Switched HUD layout to ${next}`);
              }}
              score={score}
              secondaryMetric={secondaryMetric}
              onBack={() => {
                setSettingsOpen(false);
                setViewMode('launch');
              }}
              onRestart={handleResetDemo}
              isFullscreen={simFullscreen}
              onToggleFullscreen={() => {
                setSimFullscreen((prev) => {
                  const next = !prev;
                  setLastAction(next ? 'Fullscreen enabled (simulated)' : 'Fullscreen exited (simulated)');
                  return next;
                });
              }}
              statusSummary={`Lv 1 · ${gameMode === 'daily' ? 'Daily' : 'Endless'}`}
              menuActions={[
                {
                  id: 'mode-daily',
                  label: 'Daily',
                  active: gameMode === 'daily',
                  onClick: () => {
                    setGameMode('daily');
                    setLastAction('Switched mode to Daily');
                  },
                },
                {
                  id: 'mode-endless',
                  label: 'Endless',
                  active: gameMode === 'endless',
                  onClick: () => {
                    setGameMode('endless');
                    setLastAction('Switched mode to Endless');
                  },
                },
              ]}
              showSettings={showSettingsBtn}
              settingsOpen={settingsOpen}
              onOpenSettings={() => setSettingsOpen(true)}
              onCloseSettings={() => setSettingsOpen(false)}
              settingsContent={
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className={isLight ? 'text-[#575E73]' : 'text-[#9FB0D9]'}>Sound Effects</span>
                    <button
                      type="button"
                      onClick={() => setSoundEnabled((v) => !v)}
                      className={`h-8 px-3 rounded-lg border font-semibold flex items-center gap-1.5 cursor-pointer ${
                        soundEnabled
                          ? isLight
                            ? 'border-[#2563EB] bg-[#2563EB]/12 text-[#1D4ED8]'
                            : 'border-[#2BE4FF]/55 bg-[#08BCEB]/20 text-[#7CEEFF]'
                          : isLight
                          ? 'border-[#D5CFC0] bg-[#ECE9E0] text-[#575E73]'
                          : 'border-[#28376B] bg-[#18224A] text-[#9FB0D9]'
                      }`}
                    >
                      {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                      {soundEnabled ? 'On' : 'Muted'}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <span className={`block ${isLight ? 'text-[#575E73]' : 'text-[#9FB0D9]'}`}>Music Track</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'off', label: 'Off' },
                          { id: 'ambient', label: 'Ambient' },
                          { id: 'synth', label: 'Synth' },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setMusicTrack(t.id)}
                          className={`h-8 rounded-lg border font-semibold cursor-pointer ${
                            musicTrack === t.id
                              ? isLight
                                ? 'border-[#2563EB] bg-[#2563EB]/12 text-[#1D4ED8]'
                                : 'border-[#2BE4FF]/55 bg-[#08BCEB]/20 text-[#7CEEFF]'
                              : isLight
                              ? 'border-[#D5CFC0] bg-[#ECE9E0] text-[#575E73]'
                              : 'border-[#28376B] bg-[#18224A] text-[#9FB0D9]'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className={isLight ? 'text-[#575E73]' : 'text-[#9FB0D9]'}>Vibration / Haptics</span>
                    <button
                      type="button"
                      onClick={() => setHapticsEnabled((v) => !v)}
                      className={`h-8 px-3 rounded-lg border font-semibold cursor-pointer ${
                        hapticsEnabled
                          ? isLight
                            ? 'border-[#2563EB] bg-[#2563EB]/12 text-[#1D4ED8]'
                            : 'border-[#2BE4FF]/55 bg-[#08BCEB]/20 text-[#7CEEFF]'
                          : isLight
                          ? 'border-[#D5CFC0] bg-[#ECE9E0] text-[#575E73]'
                          : 'border-[#28376B] bg-[#18224A] text-[#9FB0D9]'
                      }`}
                    >
                      {hapticsEnabled ? 'On' : 'Off'}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <span className={`block ${isLight ? 'text-[#575E73]' : 'text-[#9FB0D9]'}`}>Neon Glow</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['subtle', 'arcade', 'vivid'] as const).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setGlowPreset(g)}
                          className={`h-8 rounded-lg border capitalize font-semibold cursor-pointer ${
                            glowPreset === g
                              ? isLight
                                ? 'border-[#2563EB] bg-[#2563EB]/12 text-[#1D4ED8]'
                                : 'border-[#2BE4FF]/55 bg-[#08BCEB]/20 text-[#7CEEFF]'
                              : isLight
                              ? 'border-[#D5CFC0] bg-[#ECE9E0] text-[#575E73]'
                              : 'border-[#28376B] bg-[#18224A] text-[#9FB0D9]'
                          }`}
                        >
                          {g}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className={`block ${isLight ? 'text-[#575E73]' : 'text-[#9FB0D9]'}`}>Difficulty</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['casual', 'normal', 'pro'] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setDifficulty(lvl)}
                          className={`h-8 rounded-lg border capitalize font-semibold cursor-pointer ${
                            difficulty === lvl
                              ? isLight
                                ? 'border-[#2563EB] bg-[#2563EB]/12 text-[#1D4ED8]'
                                : 'border-[#2BE4FF]/55 bg-[#08BCEB]/20 text-[#7CEEFF]'
                              : isLight
                              ? 'border-[#D5CFC0] bg-[#ECE9E0] text-[#575E73]'
                              : 'border-[#28376B] bg-[#18224A] text-[#9FB0D9]'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSettingsOpen(false)}
                    className={`w-full h-9 rounded-xl font-bold text-xs cursor-pointer ${
                      isLight
                        ? 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                        : 'bg-gradient-to-r from-[#2BE4FF] to-[#1D6EFF] hover:brightness-110 text-[#070B1E]'
                    }`}
                  >
                    Resume Game
                  </button>
                </div>
              }
              tools={activeTools}
              landscapeDockPosition={landscapeDock}
              themeTokens={
                themeConfig
                  ? {
                      bgHex: themeConfig.bgHex,
                      surfaceHex: themeConfig.surfaceHex,
                      primaryHex: themeConfig.primaryHex,
                      secondaryHex: themeConfig.secondaryHex,
                      isLight,
                    }
                  : undefined
              }
            >
              {/* Unobstructed themed playfield sample */}
              <div
                className="w-full h-full relative flex items-center justify-center"
                style={{
                  background: isLight
                    ? `linear-gradient(180deg, ${themeConfig?.bgHex ?? '#f8fafc'} 0%, #e2e8f0 100%)`
                    : `radial-gradient(circle at 50% 25%, ${accentHex}20, transparent 58%), linear-gradient(180deg, ${themeConfig?.surfaceHex ?? '#10203a'} 0%, ${themeConfig?.bgHex ?? '#070b18'} 100%)`,
                }}
              >
                <div
                  className="absolute inset-0 opacity-20 [background-size:28px_28px]"
                  style={{
                    backgroundImage: `radial-gradient(${accentHex} 1px, transparent 1px)`,
                  }}
                />
                <div className="relative z-10 flex flex-col items-center gap-5 px-6">
                  <div className="grid grid-cols-3 gap-3 sm:gap-4">
                    {[
                      { id: 1, pts: 150, icon: Sparkles, cls: 'border-cyan-300/50 bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30' },
                      { id: 2, pts: 300, icon: Flame, cls: 'border-amber-300/60 bg-amber-500/25 text-amber-200 hover:bg-amber-500/35' },
                      { id: 3, pts: 200, icon: Zap, cls: 'border-emerald-300/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30' },
                    ].map((orb) => {
                      const OrbIcon = orb.icon;
                      return (
                        <button
                          key={orb.id}
                          type="button"
                          onClick={() => {
                            setScore((s) => s + orb.pts);
                            setMovesLeft((m) => Math.max(0, m - 1));
                            setLastAction(`Scored +${orb.pts} in the open playfield`);
                          }}
                          className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border backdrop-blur-sm flex flex-col items-center justify-center gap-1 active:scale-95 transition-all shadow-lg cursor-pointer ${
                            isLight ? 'bg-white/80 text-slate-800 border-slate-300 hover:bg-white' : orb.cls
                          }`}
                        >
                          <OrbIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                          <span className="font-mono-tabular text-[11px] font-bold">
                            +{orb.pts}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className={`text-[11px] font-mono-tabular text-center ${isLight ? 'text-slate-600' : 'text-stone-400/90'}`}>
                    {lastAction}
                  </p>
                </div>
              </div>
            </StandardGameHud>
          )}
        </div>
      </div>
    </div>
  );
};
