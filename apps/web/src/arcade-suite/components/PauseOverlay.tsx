import { Home, Play, RotateCcw } from 'lucide-react';

export interface PauseOverlayProps {
  score: number;
  statusText: string;
  exitLabel: string;
  onResume: () => void;
  onRestart: () => void;
  onExit: () => void;
}

export function PauseOverlay({
  score,
  statusText,
  exitLabel,
  onResume,
  onRestart,
  onExit,
}: PauseOverlayProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-5 bg-slate-950/70 backdrop-blur-sm"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-xs bg-[#0D1426] border border-white/10 rounded-3xl p-6 text-center shadow-2xl">
        <p className="text-xs font-medium text-slate-400 font-mono-tabular">
          {statusText}
        </p>
        <div className="mt-1 font-display text-4xl font-extrabold tracking-tight text-white font-mono-tabular">
          {score.toLocaleString()}
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Resume</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-[0.98] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart</span>
          </button>

          <button
            type="button"
            onClick={onExit}
            className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-400 hover:text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Home className="w-3.5 h-3.5" />
            <span>{exitLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
