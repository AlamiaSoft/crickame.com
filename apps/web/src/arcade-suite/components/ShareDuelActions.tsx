import { Check, Copy, Lock, MessageCircle, Share2 } from 'lucide-react';
import { useState } from 'react';
import {
  checkDuelShareEntitlement,
  recordDuelShareUsed,
} from '../../services/platform-entitlements';
import { triggerPlatformGoogleSignIn } from '../../services/platform-state';
import { buildShareMessage, copyTextToClipboard, triggerNativeShare } from '../game/share';
import { RunStats } from '../game/types';

interface ShareDuelActionsProps {
  stats: RunStats;
  playerName: string;
}

export function ShareDuelActions({ stats, playerName }: ShareDuelActionsProps) {
  const [copiedType, setCopiedType] = useState<'link' | 'share' | 'score' | null>(null);
  const [entitlement, setEntitlement] = useState(checkDuelShareEntitlement);
  const { text, duelUrl, whatsappHref } = buildShareMessage(stats, playerName);

  const consumeGuestShare = () => {
    recordDuelShareUsed();
    setEntitlement(checkDuelShareEntitlement());
  };

  const handleCopyScoreOnly = async () => {
    const scoreOnly = text.replace(duelUrl, 'https://play.gamepad.win/arcade');
    const ok = await copyTextToClipboard(scoreOnly);
    if (ok) {
      setCopiedType('score');
      window.setTimeout(() => setCopiedType(null), 2000);
    }
  };

  const handleCopyLink = async () => {
    if (!entitlement.allowed) return;
    const ok = await copyTextToClipboard(duelUrl);
    if (ok) {
      consumeGuestShare();
      setCopiedType('link');
      window.setTimeout(() => setCopiedType(null), 2000);
    }
  };

  const handleNativeShare = async () => {
    if (!entitlement.allowed) return;
    const res = await triggerNativeShare('gamepad.win 1v1 Challenge', text, duelUrl);
    if (res === 'copied' || res === 'shared') {
      consumeGuestShare();
      setCopiedType('share');
      window.setTimeout(() => setCopiedType(null), 2000);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>{stats.duelChallenge ? 'Send rematch challenge' : 'Challenge a friend (1v1 same seed)'}</span>
        {entitlement.remainingToday !== 'unlimited' && (
          <span className="font-mono-tabular text-[11px] text-amber-300">
            {entitlement.remainingToday} free guest duel left today
          </span>
        )}
      </div>

      {entitlement.allowed ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={consumeGuestShare}
            className="min-h-[48px] px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 text-sm font-display font-bold flex items-center justify-center gap-2 transition-all whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Send on WhatsApp</span>
          </a>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleNativeShare}
              className="min-h-[48px] px-3 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-[0.98] text-white text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
            >
              {copiedType === 'share' ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Ready</span>
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" />
                  <span>Share</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="min-h-[48px] px-3 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-[0.98] text-white text-sm font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
            >
              {copiedType === 'link' ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 p-3 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Sign in free with Google for unlimited 1v1 Duel links &amp; match history.</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => triggerPlatformGoogleSignIn()}
              className="min-h-[40px] px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              Sign in with Google
            </button>
            <button
              type="button"
              onClick={handleCopyScoreOnly}
              className="min-h-[40px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
            >
              {copiedType === 'score' ? 'Score Copied ✓' : 'Copy Score Card'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
