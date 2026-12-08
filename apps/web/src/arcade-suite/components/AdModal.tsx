import { CheckCircle2, ExternalLink, Play, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AdRequest, AdResult, defaultSimulatedAdProvider } from '../game/ads';

interface ActiveAdSession {
  request: AdRequest;
  resolve: (result: AdResult) => void;
}

export function AdModal() {
  const [session, setSession] = useState<ActiveAdSession | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const sessionRef = useRef<ActiveAdSession | null>(null);
  sessionRef.current = session;

  useEffect(() => {
    defaultSimulatedAdProvider.setPresenter((request, resolve) => {
      setSecondsLeft(request.durationSeconds);
      setSession({ request, resolve });
    });

    return () => {
      defaultSimulatedAdProvider.setPresenter(null);
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    if (secondsLeft <= 0) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [session, secondsLeft]);

  if (!session) return null;

  const { request, resolve } = session;
  const campaign = request.campaign;
  const total = Math.max(1, request.durationSeconds);
  const progressPct = Math.round(((total - secondsLeft) / total) * 100);
  const isReady = secondsLeft === 0;
  const isRewarded = request.kind === 'rewarded';

  const closeWith = (completed: boolean, reason: AdResult['reason']) => {
    setSession(null);
    resolve({ completed, reason, campaignId: campaign.id });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/85 backdrop-blur-md"
      onPointerDown={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-label={campaign.title}
    >
      <div className="w-full max-w-sm rounded-3xl bg-[#0D1426] border border-white/15 p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: campaign.accent }}>
              {campaign.badge} · {campaign.advertiser}
            </p>
            <h2 className="mt-1 font-display text-xl font-extrabold text-white">
              {campaign.title}
            </h2>
          </div>

          {isRewarded && (
            <button
              type="button"
              onClick={() => closeWith(false, 'cancelled')}
              aria-label="Cancel reward clip"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* GamePad.win First-Party Sponsor Card */}
        <div className="rounded-2xl bg-[#080E1E] border border-white/10 p-5 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-cyan-400/15 border border-cyan-400/30 mx-auto flex items-center justify-center text-cyan-300">
            {isReady ? <CheckCircle2 className="w-6 h-6" /> : <Play className="w-6 h-6 fill-current" />}
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">{campaign.body}</p>

          <a
            href={campaign.ctaUrl}
            target={campaign.ctaUrl.startsWith('http') ? '_blank' : undefined}
            rel={campaign.ctaUrl.startsWith('http') ? 'noopener' : undefined}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold text-slate-950 transition-opacity hover:opacity-90"
            style={{ backgroundColor: campaign.accent }}
          >
            <span>{campaign.ctaLabel}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <div className="space-y-1 pt-1">
            {request.rewardLabel && (
              <div className="text-xs font-semibold text-amber-300 inline-flex items-center gap-1.5 justify-center">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Reward: {request.rewardLabel}</span>
              </div>
            )}
            <p className="text-[11px] text-slate-400 font-mono-tabular">
              {isReady
                ? isRewarded
                  ? 'Reward unlocked · Ready to claim'
                  : 'Spotlight complete · Ready to continue'
                : `${secondsLeft}s remaining · GAMEPAD.win Spotlight`}
            </p>
          </div>

          <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-cyan-400 transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={!isReady}
            onClick={() => closeWith(true, 'completed')}
            className={`w-full min-h-[48px] px-5 py-3 rounded-xl font-display font-bold text-sm transition-all whitespace-nowrap ${
              isReady
                ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 cursor-pointer'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            {isReady
              ? isRewarded
                ? 'Claim Reward'
                : 'Continue Playing'
              : `Wait ${secondsLeft}s...`}
          </button>

          <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
            <a
              href="https://gamepad.win/advertise"
              target="_blank"
              rel="noopener"
              className="hover:text-cyan-300 underline"
            >
              Advertise on GamePad.win
            </a>
            {isRewarded && !isReady && (
              <button
                type="button"
                onClick={() => closeWith(false, 'cancelled')}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                Skip reward
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
