import { useMemo, useState } from 'react';
import { Heart, Music, Play, SearchX } from 'lucide-react';
import { normalizeHashtag, type FeedGameCardDTO } from '@crickiq/shared';
import { resolveCatalogIconUri } from '../components/hub/hub-renderer';

export interface FeedResultsGridProps {
  items: FeedGameCardDTO[];
  loading?: boolean;
  emptyTitle: string;
  emptyDescription: string;
  emptyAction?: { label: string; onClick: () => void };
  onSelectGame: (game: FeedGameCardDTO, index: number) => void;
  onSelectTag: (tag: string) => void;
  onSelectCreator?: (handle: string) => void;
}

function formatCompact(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.max(0, n));
}

function FeedResultTile({
  game,
  index,
  onSelectGame,
  onSelectTag,
  onSelectCreator,
}: {
  game: FeedGameCardDTO;
  index: number;
  onSelectGame: (game: FeedGameCardDTO, index: number) => void;
  onSelectTag: (tag: string) => void;
  onSelectCreator?: (handle: string) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const iconUri = useMemo(() => resolveCatalogIconUri(game.iconKey), [game.iconKey]);
  const [g1, g2] = game.gradient;
  const displayTags = useMemo(
    () =>
      game.tags
        .map((t) => normalizeHashtag(t))
        .filter((t) => t && t !== 'featured')
        .slice(0, 2),
    [game.tags]
  );

  const canHoverPreview =
    hovered &&
    Boolean(game.previewVideoUrl) &&
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: fine)').matches;

  return (
    <div
      role="button"
      tabIndex={0}
      data-luminous-stage="true"
      onClick={() => onSelectGame(game, index)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectGame(game, index);
        }
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={`Open ${game.name} in feed`}
      className="group relative aspect-[9/14] rounded-2xl overflow-hidden cursor-pointer border border-[var(--gp-feed-border)] hover:border-[#08BCEB]/70 transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#08BCEB] select-none bg-[#070B1E]"
      style={{
        background: `radial-gradient(circle at 50% 34%, ${g1}88 0%, ${g2}55 46%, #070B1E 100%)`,
      }}
    >
      {/* Centered 3D Studio Icon */}
      <div className="absolute inset-0 flex items-center justify-center pb-14 pointer-events-none">
        <div
          className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl flex items-center justify-center shadow-2xl border border-white/20 transition-transform duration-300 group-hover:scale-105"
          style={{ background: `linear-gradient(145deg, ${g1}, ${g2})` }}
        >
          <img
            src={iconUri}
            alt=""
            className="w-16 h-16 sm:w-20 sm:h-20 object-contain drop-shadow-xl"
            draggable={false}
          />
        </div>
      </div>

      {/* Lazy hover-only muted clip preview on pointer-fine devices */}
      {canHoverPreview && game.previewVideoUrl && (
        <video
          src={game.previewVideoUrl}
          autoPlay
          muted
          loop
          playsInline
          preload="none"
          crossOrigin="anonymous"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      )}

      {/* Subtle bottom scrim for text contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(7,11,30,0.42) 0%, rgba(7,11,30,0.0) 32%, rgba(7,11,30,0.22) 58%, rgba(7,11,30,0.92) 100%)',
        }}
      />

      {/* Top badges: visibility (when non-public) / mode + plays */}
      <div className="absolute top-2 inset-x-2 flex items-center justify-between gap-1 pointer-events-none">
        {game.visibility === 'private' ? (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-800/85 border border-white/25 text-slate-100 text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-sm">
            PRIVATE
          </span>
        ) : game.visibility === 'friends' || game.visibility === 'unlisted' ? (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/25 border border-amber-400/55 text-amber-100 text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-sm">
            FRIENDS
          </span>
        ) : game.previewMode === 'live-attract' ? (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/25 border border-emerald-400/50 text-emerald-100 text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
            LIVE
          </span>
        ) : game.previewMode === 'video-clip' ? (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#08BCEB]/25 border border-[#08BCEB]/55 text-[#B4F6FF] text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-sm">
            <Music className="w-2.5 h-2.5" />
            CLIP
          </span>
        ) : (
          <span />
        )}

        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#070B1E]/65 border border-white/15 text-white text-[10px] font-bold gp-feed-mono backdrop-blur-sm">
          <Play className="w-2.5 h-2.5 fill-current" />
          {formatCompact(game.stats.plays)}
        </span>
      </div>

      {/* Bottom metadata */}
      <div className="absolute bottom-0 inset-x-0 p-2.5 flex flex-col gap-1 text-white">
        <div className="gp-feed-display text-sm font-extrabold leading-tight line-clamp-1 drop-shadow">
          {game.name}
        </div>

        <div className="flex items-center justify-between gap-1 text-[11px] text-white/80">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectCreator?.(game.creatorHandle);
            }}
            className="truncate hover:text-[#7CEEFF] font-semibold bg-transparent border-0 p-0 text-left text-white/80 cursor-pointer"
          >
            {game.creatorHandle}
          </button>
          <span className="inline-flex items-center gap-0.5 gp-feed-mono text-[10px] text-white/80 shrink-0">
            <Heart className={`w-2.5 h-2.5 ${game.viewer.liked ? 'fill-rose-400 text-rose-400' : ''}`} />
            {formatCompact(game.stats.likes)}
          </span>
        </div>

        {displayTags.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap pt-0.5">
            {displayTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectTag(tag);
                }}
                className="px-1.5 py-0.5 rounded-md bg-white/12 hover:bg-[#08BCEB]/30 border border-white/15 hover:border-[#08BCEB]/60 text-[10px] font-bold text-[#B4F6FF] cursor-pointer transition-colors"
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function FeedResultsGrid({
  items,
  loading = false,
  emptyTitle,
  emptyDescription,
  emptyAction,
  onSelectGame,
  onSelectTag,
  onSelectCreator,
}: FeedResultsGridProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3.5">
        {Array.from({ length: 10 }).map((_, i) => (
          <div
            key={i}
            className="aspect-[9/14] rounded-2xl bg-[var(--gp-feed-surface-2)] border border-[var(--gp-feed-border)] animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-16 px-6 gap-3">
        <span className="w-12 h-12 rounded-2xl bg-[var(--gp-feed-surface-2)] border border-[var(--gp-feed-border)] flex items-center justify-center text-[#08BCEB]">
          <SearchX className="w-6 h-6" />
        </span>
        <h3 className="gp-feed-display text-lg font-extrabold text-[var(--gp-feed-text)] m-0">
          {emptyTitle}
        </h3>
        <p className="text-sm text-[var(--gp-feed-muted)] max-w-sm m-0">{emptyDescription}</p>
        {emptyAction && (
          <button
            type="button"
            onClick={emptyAction.onClick}
            className="mt-2 min-h-[42px] px-5 rounded-xl bg-[#08BCEB] hover:bg-[#2BE4FF] text-[#070B1E] font-extrabold text-sm cursor-pointer active:scale-95 transition-transform"
          >
            {emptyAction.label}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3.5">
      {items.map((game, index) => (
        <FeedResultTile
          key={game.id}
          game={game}
          index={index}
          onSelectGame={onSelectGame}
          onSelectTag={onSelectTag}
          onSelectCreator={onSelectCreator}
        />
      ))}
    </div>
  );
}
