import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Flame,
  Layers,
  LogOut,
  Magnet,
  RotateCcw,
  Settings,
  SkipForward,
  Snowflake,
  Star,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { InfoGlyph } from '../../components/hud/StandardGameHud';
import { ElementEngine } from '../game/elementSling/ElementEngine';
import { ElementRenderer2D } from '../game/elementSling/ElementRenderer2D';
import { CAMPAIGN_STAGES } from '../game/elementSling/stages';
import {
  ElementHudSnapshot,
  ElementMode,
  ORB_SPECS,
  OrbElement,
} from '../game/elementSling/types';

interface ElementSlingGameProps {
  onBackToHub: () => void;
}

const ELEMENT_ORDER: OrbElement[] = ['fire', 'ice', 'magnet'];

export function ElementSlingGame({ onBackToHub }: ElementSlingGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ElementEngine | null>(null);
  const rendererRef = useRef<ElementRenderer2D>(new ElementRenderer2D());

  const [hud, setHud] = useState<ElementHudSnapshot | null>(null);
  const [stagePickerOpen, setStagePickerOpen] = useState(false);
  const [hudMenuOpen, setHudMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Sync canonical platform best score key for Platform3DWrapper leaderboard submission
  useEffect(() => {
    if (!hud || hud.score <= 0) return;
    try {
      const key = 'gamepad_element_sling_best';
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

  // Initialize engine and animation loop
  useEffect(() => {
    const engine = new ElementEngine((snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    setHud(engine.getHudSnapshot());

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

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
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, []);

  // Keyboard & Gamepad controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'Digit1') {
        engine.selectElement('fire');
      } else if (e.code === 'Digit2') {
        engine.selectElement('ice');
      } else if (e.code === 'Digit3') {
        engine.selectElement('magnet');
      } else if (e.code === 'KeyE') {
        const cur = engine.getHudSnapshot().selectedElement;
        const nextIdx = (ELEMENT_ORDER.indexOf(cur) + 1) % ELEMENT_ORDER.length;
        engine.selectElement(ELEMENT_ORDER[nextIdx]);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        engine.adjustAim(-0.045, 0);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        engine.adjustAim(0.045, 0);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        engine.adjustAim(0, 0.045);
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        engine.adjustAim(0, -0.045);
      } else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        const snap = engine.getHudSnapshot();
        if (snap.phase === 'victory') {
          engine.nextStage();
        } else if (snap.phase === 'defeat') {
          engine.restartStage();
        } else {
          engine.fireFromKeyboardOrTrigger();
        }
      } else if (e.code === 'KeyR') {
        engine.restartStage();
      } else if (e.code === 'KeyM') {
        engine.toggleMute();
      } else if (e.code === 'Escape') {
        engine.cancelDrag();
        setStagePickerOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Pointer slingshot handlers
  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return;
    if (e.button === 2) {
      engine.cancelDrag();
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    const pt = rendererRef.current.clientToWorld(e.clientX, e.clientY, canvas);
    engine.beginDrag(pt.x, pt.y);
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return;
    const pt = rendererRef.current.clientToWorld(e.clientX, e.clientY, canvas);
    engine.updateDrag(pt.x, pt.y);
  }, []);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return;
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    engine.releaseDrag();
  }, []);

  const handleSwitchMode = (mode: ElementMode) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (mode === 'campaign') engine.loadCampaignStage(0);
    else if (mode === 'daily') engine.loadDailyStage();
    else engine.loadEndlessWave(1);
    setStagePickerOpen(false);
  };

  const renderElementIcon = (el: OrbElement, size = 16) => {
    if (el === 'fire') return <Flame size={size} className="text-orange-400" />;
    if (el === 'ice') return <Snowflake size={size} className="text-sky-300" />;
    return <Magnet size={size} className="text-purple-400" />;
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
                <span className="font-mono-tabular text-xs font-bold text-[#7CEEFF] leading-none whitespace-nowrap">
                  Cores {hud.coresTotal - hud.coresRemaining}/{hud.coresTotal}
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
            aria-label="Element Sling controls"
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
                setStagePickerOpen(true);
              }}
              className="flex h-7 items-center gap-1 rounded-lg border border-[#08BCEB]/55 bg-[#08BCEB]/18 px-2.5 text-[11px] font-semibold text-[#7CEEFF] hover:bg-[#08BCEB]/28 whitespace-nowrap cursor-pointer"
            >
              <Layers className="h-3 w-3" />
              <span>Towers</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setHudMenuOpen(false);
                engineRef.current?.restartStage();
              }}
              className="flex h-7 items-center gap-1 rounded-lg border border-[#28376B] bg-[#18224A]/90 px-2.5 text-[11px] font-semibold text-[#F8FAFF] hover:bg-[#1F2D60] whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3 w-3 text-[#2BE4FF]" />
              <span>Reset</span>
            </button>
            {hud && (
              <>
                <span className="h-4 w-px bg-[#9FB0D9]/25 shrink-0" aria-hidden="true" />
                <span className="px-1 text-[11px] font-mono-tabular text-[#9FB0D9] whitespace-nowrap">
                  {hud.mode === 'campaign'
                    ? `${String(hud.stageIndex + 1).padStart(2, '0')}/${hud.stageCount}`
                    : hud.mode === 'daily'
                      ? 'Daily'
                      : `W${hud.endlessWave}`}{' '}
                  · {hud.stageName} · Rubble {hud.destructionPct}%
                </span>
              </>
            )}
          </div>
        )}
      </header>

      {/* Main Playable Canvas Container */}
      <div
        ref={containerRef}
        onPointerDown={() => {
          if (hudMenuOpen) setHudMenuOpen(false);
        }}
        className="relative flex-1 w-full overflow-hidden"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onContextMenu={(e) => e.preventDefault()}
          className="block h-full w-full touch-none cursor-crosshair"
        />

        {/* Floating Chain Reaction / Fever Bar */}
        {hud && (hud.feverActive || hud.chainSteps.length > 0) && (
          <div className="pointer-events-none absolute top-14 left-1/2 z-10 -translate-x-1/2 flex flex-col items-center gap-1.5 max-w-[92vw]">
            {hud.feverActive && (
              <div className="flex items-center gap-3 rounded-lg border border-amber-400/70 bg-amber-950/90 px-4 py-1.5 shadow-lg backdrop-blur-sm">
                <Zap size={16} className="text-amber-300 fill-amber-300 shrink-0" />
                <span className="text-xs font-extrabold tracking-wide text-amber-200 whitespace-nowrap">
                  FEVER RAPID-FIRE · FREE SHOTS · 2× SCORE
                </span>
                <div className="h-2 w-24 overflow-hidden rounded bg-amber-950 border border-amber-500/40">
                  <div
                    className="h-full bg-amber-400 transition-[width] duration-75"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, (hud.feverTimeLeft / hud.feverDuration) * 100)
                      )}%`,
                    }}
                  />
                </div>
                <span className="font-mono text-xs font-bold text-amber-200 tabular-nums">
                  {hud.feverTimeLeft.toFixed(1)}s
                </span>
              </div>
            )}

            {hud.chainSteps.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2 rounded-lg border border-slate-700/80 bg-slate-950/85 px-3.5 py-1.5 text-xs backdrop-blur-sm">
                <span className="font-mono text-[11px] font-bold text-slate-400">
                  CHAIN {hud.chainSteps.length}/3
                </span>
                {hud.chainSteps.map((step, i) => (
                  <React.Fragment key={step.kind}>
                    {i > 0 && (
                      <ChevronRight size={12} className="text-slate-500 shrink-0" />
                    )}
                    <span
                      className="font-semibold whitespace-nowrap"
                      style={{ color: step.accent }}
                    >
                      {step.label}
                    </span>
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Contextual Mid-Air Elemental Ability Button (Fire Airburst / Ice Flash-Freeze / Magnet Pulse) or Skip Wait */}
        {hud && hud.phase === 'active' && (
          <div className="absolute right-4 top-3 z-10 flex items-center gap-2">
            {hud.midairAbilityOrb && (
              <button
                type="button"
                onClick={() => engineRef.current?.triggerMidairAbility()}
                className={`flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-bold shadow-md transition-colors whitespace-nowrap ${
                  hud.midairAbilityOrb === 'fire'
                    ? 'border-orange-400/80 bg-orange-950/90 text-orange-100 hover:bg-orange-900'
                    : hud.midairAbilityOrb === 'ice'
                      ? 'border-sky-400/80 bg-sky-950/90 text-sky-100 hover:bg-sky-900'
                      : 'border-purple-400/80 bg-purple-950/90 text-purple-100 hover:bg-purple-900'
                }`}
              >
                {renderElementIcon(hud.midairAbilityOrb, 14)}
                {hud.midairAbilityOrb === 'fire'
                  ? 'Airburst Fire (Space)'
                  : hud.midairAbilityOrb === 'ice'
                    ? 'Flash-Freeze Ice (Space)'
                    : 'Pulse Magnet (Space)'}
              </button>
            )}
            {!hud.feverActive && hud.activeProjectileCount === 0 && (
              <button
                type="button"
                onClick={() => engineRef.current?.skipSettling()}
                className="flex items-center gap-1.5 rounded-lg border border-slate-600/80 bg-slate-900/90 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                <SkipForward size={14} />
                Next Shot
              </button>
            )}
          </div>
        )}

        {/* Stage Outcome Overlay (Victory / Defeat) */}
        {hud && (hud.phase === 'victory' || hud.phase === 'defeat') && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-xl border border-slate-700/90 bg-[#0e1626] p-6 shadow-2xl">
              <div className="text-xs font-semibold text-slate-400">
                {hud.stageName} · {hud.stageSubtitle}
              </div>
              <h2
                className={`mt-1 text-2xl font-extrabold tracking-tight ${
                  hud.phase === 'victory' ? 'text-amber-300' : 'text-rose-300'
                }`}
              >
                {hud.outcomeBanner}
              </h2>

              {/* Stars Row */}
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

              {/* Clean Metric Breakdown */}
              <div className="mt-4 grid grid-cols-3 gap-3 border-y border-slate-800 py-3 text-center text-xs tabular-nums">
                <div>
                  <div className="text-slate-400">Max Chain</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-sky-300">
                    {hud.maxChainThisStage} steps
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Fever Mode</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-amber-300">
                    {hud.feverTriggers}×
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Rubble</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-emerald-300">
                    {hud.destructionPct}%
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="mt-5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => engineRef.current?.restartStage()}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
                >
                  Play Again
                </button>
                {hud.phase === 'victory' && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.nextStage()}
                    className="flex-1 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
                  >
                    {hud.mode === 'endless' ? 'Next Wave' : 'Next Tower'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tower Picker Modal */}
        {stagePickerOpen && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
            <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-slate-700/90 bg-[#0d1525] p-5 shadow-2xl">
              <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-white">Select Demolition Tower</h3>
                  <p className="text-xs text-slate-400">
                    15 mixed-material towers · Trigger a 3-step chain reaction to unlock Fever rapid-fire
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStagePickerOpen(false)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap"
                >
                  Close
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 overflow-y-auto pr-1">
                {CAMPAIGN_STAGES.map((st, idx) => {
                  const stars = profile?.starsByStage[st.id] ?? 0;
                  const active = hud?.mode === 'campaign' && hud.stageIndex === idx;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        engineRef.current?.loadCampaignStage(idx);
                        setStagePickerOpen(false);
                      }}
                      className={`flex flex-col items-start rounded-lg border p-3 text-left transition-colors ${
                        active
                          ? 'border-amber-400/80 bg-amber-950/30'
                          : 'border-slate-800 bg-slate-900/70 hover:border-slate-600 hover:bg-slate-800/80'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between text-xs">
                        <span className="font-mono font-bold text-slate-400">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              size={11}
                              className={
                                stars >= s
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-700'
                              }
                            />
                          ))}
                        </div>
                      </div>
                      <div className="mt-1 text-sm font-bold text-white truncate w-full">
                        {st.name}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate w-full">
                        {st.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Elemental Arsenal & Mode Bar */}
      {hud && (
        <footer className="z-20 flex flex-wrap items-center justify-between gap-2 border-t border-[#28376B]/60 bg-[#070B1E]/90 pl-3 pr-14 py-2 backdrop-blur-md">
          {/* Specialized Ball Selector */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {ELEMENT_ORDER.map((el) => {
              const spec = ORB_SPECS[el];
              const isSelected = hud.selectedElement === el;
              return (
                <button
                  key={el}
                  type="button"
                  onClick={() => engineRef.current?.selectElement(el)}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-left transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'border-slate-300 bg-slate-800 text-white'
                      : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-600 hover:bg-slate-800/70'
                  }`}
                >
                  {renderElementIcon(el, 16)}
                  <div className="leading-tight">
                    <div className="text-xs font-bold">
                      {spec.shortName}{' '}
                      <span className="font-mono text-[10px] text-slate-400">
                        [{spec.hotkey}]
                      </span>
                    </div>
                    <div className="hidden lg:block text-[10px] text-slate-400">
                      {spec.hint}
                    </div>
                  </div>
                </button>
              );
            })}

            {/* Orbs Remaining */}
            <div className="ml-2 flex items-center gap-2 text-xs tabular-nums whitespace-nowrap">
              <span className="text-slate-400">Orbs</span>
              {hud.feverActive ? (
                <span className="font-mono font-bold text-amber-300">
                  RAPID-FIRE FREE
                </span>
              ) : (
                <div className="flex items-center gap-1">
                  {Array.from({ length: hud.ammoTotal }).map((_, i) => (
                    <span
                      key={i}
                      className={`h-2.5 w-2.5 rounded-full ${
                        i < hud.ammoLeft ? 'bg-amber-400' : 'bg-slate-700'
                      }`}
                    />
                  ))}
                  <span className="ml-1 font-mono font-semibold text-slate-200">
                    {hud.ammoLeft}/{hud.ammoTotal}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Stage Tip */}
          <div className="hidden xl:block max-w-md truncate text-xs text-slate-400">
            {hud.stageHint}
          </div>

          {/* Mode Selector */}
          <div className="flex items-center gap-1 rounded-lg bg-[#101733] p-0.5 border border-[#28376B] shrink-0">
            {(['campaign', 'daily', 'endless'] as ElementMode[]).map((m) => (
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
            aria-label="Element Sling Settings"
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
                <span className="text-[#9FB0D9]">Sound Effects</span>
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
                  {(['campaign', 'daily', 'endless'] as ElementMode[]).map((m) => (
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
