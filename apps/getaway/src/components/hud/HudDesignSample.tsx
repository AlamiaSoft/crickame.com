import React, { useEffect, useState } from 'react';
import {
  Bomb,
  Flame,
  Monitor,
  Play,
  RotateCcw,
  Settings,
  Smartphone,
  Sparkles,
  Undo2,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  StandardGameHud,
  type HudOrientation,
  type HudToolItem,
  type LandscapeDockPosition,
} from './StandardGameHud';

type SecondaryMode = 'none' | 'moves' | 'timer';
type ToolPreset = 'four' | 'two' | 'none';

export const HudDesignSample: React.FC = () => {
  const [orientation, setOrientation] = useState<HudOrientation>('landscape');
  const [landscapeDock, setLandscapeDock] = useState<LandscapeDockPosition>('bottom');
  const [showSettingsBtn, setShowSettingsBtn] = useState(true);
  const [secondaryMode, setSecondaryMode] = useState<SecondaryMode>('none');
  const [toolPreset, setToolPreset] = useState<ToolPreset>('four');

  // Interactive demo simulation state (standalone generic gameplay, not tied to existing games)
  const [viewMode, setViewMode] = useState<'playing' | 'launch'>('playing');
  const [score, setScore] = useState(12450);
  const [movesLeft, setMovesLeft] = useState(18);
  const [elapsedSec, setElapsedSec] = useState(84);
  const [toolCounts, setToolCounts] = useState({ hint: 3, bomb: 2, boost: 1 });
  const [lastAction, setLastAction] = useState<string>('Tap any target orb in the playfield or test a HUD button');

  // Settings modal inside the HUD frame
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [musicTrack, setMusicTrack] = useState<'off' | 'ambient' | 'synth'>('ambient');
  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const [glowPreset, setGlowPreset] = useState<'subtle' | 'arcade' | 'vivid'>('arcade');
  const [difficulty, setDifficulty] = useState<'casual' | 'normal' | 'pro'>('normal');
  const [gameMode, setGameMode] = useState<'daily' | 'endless'>('daily');
  const [simFullscreen, setSimFullscreen] = useState(false);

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
    setLastAction('Demo reset — tap the tiny `i` button or `⚙` icon to test HUD v2');
  };

  return (
    <main className="flex-1 min-h-0 overflow-y-auto drawer-scroll px-4 sm:px-6 py-5 bg-[#090d0c]">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Reviewer Header & Live Spec Controls */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-stone-800 pb-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-stone-100 tracking-tight">
              Standardized Game HUD v2 Preview
            </h1>
            <p className="text-xs sm:text-sm text-stone-400 mt-1">
              Collapsed <span className="text-amber-300 font-semibold">i</span> button bar (Exit, Layout Switch, Restart, Fullscreen, Mode/Status), compact Score capsule, tiny <span className="text-amber-300 font-semibold">⚙</span> Settings dialog, and optional Tools dock.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Orientation Switch */}
            <div className="flex items-center rounded-lg border border-stone-700 bg-[#0d1211] p-0.5">
              <button
                type="button"
                onClick={() => setOrientation('landscape')}
                className={`h-8 px-3 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  orientation === 'landscape'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                Landscape 16:9
              </button>
              <button
                type="button"
                onClick={() => setOrientation('portrait')}
                className={`h-8 px-3 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  orientation === 'portrait'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                Portrait 9:16
              </button>
            </div>

            <button
              type="button"
              onClick={handleResetDemo}
              className="h-9 px-3 rounded-lg border border-stone-700 bg-stone-900 hover:bg-stone-800 text-xs font-semibold text-stone-200 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Live HUD Configuration Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl border border-stone-800 bg-[#101615] p-3.5 text-xs">
          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
              Tools / Weapons Dock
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
                  className={`flex-1 h-7 rounded-md font-semibold border transition-colors ${
                    toolPreset === opt.id
                      ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                      : 'border-stone-800 bg-[#0a0f0e] text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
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
                  className={`flex-1 h-7 rounded-md font-semibold border transition-colors ${
                    secondaryMode === opt.id
                      ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                      : 'border-stone-800 bg-[#0a0f0e] text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
              Settings Button
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowSettingsBtn(true)}
                className={`flex-1 h-7 rounded-md font-semibold border transition-colors ${
                  showSettingsBtn
                    ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                    : 'border-stone-800 bg-[#0a0f0e] text-stone-400 hover:text-stone-200'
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
                className={`flex-1 h-7 rounded-md font-semibold border transition-colors ${
                  !showSettingsBtn
                    ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                    : 'border-stone-800 bg-[#0a0f0e] text-stone-400 hover:text-stone-200'
                }`}
              >
                Hidden
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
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
                  className={`flex-1 h-7 rounded-md font-semibold border transition-colors disabled:opacity-40 ${
                    landscapeDock === opt.id
                      ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                      : 'border-stone-800 bg-[#0a0f0e] text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── INTERACTIVE HUD PREVIEW FRAME ─────────────────────────────────── */}
        <div className="flex flex-col items-center gap-3">
          <div
            className={`w-full transition-all duration-300 ${
              orientation === 'landscape'
                ? 'max-w-[920px] aspect-video'
                : 'max-w-[380px] aspect-[9/16]'
            }`}
          >
            {viewMode === 'launch' ? (
              /* Simulated Game Launch Screen (when user clicks the Back button in HUD) */
              <div className="relative w-full h-full rounded-2xl border border-stone-700/80 bg-gradient-to-b from-[#102429] via-[#0c171b] to-[#080e11] shadow-2xl flex flex-col items-center justify-center p-6 text-center gap-5">
                <div className="space-y-1.5">
                  <div className="font-mono-tabular text-[11px] uppercase tracking-widest text-amber-300">
                    Game Launch Screen
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
                    Sample Game
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-400 max-w-xs mx-auto">
                    You tapped <strong className="text-amber-300">i → Exit</strong> inside the collapsed control bar. Players return here cleanly to start a new run or switch games.
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-slate-900/70 px-5 py-3 font-mono-tabular text-xs flex items-center gap-6">
                  <div>
                    <span className="text-[10px] uppercase text-stone-400 block">Last Score</span>
                    <span className="text-base font-bold text-amber-300">
                      {score.toLocaleString('en-US')}
                    </span>
                  </div>
                  <span className="h-7 w-px bg-white/10" aria-hidden="true" />
                  <div>
                    <span className="text-[10px] uppercase text-stone-400 block">Layout</span>
                    <span className="text-base font-bold text-white capitalize">
                      {orientation}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setViewMode('playing');
                    setLastAction('Returned to gameplay from Launch Screen');
                  }}
                  className="h-12 px-8 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-bold text-sm flex items-center gap-2 shadow-lg transition-all"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Play Game
                </button>
              </div>
            ) : (
              /* Active Standardized HUD v2 Stage */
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
                tools={activeTools}
                landscapeDockPosition={landscapeDock}
              >
                {/* Neutral Stylized Generic Game Arena (keeps 80%+ completely clear) */}
                <div className="w-full h-full bg-gradient-to-b from-[#132a30] via-[#0e1e23] to-[#091216] relative flex items-center justify-center">
                  {/* Subtle Atmospheric Grid Background */}
                  <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#5eead4_1px,transparent_1px)] [background-size:28px_28px]" />

                  {/* Generic Interactive Playfield Sample (Tap orbs to test live Score HUD) */}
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
                            className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border backdrop-blur-sm flex flex-col items-center justify-center gap-1 active:scale-95 transition-all shadow-lg ${orb.cls}`}
                          >
                            <OrbIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                            <span className="font-mono-tabular text-[11px] font-bold">
                              +{orb.pts}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] font-mono-tabular text-stone-400/90 text-center">
                      {lastAction}
                    </p>
                  </div>

                  {/* Optional In-Game Settings Overlay (triggered by HUD gear button) */}
                  {settingsOpen && (
                    <div className="absolute inset-0 z-30 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                      <div className="w-full max-w-xs rounded-2xl border border-white/15 bg-slate-900/95 p-4 space-y-4 shadow-2xl">
                        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                          <div className="flex items-center gap-2 font-display text-base font-bold text-white">
                            <Settings className="w-4 h-4 text-amber-400" />
                            Game Settings
                          </div>
                          <button
                            type="button"
                            onClick={() => setSettingsOpen(false)}
                            aria-label="Close settings"
                            className="h-7 w-7 rounded-lg hover:bg-white/10 text-stone-300 flex items-center justify-center"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="space-y-2.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-stone-300">Sound Effects</span>
                            <button
                              type="button"
                              onClick={() => setSoundEnabled((v) => !v)}
                              className={`h-8 px-3 rounded-lg border font-semibold flex items-center gap-1.5 ${
                                soundEnabled
                                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                                  : 'border-stone-700 bg-stone-800 text-stone-400'
                              }`}
                            >
                              {soundEnabled ? (
                                <Volume2 className="w-3.5 h-3.5" />
                              ) : (
                                <VolumeX className="w-3.5 h-3.5" />
                              )}
                              {soundEnabled ? 'On' : 'Muted'}
                            </button>
                          </div>

                          <div className="space-y-1.5">
                            <span className="text-stone-400 block">Music Track</span>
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
                                  className={`h-8 rounded-lg border font-semibold ${
                                    musicTrack === t.id
                                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                      : 'border-stone-700 bg-stone-800 text-stone-400'
                                  }`}
                                >
                                  {t.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="text-stone-300">Vibration / Haptics</span>
                            <button
                              type="button"
                              onClick={() => setHapticsEnabled((v) => !v)}
                              className={`h-8 px-3 rounded-lg border font-semibold ${
                                hapticsEnabled
                                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                                  : 'border-stone-700 bg-stone-800 text-stone-400'
                              }`}
                            >
                              {hapticsEnabled ? 'On' : 'Off'}
                            </button>
                          </div>

                          <div className="space-y-1.5 pt-1">
                            <span className="text-stone-400 block">Neon Glow</span>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(['subtle', 'arcade', 'vivid'] as const).map((g) => (
                                <button
                                  key={g}
                                  type="button"
                                  onClick={() => setGlowPreset(g)}
                                  className={`h-8 rounded-lg border capitalize font-semibold ${
                                    glowPreset === g
                                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                      : 'border-stone-700 bg-stone-800 text-stone-400'
                                  }`}
                                >
                                  {g}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1.5 pt-1">
                            <span className="text-stone-400 block">Difficulty</span>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(['casual', 'normal', 'pro'] as const).map((lvl) => (
                                <button
                                  key={lvl}
                                  type="button"
                                  onClick={() => setDifficulty(lvl)}
                                  className={`h-8 rounded-lg border capitalize font-semibold ${
                                    difficulty === lvl
                                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                      : 'border-stone-700 bg-stone-800 text-stone-400'
                                  }`}
                                >
                                  {lvl}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSettingsOpen(false)}
                          className="w-full h-9 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs"
                        >
                          Resume Game
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </StandardGameHud>
            )}
          </div>
        </div>
      </div>
    </main>
  );
};
