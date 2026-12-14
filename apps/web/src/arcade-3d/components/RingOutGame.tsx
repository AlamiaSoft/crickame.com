import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Hexagon,
  RefreshCw,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { RingOutEngine, RingOutHud } from '../game/ringOutGame';

interface RingOutGameProps {
  onBackToHub: () => void;
}

const INITIAL_HUD: RingOutHud = {
  phase: 'START',
  wave: 1,
  shapeLabel: 'Hexagon Table',
  score: 0,
  bestScore: 0,
  rivalsLeft: 3,
  totalRivals: 3,
  knockouts: 0,
  ringRatio: 1,
  dashReady: true,
  statusNote: 'Drag-slingshot or WASD + Space to knock rivals off the arena!',
  sfxOn: true,
};

export function RingOutGame({ onBackToHub }: RingOutGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RingOutEngine | null>(null);
  const [hud, setHud] = useState<RingOutHud>(INITIAL_HUD);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new RingOutEngine(canvas, (snap) => setHud(snap));
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'Enter' || (e.code === 'Space' && hud.phase !== 'PLAYING')) {
        e.preventDefault();
        if (hud.phase === 'START') engine.startGame();
        else if (hud.phase === 'WAVE_CLEAR') engine.nextWave();
        else if (hud.phase === 'GAME_OVER') engine.restartWave();
        return;
      }

      if (hud.phase === 'PLAYING') {
        if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          engine.setKey('up', true);
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          engine.setKey('down', true);
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          engine.setKey('left', true);
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          engine.setKey('right', true);
        } else if (e.code === 'Space') {
          e.preventDefault();
          if (!e.repeat) engine.triggerShockDash();
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          engine.restartWave();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') engine.setKey('up', false);
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') engine.setKey('down', false);
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') engine.setKey('left', false);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') engine.setKey('right', false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [hud.phase]);

  return (
    <main className="fixed inset-0 h-dvh w-screen overflow-hidden bg-[#070910]">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block h-full w-full cursor-pointer touch-none"
        aria-label="Ring Out polygon neon arena knockout physics game"
      />

      <header className="pointer-events-none absolute top-0 left-0 right-0 z-20 flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToHub}
            className="flex h-8 items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/90 px-2.5 text-xs font-bold text-slate-100 transition hover:border-cyan-400/70 hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-cyan-400" />
            <span>Games</span>
          </button>
          <div className="glass-surface hidden items-center gap-2 rounded-xl px-3 py-1.5 sm:flex">
            <span className="font-display text-xs font-black tracking-tight text-white whitespace-nowrap">
              RING OUT
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-xs font-semibold text-amber-300 whitespace-nowrap">
              Wave {hud.wave} · {hud.shapeLabel}
            </span>
          </div>
        </div>

        <div className="glass-surface pointer-events-auto flex items-center gap-3 rounded-xl px-3.5 py-1.5 sm:gap-4">
          <div className="flex flex-col items-center leading-none">
            <span className="text-[9px] font-semibold tracking-wider text-slate-400">Rivals</span>
            <span className="font-mono-num mt-0.5 text-xs font-extrabold text-amber-300 sm:text-sm">
              {hud.rivalsLeft}/{hud.totalRivals}
            </span>
          </div>
          <div className="h-5 w-px bg-white/12" />
          <div className="flex flex-col items-center leading-none">
            <span className="text-[9px] font-semibold tracking-wider text-slate-400">Arena</span>
            <span
              className={`font-mono-num mt-0.5 text-xs font-extrabold sm:text-sm ${
                hud.ringRatio < 0.72 ? 'text-rose-400' : 'text-cyan-300'
              }`}
            >
              {Math.round(hud.ringRatio * 100)}%
            </span>
          </div>
          <div className="h-5 w-px bg-white/12" />
          <div className="flex flex-col items-center leading-none">
            <span className="text-[9px] font-semibold tracking-wider text-slate-400">KOs</span>
            <span className="font-mono-num mt-0.5 text-xs font-extrabold text-emerald-300 sm:text-sm">
              {hud.knockouts}
            </span>
          </div>
          <div className="h-5 w-px bg-white/12" />
          <div className="flex flex-col items-center leading-none">
            <span className="text-[9px] font-semibold tracking-wider text-slate-400">Score</span>
            <span className="font-mono-num mt-0.5 text-xs font-extrabold text-white sm:text-sm">
              {hud.score.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => engineRef.current?.randomizeShape()}
            aria-label="Cycle Arena Shape"
            className="flex h-8 items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/90 px-2.5 text-xs font-bold text-slate-100 transition hover:border-amber-400/70 whitespace-nowrap shrink-0"
          >
            <Hexagon className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden sm:inline">Shape</span>
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.toggleSfx()}
            aria-label={hud.sfxOn ? 'Mute Sound' : 'Enable Sound'}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-slate-900/90 text-slate-100 transition hover:border-cyan-400/70"
          >
            {hud.sfxOn ? (
              <Volume2 className="h-3.5 w-3.5 text-cyan-400" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-slate-500" />
            )}
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.restartWave()}
            className="flex h-8 items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/90 px-2.5 text-xs font-bold text-slate-100 transition hover:border-cyan-400/70 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </header>

      {/* START MODAL */}
      {hud.phase === 'START' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#070910]/68 p-4 backdrop-blur-sm">
          <div className="glass-surface w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-3xl border border-amber-400/35 p-5 sm:p-6 text-center">
            <div className="mb-2 text-xs font-bold tracking-wider text-amber-300">
              GAMEPAD.win · Polygon Arena Knockout
            </div>
            <h1 className="font-display mb-2 text-4xl font-black tracking-tight text-white [text-wrap:balance]">
              RING OUT
            </h1>
            <p className="mb-5 text-sm leading-relaxed text-slate-300">
              Slam rival discs off shifting Hexagon, Octagon, Diamond, Pentagon, and Classic floating
              arenas. Grab golden Pulse Orbs for radial blasts as edges shrink on Wave 2+.
            </p>

            <div className="mb-5 grid grid-cols-3 gap-2 text-left">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-2.5">
                <div className="font-mono-num mb-1 text-[11px] font-bold text-cyan-300">
                  01. Slingshot
                </div>
                <p className="text-[11px] leading-snug text-slate-400">
                  Drag back anywhere and release to launch your striker disc with force.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-2.5">
                <div className="font-mono-num mb-1 text-[11px] font-bold text-amber-300">
                  02. WASD + Dash
                </div>
                <p className="text-[11px] leading-snug text-slate-400">
                  Steer smoothly with WASD or Arrow keys and hit Space for a Shock Dash.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-2.5">
                <div className="font-mono-num mb-1 text-[11px] font-bold text-emerald-300">
                  03. Morphing
                </div>
                <p className="text-[11px] leading-snug text-slate-400">
                  Each wave shifts arena shape — or click Shape anytime to switch polygons.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.startGame()}
              className="cta-gradient w-full rounded-2xl px-6 py-3.5 text-sm font-black tracking-wider text-[#070910] uppercase transition active:scale-[0.98]"
            >
              Enter {hud.shapeLabel}
            </button>
          </div>
        </div>
      )}

      {/* WAVE CLEAR MODAL */}
      {hud.phase === 'WAVE_CLEAR' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#070910]/68 p-4 backdrop-blur-md">
          <div className="glass-surface w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-3xl border border-emerald-400/45 p-5 sm:p-6 text-center">
            <div className="mb-2 flex items-center justify-center gap-1.5 text-xs font-extrabold tracking-wider text-emerald-300">
              <Trophy className="h-3.5 w-3.5 text-amber-300" />
              <span>
                Wave {hud.wave} · {hud.shapeLabel}
              </span>
            </div>
            <h2 className="font-display mb-2 text-3xl font-black text-white">Arena Dominated!</h2>
            <p className="mb-5 text-sm text-slate-300">{hud.statusNote}</p>
            <div className="mb-5 grid grid-cols-3 gap-2">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[10px] font-semibold text-slate-400">Score</div>
                <div className="font-mono-num mt-1 text-base font-black text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[10px] font-semibold text-slate-400">Total KOs</div>
                <div className="font-mono-num mt-1 text-base font-black text-emerald-300">
                  {hud.knockouts}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[10px] font-semibold text-slate-400">Best</div>
                <div className="font-mono-num mt-1 text-base font-black text-amber-300">
                  {hud.bestScore.toLocaleString()}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => engineRef.current?.nextWave()}
              className="cta-gradient flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-black tracking-wider text-[#070910] uppercase"
            >
              <span>Next Arena · Wave {hud.wave + 1}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {hud.phase === 'GAME_OVER' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#070910]/70 p-4 backdrop-blur-md">
          <div className="glass-surface w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-3xl border border-rose-400/45 p-5 sm:p-6 text-center">
            <div className="mb-2 text-xs font-extrabold tracking-wider text-rose-300">
              Knocked Off · {hud.shapeLabel}
            </div>
            <h2 className="font-display mb-2 text-3xl font-black text-white">Ringed Out!</h2>
            <p className="mb-5 text-sm text-slate-300">{hud.statusNote}</p>
            <div className="mb-5 grid grid-cols-3 gap-2">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[10px] font-semibold text-slate-400">Total KOs</div>
                <div className="font-mono-num mt-1 text-base font-black text-emerald-300">
                  {hud.knockouts}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[10px] font-semibold text-slate-400">Score</div>
                <div className="font-mono-num mt-1 text-base font-black text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[10px] font-semibold text-slate-400">Best</div>
                <div className="font-mono-num mt-1 text-base font-black text-cyan-300">
                  {hud.bestScore.toLocaleString()}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => engineRef.current?.restartWave()}
              className="cta-gradient flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-black tracking-wider text-[#070910] uppercase"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Retry Wave {hud.wave}</span>
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
