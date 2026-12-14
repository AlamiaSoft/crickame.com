import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Heart,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { PacQuestEngine, PacQuestHud } from '../game/pacQuestGame';

interface PacQuestGameProps {
  onBackToHub: () => void;
}

const CHAPTER_LABELS = [
  { ch: 1, label: 'Ch 1 · Plaza' },
  { ch: 2, label: 'Ch 2 · Boost' },
  { ch: 3, label: 'Ch 3 · Vault' },
  { ch: 4, label: 'Ch 4 · Cryo' },
];

const INITIAL_HUD: PacQuestHud = {
  phase: 'START',
  chapter: 1,
  chapterName: 'Neon Arcade Plaza',
  chapterTwist: 'Classic warp tunnels & 4 Overdrive Power Crystals',
  score: 0,
  bestScore: 0,
  lives: 3,
  pelletsLeft: 140,
  totalPellets: 140,
  overdriveSec: 0,
  turboSec: 0,
  freezeSec: 0,
  hasKey: false,
  needsKey: false,
  ghostCombo: 0,
  statusNote: 'Eat all energy pellets · Grab corner crystals to chomp Phantoms!',
  sfxOn: true,
};

export function PacQuestGame({ onBackToHub }: PacQuestGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<PacQuestEngine | null>(null);
  const [hud, setHud] = useState<PacQuestHud>(INITIAL_HUD);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new PacQuestEngine(canvas, (snap) => setHud(snap));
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
        else if (hud.phase === 'CHAPTER_CLEAR') engine.nextChapter();
        else if (hud.phase === 'GAME_OVER') engine.restartChapter();
        return;
      }

      if (hud.phase === 'PLAYING') {
        if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          engine.setDirection('UP');
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          engine.setDirection('DOWN');
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          engine.setDirection('LEFT');
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          engine.setDirection('RIGHT');
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          engine.restartChapter();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.phase]);

  return (
    <main className="fixed inset-0 h-dvh w-screen overflow-hidden bg-[#070910]">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block h-full w-full cursor-pointer touch-none"
        aria-label="Pac Quest neon maze adventure arcade game"
      />

      {/* Slim Top HUD */}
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
          <div className="glass-surface hidden items-center gap-2 rounded-xl px-3 py-1.5 md:flex">
            <span className="font-display text-xs font-black tracking-tight text-amber-300 whitespace-nowrap">
              PAC QUEST
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-xs font-semibold text-cyan-300 whitespace-nowrap">
              Ch {hud.chapter}: {hud.chapterName}
            </span>
          </div>
        </div>

        <div className="glass-surface pointer-events-auto flex items-center gap-3 rounded-xl px-3.5 py-1.5 sm:gap-4">
          <div className="flex flex-col items-center leading-none">
            <span className="text-[9px] font-semibold tracking-wider text-slate-400">Pellets</span>
            <span className="font-mono-num mt-0.5 text-xs font-extrabold text-amber-300 sm:text-sm">
              {hud.pelletsLeft}
            </span>
          </div>
          <div className="h-5 w-px bg-white/12" />
          <div className="flex flex-col items-center leading-none">
            <span className="text-[9px] font-semibold tracking-wider text-slate-400">Lives</span>
            <span
              className={`font-mono-num mt-0.5 flex items-center gap-1 text-xs font-extrabold sm:text-sm ${
                hud.lives <= 1 ? 'text-rose-400' : 'text-rose-300'
              }`}
            >
              <Heart className="h-3 w-3 fill-current" />
              <span>{hud.lives}</span>
            </span>
          </div>
          <div className="h-5 w-px bg-white/12" />
          <div className="flex flex-col items-center leading-none">
            <span className="text-[9px] font-semibold tracking-wider text-slate-400">Score</span>
            <span className="font-mono-num mt-0.5 text-xs font-extrabold text-white sm:text-sm">
              {hud.score.toLocaleString()}
            </span>
          </div>

          {hud.overdriveSec > 0 && (
            <>
              <div className="hidden h-5 w-px bg-white/12 sm:block" />
              <span className="font-mono-num hidden items-center gap-1 text-xs font-extrabold text-cyan-300 sm:inline-flex whitespace-nowrap">
                <Zap className="h-3 w-3 fill-current" />
                <span>Chomp {hud.overdriveSec.toFixed(1)}s</span>
              </span>
            </>
          )}

          {hud.needsKey && (
            <>
              <div className="hidden h-5 w-px bg-white/12 sm:block" />
              <span
                className={`font-mono-num hidden items-center gap-1 text-xs font-extrabold sm:inline-flex whitespace-nowrap ${
                  hud.hasKey ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                <KeyRound className="h-3 w-3" />
                <span>{hud.hasKey ? 'Vault Open' : 'Find Key'}</span>
              </span>
            </>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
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
            onClick={() => engineRef.current?.restartChapter()}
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
          <div className="glass-surface w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-3xl border border-cyan-400/35 p-5 sm:p-6 text-center">
            <div className="mb-2 text-xs font-bold tracking-wider text-amber-300">
              GAMEPAD.win · Neon Maze Adventures
            </div>
            <h1 className="font-display mb-1.5 text-4xl font-black tracking-tight text-white [text-wrap:balance]">
              PAC QUEST
            </h1>
            <p className="mb-4 text-sm leading-relaxed text-slate-300">
              Chomp through four neon adventure chapters packed with warp tunnels, Boost Pads,
              Laser Vault Keys, and Cryo Shards while outsmarting four distinct Phantoms.
            </p>

            {/* Chapter Selector */}
            <div className="mb-4 grid grid-cols-4 gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-1.5">
              {CHAPTER_LABELS.map((item) => (
                <button
                  key={item.ch}
                  type="button"
                  onClick={() => engineRef.current?.selectChapter(item.ch)}
                  className={`rounded-xl py-2 text-[11px] font-extrabold transition whitespace-nowrap ${
                    hud.chapter === item.ch
                      ? 'bg-cyan-400/20 text-cyan-200 ring-1 ring-cyan-400/65'
                      : 'text-slate-300 hover:bg-white/[0.05]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="mb-5 grid grid-cols-3 gap-2 text-left">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-2.5">
                <div className="font-mono-num mb-1 text-[11px] font-bold text-cyan-300">
                  01. Glide &amp; Turn
                </div>
                <p className="text-[11px] leading-snug text-slate-400">
                  Use Arrow Keys, WASD, or swipe anywhere — turns buffer cleanly around corners.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-2.5">
                <div className="font-mono-num mb-1 text-[11px] font-bold text-amber-300">
                  02. Overdrive
                </div>
                <p className="text-[11px] leading-snug text-slate-400">
                  Eat corner Power Crystals to turn Phantoms blue and chomp combos up to +1,600!
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-2.5">
                <div className="font-mono-num mb-1 text-[11px] font-bold text-emerald-300">
                  03. Adventure
                </div>
                <p className="text-[11px] leading-snug text-slate-400">
                  Hit Boost Pads, unlock Laser Vaults with Keys, and grab Cryo Freeze shards.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.startGame()}
              className="cta-gradient w-full rounded-2xl px-6 py-3.5 text-sm font-black tracking-wider text-[#070910] uppercase transition active:scale-[0.98]"
            >
              Start Chapter {hud.chapter}: {hud.chapterName}
            </button>
          </div>
        </div>
      )}

      {/* CHAPTER CLEAR MODAL */}
      {hud.phase === 'CHAPTER_CLEAR' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#070910]/68 p-4 backdrop-blur-md">
          <div className="glass-surface w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-3xl border border-emerald-400/45 p-5 sm:p-6 text-center">
            <div className="mb-2 flex items-center justify-center gap-1.5 text-xs font-extrabold tracking-wider text-emerald-300">
              <Trophy className="h-3.5 w-3.5 text-amber-300" />
              <span>Chapter {hud.chapter} Cleared</span>
            </div>
            <h2 className="font-display mb-2 text-3xl font-black text-white">{hud.chapterName}</h2>
            <p className="mb-5 text-sm text-slate-300">{hud.statusNote}</p>
            <div className="mb-5 grid grid-cols-3 gap-2">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[10px] font-semibold text-slate-400">Score</div>
                <div className="font-mono-num mt-1 text-base font-black text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[10px] font-semibold text-slate-400">Lives</div>
                <div className="font-mono-num mt-1 text-base font-black text-rose-300">
                  {hud.lives}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[10px] font-semibold text-slate-400">Best</div>
                <div className="font-mono-num mt-1 text-base font-black text-emerald-300">
                  {hud.bestScore.toLocaleString()}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => engineRef.current?.nextChapter()}
              className="cta-gradient flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-black tracking-wider text-[#070910] uppercase"
            >
              <span>Chapter {hud.chapter + 1}</span>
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
              Out of Lives · Chapter {hud.chapter}
            </div>
            <h2 className="font-display mb-2 text-3xl font-black text-white">Maze Run Ended</h2>
            <p className="mb-5 text-sm text-slate-300">{hud.statusNote}</p>
            <div className="mb-5 grid grid-cols-3 gap-2">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[10px] font-semibold text-slate-400">Pellets Left</div>
                <div className="font-mono-num mt-1 text-base font-black text-amber-300">
                  {hud.pelletsLeft}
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
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.restartChapter()}
                className="cta-gradient flex items-center justify-center gap-1.5 rounded-2xl px-4 py-3.5 text-xs font-black tracking-wider text-[#070910] uppercase whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Retry Ch {hud.chapter}</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.restartGame()}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-cyan-400/35 bg-slate-900/90 px-4 py-3.5 text-xs font-extrabold tracking-wider text-cyan-200 uppercase transition hover:border-cyan-300 hover:text-white whitespace-nowrap"
              >
                <span>New Run (Ch 1)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
