import React, { useEffect, useRef, useState } from 'react';

interface TurnTimerBarProps {
  turnKey: string;
  durationMs: number;
  endsAtMs?: number | null;
  active: boolean;
  paused: boolean;
  isHumanTurn: boolean;
  actorName: string;
  statusLabel: string;
  onTimeout?: () => void;
}

const RADIUS = 18;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export const TurnTimerBar: React.FC<TurnTimerBarProps> = ({
  turnKey,
  durationMs,
  endsAtMs,
  active,
  paused,
  isHumanTurn,
  actorName,
  statusLabel,
  onTimeout,
}) => {
  const computeInitial = () => {
    if (typeof endsAtMs === 'number') {
      return Math.max(0, Math.min(durationMs, endsAtMs - Date.now()));
    }
    return durationMs;
  };

  const [remainingMs, setRemainingMs] = useState(computeInitial);
  const remainingRef = useRef(computeInitial());
  const timedOutRef = useRef(false);
  const onTimeoutRef = useRef(onTimeout);

  useEffect(() => {
    onTimeoutRef.current = onTimeout;
  }, [onTimeout]);

  // Reset countdown cleanly whenever a new turn begins
  useEffect(() => {
    const initial =
      typeof endsAtMs === 'number'
        ? Math.max(0, Math.min(durationMs, endsAtMs - Date.now()))
        : durationMs;
    remainingRef.current = initial;
    timedOutRef.current = false;
    setRemainingMs(initial);
  }, [turnKey, durationMs, endsAtMs]);

  // Smooth 60fps countdown loop that freezes cleanly when paused or resolving
  useEffect(() => {
    if (!active || paused || durationMs <= 0) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = now - lastTime;
      lastTime = now;

      const nextRemaining =
        typeof endsAtMs === 'number'
          ? Math.max(0, Math.min(durationMs, endsAtMs - Date.now()))
          : Math.max(0, remainingRef.current - dt);
      remainingRef.current = nextRemaining;
      setRemainingMs(nextRemaining);

      if (nextRemaining <= 0) {
        if (!timedOutRef.current) {
          timedOutRef.current = true;
          onTimeoutRef.current?.();
        }
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [turnKey, active, paused, durationMs, endsAtMs]);

  const ratio =
    active && durationMs > 0
      ? Math.max(0, Math.min(1, remainingMs / durationMs))
      : 0;

  const isUrgent = isHumanTurn && active && !paused && ratio <= 0.25;
  const isWarning =
    isHumanTurn && active && !paused && ratio > 0.25 && ratio <= 0.5;

  const strokeColor = !active
    ? '#57534e'
    : isHumanTurn
    ? isUrgent
      ? '#ef4444'
      : isWarning
      ? '#fbbf24'
      : '#34d399'
    : '#f59e0b';

  const textColor = !active
    ? 'text-stone-400'
    : isUrgent
    ? 'text-red-300'
    : isHumanTurn
    ? isWarning
      ? 'text-amber-200'
      : 'text-emerald-200'
    : 'text-amber-200';

  const dashOffset = CIRCUMFERENCE * (1 - ratio);
  const displaySeconds = paused
    ? '||'
    : active && durationMs > 0
    ? `${Math.ceil(remainingMs / 1000)}`
    : '—';

  const shortActor = isHumanTurn ? 'You' : actorName;

  return (
    <div
      role="progressbar"
      aria-label={`${actorName} turn timer: ${statusLabel}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(ratio * 100)}
      title={`${actorName} · ${statusLabel}`}
      className="flex flex-col items-center select-none pointer-events-none"
    >
      <div
        className={`relative w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#0d1210]/88 border backdrop-blur-md flex items-center justify-center shadow-lg transition-colors ${
          isUrgent
            ? 'border-red-400/70 shadow-[0_0_14px_rgba(239,68,68,0.45)]'
            : isHumanTurn && active
            ? 'border-emerald-400/45 shadow-[0_0_12px_rgba(52,211,153,0.28)]'
            : 'border-stone-700/70'
        }`}
      >
        <svg
          viewBox="0 0 44 44"
          className="absolute inset-0 w-full h-full -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="22"
            cy="22"
            r={RADIUS}
            fill="none"
            stroke="rgba(120, 113, 108, 0.25)"
            strokeWidth="3.2"
          />
          <circle
            cx="22"
            cy="22"
            r={RADIUS}
            fill="none"
            stroke={strokeColor}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
          />
        </svg>

        <span
          className={`relative z-10 font-mono-tabular text-xs sm:text-[13px] font-bold leading-none ${textColor}`}
        >
          {displaySeconds}
        </span>
      </div>

      <span
        className={`mt-0.5 max-w-[56px] truncate text-[9px] font-semibold leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] ${
          isUrgent
            ? 'text-red-300'
            : isHumanTurn && active
            ? 'text-emerald-200'
            : 'text-stone-300'
        }`}
      >
        {shortActor}
      </span>
    </div>
  );
};
