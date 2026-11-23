import React, { useEffect, useMemo, useState } from 'react';

interface ConfettiBurstProps {
  active: boolean;
  particleCount?: number;
}

interface ConfettiParticle {
  id: number;
  leftPct: number;
  widthPx: number;
  heightPx: number;
  color: string;
  shape: 'ribbon' | 'chip' | 'circle' | 'diamond';
  delayMs: number;
  durationMs: number;
  driftPx: number;
  spinDeg: number;
  spinDurationMs: number;
}

const CONFETTI_COLORS = [
  '#f59e0b', // warm amber gold
  '#fde68a', // champagne foil
  '#10b981', // casino emerald
  '#34d399', // bright mint
  '#ef4444', // ruby heart
  '#38bdf8', // sky accent
  '#fafaf9', // crisp ivory
];

const SHAPES: ConfettiParticle['shape'][] = [
  'ribbon',
  'chip',
  'ribbon',
  'circle',
  'diamond',
];

function buildParticles(count: number): ConfettiParticle[] {
  const particles: ConfettiParticle[] = [];
  for (let i = 0; i < count; i++) {
    // Deterministic golden-ratio spread so coverage is evenly distributed across the viewport
    const spread = ((i * 37 + 13) % count) / count;
    const jitter = (Math.random() - 0.5) * 4;
    const leftPct = Math.max(2, Math.min(98, spread * 96 + 2 + jitter));

    const shape = SHAPES[i % SHAPES.length];
    const isSecondWave = i >= Math.floor(count * 0.6);

    const widthPx =
      shape === 'ribbon'
        ? 6 + Math.round(Math.random() * 4)
        : shape === 'circle'
        ? 7 + Math.round(Math.random() * 4)
        : 8 + Math.round(Math.random() * 4);
    const heightPx =
      shape === 'ribbon'
        ? 14 + Math.round(Math.random() * 8)
        : widthPx;

    const delayMs = isSecondWave
      ? 550 + Math.round(Math.random() * 850)
      : Math.round(Math.random() * 480);

    const durationMs = 2400 + Math.round(Math.random() * 1400);
    const driftPx = Math.round((Math.random() - 0.5) * 180);
    const spinDeg = (Math.random() > 0.5 ? 1 : -1) * (540 + Math.round(Math.random() * 540));
    const spinDurationMs = 800 + Math.round(Math.random() * 900);

    particles.push({
      id: i,
      leftPct,
      widthPx,
      heightPx,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      shape,
      delayMs,
      durationMs,
      driftPx,
      spinDeg,
      spinDurationMs,
    });
  }
  return particles;
}

export const ConfettiBurst: React.FC<ConfettiBurstProps> = ({
  active,
  particleCount = 72,
}) => {
  const [visible, setVisible] = useState(active);

  useEffect(() => {
    if (!active) {
      setVisible(false);
      return;
    }
    setVisible(true);
    // Cleanly unmount confetti nodes after both waves finish falling
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 5400);
    return () => window.clearTimeout(timer);
  }, [active]);

  const particles = useMemo(
    () => (active ? buildParticles(particleCount) : []),
    [active, particleCount]
  );

  if (!active || !visible) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {particles.map((p) => {
        const wrapperStyle = {
          left: `${p.leftPct}%`,
          top: 0,
          '--confetti-delay': `${p.delayMs}ms`,
          '--confetti-duration': `${p.durationMs}ms`,
          '--confetti-drift': `${p.driftPx}px`,
        } as React.CSSProperties;

        const pieceStyle = {
          width: `${p.widthPx}px`,
          height: `${p.heightPx}px`,
          backgroundColor: p.color,
          borderRadius:
            p.shape === 'circle'
              ? '9999px'
              : p.shape === 'ribbon'
              ? '2px'
              : '1.5px',
          clipPath:
            p.shape === 'diamond'
              ? 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)'
              : undefined,
          '--confetti-spin': `${p.spinDeg}deg`,
          '--confetti-spin-duration': `${p.spinDurationMs}ms`,
          boxShadow: '0 1px 4px rgba(0, 0, 0, 0.25)',
        } as React.CSSProperties;

        return (
          <div
            key={p.id}
            style={wrapperStyle}
            className="absolute confetti-fall"
          >
            <div style={pieceStyle} className="confetti-piece" />
          </div>
        );
      })}
    </div>
  );
};
