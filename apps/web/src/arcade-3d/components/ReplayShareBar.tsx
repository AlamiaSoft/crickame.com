import React from 'react';
import { Check, Play, Share2, Video } from 'lucide-react';
import { ReplayShareFeedback } from '../hooks/useReplayShare';

interface ReplayActionGridProps {
  feedback: ReplayShareFeedback;
  onReplay: () => void;
  onShare: () => void;
  onSaveClip: () => void;
  accent?: 'cyan' | 'amber';
  replayLabel?: string;
  shareLabel?: string;
  saveLabel?: string;
  className?: string;
}

/** Compact 3-button Replay / Share / Save Clip action row for victory & summary modals */
export function ReplayActionGrid({
  feedback,
  onReplay,
  onShare,
  onSaveClip,
  accent = 'cyan',
  replayLabel = 'Replay',
  shareLabel = 'Share',
  saveLabel = 'Save Clip',
  className = 'mt-4',
}: ReplayActionGridProps) {
  const replayTone =
    accent === 'amber'
      ? 'border-amber-400/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
      : 'border-cyan-400/35 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20';

  return (
    <div className={`${className} grid grid-cols-3 gap-1.5 sm:gap-2`}>
      <button
        type="button"
        onClick={onReplay}
        className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] sm:text-xs font-bold transition whitespace-nowrap cursor-pointer ${replayTone}`}
      >
        <Play className="h-3.5 w-3.5 shrink-0" />
        <span>{replayLabel}</span>
      </button>
      <button
        type="button"
        onClick={onShare}
        className="flex items-center justify-center gap-1 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-2 py-2 text-[11px] sm:text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/20 whitespace-nowrap cursor-pointer"
      >
        {feedback === 'COPIED' ? (
          <Check className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <Share2 className="h-3.5 w-3.5 shrink-0" />
        )}
        <span>{feedback === 'COPIED' ? 'Copied!' : shareLabel}</span>
      </button>
      <button
        type="button"
        onClick={onSaveClip}
        disabled={feedback === 'RECORDING'}
        className="flex items-center justify-center gap-1 rounded-xl border border-rose-400/35 bg-rose-500/10 px-2 py-2 text-[11px] sm:text-xs font-bold text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-60 whitespace-nowrap cursor-pointer"
      >
        <Video className="h-3.5 w-3.5 shrink-0" />
        <span>
          {feedback === 'RECORDING'
            ? 'Recording...'
            : feedback === 'SAVED'
              ? 'Saved!'
              : saveLabel}
        </span>
      </button>
    </div>
  );
}

interface ReplayControlBarProps {
  feedback: ReplayShareFeedback;
  onReplayAgain: () => void;
  onShare: () => void;
  onSaveClip: () => void;
  onDone: () => void;
  accent?: 'cyan' | 'amber';
  shareLabel?: string;
  doneLabel?: string;
}

/** Floating bottom replay studio bar shown while watching or recording a replay clip */
export function ReplayControlBar({
  feedback,
  onReplayAgain,
  onShare,
  onSaveClip,
  onDone,
  accent = 'cyan',
  shareLabel = 'Share',
  doneLabel = 'Done',
}: ReplayControlBarProps) {
  const frameBorder =
    accent === 'amber' ? 'border-amber-400/35' : 'border-cyan-400/30';
  const playIconColor = accent === 'amber' ? 'text-amber-400' : 'text-cyan-400';
  const doneBg =
    accent === 'amber'
      ? 'bg-amber-400 hover:bg-amber-300'
      : 'bg-cyan-400 hover:bg-cyan-300';

  return (
    <div
      className={`pointer-events-auto absolute bottom-3 left-1/2 z-20 -translate-x-1/2 flex flex-wrap items-center justify-center gap-1.5 rounded-xl border ${frameBorder} bg-[#070B14]/96 px-2.5 py-2 shadow-2xl max-w-[95vw]`}
    >
      {feedback === 'RECORDING' ? (
        <div className="flex items-center gap-1.5 px-2 text-[11px] font-black tracking-wide text-rose-400 whitespace-nowrap">
          <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
          <span>REC</span>
        </div>
      ) : null}

      <button
        type="button"
        onClick={onReplayAgain}
        className="flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs font-bold text-slate-100 transition hover:border-white/35 hover:bg-slate-800 whitespace-nowrap cursor-pointer"
      >
        <Play className={`h-3.5 w-3.5 ${playIconColor}`} />
        <span>Replay Again</span>
      </button>
      <button
        type="button"
        onClick={onShare}
        className="flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs font-bold text-slate-100 transition hover:border-emerald-400/60 hover:bg-slate-800 whitespace-nowrap cursor-pointer"
      >
        {feedback === 'COPIED' ? (
          <Check className="h-3.5 w-3.5 text-emerald-400" />
        ) : (
          <Share2 className="h-3.5 w-3.5 text-emerald-400" />
        )}
        <span>{feedback === 'COPIED' ? 'Link Copied' : shareLabel}</span>
      </button>
      <button
        type="button"
        onClick={onSaveClip}
        disabled={feedback === 'RECORDING'}
        className="flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs font-bold text-slate-100 transition hover:border-rose-400/60 hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap cursor-pointer"
      >
        <Video className="h-3.5 w-3.5 text-rose-400" />
        <span>
          {feedback === 'RECORDING'
            ? 'Recording...'
            : feedback === 'SAVED'
              ? 'Clip Saved'
              : 'Save Video'}
        </span>
      </button>
      <button
        type="button"
        onClick={onDone}
        className={`flex h-8 items-center gap-1.5 rounded-lg ${doneBg} px-3 text-xs font-black text-slate-950 transition whitespace-nowrap cursor-pointer`}
      >
        <span>{doneLabel}</span>
      </button>
    </div>
  );
}
