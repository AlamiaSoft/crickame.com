import { AlertTriangle, Bot, Hand, Pause, Play, RotateCcw, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useCoPilotAuthorized } from '../game/coPilotAccess';
import type { CoPilotAdapter, CoPilotDecision } from '../game/coPilotTester';

export interface CoPilotSessionState {
  active: boolean;
  running: boolean;
  speedMult: 1 | 2;
  supportsSpeedToggle: boolean;
  humanAssistSec: number;
  elapsedSec: number;
  actionsCount: number;
  scoreDelta: number;
  stalled: boolean;
  decision: CoPilotDecision;
  start: () => void;
  pause: () => void;
  toggleRunning: () => void;
  toggleSpeed: () => void;
  resetRun: () => void;
  notifyHumanInput: () => void;
}

/**
 * Standalone reusable hook that attaches a live on-screen Co-Pilot Playtester
 * to ANY game via a CoPilotAdapter (GameSpec Studio, Fullscreen Overlay, or
 * any of the 11 built-in classic arcade games).
 *
 * Any real keyboard or pointer input from the user immediately yields control
 * into Human Assist mode for 1.8s so the user can rescue, nudge, or verify an edge case.
 */
export function useCoPilotSession(
  adapter: CoPilotAdapter | null,
  open: boolean,
  options?: { feedAttractMode?: boolean }
): CoPilotSessionState {
  const authorized = useCoPilotAuthorized();
  const feedAttractMode = Boolean(options?.feedAttractMode);
  const effectiveOpen = feedAttractMode ? open : open && authorized;
  const adapterRef = useRef<CoPilotAdapter | null>(adapter);
  adapterRef.current = adapter;

  const [running, setRunning] = useState(false);
  const [speedMult, setSpeedMult] = useState<1 | 2>(1);
  const [humanAssistSec, setHumanAssistSec] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [actionsCount, setActionsCount] = useState(0);
  const [scoreDelta, setScoreDelta] = useState(0);
  const [stalled, setStalled] = useState(false);
  const [decision, setDecision] = useState<CoPilotDecision>({
    actionLabel: 'Ready to playtest',
    intent: 'idle',
    acted: false,
  });

  const assistTimerRef = useRef(0);
  const startScoreRef = useRef<number | null>(null);
  const lastScoreRef = useRef(0);
  const lastProgressTimeRef = useRef(0);
  const elapsedRef = useRef(0);
  const actionsRef = useRef(0);

  const stopCleanly = useCallback(() => {
    setRunning(false);
    assistTimerRef.current = 0;
    setHumanAssistSec(0);
    adapterRef.current?.releaseInputs?.();
    adapterRef.current?.setTimeScale?.(1);
  }, []);

  // Stop & release cleanly if tester panel is closed, unauthorized, or game switches
  useEffect(() => {
    if (!effectiveOpen) {
      stopCleanly();
    } else if (feedAttractMode) {
      setRunning(true);
    }
  }, [effectiveOpen, feedAttractMode, stopCleanly]);

  useEffect(() => {
    return () => {
      adapterRef.current?.releaseInputs?.();
      adapterRef.current?.setTimeScale?.(1);
    };
  }, [adapter?.id]);

  // Passive Human-Assist listener: any user key press immediately yields bot control
  const notifyHumanInput = useCallback(() => {
    if (!running) return;
    assistTimerRef.current = 1.8;
    setHumanAssistSec(1.8);
    adapterRef.current?.releaseInputs?.();
  }, [running]);

  useEffect(() => {
    if (!effectiveOpen || !running) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement) {
        const tag = e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      }
      if (
        e.code.startsWith('Arrow') ||
        e.code === 'Space' ||
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD'
      ) {
        notifyHumanInput();
      }
    };
    window.addEventListener('keydown', onKeyDown, { passive: true });
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, running, notifyHumanInput]);

  // Main live Co-Pilot driver loop (fixed ~15Hz decision tick for smooth visual readability)
  useEffect(() => {
    if (!effectiveOpen || !running) return;
    const currentAdapter = adapterRef.current;
    if (!currentAdapter) return;

    const initial = currentAdapter.getTelemetry();
    if (startScoreRef.current === null) {
      startScoreRef.current = initial.score;
      lastScoreRef.current = initial.score;
      lastProgressTimeRef.current = elapsedRef.current;
    }

    currentAdapter.setTimeScale?.(speedMult);

    let lastTs = performance.now();
    let uiPushAccum = 0;
    let attractResetAccum = 0;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.1, Math.max(0.008, (now - lastTs) / 1000));
      lastTs = now;

      const ad = adapterRef.current;
      if (!ad) return;

      elapsedRef.current += dt;
      uiPushAccum += dt;

      if (assistTimerRef.current > 0) {
        assistTimerRef.current = Math.max(0, assistTimerRef.current - dt);
        if (uiPushAccum >= 0.1) {
          uiPushAccum = 0;
          setHumanAssistSec(Number(assistTimerRef.current.toFixed(1)));
          setElapsedSec(elapsedRef.current);
          setDecision({
            actionLabel: 'Human Assist active',
            intent: 'idle',
            acted: false,
          });
        }
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const telemetry = ad.getTelemetry();
      if (telemetry.score !== lastScoreRef.current) {
        lastScoreRef.current = telemetry.score;
        lastProgressTimeRef.current = elapsedRef.current;
      }

      if (feedAttractMode && (telemetry.status === 'WON' || telemetry.status === 'LOST')) {
        attractResetAccum += dt;
        if (attractResetAccum >= 0.9) {
          attractResetAccum = 0;
          ad.reset();
        }
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      attractResetAccum = 0;

      const nextDecision = ad.step(dt);
      if (nextDecision.acted) {
        actionsRef.current += 1;
      }

      const isStalled =
        telemetry.status === 'PLAYING' &&
        elapsedRef.current - lastProgressTimeRef.current > 9.5;

      if (uiPushAccum >= 0.08) {
        uiPushAccum = 0;
        setHumanAssistSec(0);
        setElapsedSec(elapsedRef.current);
        setActionsCount(actionsRef.current);
        setScoreDelta(Math.max(0, telemetry.score - (startScoreRef.current ?? telemetry.score)));
        setStalled(isStalled);
        setDecision(nextDecision);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      adapterRef.current?.releaseInputs?.();
      adapterRef.current?.setTimeScale?.(1);
    };
  }, [effectiveOpen, running, speedMult, feedAttractMode]);

  const start = useCallback(() => {
    const ad = adapterRef.current;
    if (!ad) return;
    const tel = ad.getTelemetry();
    if (tel.status === 'WON' || tel.status === 'LOST') {
      ad.reset();
    }
    startScoreRef.current = ad.getTelemetry().score;
    lastScoreRef.current = startScoreRef.current;
    elapsedRef.current = 0;
    lastProgressTimeRef.current = 0;
    actionsRef.current = 0;
    setElapsedSec(0);
    setActionsCount(0);
    setScoreDelta(0);
    setStalled(false);
    setRunning(true);
  }, []);

  const pause = useCallback(() => {
    stopCleanly();
  }, [stopCleanly]);

  const toggleRunning = useCallback(() => {
    if (running) {
      pause();
    } else {
      start();
    }
  }, [running, pause, start]);

  const toggleSpeed = useCallback(() => {
    setSpeedMult((prev) => {
      const next = prev === 1 ? 2 : 1;
      if (running) adapterRef.current?.setTimeScale?.(next);
      return next;
    });
  }, [running]);

  const resetRun = useCallback(() => {
    adapterRef.current?.releaseInputs?.();
    adapterRef.current?.reset();
    startScoreRef.current = 0;
    lastScoreRef.current = 0;
    elapsedRef.current = 0;
    lastProgressTimeRef.current = 0;
    actionsRef.current = 0;
    setElapsedSec(0);
    setActionsCount(0);
    setScoreDelta(0);
    setStalled(false);
    setDecision({ actionLabel: 'Run reset', intent: 'idle', acted: false });
  }, []);

  return {
    active: effectiveOpen,
    running,
    speedMult,
    supportsSpeedToggle: Boolean(adapter?.supportsSpeedToggle),
    humanAssistSec,
    elapsedSec,
    actionsCount,
    scoreDelta,
    stalled,
    decision,
    start,
    pause,
    toggleRunning,
    toggleSpeed,
    resetRun,
    notifyHumanInput,
  };
}

/**
 * Pointer-events-none visual reticle + drag-aim vector overlay rendered directly
 * inside any game canvas container so creators watch every Co-Pilot decision live.
 */
export function CoPilotCursorOverlay({ session }: { session: CoPilotSessionState }) {
  const authorized = useCoPilotAuthorized();
  if (!authorized || !session.active || !session.running) return null;
  const cursor = session.decision.cursorNorm;
  const dragFrom = session.decision.dragFromNorm;
  const isAssist = session.humanAssistSec > 0;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {/* Optional Drag / Aim Vector Line */}
      {!isAssist && dragFrom && cursor && (
        <svg className="absolute inset-0 w-full h-full" aria-hidden="true">
          <line
            x1={`${dragFrom.x * 100}%`}
            y1={`${dragFrom.y * 100}%`}
            x2={`${cursor.x * 100}%`}
            y2={`${cursor.y * 100}%`}
            stroke="#22D3EE"
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeOpacity="0.85"
          />
          <circle
            cx={`${dragFrom.x * 100}%`}
            cy={`${dragFrom.y * 100}%`}
            r="4"
            fill="#FACC15"
            fillOpacity="0.9"
          />
        </svg>
      )}

      {/* Live Targeting Reticle */}
      {!isAssist && cursor && (
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 transition-transform duration-75"
          style={{
            left: `${Math.max(4, Math.min(96, cursor.x * 100))}%`,
            top: `${Math.max(4, Math.min(96, cursor.y * 100))}%`,
          }}
        >
          <div className="relative flex items-center justify-center w-7 h-7 rounded-full border-2 border-cyan-400/90 bg-cyan-400/10 shadow-[0_0_12px_rgba(34,211,238,0.45)]">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-300" />
          </div>
          <div className="mt-1 px-1.5 py-0.5 rounded bg-slate-950/85 border border-cyan-500/35 text-[10px] font-mono text-cyan-200 whitespace-nowrap text-center">
            {session.decision.actionLabel}
          </div>
        </div>
      )}

      {/* Human Assist Callout Banner (Top-Center, Unobtrusive) */}
      {isAssist && (
        <div className="absolute top-3 inset-x-0 flex justify-center px-3">
          <div className="px-3 py-1 rounded-md bg-slate-950/85 border border-amber-400/50 text-xs font-medium text-amber-200 inline-flex items-center gap-1.5">
            <Hand className="w-3.5 h-3.5 text-amber-300" />
            <span>Human Assist · resuming in {session.humanAssistSec.toFixed(1)}s</span>
          </div>
        </div>
      )}
    </div>
  );
}

interface CoPilotTesterBarProps {
  session: CoPilotSessionState;
  gameTitle: string;
  onClose: () => void;
}

/**
 * Standalone, zero-pill Co-Pilot QA Strip that docks cleanly into any game screen
 * (Studio preview, Fullscreen AI Game, or Built-In Classic Arcade arena).
 */
export function CoPilotTesterBar({ session, gameTitle, onClose }: CoPilotTesterBarProps) {
  const authorized = useCoPilotAuthorized();
  if (!authorized || !session.active) return null;

  const statusText =
    !session.running
      ? 'Standby'
      : session.humanAssistSec > 0
      ? `Assist ${session.humanAssistSec.toFixed(1)}s`
      : session.decision.actionLabel;

  return (
    <div
      className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-[#0B1221] border-b border-slate-800 text-xs"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Left: Co-Pilot Controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="inline-flex items-center gap-1.5 font-semibold text-white whitespace-nowrap pr-1">
          <Bot className="w-4 h-4 text-cyan-400 shrink-0" />
          <span className="hidden sm:inline">Co-Pilot</span>
        </span>

        <button
          type="button"
          onClick={session.toggleRunning}
          className={`min-h-[32px] px-2.5 py-1 rounded-md font-semibold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
            session.running
              ? 'bg-amber-500/15 border border-amber-400/50 text-amber-200 hover:bg-amber-500/25'
              : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
          }`}
        >
          {session.running ? (
            <>
              <Pause className="w-3.5 h-3.5" />
              <span>Pause Bot</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Run Bot</span>
            </>
          )}
        </button>

        {session.supportsSpeedToggle && (
          <button
            type="button"
            onClick={session.toggleSpeed}
            title="Toggle 1x or 2x simulation speed"
            className={`min-h-[32px] px-2 py-1 rounded-md border font-mono tabular-nums text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              session.speedMult === 2
                ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-700 bg-[#111827] text-slate-300 hover:text-white'
            }`}
          >
            {session.speedMult}×
          </button>
        )}

        <button
          type="button"
          onClick={session.resetRun}
          title="Restart test run"
          aria-label="Restart Co-Pilot test run"
          className="min-h-[32px] w-8 rounded-md border border-slate-800 bg-[#111827] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Center: Clean Unboxed Telemetry Readout */}
      <div className="flex items-center gap-2.5 text-[11px] font-mono tabular-nums text-slate-300 min-w-0 truncate">
        <span
          className={`font-sans font-medium truncate max-w-[160px] ${
            session.humanAssistSec > 0
              ? 'text-amber-300'
              : session.running
              ? 'text-cyan-300'
              : 'text-slate-400'
          }`}
          title={`${gameTitle} — ${statusText}`}
        >
          {statusText}
        </span>
        <span className="text-slate-700" aria-hidden="true">·</span>
        <span>{session.elapsedSec.toFixed(1)}s</span>
        <span className="text-slate-700 hidden sm:inline" aria-hidden="true">·</span>
        <span className="hidden sm:inline">{session.actionsCount} acts</span>
        <span className="text-slate-700" aria-hidden="true">·</span>
        <span className="text-emerald-300">+{session.scoreDelta}</span>

        {session.stalled && (
          <>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-amber-300 font-sans font-semibold whitespace-nowrap">
              <AlertTriangle className="w-3 h-3" />
              <span>Assist needed</span>
            </span>
          </>
        )}
      </div>

      {/* Right: Assist Hint + Close */}
      <div className="flex items-center gap-2 shrink-0">
        <span className="hidden xl:inline text-[11px] text-slate-500">
          Touch or press any key to assist
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Co-Pilot tester"
          className="min-h-[30px] w-7 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
