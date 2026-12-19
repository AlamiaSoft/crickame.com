import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  FastForward,
  Infinity as InfinityIcon,
  Layers,
  LogOut,
  Play,
  RotateCcw,
  Settings,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { InfoGlyph } from '../../components/hud/StandardGameHud';
import {
  generateDailyVault,
  generateEndlessVault,
  getTodayDateKey,
  loadVaultProfile,
  RICOCHET_VAULT_STAGES,
  saveVaultProfile,
} from '../game/ricochetVault/stages';
import {
  BALL_GROWTH_TIERS,
  BALLS_PER_STAGE,
  VaultHudSnapshot,
  VaultMode,
  VaultSaveProfile,
} from '../game/ricochetVault/types';
import { vaultAudio } from '../game/ricochetVault/VaultAudio';
import { VaultEngine } from '../game/ricochetVault/VaultEngine';
import { VaultRenderer2D } from '../game/ricochetVault/VaultRenderer2D';

interface RicochetVaultGameProps {
  onBackToHub: () => void;
}

export function RicochetVaultGame({ onBackToHub }: RicochetVaultGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<VaultEngine | null>(null);
  const rendererRef = useRef<VaultRenderer2D | null>(null);
  const keysHeldRef = useRef<Set<string>>(new Set());
  const draggingRef = useRef<boolean>(false);
  const outcomeTimerRef = useRef<number | null>(null);

  const [profile, setProfile] = useState<VaultSaveProfile>(() => loadVaultProfile());
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const [mode, setMode] = useState<VaultMode>('campaign');
  const [stageIndex, setStageIndex] = useState<number>(() =>
    Math.min(loadVaultProfile().unlockedStage, RICOCHET_VAULT_STAGES.length - 1)
  );
  const [endlessWave, setEndlessWave] = useState<number>(1);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [vaultDrawerOpen, setVaultDrawerOpen] = useState<boolean>(false);
  const [outcomeModalReady, setOutcomeModalReady] = useState<boolean>(false);
  const [hudMenuOpen, setHudMenuOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  // Sync canonical platform best score key for Platform3DWrapper leaderboard submission
  useEffect(() => {
    const scoreVal = Math.max(profile.bestScore, 0);
    if (scoreVal <= 0) return;
    try {
      const key = 'gamepad_ricochet_vault_best';
      const prev = Number(localStorage.getItem(key) || '0') || 0;
      if (scoreVal > prev) localStorage.setItem(key, String(Math.floor(scoreVal)));
    } catch {
      // ignore storage quota errors
    }
  }, [profile.bestScore]);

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

  const [hud, setHud] = useState<VaultHudSnapshot>(() => ({
    phase: 'aiming',
    mode: 'campaign',
    stageIndex: 0,
    stageId: RICOCHET_VAULT_STAGES[0].id,
    stageName: RICOCHET_VAULT_STAGES[0].name,
    stageSubtitle: RICOCHET_VAULT_STAGES[0].subtitle,
    stageTip: RICOCHET_VAULT_STAGES[0].tip,
    endlessWave: 1,
    ballsLeft: BALLS_PER_STAGE,
    maxBalls: BALLS_PER_STAGE,
    targetsRemaining: 3,
    targetsTotal: 3,
    glassRemaining: 9,
    glassTotal: 9,
    kineticDamage: 0,
    totalRunDamage: 0,
    bestDamage: loadVaultProfile().bestScore,
    starThresholds: RICOCHET_VAULT_STAGES[0].starThresholds,
    liveStars: 0,
    starsEarned: 0,
    currentTier: 0,
    currentBounces: 0,
    maxTierReached: 0,
    isAimingDrag: false,
    aimPower: 0.8,
    canSkipRoll: false,
  }));

  const hudRef = useRef(hud);
  hudRef.current = hud;

  const clearOutcomeTimer = useCallback(() => {
    if (outcomeTimerRef.current !== null) {
      window.clearTimeout(outcomeTimerRef.current);
      outcomeTimerRef.current = null;
    }
  }, []);

  const scheduleOutcomeReveal = useCallback(
    (delayMs: number) => {
      clearOutcomeTimer();
      setOutcomeModalReady(false);
      outcomeTimerRef.current = window.setTimeout(() => {
        setOutcomeModalReady(true);
        outcomeTimerRef.current = null;
      }, delayMs);
    },
    [clearOutcomeTimer]
  );

  const loadSelectedVault = useCallback(
    (
      nextMode: VaultMode,
      nextIdx: number,
      options?: { keepScore?: boolean; wave?: number }
    ) => {
      const eng = engineRef.current;
      if (!eng) return;
      clearOutcomeTimer();
      setOutcomeModalReady(false);
      setVaultDrawerOpen(false);
      setMode(nextMode);

      if (nextMode === 'daily') {
        const daily = generateDailyVault();
        eng.loadStage(daily, 'daily', { keepScore: false, endlessWave: 1 });
      } else if (nextMode === 'endless') {
        const w = options?.wave ?? 1;
        setEndlessWave(w);
        eng.loadStage(generateEndlessVault(w), 'endless', {
          keepScore: Boolean(options?.keepScore),
          endlessWave: w,
        });
      } else {
        const safeIdx = Math.max(0, Math.min(RICOCHET_VAULT_STAGES.length - 1, nextIdx));
        setStageIndex(safeIdx);
        eng.loadStage(RICOCHET_VAULT_STAGES[safeIdx], 'campaign', {
          keepScore: Boolean(options?.keepScore),
          endlessWave: 1,
        });
      }
    },
    [clearOutcomeTimer]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new VaultRenderer2D(canvas);
    rendererRef.current = renderer;

    const onResize = () => {
      renderer.resize(window.innerWidth, window.innerHeight);
    };
    onResize();
    window.addEventListener('resize', onResize);

    const initialProfile = profileRef.current;
    const engine = new VaultEngine(
      {
        onHudChange: (next) => setHud(next),
        onStageComplete: (res) => {
          setProfile((prev) => {
            const next: VaultSaveProfile = {
              ...prev,
              bestScore: Math.max(prev.bestScore, res.totalRunDamage),
              bestSingleVaultDamage: Math.max(prev.bestSingleVaultDamage, res.kineticDamage),
              starsByStage: { ...prev.starsByStage },
            };
            if (res.mode === 'campaign') {
              const prevStars = next.starsByStage[res.stageId] ?? 0;
              next.starsByStage[res.stageId] = Math.max(prevStars, res.starsEarned);
              next.unlockedStage = Math.max(
                next.unlockedStage,
                Math.min(RICOCHET_VAULT_STAGES.length - 1, res.stageIndex + 1)
              );
            } else if (res.mode === 'endless') {
              next.bestEndlessWave = Math.max(next.bestEndlessWave, res.endlessWave);
            } else if (res.mode === 'daily') {
              const today = getTodayDateKey();
              if (next.dailyBestDate !== today || res.kineticDamage > next.dailyBestScore) {
                next.dailyBestDate = today;
                next.dailyBestScore = res.kineticDamage;
              }
            }
            saveVaultProfile(next);
            engine.setBestDamage(next.bestScore);
            return next;
          });
          scheduleOutcomeReveal(1250);
        },
        onStageFailed: (res) => {
          setProfile((prev) => {
            const next: VaultSaveProfile = {
              ...prev,
              bestScore: Math.max(prev.bestScore, res.totalRunDamage),
            };
            saveVaultProfile(next);
            return next;
          });
          scheduleOutcomeReveal(950);
        },
      },
      initialProfile.bestScore
    );
    engineRef.current = engine;

    const startIdx = Math.min(initialProfile.unlockedStage, RICOCHET_VAULT_STAGES.length - 1);
    setStageIndex(startIdx);
    engine.loadStage(RICOCHET_VAULT_STAGES[startIdx], 'campaign');

    let rafId = 0;
    let lastTs = performance.now();

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      // Keyboard / Phone Gamepad aiming
      const keys = keysHeldRef.current;
      let dAngle = 0;
      let dPower = 0;
      if (keys.has('ArrowUp') || keys.has('KeyW')) dAngle -= 1.25 * dt;
      if (keys.has('ArrowDown') || keys.has('KeyS')) dAngle += 1.25 * dt;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) dPower -= 0.72 * dt;
      if (keys.has('ArrowRight') || keys.has('KeyD')) dPower += 0.72 * dt;
      if (dAngle !== 0 || dPower !== 0) {
        engine.nudgeAim(dAngle, dPower);
      }

      engine.step(dt);
      renderer.render(engine.getRenderSnapshot());
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      clearOutcomeTimer();
      window.removeEventListener('resize', onResize);
      engineRef.current = null;
      rendererRef.current = null;
    };
  }, [clearOutcomeTimer, scheduleOutcomeReveal]);

  useEffect(() => {
    vaultAudio.setEnabled(soundOn);
  }, [soundOn]);

  const handleRestart = useCallback(() => {
    const h = hudRef.current;
    loadSelectedVault(h.mode, h.stageIndex, {
      keepScore: false,
      wave: h.mode === 'endless' ? 1 : h.endlessWave,
    });
  }, [loadSelectedVault]);

  const handleNextVault = useCallback(() => {
    const h = hudRef.current;
    if (h.mode === 'endless') {
      loadSelectedVault('endless', 0, { keepScore: true, wave: h.endlessWave + 1 });
    } else if (h.mode === 'daily') {
      loadSelectedVault('campaign', Math.min(profileRef.current.unlockedStage, RICOCHET_VAULT_STAGES.length - 1));
    } else {
      const nextIdx = h.stageIndex + 1;
      if (nextIdx < RICOCHET_VAULT_STAGES.length) {
        loadSelectedVault('campaign', nextIdx, { keepScore: true });
      } else {
        loadSelectedVault('endless', 0, { keepScore: true, wave: 1 });
      }
    }
  }, [loadSelectedVault]);

  // Keyboard & Paired Phone Gamepad shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keysHeldRef.current.add(e.code);

      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        const h = hudRef.current;
        if (h.phase === 'aiming') {
          engineRef.current?.fireBall();
        } else if (h.canSkipRoll) {
          engineRef.current?.skipSlowRoll();
        }
        return;
      }

      if (e.code === 'KeyR' && !e.repeat) {
        handleRestart();
        return;
      }
      if (e.code === 'KeyH' && !e.repeat) {
        setDockOpen((v) => !v);
        return;
      }
      if (e.code === 'KeyM' && !e.repeat) {
        setSoundOn((v) => !v);
        return;
      }
      if (e.code === 'Escape') {
        draggingRef.current = false;
        engineRef.current?.cancelDrag();
        setVaultDrawerOpen(false);
        return;
      }
      if (e.code === 'Enter' && !e.repeat) {
        const h = hudRef.current;
        if (h.phase === 'victory') handleNextVault();
        else if (h.phase === 'defeat') handleRestart();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleNextVault, handleRestart]);

  // Pointer aiming & launch
  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (e.button === 2) {
        draggingRef.current = false;
        engineRef.current?.cancelDrag();
        return;
      }
      if (vaultDrawerOpen) return;

      const h = hudRef.current;
      if ((h.phase === 'victory' || h.phase === 'defeat') && !outcomeModalReady) {
        clearOutcomeTimer();
        setOutcomeModalReady(true);
        return;
      }
      if (h.phase !== 'aiming') return;

      const renderer = rendererRef.current;
      const engine = engineRef.current;
      if (!renderer || !engine) return;

      e.currentTarget.setPointerCapture(e.pointerId);
      draggingRef.current = true;
      const pt = renderer.clientToWorld(e.clientX, e.clientY);
      engine.setAimFromPointer(pt.x, pt.y, true);
    },
    [clearOutcomeTimer, outcomeModalReady, vaultDrawerOpen]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (vaultDrawerOpen) return;
      const renderer = rendererRef.current;
      const engine = engineRef.current;
      if (!renderer || !engine) return;
      if (hudRef.current.phase !== 'aiming') return;
      const pt = renderer.clientToWorld(e.clientX, e.clientY);
      engine.setAimFromPointer(pt.x, pt.y, draggingRef.current);
    },
    [vaultDrawerOpen]
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    engineRef.current?.fireBall();
  }, []);

  const handlePointerCancel = useCallback(() => {
    draggingRef.current = false;
    engineRef.current?.cancelDrag();
  }, []);

  const [s1, s2, s3] = hud.starThresholds;
  const maxMeter = Math.max(1, s3 * 1.05);
  const meterPct = Math.min(100, Math.round((hud.kineticDamage / maxMeter) * 100));
  const tierSpec = BALL_GROWTH_TIERS[Math.min(3, hud.currentTier)];
  const isOutcome = hud.phase === 'victory' || hud.phase === 'defeat';

  return (
    <div
      className="relative h-dvh w-screen overflow-hidden bg-[#070B1E] text-[#F8FAFF] select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Full-Viewport 2D Physics Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          if (hudMenuOpen) setHudMenuOpen(false);
          handlePointerDown(e);
        }}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        className="block h-full w-full cursor-crosshair touch-none"
      />

      {/* Standardized HUD v2 Floating Top Micro-Bar (Cosmic Sapphire) */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 px-2.5 pt-2.5 sm:px-4">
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
                {hud.kineticDamage.toLocaleString()}
              </span>
            </div>
            <span className="h-3.5 w-px bg-[#9FB0D9]/25 shrink-0" aria-hidden="true" />
            <span className="font-mono-tabular text-xs font-bold text-[#7CEEFF] leading-none whitespace-nowrap">
              {hud.ballsLeft}/{hud.maxBalls} Balls
            </span>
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
            aria-label="Ricochet Vault controls"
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
                setVaultDrawerOpen((v) => !v);
              }}
              className="flex h-7 items-center gap-1 rounded-lg border border-[#08BCEB]/55 bg-[#08BCEB]/18 px-2.5 text-[11px] font-semibold text-[#7CEEFF] hover:bg-[#08BCEB]/28 whitespace-nowrap cursor-pointer"
            >
              <Layers className="h-3 w-3" />
              <span>Vaults</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setHudMenuOpen(false);
                handleRestart();
              }}
              className="flex h-7 items-center gap-1 rounded-lg border border-[#28376B] bg-[#18224A]/90 px-2.5 text-[11px] font-semibold text-[#F8FAFF] hover:bg-[#1F2D60] whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3 w-3 text-[#2BE4FF]" />
              <span>Reset</span>
            </button>
            <span className="h-4 w-px bg-[#9FB0D9]/25 shrink-0" aria-hidden="true" />
            <span className="px-1 text-[11px] font-mono-tabular text-[#9FB0D9] whitespace-nowrap">
              {hud.mode === 'campaign'
                ? `V${hud.stageIndex + 1}/${RICOCHET_VAULT_STAGES.length}`
                : hud.mode === 'daily'
                  ? 'Daily'
                  : `E#${hud.endlessWave}`}{' '}
              · {hud.stageName} · Targets {hud.targetsRemaining}/{hud.targetsTotal}
            </span>
          </div>
        )}
      </header>

      {/* Live Ball Mass Tier Indicator While Flying */}
      {hud.phase === 'flying' && (
        <div className="pointer-events-none absolute inset-x-0 top-14 z-20 flex justify-center">
          <div className="flex items-center gap-2.5 rounded-xl border border-white/12 bg-[#090e1c]/92 px-4 py-1.5 text-xs font-bold shadow-lg">
            <span style={{ color: tierSpec.glowColor }} className="font-mono-num font-black">
              {tierSpec.label}
            </span>
            <span className="text-slate-500" aria-hidden="true">
              ·
            </span>
            <span className="font-mono-num text-slate-300">
              {hud.currentBounces} Bounce{hud.currentBounces === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      )}

      {/* Unobstructed Outcome Banner Before Result Modal */}
      {isOutcome && !outcomeModalReady && (
        <div className="pointer-events-none absolute inset-x-0 top-22 z-20 flex justify-center px-4">
          <div className="rounded-2xl border border-white/15 bg-[#090e1c]/92 px-6 py-3 text-center shadow-2xl">
            <div
              className={`font-display text-2xl font-black tracking-tight sm:text-3xl ${
                hud.phase === 'victory' ? 'text-cyan-300' : 'text-rose-400'
              }`}
            >
              {hud.phase === 'victory' ? 'Vault Breached!' : 'Out of Balls'}
            </div>
            <div className="mt-0.5 font-mono-num text-xs font-bold text-slate-300">
              Total Kinetic Damage: {hud.kineticDamage.toLocaleString()} KD
            </div>
          </div>
        </div>
      )}

      {/* Result Summary Modal */}
      {isOutcome && outcomeModalReady && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/52 p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0a101f] p-6 shadow-[0_24px_64px_rgba(0,0,0,0.8)]">
            <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-400">
              <span>{hud.stageName}</span>
              <span>
                {hud.mode === 'endless'
                  ? `Endless #${hud.endlessWave}`
                  : hud.mode === 'daily'
                    ? 'Daily Vault'
                    : `Vault ${hud.stageIndex + 1}/${RICOCHET_VAULT_STAGES.length}`}
              </span>
            </div>

            <h2
              className={`font-display text-3xl font-black tracking-tight ${
                hud.phase === 'victory' ? 'text-white' : 'text-rose-300'
              }`}
            >
              {hud.phase === 'victory' ? 'Vault Cleared' : 'Vault Held'}
            </h2>

            {hud.phase === 'victory' && (
              <div className="my-4 flex items-center gap-2">
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    className={`h-7 w-7 ${
                      n <= hud.starsEarned
                        ? 'fill-amber-400 text-amber-300'
                        : 'text-slate-700'
                    }`}
                  />
                ))}
                <span className="ml-2 text-xs font-semibold text-slate-300">
                  {hud.starsEarned === 3
                    ? 'Wrecking-Ball Mastery'
                    : hud.starsEarned === 2
                      ? 'Heavy Kinetic Impact'
                      : 'Vault Breached'}
                </span>
              </div>
            )}

            <div className="my-5 grid grid-cols-2 gap-3 rounded-xl border border-white/8 bg-[#10182b] p-4">
              <div>
                <div className="text-[11px] text-slate-400">Kinetic Damage</div>
                <div className="font-mono-num text-xl font-black text-cyan-300">
                  {hud.kineticDamage.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Peak Ball Mass</div>
                <div className="font-mono-num text-xl font-black text-amber-300">
                  {BALL_GROWTH_TIERS[Math.min(3, hud.maxTierReached)].mass}×
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Balls Remaining</div>
                <div className="font-mono-num text-base font-extrabold text-white">
                  {hud.ballsLeft} / {hud.maxBalls}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">3-Star Target</div>
                <div className="font-mono-num text-base font-extrabold text-slate-200">
                  {s3.toLocaleString()} KD
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#141e35] px-4 py-3 text-xs font-bold text-slate-100 transition hover:bg-[#1c2846] whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Replay</span>
              </button>

              {hud.phase === 'victory' ? (
                <button
                  type="button"
                  onClick={handleNextVault}
                  className="cta-gradient inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-black tracking-wide text-[#070910] uppercase whitespace-nowrap cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>
                    {hud.mode === 'endless'
                      ? `Vault #${hud.endlessWave + 1}`
                      : hud.stageIndex + 1 < RICOCHET_VAULT_STAGES.length
                        ? 'Next Vault'
                        : 'Play Endless'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setVaultDrawerOpen(true)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-3 text-xs font-black tracking-wide text-[#070910] uppercase transition hover:bg-cyan-300 whitespace-nowrap cursor-pointer"
                >
                  <Layers className="h-4 w-4" />
                  <span>Pick Vault</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Vault Selector Drawer */}
      {vaultDrawerOpen && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#090e1c] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div>
                <h2 className="font-display text-lg font-black text-white">Select Ricochet Vault</h2>
                <p className="text-xs text-slate-400">
                  15 bank-shot vaults · Best Run{' '}
                  <span className="font-mono-num text-cyan-300">
                    {profile.bestScore.toLocaleString()} KD
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVaultDrawerOpen(false)}
                aria-label="Close vault selector"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#121a2f] text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 overflow-y-auto p-5 sm:grid-cols-3">
              {RICOCHET_VAULT_STAGES.map((st, idx) => {
                const stars = profile.starsByStage[st.id] ?? 0;
                const isActive = mode === 'campaign' && stageIndex === idx;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => loadSelectedVault('campaign', idx)}
                    className={`flex flex-col rounded-xl border p-3.5 text-left transition cursor-pointer ${
                      isActive
                        ? 'border-cyan-400/70 bg-cyan-500/12'
                        : 'border-white/10 bg-[#0f1629] hover:border-cyan-400/35 hover:bg-[#141e36]'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span className="font-mono-num text-[11px] font-bold text-cyan-300">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            className={`h-3 w-3 ${
                              n <= stars ? 'fill-amber-400 text-amber-300' : 'text-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="font-display text-sm font-extrabold text-white">{st.name}</div>
                    <div className="mt-0.5 truncate text-[11px] text-slate-400">{st.subtitle}</div>
                    <div className="mt-2 font-mono-num text-[10px] font-semibold text-slate-500">
                      3★ {st.starThresholds[2].toLocaleString()} KD
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Control Dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex flex-col items-center pl-3 pr-14">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-lg border border-[#28376B] bg-[#101733]/94 px-3 py-1 text-[11px] font-semibold text-[#F8FAFF] transition hover:border-[#2BE4FF]/55 cursor-pointer"
        >
          {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
        </button>

        {dockOpen && (
          <div className="pointer-events-auto flex max-w-[min(940px,100%)] flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#28376B] bg-[#101733]/95 px-3.5 py-2.5 shadow-[0_12px_36px_rgba(4,8,24,0.72)]">
            <div className="flex items-center gap-1 rounded-xl bg-[#10182b] p-1">
              <button
                type="button"
                onClick={() => loadSelectedVault('campaign', stageIndex)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  mode === 'campaign'
                    ? 'bg-cyan-400 text-[#070910]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>Campaign</span>
              </button>
              <button
                type="button"
                onClick={() => loadSelectedVault('daily', 0)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  mode === 'daily'
                    ? 'bg-cyan-400 text-[#070910]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Daily</span>
              </button>
              <button
                type="button"
                onClick={() => loadSelectedVault('endless', 0, { wave: 1 })}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  mode === 'endless'
                    ? 'bg-cyan-400 text-[#070910]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <InfinityIcon className="h-3.5 w-3.5" />
                <span>Endless</span>
              </button>
            </div>

            {hud.canSkipRoll && (
              <button
                type="button"
                onClick={() => engineRef.current?.skipSlowRoll()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-black text-[#070910] transition hover:bg-amber-300 whitespace-nowrap cursor-pointer"
              >
                <FastForward className="h-3.5 w-3.5" />
                <span>Next Ball</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#111a2e] px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:border-amber-400/40 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-amber-300" />
              <span>Reset</span>
            </button>

            <div className="hidden h-6 w-px bg-white/10 md:block" />

            <div className="flex items-center gap-2 text-[11px] font-medium text-[#9FB0D9]">
              <Zap className="h-3.5 w-3.5 shrink-0 text-[#2BE4FF]" />
              <span>Drag to bank shot · Every wall bounce doubles size & mass (1× → 2× → 4× → 8×)</span>
            </div>
          </div>
        )}
      </div>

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
            aria-label="Ricochet Vault Settings"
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
                  onClick={() => setSoundOn((s) => !s)}
                  className={`h-8 px-3 rounded-lg border font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    !soundOn
                      ? 'border-[#28376B] bg-[#18224A] text-[#9FB0D9]'
                      : 'border-[#2BE4FF]/55 bg-[#08BCEB]/20 text-[#7CEEFF]'
                  }`}
                >
                  {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  {soundOn ? 'On' : 'Muted'}
                </button>
              </div>
              <div className="space-y-1.5">
                <span className="block text-[#9FB0D9]">Mode</span>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => loadSelectedVault('campaign', stageIndex)}
                    className={`h-8 rounded-lg border font-semibold cursor-pointer ${
                      mode === 'campaign'
                        ? 'border-[#2BE4FF]/55 bg-[#08BCEB]/20 text-[#7CEEFF]'
                        : 'border-[#28376B] bg-[#18224A] text-[#9FB0D9]'
                    }`}
                  >
                    Vaults
                  </button>
                  <button
                    type="button"
                    onClick={() => loadSelectedVault('daily', 0)}
                    className={`h-8 rounded-lg border font-semibold cursor-pointer ${
                      mode === 'daily'
                        ? 'border-[#2BE4FF]/55 bg-[#08BCEB]/20 text-[#7CEEFF]'
                        : 'border-[#28376B] bg-[#18224A] text-[#9FB0D9]'
                    }`}
                  >
                    Daily
                  </button>
                  <button
                    type="button"
                    onClick={() => loadSelectedVault('endless', 0, { wave: 1 })}
                    className={`h-8 rounded-lg border font-semibold cursor-pointer ${
                      mode === 'endless'
                        ? 'border-[#2BE4FF]/55 bg-[#08BCEB]/20 text-[#7CEEFF]'
                        : 'border-[#28376B] bg-[#18224A] text-[#9FB0D9]'
                    }`}
                  >
                    Endless
                  </button>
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
