import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Eye,
  Loader2,
  User,
  Users,
  X,
} from 'lucide-react';
import { formatCoins, MIN_BOOT } from '../engine/economy';
import { getSavedDisplayName } from '../hooks/useMultiplayerRoom';
import type { PublicRoomPreview, RoomRole } from '../multiplayer/types';

interface JoinRoomModalProps {
  open: boolean;
  initialCode: string;
  serverError: string | null;
  connecting: boolean;
  onFetchPreview: (code: string) => Promise<PublicRoomPreview>;
  onJoin: (code: string, displayName: string, role: RoomRole) => void;
  onClose: () => void;
}

const DIFF_LABEL: Record<string, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

export const JoinRoomModal: React.FC<JoinRoomModalProps> = ({
  open,
  initialCode,
  serverError,
  connecting,
  onFetchPreview,
  onJoin,
  onClose,
}) => {
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [displayName, setDisplayName] = useState(() => getSavedDisplayName());
  const [role, setRole] = useState<RoomRole>('player');
  const [preview, setPreview] = useState<PublicRoomPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  useEffect(() => {
    if (!open) return;
    const clean = initialCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    setCode(clean);
    setRole('player');
  }, [open, initialCode]);

  useEffect(() => {
    if (!open) return;
    const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 4) {
      setPreview(null);
      setLoadingPreview(false);
      return;
    }

    let cancelled = false;
    setLoadingPreview(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await onFetchPreview(clean);
        if (cancelled) return;
        setPreview(res);
        // Auto-select Guest if room is full or already playing
        if (
          res.exists &&
          (res.phase === 'playing' || (res.openSeats ?? 0) <= 0)
        ) {
          setRole('guest');
        }
      } catch {
        if (!cancelled) setPreview(null);
      } finally {
        if (!cancelled) setLoadingPreview(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, code, onFetchPreview]);

  if (!open) return null;

  const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const roomFound = Boolean(preview?.exists);
  const canJoinAsPlayer =
    !preview ||
    !preview.exists ||
    (preview.phase === 'lobby' && (preview.openSeats ?? 0) > 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (cleanCode.length < 4) return;
    const effectiveRole: RoomRole = canJoinAsPlayer ? role : 'guest';
    onJoin(cleanCode, displayName, effectiveRole);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Join Getaway Room"
        className="relative z-10 w-full max-w-md rounded-2xl bg-[#111714] border border-amber-200/20 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-800/90">
          <div>
            <h2 className="font-display text-lg font-bold text-amber-100">
              Join Online Table
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Enter as a seated Player or watch live as a Guest
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close join dialog"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Room Code Input */}
          <div>
            <label
              htmlFor="join-room-code"
              className="block text-xs font-semibold text-stone-200 mb-1.5"
            >
              Room Code
            </label>
            <input
              id="join-room-code"
              type="text"
              value={code}
              onChange={(e) =>
                setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))
              }
              placeholder="e.g. K7M2"
              autoComplete="off"
              className="w-full rounded-xl bg-stone-950 border border-stone-700/80 focus:border-amber-400 focus:outline-none px-3.5 py-2.5 text-center font-mono-tabular text-lg font-bold tracking-[0.25em] text-amber-200 placeholder:text-stone-600 placeholder:tracking-normal placeholder:font-normal placeholder:text-sm"
            />
          </div>

          {/* Live Room Status Preview */}
          {cleanCode.length >= 4 && (
            <div className="rounded-xl border border-stone-800 bg-stone-950/70 px-3.5 py-2.5 text-xs">
              {loadingPreview ? (
                <div className="flex items-center gap-2 text-stone-400">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                  <span>Checking room {cleanCode}...</span>
                </div>
              ) : roomFound && preview ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-emerald-300">
                      {preview.gameType === 'rung'
                        ? `Rung (${preview.rungVariant === 'double_sar' ? 'Double Sar' : 'Single Sar'})`
                        : 'Getaway'}{' '}
                      · Room {preview.code} ·{' '}
                      {preview.phase === 'lobby'
                        ? 'Waiting in Lobby'
                        : 'Hand in Progress'}
                    </span>
                    <span className="font-mono-tabular text-stone-300">
                      {preview.filledSeats}/{preview.maxPlayers} seats
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-stone-400">
                    <span>Host: {preview.hostName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular text-amber-300/90">
                      Boot {formatCoins(preview.bootAmount ?? MIN_BOOT)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Difficulty: {DIFF_LABEL[preview.difficulty ?? 'medium']}
                    </span>
                    {(preview.guestCount ?? 0) > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {preview.guestCount}{' '}
                          {preview.guestCount === 1 ? 'guest' : 'guests'}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-red-300">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Room &ldquo;{cleanCode}&rdquo; not found or expired.</span>
                </div>
              )}
            </div>
          )}

          {/* Display Name */}
          <div>
            <label
              htmlFor="join-display-name"
              className="block text-xs font-semibold text-stone-200 mb-1.5"
            >
              Your Name
            </label>
            <input
              id="join-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value.slice(0, 18))}
              placeholder="Enter your name"
              maxLength={18}
              className="w-full rounded-xl bg-stone-950 border border-stone-700/80 focus:border-amber-400 focus:outline-none px-3.5 py-2.5 text-sm text-stone-100 placeholder:text-stone-500"
            />
          </div>

          {/* Role Picker: Player vs Guest */}
          <div>
            <span className="block text-xs font-semibold text-stone-200 mb-1.5">
              Enter Room As
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!canJoinAsPlayer}
                onClick={() => setRole('player')}
                className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors ${
                  !canJoinAsPlayer
                    ? 'border-stone-800 bg-stone-950/40 text-stone-600 cursor-not-allowed'
                    : role === 'player'
                    ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                    : 'border-stone-800 bg-stone-950/70 text-stone-300 hover:border-stone-600'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <User className="w-3.5 h-3.5" />
                  <span>Player</span>
                </div>
                <span className="text-[11px] leading-snug opacity-80">
                  {!canJoinAsPlayer
                    ? preview?.phase === 'playing'
                      ? 'Hand active (watch now)'
                      : 'All seats currently full'
                    : 'Take an open seat & play cards'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setRole('guest')}
                className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors ${
                  role === 'guest' || !canJoinAsPlayer
                    ? 'border-sky-400 bg-sky-500/15 text-sky-100'
                    : 'border-stone-800 bg-stone-950/70 text-stone-300 hover:border-stone-600'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <Eye className="w-3.5 h-3.5" />
                  <span>Guest</span>
                </div>
                <span className="text-[11px] leading-snug opacity-80">
                  Watcher only · live table view, hands hidden
                </span>
              </button>
            </div>
          </div>

          {serverError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-300" />
              <span>{serverError}</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-stone-700 text-xs font-semibold text-stone-300 hover:bg-stone-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                connecting ||
                cleanCode.length < 4 ||
                (preview !== null && !preview.exists)
              }
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 text-xs font-bold transition-colors whitespace-nowrap"
            >
              {connecting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Connecting...
                </>
              ) : (
                <>
                  <Users className="w-3.5 h-3.5" />
                  {canJoinAsPlayer && role === 'player'
                    ? 'Enter as Player'
                    : 'Watch as Guest'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
