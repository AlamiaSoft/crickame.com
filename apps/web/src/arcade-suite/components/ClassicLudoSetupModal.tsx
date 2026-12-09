import { Bot, Check, Copy, Play, Swords, User, Users, X } from 'lucide-react';
import { useState } from 'react';
import { ClassicLudoMatchConfig, createDefaultClassicLudoConfig, SeatIndex } from '../game/classicLudoEngine';
import { buildDuelShareUrl, generateDuelId, generateDuelSeed } from '../game/duel';
import { copyTextToClipboard } from '../game/share';
import { ClassicLudoFormat } from '../game/types';

interface ClassicLudoSetupModalProps {
  playerName: string;
  initialConfig?: ClassicLudoMatchConfig;
  onStartMatch: (config: ClassicLudoMatchConfig) => void;
  onOpenLiveRoom?: () => void;
  onClose: () => void;
}

const FORMAT_OPTIONS: Array<{ id: ClassicLudoFormat; label: string; subtitle: string }> = [
  { id: '1v1', label: '1v1 Duel', subtitle: 'Red vs Yellow · 2 Players' },
  { id: '2v2', label: '2v2 Teams', subtitle: 'Red+Yellow vs Green+Blue' },
  { id: '3p', label: '3 Players', subtitle: 'Red, Green & Yellow' },
  { id: '4p', label: '4 Players', subtitle: 'Full 4-Corner Free-For-All' },
];

const SEAT_DISPLAY: Record<SeatIndex, { name: string; swatch: string }> = {
  0: { name: 'Red (Seat 1)', swatch: 'bg-red-500' },
  1: { name: 'Green (Seat 2)', swatch: 'bg-emerald-500' },
  2: { name: 'Yellow (Seat 3)', swatch: 'bg-amber-400' },
  3: { name: 'Blue (Seat 4)', swatch: 'bg-blue-500' },
};

export function ClassicLudoSetupModal({
  playerName,
  initialConfig,
  onStartMatch,
  onOpenLiveRoom,
  onClose,
}: ClassicLudoSetupModalProps) {
  const [config, setConfig] = useState<ClassicLudoMatchConfig>(
    () => initialConfig ?? createDefaultClassicLudoConfig('4p')
  );
  const [copiedInvite, setCopiedInvite] = useState(false);

  const activeSeats: SeatIndex[] =
    config.format === '1v1'
      ? [0, 2]
      : config.format === '3p'
      ? [0, 1, 2]
      : [0, 1, 2, 3];

  const handleSelectFormat = (fmt: ClassicLudoFormat) => {
    setConfig((prev) => ({
      ...prev,
      format: fmt,
    }));
  };

  const toggleSeatController = (seat: SeatIndex) => {
    if (seat === 0) return;
    setConfig((prev) => ({
      ...prev,
      seatControllers: {
        ...prev.seatControllers,
        [seat]: prev.seatControllers[seat] === 'bot' ? 'human' : 'bot',
      },
    }));
  };

  const handleInviteFriend = async () => {
    const inviteFormat: ClassicLudoFormat = config.format === '2v2' ? '2v2' : '1v1';
    const challengeUrl = buildDuelShareUrl({
      id: generateDuelId(),
      game: 'classic_ludo',
      seed: generateDuelSeed(),
      challenger: playerName.trim() || 'Friend',
      targetScore: inviteFormat === '2v2' ? 1450 : 1250,
      targetMetric: 4,
      variant: inviteFormat,
    });
    const ok = await copyTextToClipboard(challengeUrl);
    if (ok) {
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2200);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-slate-950/75 backdrop-blur-sm"
      onPointerDown={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-label="Classic Ludo Match Setup"
    >
      <div
        className="w-full max-w-lg bg-[#0D1426] border border-white/10 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[92dvh]"
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
      >
        <div className="px-6 pt-5 pb-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-white">Classic Ludo Setup</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Full 15×15 board · 2–4 Players, 2v2 Teams &amp; Computer Bots
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 overflow-y-auto space-y-5">
          {/* Format Selector */}
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-2">Match Format</label>
            <div className="grid grid-cols-2 gap-2.5">
              {FORMAT_OPTIONS.map((opt) => {
                const active = config.format === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectFormat(opt.id)}
                    className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                        : 'bg-[#080E1E] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="font-display font-bold text-sm">{opt.label}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{opt.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Seat Assignments */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-300">Seats (Tap Rivals to Toggle Bot / Friend)</span>
              {config.format === '2v2' && (
                <span className="text-[11px] font-medium text-emerald-400">Red+Yellow vs Green+Blue</span>
              )}
            </div>
            <div className="space-y-2">
              {activeSeats.map((seat) => {
                const info = SEAT_DISPLAY[seat];
                const isBot = config.seatControllers[seat] === 'bot';
                const teamLabel =
                  config.format === '2v2' ? (seat % 2 === 0 ? 'Team A' : 'Team B') : null;

                return (
                  <div
                    key={seat}
                    className="px-3.5 py-2.5 rounded-xl bg-[#080E1E] border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${info.swatch}`} />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {seat === 0 ? `${playerName || 'You'} · Red` : info.name}
                        </div>
                        {teamLabel && (
                          <div className="text-[11px] text-slate-400">{teamLabel}</div>
                        )}
                      </div>
                    </div>

                    {seat === 0 ? (
                      <span className="text-xs font-semibold text-amber-400 inline-flex items-center gap-1 whitespace-nowrap">
                        <User className="w-3.5 h-3.5" />
                        <span>You</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleSeatController(seat)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                          isBot
                            ? 'bg-slate-800 hover:bg-slate-700 text-sky-300'
                            : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-400/40'
                        }`}
                      >
                        {isBot ? <Bot className="w-3.5 h-3.5" /> : <Users className="w-3.5 h-3.5" />}
                        <span>{isBot ? 'Computer Bot' : 'Pass & Play'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="pt-2 space-y-2.5">
            <button
              type="button"
              onClick={() => onStartMatch(config)}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Start {FORMAT_OPTIONS.find((f) => f.id === config.format)?.label} Match</span>
            </button>

            <button
              type="button"
              onClick={handleInviteFriend}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedInvite ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Invite Link Copied ({config.format === '2v2' ? '2v2' : '1v1'})</span>
                </>
              ) : (
                <>
                  <Swords className="w-4 h-4 text-amber-400" />
                  <span>Copy Friend Duel Link ({config.format === '2v2' ? '2v2' : '1v1'})</span>
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                </>
              )}
            </button>

            {onOpenLiveRoom && (
              <button
                type="button"
                onClick={onOpenLiveRoom}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Create / Join Live PvP Room (WebSocket)</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
