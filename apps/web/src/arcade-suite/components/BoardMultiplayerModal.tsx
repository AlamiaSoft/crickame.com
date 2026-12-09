import { Check, Copy, Play, Users, Wifi, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { copyTextToClipboard } from '../game/share';
import type { GameId } from '../game/types';
import {
  connectBoardRoomWs,
  createBoardRoom,
  joinBoardRoom,
  type BoardRoomGameSlug,
  type BoardRoomSnapshot,
} from '../services/boardRoomClient';

const BOARD_GAME_OPTIONS: Array<{ slug: BoardRoomGameSlug; arcadeId: GameId; label: string }> = [
  { slug: 'classic-ludo', arcadeId: 'classic_ludo', label: 'Classic Ludo' },
  { slug: 'turbo-ludo', arcadeId: 'ludo', label: 'Turbo Ludo' },
  { slug: 'carrom-strike', arcadeId: 'carrom', label: 'Carrom Strike' },
];

export interface BoardMultiplayerModalProps {
  playerName: string;
  initialGame?: BoardRoomGameSlug;
  initialRoomCode?: string;
  onLaunchMatch: (game: GameId) => void;
  onClose: () => void;
}

export function BoardMultiplayerModal({
  playerName,
  initialGame = 'classic-ludo',
  initialRoomCode = '',
  onLaunchMatch,
  onClose,
}: BoardMultiplayerModalProps) {
  const [selectedSlug, setSelectedSlug] = useState<BoardRoomGameSlug>(initialGame);
  const [joinCode, setJoinCode] = useState(initialRoomCode.toUpperCase());
  const [roomCode, setRoomCode] = useState<string | null>(
    initialRoomCode ? initialRoomCode.toUpperCase() : null
  );
  const [inviteUrl, setInviteUrl] = useState('');
  const [snapshot, setSnapshot] = useState<BoardRoomSnapshot | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const wsRef = useRef<ReturnType<typeof connectBoardRoomWs> | null>(null);

  useEffect(() => {
    if (!roomCode) return;
    const conn = connectBoardRoomWs({
      roomCode,
      gameId: selectedSlug,
      nickname: playerName,
      onSnapshot: (snap) => {
        setSnapshot(snap);
        if (snap.phase === 'IN_MATCH') {
          const opt = BOARD_GAME_OPTIONS.find((g) => g.slug === selectedSlug);
          if (opt) onLaunchMatch(opt.arcadeId);
        }
      },
      onError: (err) => setErrorMsg(err),
    });
    wsRef.current = conn;
    return () => {
      conn.close();
      wsRef.current = null;
    };
  }, [roomCode, selectedSlug, playerName, onLaunchMatch]);

  const handleCreateRoom = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const created = await createBoardRoom({
        gameId: selectedSlug,
        privacy: 'PUBLIC',
        nickname: playerName,
      });
      setRoomCode(created.roomCode);
      setInviteUrl(created.inviteUrl);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to create room');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async () => {
    const clean = joinCode.trim().toUpperCase();
    if (clean.length < 4) {
      setErrorMsg('Enter a valid 6-character room code.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      await joinBoardRoom({ roomCode: clean, nickname: playerName });
      setRoomCode(clean);
      setInviteUrl(`${window.location.origin}/board/${selectedSlug}?room=${encodeURIComponent(clean)}`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not join room');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyInvite = async () => {
    const link = inviteUrl || `${window.location.origin}/board/${selectedSlug}?room=${roomCode || ''}`;
    if (await copyTextToClipboard(link)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="w-full max-w-md bg-[#0D1426] border border-white/15 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-white flex items-center gap-2">
              <Wifi className="w-4 h-4 text-emerald-400" />
              <span>Live Board Room (PvP)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Real-time Cloudflare Durable Object lobbies for Classic Ludo, Turbo Ludo &amp; Carrom.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
            aria-label="Close Live Room modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {BOARD_GAME_OPTIONS.map((opt) => (
            <button
              key={opt.slug}
              type="button"
              disabled={Boolean(roomCode)}
              onClick={() => setSelectedSlug(opt.slug)}
              className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                selectedSlug === opt.slug
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
              } ${roomCode ? 'opacity-70 cursor-default' : 'cursor-pointer'}`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        {!roomCode ? (
          <div className="space-y-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCreateRoom()}
              className="w-full min-h-[46px] rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>{busy ? 'Creating Room...' : 'Create Live Room'}</span>
            </button>

            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={10}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ROOM CODE"
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-slate-900 border border-white/15 text-sm font-mono text-white uppercase tracking-wider outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleJoinRoom()}
                className="min-h-[42px] px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Join
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-900 border border-emerald-400/30">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Room Code</div>
                <div className="font-mono text-lg font-extrabold text-emerald-300 tracking-widest">
                  {roomCode}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyInvite()}
                className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Invite'}</span>
              </button>
            </div>

            <div className="space-y-1.5">
              {(snapshot?.seats ?? []).map((seat) => (
                <div
                  key={seat.seatIndex}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-900/90 border border-white/10 text-xs"
                >
                  <span className="font-semibold text-white">
                    Seat {seat.seatIndex + 1}: {seat.playerId ? seat.nickname : 'Open Seat'}
                  </span>
                  {seat.playerId ? (
                    <span className={seat.isReady ? 'text-emerald-400 font-bold' : 'text-amber-300'}>
                      {seat.isReady ? 'Ready' : 'Waiting'}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => wsRef.current?.addBot(seat.seatIndex)}
                      className="text-sky-300 hover:underline font-semibold cursor-pointer"
                    >
                      + Add Bot
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => wsRef.current?.sendReady(true)}
                className="min-h-[42px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
              >
                Ready Up
              </button>
              <button
                type="button"
                onClick={() => wsRef.current?.startMatch()}
                className="min-h-[42px] rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Match</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
