import { useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';

interface SoloPocketGameProps {
  onBackToHub: () => void;
}

const ORIGINAL_SOLO_POCKET_URL = '/assets/aistudio/SOLO_POCKET___GAMEPAD.win__2__820e8761.html?v=3';
const BEST_SCORE_KEY = 'gamepad_solo_pocket_best';

export function SoloPocketGame({ onBackToHub }: SoloPocketGameProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    // Sync score from the same-origin Solo Pocket HUD into the hub's local best score
    const syncBestScore = () => {
      try {
        const doc = iframeRef.current?.contentDocument;
        const scoreText = doc?.getElementById('hudScore')?.textContent;
        if (!scoreText) return;
        const parsed = Number(scoreText.replace(/,/g, '').trim());
        if (!Number.isFinite(parsed) || parsed <= 0) return;
        const prev = Number(localStorage.getItem(BEST_SCORE_KEY) || '0');
        if (parsed > (Number.isFinite(prev) ? prev : 0)) {
          localStorage.setItem(BEST_SCORE_KEY, String(parsed));
        }
      } catch {
        // ignore cross-frame or storage errors
      }
    };

    const intervalId = window.setInterval(syncBestScore, 1500);
    return () => {
      syncBestScore();
      window.clearInterval(intervalId);
    };
  }, []);

  return (
    <main className="fixed inset-0 flex h-dvh w-screen flex-col overflow-hidden bg-[#070910]">
      <header className="z-30 flex h-10 shrink-0 items-center justify-between border-b border-white/10 bg-[#070910] px-3 sm:px-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToHub}
            className="flex h-7 items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900/90 px-2.5 text-xs font-bold text-slate-100 transition hover:border-cyan-400/70 hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-cyan-400" />
            <span>Games</span>
          </button>
          <span className="font-display text-xs font-black tracking-tight text-white whitespace-nowrap">
            SOLO POCKET
          </span>
          <span className="hidden text-xs text-slate-400 sm:inline">
            · Original 1-Vortex 3D Edition
          </span>
        </div>

        <span className="hidden font-mono-num text-[11px] text-slate-400 sm:inline">
          GAMEPAD.win
        </span>
      </header>

      <iframe
        ref={iframeRef}
        src={ORIGINAL_SOLO_POCKET_URL}
        title="SOLO POCKET — GAMEPAD.win"
        allow="autoplay"
        onLoad={() => {
          try {
            iframeRef.current?.contentWindow?.focus();
          } catch {
            // ignore
          }
        }}
        className="block h-full w-full flex-1 border-0 bg-[#070910]"
      />
    </main>
  );
}
