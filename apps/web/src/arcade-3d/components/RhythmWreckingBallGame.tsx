import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coins,
  Disc3,
  LogOut,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Star,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { InfoGlyph } from '../../components/hud/StandardGameHud';
import { RhythmEngine } from '../game/rhythmWreckingBall/RhythmEngine';
import { RhythmRenderer2D } from '../game/rhythmWreckingBall/RhythmRenderer2D';
import { RHYTHM_TRACKS } from '../game/rhythmWreckingBall/tracks';
import { RhythmHudSnapshot, RhythmMode } from '../game/rhythmWreckingBall/types';

interface RhythmWreckingBallGameProps {
  onBackToHub: () => void;
}

export function RhythmWreckingBallGame({ onBackToHub }: RhythmWreckingBallGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RhythmEngine | null>(null);
  const rendererRef = useRef<RhythmRenderer2D>(new RhythmRenderer2D());

  const [hud, setHud] = useState<RhythmHudSnapshot | null>(null);
  const [trackPickerOpen, setTrackPickerOpen] = useState(false);
  const [hudMenuOpen, setHudMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Sync canonical platform best score key for Platform3DWrapper leaderboard submission
  useEffect(() => {
    if (!hud || hud.score <= 0) return;
    try {
      const key = 'gamepad_rhythm_wrecking_ball_best';
      const prev = Number(localStorage.getItem(key) || '0') || 0;
      if (hud.score > prev) localStorage.setItem(key, String(Math.floor(hud.score)));
    } catch {
      // ignore storage quota errors
    }
  }, [hud?.score]);

  useEffect(() => {
    if (!hudMenuOpen && !settingsOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (settingsOpen) setSettingsOpen(false);
        else setHudMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [hudMenuOpen, settingsOpen]);

  // Initialize engine & animation loop
  useEffect(() => {
    const engine = new RhythmEngine((snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    setHud(engine.getHudSnapshot());

    let rafId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      engine.update(dt);

      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (canvas && container) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssW = container.clientWidth;
        const cssH = container.clientHeight;
        const targetW = Math.max(1, Math.floor(cssW * dpr));
        const targetH = Math.max(1, Math.floor(cssH * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          rendererRef.current.render(ctx, cssW, cssH, engine.getRenderSnapshot());
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Keyboard & Wireless Gamepad controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        engine.adjustAim(-0.075);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        engine.adjustAim(0.075);
      } else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        const snap = engine.getHudSnapshot();
        if (snap.phase === 'ready') {
          engine.startTrack();
        } else if (snap.phase === 'victory') {
          engine.nextTrack();
        } else if (snap.phase === 'defeat') {
          engine.restart(true);
        } else if (snap.phase === 'paused') {
          engine.togglePause();
        } else {
          engine.triggerRhythmFire();
        }
      } else if (e.code === 'KeyP') {
        engine.togglePause();
      } else if (e.code === 'KeyR') {
        engine.restart(true);
      } else if (e.code === 'KeyM') {
        engine.toggleMute();
      } else if (e.code === 'Escape') {
        setTrackPickerOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return;
    const pt = rendererRef.current.clientToWorld(e.clientX, e.clientY, canvas);
    engine.setAimTowards(pt.x, pt.y);
  }, []);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return;
    const pt = rendererRef.current.clientToWorld(e.clientX, e.clientY, canvas);
    engine.triggerRhythmFire(pt.x, pt.y);
  }, []);

  const handleSwitchMode = (mode: RhythmMode) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (mode === 'tracks') engine.loadTrack(0, true);
    else if (mode === 'daily') engine.loadDaily(true);
    else engine.loadEndless(true);
    setTrackPickerOpen(false);
  };

  const profile = engineRef.current?.getProfile();

  return (
    <div className="relative flex h-dvh w-screen flex-col overflow-hidden bg-[#070B1E] text-[#F8FAFF] select-none">
      {/* Standardized HUD v2 Floating Top Micro-Bar (Cosmic Sapphire) */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 px-2.5 pt-2.5 sm:px-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setHudMenuOpen((open) => !open)}
            aria-expanded={hudMenuOpen}
            aria-label={hudMenuOpen ? 'Hide game controls' : 'Show game controls'}
            title={hudMenuOpen ? 'Hide controls' : 'Game info & controls'}
            className={`pointer-events-auto flex p-0 aspect-square h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border backdrop-blur-md shadow-lg transition active:scale-95 shrink-0 cursor-pointer ${
              hudMenuOpen
                ? 'border-[#7CEEFF] bg-[#08BCEB] text-[#070B1E] shadow-[0_0_18px_rgba(8,188,235,0.45)]'
                : 'border-[#28376B] bg-[#101733]/85 text-[#F8FAFF] hover:bg-[#18224A]/95'
            }`}
          >
            {hudMenuOpen ? <X className="h-4 w-4" /> : <InfoGlyph className="h-4 w-4" />}
          </button>

          <div className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-[#2BE4FF]/30 bg-[#101733]/88 px-3.5 py-1 shadow-lg backdrop-blur-md">
            <div className="flex items-center gap-1.5 leading-none">
              <Star className="h-3.5 w-3.5 fill-[#FFC21C] text-[#FFC21C] shrink-0" />
              <span className="font-mono-tabular text-sm font-extrabold text-[#F8FAFF]">
                {(hud?.score ?? 0).toLocaleString()}
              </span>
            </div>
            {hud && (
              <>
                <span className="h-3.5 w-px bg-[#9FB0D9]/25 shrink-0" aria-hidden="true" />
                <span
                  className={`font-mono-tabular text-xs font-bold leading-none whitespace-nowrap ${
                    hud.goldRushActive ? 'text-[#FFC21C]' : 'text-[#7CEEFF]'
                  }`}
                >
                  ×{hud.beatStreak}
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setHudMenuOpen(false);
              setSettingsOpen(true);
            }}
            aria-label="Open Settings"
            title="Settings"
            className="pointer-events-auto flex p-0 aspect-square h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-[#28376B] bg-[#101733]/85 text-[#F8FAFF] shadow-lg backdrop-blur-md transition hover:bg-[#18224A]/95 active:scale-95 shrink-0 cursor-pointer"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>

        {hudMenuOpen && (
          <div
            role="toolbar"
            aria-label="Rhythm Wrecking Ball controls"
            className="pointer-events-auto mt-1.5 inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[#2BE4FF]/28 bg-[#101733]/95 px-2 py-1.5 shadow-2xl backdrop-blur-md max-w-[calc(100vw-24px)]"
          >
            <button
              type="button"
              onClick={() => {
                setHudMenuOpen(false);
                onBackToHub();
              }}
              className="flex h-7 items-center gap-1 rounded-lg border border-[#28376B] bg-[#18224A]/90 px-2.5 text-[11px] font-semibold text-[#F8FAFF] hover:border-[#FF4D5A]/60 hover:bg-[#FF4D5A]/20 hover:text-rose-100 whitespace-nowrap cursor-pointer"
            >
              <LogOut className="h-3 w-3" />
              <span>Exit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setHudMenuOpen(false);
                setTrackPickerOpen(true);
              }}
              className="flex h-7 items-center gap-1 rounded-lg border border-[#08BCEB]/55 bg-[#08BCEB]/18 px-2.5 text-[11px] font-semibold text-[#7CEEFF] hover:bg-[#08BCEB]/28 whitespace-nowrap cursor-pointer"
            >
              <Disc3 className="h-3 w-3" />
              <span>Tracks</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setHudMenuOpen(false);
                engineRef.current?.togglePause();
              }}
              className="flex h-7 items-center gap-1 rounded-lg border border-[#28376B] bg-[#18224A]/90 px-2.5 text-[11px] font-semibold text-[#F8FAFF] hover:bg-[#1F2D60] whitespace-nowrap cursor-pointer"
            >
              {hud?.phase === 'paused' ? <Play className="h-3 w-3 text-emerald-400" /> : <Pause className="h-3 w-3 text-[#2BE4FF]" />}
              <span>{hud?.phase === 'paused' ? 'Resume' : 'Pause'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setHudMenuOpen(false);
                engineRef.current?.restart(true);
              }}
              className="flex h-7 items-center gap-1 rounded-lg border border-[#28376B] bg-[#18224A]/90 px-2.5 text-[11px] font-semibold text-[#F8FAFF] hover:bg-[#1F2D60] whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3 w-3 text-[#2BE4FF]" />
              <span>Restart</span>
            </button>
            {hud && (
              <>
                <span className="h-4 w-px bg-[#9FB0D9]/25 shrink-0" aria-hidden="true" />
                <span className="inline-flex items-center gap-1.5 px-1 text-[11px] font-mono-tabular text-[#9FB0D9] whitespace-nowrap">
                  <Coins className="h-3 w-3 text-[#FFC21C]" />
                  {hud.goldCoins} · {hud.trackTitle} · {hud.bpm} BPM ·{' '}
                  {hud.mode === 'endless' ? `W${hud.waveCurrent}` : `W${hud.waveCurrent}/${hud.waveTotal}`}
                  {' · '}
                  <Shield className="h-3 w-3 text-[#2BE4FF]" />
                  {hud.shields}/{hud.maxShields}
                </span>
              </>
            )}
          </div>
        )}
      </header>

      {/* Main Playable Canvas */}
      <div
        ref={containerRef}
        onPointerDown={() => {
          if (hudMenuOpen) setHudMenuOpen(false);
        }}
        className="relative flex-1 w-full overflow-hidden"
      >
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onContextMenu={(e) => e.preventDefault()}
          className="block h-full w-full touch-none cursor-crosshair"
        />

        {/* Top-Center Live Gold Combo Meter & Downbeat Status */}
        {hud && hud.phase === 'playing' && (
          <div className="pointer-events-none absolute top-14 left-1/2 z-10 -translate-x-1/2 flex items-center gap-2.5 rounded-full border border-[#28376B]/90 bg-[#101733]/82 px-3 py-1 backdrop-blur-sm">
            <div className="flex items-center gap-1.5 text-xs font-bold whitespace-nowrap">
              {hud.goldRushActive ? (
                <>
                  <Zap size={14} className="fill-amber-400 text-amber-400" />
                  <span className="text-amber-300">
                    GOLD RUSH ×{hud.coinMultiplier} · BLOCKS → GOLD COINS
                  </span>
                </>
              ) : (
                <span className="text-slate-300">GOLD COMBO METER</span>
              )}
            </div>

            <div className="h-2.5 w-28 overflow-hidden rounded bg-slate-800 border border-slate-700">
              <div
                className={`h-full transition-[width] duration-75 ${
                  hud.goldRushActive ? 'bg-amber-400' : 'bg-sky-400'
                }`}
                style={{ width: `${hud.comboMeter}%` }}
              />
            </div>

            {/* 4-Beat Bar Indicator (Beat 1 highlighted Gold for Downbeat Shockwave) */}
            <div className="flex items-center gap-1.5 pl-1 border-l border-slate-800">
              {[0, 1, 2, 3].map((b) => {
                const active = hud.beatInBar === b;
                const isDown = b === 0;
                return (
                  <span
                    key={b}
                    className={`h-2.5 w-2.5 rounded-sm transition-transform ${
                      active ? 'scale-125' : 'scale-90 opacity-45'
                    } ${isDown ? 'bg-amber-400 rotate-45' : 'bg-sky-400'}`}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Ready / Audio Unlock Start Overlay */}
        {hud && hud.phase === 'ready' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-md rounded-xl border border-slate-700/90 bg-[#0d1526]/95 p-6 text-center shadow-2xl">
              <div className="text-xs font-semibold text-amber-300">
                {hud.trackTitle} · {hud.bpm} BPM
              </div>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-white">
                Drop the Downbeat
              </h2>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Auto-pulses chip fragile blocks to the beat, while{' '}
                <span className="font-bold text-amber-300">Armored ◆ bases</span> deflect weak
                shots. Click or press{' '}
                <span className="font-mono font-bold text-amber-300">Space</span> on the beat—and
                nail the gold <span className="font-bold text-amber-300">Downbeat</span>—to shatter
                armor with Shockwave Balls and turn stacks into gold coins!
              </p>
              <button
                type="button"
                onClick={() => engineRef.current?.startTrack()}
                className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-amber-400 px-6 py-2.5 text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
              >
                <Play size={16} className="fill-current" />
                Start Track
              </button>
            </div>
          </div>
        )}

        {/* Paused Overlay */}
        {hud && hud.phase === 'paused' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-xl border border-slate-700 bg-[#0d1526] p-6 text-center shadow-2xl">
              <h2 className="text-xl font-extrabold text-white">Track Paused</h2>
              <div className="mt-5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => engineRef.current?.restart(true)}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap"
                >
                  Restart
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  className="flex-1 rounded-lg bg-sky-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-sky-300 whitespace-nowrap"
                >
                  Resume
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Victory / Defeat Modal */}
        {hud && (hud.phase === 'victory' || hud.phase === 'defeat') && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-xl border border-slate-700/90 bg-[#0e1626] p-6 shadow-2xl">
              <div className="text-xs font-semibold text-slate-400">
                {hud.trackTitle} · {hud.bpm} BPM
              </div>
              <h2
                className={`mt-1 text-2xl font-extrabold tracking-tight ${
                  hud.phase === 'victory' ? 'text-amber-300' : 'text-rose-300'
                }`}
              >
                {hud.outcomeBanner}
              </h2>

              <div className="mt-4 flex items-center gap-2">
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    size={28}
                    className={
                      hud.phase === 'victory' && hud.starsEarned >= s
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-700'
                    }
                  />
                ))}
                <span className="ml-auto font-mono text-xl font-bold text-white tabular-nums">
                  {hud.score.toLocaleString()} pts
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3 border-y border-slate-800 py-3 text-center text-xs tabular-nums">
                <div>
                  <div className="text-slate-400">Gold Coins</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-amber-300">
                    {hud.goldCoins.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Best Streak</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-sky-300">
                    ×{hud.bestStreakThisRun}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Shockwaves</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-fuchsia-300">
                    {hud.shockwavesFired}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => engineRef.current?.restart(true)}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
                >
                  Play Again
                </button>
                {hud.phase === 'victory' && hud.mode === 'tracks' && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.nextTrack()}
                    className="flex-1 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
                  >
                    Next Track
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Track Picker Modal */}
        {trackPickerOpen && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
            <div className="w-full max-w-xl rounded-xl border border-slate-700/90 bg-[#0d1525] p-5 shadow-2xl">
              <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-white">Select Rhythm Track</h3>
                  <p className="text-xs text-slate-400">
                    Nail Beat 1 Downbeats for Shockwave Balls & chain streaks to turn blocks into Gold Coins
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTrackPickerOpen(false)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap"
                >
                  Close
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {RHYTHM_TRACKS.map((tr, idx) => {
                  const stars = profile?.starsByTrack[tr.id] ?? 0;
                  const best = profile?.bestScoreByTrack[tr.id] ?? 0;
                  const active = hud?.mode === 'tracks' && hud.trackIndex === idx;
                  return (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => {
                        engineRef.current?.loadTrack(idx, true);
                        setTrackPickerOpen(false);
                      }}
                      className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                        active
                          ? 'border-amber-400/80 bg-amber-950/30'
                          : 'border-slate-800 bg-slate-900/70 hover:border-slate-600 hover:bg-slate-800/80'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between text-xs">
                        <span className="font-mono font-bold text-sky-300">
                          {tr.bpm} BPM · {tr.totalWaves} Waves
                        </span>
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              size={12}
                              className={
                                stars >= s
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-700'
                              }
                            />
                          ))}
                        </div>
                      </div>
                      <div className="mt-1 text-base font-bold text-white">{tr.title}</div>
                      <div className="text-xs text-slate-400">{tr.subtitle}</div>
                      {best > 0 && (
                        <div className="mt-2 font-mono text-[11px] text-amber-300 tabular-nums">
                          Best: {best.toLocaleString()} pts
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Compact Control Strip */}
      {hud && (
        <footer className="z-20 flex flex-wrap items-center justify-between gap-2 border-t border-[#28376B]/60 bg-[#070B1E]/90 pl-3 pr-14 py-1.5 backdrop-blur-md">
          <div className="hidden sm:flex items-center gap-2 text-[11px] text-[#9FB0D9]">
            <span>Auto-pulse chips soft blocks</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#7CEEFF] font-semibold">
              Tap on Beat / Gold ◆ Downbeat to shatter Armored bases
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-[#101733] p-0.5 border border-[#28376B] shrink-0 mx-auto sm:mx-0">
            {(['tracks', 'daily', 'endless'] as RhythmMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleSwitchMode(m)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition-colors whitespace-nowrap cursor-pointer ${
                  hud.mode === m
                    ? 'bg-[#08BCEB]/25 text-[#7CEEFF] border border-[#2BE4FF]/40'
                    : 'text-[#9FB0D9] hover:text-[#F8FAFF] border border-transparent'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </footer>
      )}

      {/* Centered Cosmic Sapphire Settings Dialog */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#070B1E]/72 backdrop-blur-sm flex items-center justify-center p-4"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setSettingsOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Rhythm Wrecking Ball Settings"
            className="w-full max-w-xs rounded-2xl border border-[#2BE4FF]/28 bg-[#101733]/96 p-4 space-y-4 shadow-2xl text-[#F8FAFF]"
          >
            <div className="flex items-center justify-between border-b border-[#28376B] pb-2.5">
              <div className="flex items-center gap-2 font-display text-base font-bold">
                <Settings className="w-4 h-4 text-[#2BE4FF]" />
                Settings
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close settings"
                className="p-0 aspect-square h-7 w-7 rounded-full border border-[#28376B] bg-[#18224A] hover:border-[#2BE4FF]/55 text-[#F8FAFF] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#9FB0D9]">Audio &amp; Beat Track</span>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleMute()}
                  className={`h-8 px-3 rounded-lg border font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    hud?.muted
                      ? 'border-[#28376B] bg-[#18224A] text-[#9FB0D9]'
                      : 'border-[#2BE4FF]/55 bg-[#08BCEB]/20 text-[#7CEEFF]'
                  }`}
                >
                  {hud?.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  {hud?.muted ? 'Muted' : 'On'}
                </button>
              </div>
              <div className="space-y-1.5">
                <span className="block text-[#9FB0D9]">Game Mode</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['tracks', 'daily', 'endless'] as RhythmMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleSwitchMode(m)}
                      className={`h-8 rounded-lg border capitalize font-semibold cursor-pointer ${
                        hud?.mode === m
                          ? 'border-[#2BE4FF]/55 bg-[#08BCEB]/20 text-[#7CEEFF]'
                          : 'border-[#28376B] bg-[#18224A] text-[#9FB0D9]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="w-full h-9 rounded-xl bg-gradient-to-r from-[#2BE4FF] to-[#1D6EFF] hover:brightness-110 text-[#070B1E] font-bold text-xs cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
