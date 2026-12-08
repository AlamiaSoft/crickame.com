import { Check, Copy, MessageCircle, Share2 } from 'lucide-react';
import { useState } from 'react';
import { buildShareMessage, copyTextToClipboard, triggerNativeShare } from '../game/share';
import { RunStats } from '../game/types';

interface ShareDuelActionsProps {
  stats: RunStats;
  playerName: string;
}

export function ShareDuelActions({ stats, playerName }: ShareDuelActionsProps) {
  const [copiedType, setCopiedType] = useState<'link' | 'share' | null>(null);
  const { text, duelUrl, whatsappHref } = buildShareMessage(stats, playerName);

  const handleCopyLink = async () => {
    const ok = await copyTextToClipboard(duelUrl);
    if (ok) {
      setCopiedType('link');
      window.setTimeout(() => setCopiedType(null), 2000);
    }
  };

  const handleNativeShare = async () => {
    const res = await triggerNativeShare('gamepad.win 1v1 Challenge', text, duelUrl);
    if (res === 'copied' || res === 'shared') {
      setCopiedType('share');
      window.setTimeout(() => setCopiedType(null), 2000);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>{stats.duelChallenge ? 'Send rematch challenge' : 'Challenge a friend (1v1 same seed)'}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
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
    </div>
  );
}
