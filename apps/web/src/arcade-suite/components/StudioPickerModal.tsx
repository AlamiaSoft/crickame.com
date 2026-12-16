import { useEffect, useState } from 'react';
import {
  fetchCommunityUgcLevels,
  recordCommunityUgcPlay,
  type CommunityUgcLevelDTO,
} from '../../services/ugc-cloud';
import type { UgcGameId } from '../game/arcadeUgc';
import { getGameLabel } from '../game/duel';

const STUDIO_GAMES: Array<{ id: UgcGameId; subtitle: string }> = [
  { id: 'ricochet', subtitle: 'Puzzle Maker' },
  { id: 'horde', subtitle: 'Sector Architect' },
  { id: 'carrom', subtitle: 'Trickshot Maker' },
  { id: 'orbit', subtitle: 'Constellation Editor' },
  { id: 'slice', subtitle: 'Shape Studio' },
  { id: 'classic_ludo', subtitle: 'House Rules Lab' },
  { id: 'ludo', subtitle: 'House Rules Lab' },
  { id: 'merge', subtitle: 'Challenge Designer' },
  { id: 'stack', subtitle: 'Challenge Designer' },
];

export interface StudioPickerModalProps {
  onClose: () => void;
  onSelectGolfMaker: () => void;
  onSelectArcadeStudio: (game: UgcGameId) => void;
  onPlayCommunityLevel?: (level: CommunityUgcLevelDTO) => void;
  onOpenAiBuilder?: () => void;
  myAiGamesCount?: number;
}

export function StudioPickerModal({
  onClose,
  onSelectGolfMaker,
  onSelectArcadeStudio,
  onPlayCommunityLevel,
  onOpenAiBuilder,
  myAiGamesCount = 0,
}: StudioPickerModalProps) {
  const [tab, setTab] = useState<'create' | 'community'>('create');
  const [communityLevels, setCommunityLevels] = useState<CommunityUgcLevelDTO[]>([]);
  const [loadingCommunity, setLoadingCommunity] = useState(false);

  useEffect(() => {
    if (tab !== 'community') return;
    let active = true;
    setLoadingCommunity(true);
    void fetchCommunityUgcLevels().then((levels) => {
      if (!active) return;
      setCommunityLevels(levels);
      setLoadingCommunity(false);
    });
    return () => {
      active = false;
    };
  }, [tab]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#0D1426] border border-white/15 rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[88dvh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">Creator Studio</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Design, test, cloud-sync, and share custom levels or house rules across 10 games.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="flex items-center gap-2 mb-4">
          <button
            type="button"
            onClick={() => setTab('create')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              tab === 'create' ? 'bg-cyan-400 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            Studio Tools (10)
          </button>
          <button
            type="button"
            onClick={() => setTab('community')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              tab === 'community' ? 'bg-cyan-400 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            Community Levels
          </button>
        </div>

        {tab === 'create' ? (
          <div className="space-y-3">
            {onOpenAiBuilder && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAiBuilder();
                }}
                className="w-full p-4 rounded-2xl bg-gradient-to-r from-cyan-500/20 via-indigo-500/15 to-emerald-500/20 hover:from-cyan-500/30 hover:to-emerald-500/30 border border-cyan-400/45 text-left cursor-pointer transition-all"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm sm:text-base font-extrabold text-white">
                    ✨ AI Game &amp; Asset Creator Studio
                  </div>
                  <span className="shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-400 text-slate-950">
                    {myAiGamesCount > 0 ? `${myAiGamesCount} Saved` : 'NEW'}
                  </span>
                </div>
                <div className="text-xs text-slate-300 mt-1">
                  Create or remix playable games, worlds, vector sprites, adaptive audio/music &amp; rules — live preview &amp; D1 cloud publish.
                </div>
              </button>
            )}
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-cyan-500/15 border border-amber-400/35 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold text-white">Creator Studio Sprite Viewer</span>
                  <span className="px-2 py-0.5 rounded-full bg-cyan-400/20 text-cyan-200 text-[10px] font-bold">
                    Standalone Tool
                  </span>
                </div>
                <div className="text-xs text-slate-300 mt-0.5">
                  Inspect 4×2 atlases frame-by-frame, test state loops &amp; hot-swap custom sprites cleanly outside live games.
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <a
                  href="/studio?tool=factory"
                  className="px-3 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-extrabold"
                >
                  Capability Remixer
                </a>
                <a
                  href="/studio?tool=sprites"
                  className="px-3.5 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-extrabold"
                >
                  Sprite Viewer
                </a>
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-900 border border-amber-400/25 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold text-white">Cat Jump</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 text-[10px] font-bold">
                    Factory V2 • Certified
                  </span>
                </div>
                <div className="text-xs text-slate-300 mt-0.5">
                  Composed from 11 Studio capabilities — preview with CoPilot Bot or launch live player arena.
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <a
                  href="/studio?factory=cat-jump"
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-cyan-200"
                >
                  Studio Preview
                </a>
                <a
                  href="/arcade/cat-jump"
                  className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold"
                >
                  Play Live
                </a>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSelectGolfMaker();
                }}
                className="p-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-emerald-400/30 text-left cursor-pointer transition-colors"
              >
                <div className="text-sm font-bold text-white">Pocket Golf — Course Maker</div>
                <div className="text-xs text-slate-400 mt-0.5">Rails, bumpers, portals &amp; par targets</div>
              </button>
              {STUDIO_GAMES.map(({ id, subtitle }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectArcadeStudio(id);
                  }}
                  className="p-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-white/10 hover:border-cyan-400/40 text-left cursor-pointer transition-colors"
                >
                  <div className="text-sm font-bold text-white">{getGameLabel(id)}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{subtitle}</div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {loadingCommunity ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Loading verified Community Levels...
              </div>
            ) : communityLevels.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No public Community Levels published yet. Unlock Creator Pass to publish yours first!
              </div>
            ) : (
              communityLevels.map((lvl) => (
                <div
                  key={lvl.id}
                  className="p-3.5 rounded-2xl bg-slate-900 border border-white/10 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">{lvl.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {lvl.gameId === 'golf' ? 'Pocket Golf' : getGameLabel(lvl.gameId as UgcGameId)} · By{' '}
                      {lvl.authorName} · {lvl.playsCount} plays
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void recordCommunityUgcPlay(lvl.id);
                      onClose();
                      onPlayCommunityLevel?.(lvl);
                    }}
                    className="shrink-0 px-3.5 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    Play
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
