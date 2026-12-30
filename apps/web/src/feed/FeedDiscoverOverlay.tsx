import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Clock,
  GitFork,
  Hash,
  Play,
  Search,
  Sparkles,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  normalizeHashtag,
  type FeedGameCardDTO,
  type FeedTagSummaryDTO,
} from '@crickiq/shared';
import { resolveAppHref } from '../services/native-routes';
import { fetchFeed } from './feed-api';
import { FeedResultsGrid } from './FeedResultsGrid';

export type DiscoverMode = 'search' | 'tag' | 'creator' | 'saved' | 'mine' | 'remixes';

export interface FeedActiveFilter {
  q?: string;
  tag?: string;
  creator?: string;
  remixedFrom?: string;
  saved?: boolean;
  mine?: boolean;
  mode?: 'live' | 'video' | 'playable';
  category?: string;
  label: string;
}

export interface FeedDiscoverOverlayProps {
  open: boolean;
  mode: DiscoverMode;
  initialQuery?: string;
  activeTag?: string | null;
  activeCreator?: string | null;
  activeRemixedFrom?: string | null;
  popularTags: FeedTagSummaryDTO[];
  onClose: () => void;
  onChangeMode: (next: {
    mode: DiscoverMode;
    q?: string;
    tag?: string;
    creator?: string;
    remixedFrom?: string;
  }) => void;
  onLaunchFilteredFeed: (params: {
    filter: FeedActiveFilter | null;
    startGameId?: string;
    items?: FeedGameCardDTO[];
    total?: number;
  }) => void;
  onToggleFollowCreator?: (handle: string, currentlyFollowing: boolean) => Promise<void>;
}

const RECENT_SEARCHES_KEY = 'gamepad_feed_recent_searches';
const MAX_RECENT_SEARCHES = 6;

type QuickFilterId = 'all' | 'live' | 'video' | 'saved' | 'arcade' | 'puzzles' | 'board';

function readRecentSearches(): string[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, MAX_RECENT_SEARCHES)
      : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(query: string): string[] {
  const cleaned = query.trim().slice(0, 60);
  if (!cleaned) return readRecentSearches();
  const prev = readRecentSearches().filter((item) => item.toLowerCase() !== cleaned.toLowerCase());
  const next = [cleaned, ...prev].slice(0, MAX_RECENT_SEARCHES);
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

function formatCompact(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.max(0, n));
}

export function FeedDiscoverOverlay({
  open,
  mode,
  initialQuery = '',
  activeTag = null,
  activeCreator = null,
  activeRemixedFrom = null,
  popularTags,
  onClose,
  onChangeMode,
  onLaunchFilteredFeed,
  onToggleFollowCreator,
}: FeedDiscoverOverlayProps) {
  const [queryInput, setQueryInput] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [quickFilter, setQuickFilter] = useState<QuickFilterId>('all');
  const [results, setResults] = useState<FeedGameCardDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [localTags, setLocalTags] = useState<FeedTagSummaryDTO[]>(popularTags);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => readRecentSearches());
  const [followBusy, setFollowBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (popularTags.length > 0) setLocalTags(popularTags);
  }, [popularTags]);

  useEffect(() => {
    if (!open) return;
    setQueryInput(initialQuery);
    setDebouncedQuery(initialQuery);
    setRecentSearches(readRecentSearches());
    if (mode === 'search') {
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open, mode, initialQuery]);

  // Reset quick filter when switching away from search
  useEffect(() => {
    if (mode !== 'search') {
      setQuickFilter('all');
    }
  }, [mode]);

  // Debounce search query (180ms)
  useEffect(() => {
    if (!open || mode !== 'search') return;
    const t = window.setTimeout(() => {
      setDebouncedQuery(queryInput.trim());
    }, 180);
    return () => window.clearTimeout(t);
  }, [open, mode, queryInput]);

  // Escape closes overlay
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const effectiveModeFilter: 'live' | 'video' | undefined =
    mode === 'search' && (quickFilter === 'live' || quickFilter === 'video')
      ? quickFilter
      : undefined;
  const effectiveCategory: string | undefined =
    mode === 'search' &&
    (quickFilter === 'arcade' || quickFilter === 'puzzles' || quickFilter === 'board')
      ? quickFilter
      : undefined;
  const effectiveSaved = mode === 'saved' || (mode === 'search' && quickFilter === 'saved');
  const effectiveMine = mode === 'mine';
  const effectiveRemixedFrom =
    mode === 'remixes' && activeRemixedFrom ? activeRemixedFrom.trim().toLowerCase() : undefined;
  const effectiveTag = mode === 'tag' && activeTag ? normalizeHashtag(activeTag) : undefined;
  const effectiveCreator = mode === 'creator' && activeCreator ? activeCreator : undefined;
  const effectiveQuery = mode === 'search' && debouncedQuery ? debouncedQuery : undefined;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    void fetchFeed({
      tab: 'for-you',
      cursor: 0,
      limit: 100,
      q: effectiveQuery,
      tag: effectiveTag,
      creator: effectiveCreator,
      remixedFrom: effectiveRemixedFrom,
      saved: effectiveSaved,
      mine: effectiveMine,
      mode: effectiveModeFilter,
      category: effectiveCategory,
      includeTags: true,
    }).then((res) => {
      if (cancelled) return;
      setResults(res.data.items);
      setTotal(res.data.total);
      if (res.data.popularTags && res.data.popularTags.length > 0) {
        setLocalTags(res.data.popularTags);
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [
    open,
    effectiveQuery,
    effectiveTag,
    effectiveCreator,
    effectiveRemixedFrom,
    effectiveSaved,
    effectiveMine,
    effectiveModeFilter,
    effectiveCategory,
  ]);

  const combinedPlays = useMemo(
    () => results.reduce((sum, item) => sum + (item.stats.plays || 0), 0),
    [results]
  );

  const creatorFollowing = useMemo(() => {
    if (mode !== 'creator' || results.length === 0) return false;
    return results.some((g) => g.viewer.following);
  }, [mode, results]);

  const creatorDisplayName = useMemo(() => {
    if (mode !== 'creator' || results.length === 0) return activeCreator || 'Creator';
    return results[0]?.creatorName || activeCreator || 'Creator';
  }, [mode, results, activeCreator]);

  const buildCurrentFilter = useCallback((): FeedActiveFilter | null => {
    if (mode === 'remixes' && effectiveRemixedFrom) {
      return { remixedFrom: effectiveRemixedFrom, label: `Remixes of ${effectiveRemixedFrom}` };
    }
    if (mode === 'mine') {
      return { mine: true, label: 'My Remixes' };
    }
    if (mode === 'tag' && effectiveTag) {
      return { tag: effectiveTag, label: `#${effectiveTag}` };
    }
    if (mode === 'creator' && effectiveCreator) {
      return { creator: effectiveCreator, label: effectiveCreator };
    }
    if (effectiveSaved) {
      return { saved: true, label: 'Saved' };
    }
    if (effectiveQuery) {
      return {
        q: effectiveQuery,
        mode: effectiveModeFilter,
        category: effectiveCategory,
        label: `Search: "${effectiveQuery}"`,
      };
    }
    if (effectiveModeFilter) {
      return {
        mode: effectiveModeFilter,
        label: effectiveModeFilter === 'live' ? 'Live Games' : 'Video Clips',
      };
    }
    if (effectiveCategory) {
      const cap = effectiveCategory.charAt(0).toUpperCase() + effectiveCategory.slice(1);
      return { category: effectiveCategory, label: cap };
    }
    return null;
  }, [mode, effectiveRemixedFrom, effectiveTag, effectiveCreator, effectiveSaved, effectiveQuery, effectiveModeFilter, effectiveCategory]);

  const handleLaunchGame = (game: FeedGameCardDTO) => {
    if (mode === 'search' && queryInput.trim()) {
      setRecentSearches(saveRecentSearch(queryInput));
    }
    onLaunchFilteredFeed({
      filter: buildCurrentFilter(),
      startGameId: game.id,
      items: results,
      total,
    });
  };

  const handleSwipeAll = () => {
    if (results.length === 0) return;
    if (mode === 'search' && queryInput.trim()) {
      setRecentSearches(saveRecentSearch(queryInput));
    }
    onLaunchFilteredFeed({
      filter: buildCurrentFilter(),
      startGameId: results[0]?.id,
      items: results,
      total,
    });
  };

  const handleFollowToggle = async () => {
    if (!effectiveCreator || !onToggleFollowCreator || followBusy) return;
    setFollowBusy(true);
    try {
      await onToggleFollowCreator(effectiveCreator, creatorFollowing);
      setResults((prev) =>
        prev.map((item) =>
          item.creatorHandle === effectiveCreator
            ? { ...item, viewer: { ...item.viewer, following: !creatorFollowing } }
            : item
        )
      );
    } finally {
      setFollowBusy(false);
    }
  };

  const handleRemoveRecent = (term: string) => {
    const next = recentSearches.filter((t) => t !== term);
    setRecentSearches(next);
    try {
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Discover games"
      className="fixed inset-0 z-50 flex flex-col bg-[var(--gp-feed-bg)] text-[var(--gp-feed-text)] overflow-hidden"
    >
      {/* Sticky Top Bar */}
      <header className="shrink-0 border-b border-[var(--gp-feed-border)] bg-[var(--gp-feed-surface)]/95 backdrop-blur-xl px-3 sm:px-6 py-3 pt-safe">
        <div className="max-w-7xl mx-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to feed"
            className="w-10 h-10 rounded-full bg-[var(--gp-feed-surface-2)] border border-[var(--gp-feed-border)] text-[var(--gp-feed-text)] flex items-center justify-center shrink-0 cursor-pointer hover:border-[#08BCEB]/60 active:scale-95 transition-transform"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {mode === 'search' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setDebouncedQuery(queryInput.trim());
                if (queryInput.trim()) {
                  setRecentSearches(saveRecentSearch(queryInput));
                }
              }}
              className="relative flex-1 min-w-0"
            >
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--gp-feed-muted)]" />
              <input
                ref={inputRef}
                type="search"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="Search games, #hashtags, or @creators…"
                aria-label="Search games, hashtags, or creators"
                className="w-full h-11 pl-10 pr-10 rounded-2xl bg-[var(--gp-feed-bg)] border border-[var(--gp-feed-border)] focus:border-[#08BCEB] focus:outline-none text-sm font-medium text-[var(--gp-feed-text)] placeholder:text-[var(--gp-feed-muted)]"
              />
              {queryInput && (
                <button
                  type="button"
                  onClick={() => {
                    setQueryInput('');
                    setDebouncedQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[var(--gp-feed-surface-2)] flex items-center justify-center text-[var(--gp-feed-muted)] hover:text-[var(--gp-feed-text)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>
          ) : (
            <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#08BCEB]/15 border border-[#08BCEB]/40 text-[#08BCEB] flex items-center justify-center shrink-0">
                  {mode === 'tag' ? (
                    <Hash className="w-5 h-5" />
                  ) : mode === 'saved' ? (
                    <Bookmark className="w-5 h-5 text-[#FFC21C]" />
                  ) : mode === 'mine' || mode === 'remixes' ? (
                    <GitFork className="w-5 h-5 text-[#7CEEFF]" />
                  ) : (
                    <Sparkles className="w-5 h-5" />
                  )}
                </span>
                <div className="min-w-0">
                  <h2 className="gp-feed-display text-base sm:text-lg font-extrabold truncate m-0 leading-tight">
                    {mode === 'tag'
                      ? `#${effectiveTag}`
                      : mode === 'saved'
                        ? 'Saved Games'
                        : mode === 'mine'
                          ? 'My Remixes'
                          : mode === 'remixes'
                            ? `Remixes of ${effectiveRemixedFrom}`
                            : effectiveCreator}
                  </h2>
                  <p className="text-[11px] text-[var(--gp-feed-muted)] gp-feed-mono m-0">
                    {total} {total === 1 ? 'game' : 'games'} · {formatCompact(combinedPlays)} plays
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onChangeMode({ mode: 'search', q: '' })}
                aria-label="Open search"
                className="w-10 h-10 rounded-full bg-[var(--gp-feed-surface-2)] border border-[var(--gp-feed-border)] text-[var(--gp-feed-text)] flex items-center justify-center shrink-0 cursor-pointer hover:border-[#08BCEB]/60"
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onChangeMode({ mode: 'mine' })}
                className="min-h-[34px] px-3.5 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors bg-[var(--gp-feed-surface)] border-[#08BCEB]/40 text-[#7CEEFF] hover:bg-[#08BCEB]/15 inline-flex items-center gap-1"
              >
                <GitFork className="w-3 h-3" />
                My Remixes
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 pb-10">
        <div className="max-w-7xl mx-auto flex flex-col gap-4">
          {/* Context Banner for Hashtag / Creator / Saved */}
          {mode !== 'search' && (
            <section className="rounded-3xl bg-[var(--gp-feed-surface)] border border-[var(--gp-feed-border)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <h1 className="gp-feed-display text-2xl sm:text-3xl font-extrabold tracking-tight m-0 text-[var(--gp-feed-text)]">
                  {mode === 'tag'
                    ? `#${effectiveTag}`
                    : mode === 'saved'
                      ? 'Your Saved Games'
                      : mode === 'mine'
                        ? 'My Remixes & Creations'
                        : mode === 'remixes'
                          ? `Remixes of ${effectiveRemixedFrom}`
                          : creatorDisplayName}
                </h1>
                <p className="text-xs sm:text-sm text-[var(--gp-feed-muted)] mt-1 m-0">
                  {mode === 'tag'
                    ? `Swipe through all ${total} instant-play games tagged #${effectiveTag}.`
                    : mode === 'saved'
                      ? 'Bookmarked games stay ready for instant replay across sessions.'
                      : mode === 'mine'
                        ? 'All your saved Private, Friends, and Public remixes in one place.'
                        : mode === 'remixes'
                          ? `All ${total} public community ${total === 1 ? 'remix' : 'remixes'} inspired by ${effectiveRemixedFrom}.`
                          : `${effectiveCreator} · ${total} published ${total === 1 ? 'game' : 'games'} · ${formatCompact(combinedPlays)} total plays`}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {mode === 'mine' && (
                  <a
                    href={resolveAppHref('/studio?tab=my-remixes')}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[var(--gp-feed-surface-2)] border border-[var(--gp-feed-border)] text-[var(--gp-feed-text)] text-xs sm:text-sm font-extrabold no-underline hover:border-[#08BCEB]/60"
                  >
                    <Sparkles className="w-4 h-4 text-[#08BCEB]" />
                    Manage in Studio
                  </a>
                )}

                {mode === 'remixes' && effectiveRemixedFrom && (
                  <a
                    href={resolveAppHref(`/studio?remix=${encodeURIComponent(effectiveRemixedFrom)}`)}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-[var(--gp-feed-surface-2)] border border-[#08BCEB]/50 text-[#7CEEFF] text-xs sm:text-sm font-extrabold no-underline hover:bg-[#08BCEB]/15"
                  >
                    <GitFork className="w-4 h-4" />
                    Remix This Game
                  </a>
                )}

                {mode === 'creator' && effectiveCreator && onToggleFollowCreator && (
                  <button
                    type="button"
                    disabled={followBusy}
                    onClick={() => void handleFollowToggle()}
                    className={`inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-extrabold border cursor-pointer active:scale-95 transition-transform ${
                      creatorFollowing
                        ? 'bg-[var(--gp-feed-surface-2)] border-[var(--gp-feed-border)] text-[var(--gp-feed-text)]'
                        : 'bg-white border-white text-[#070B1E]'
                    }`}
                  >
                    {creatorFollowing ? (
                      <>
                        <UserCheck className="w-4 h-4" />
                        Following
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" />
                        Follow
                      </>
                    )}
                  </button>
                )}

                {results.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSwipeAll}
                    className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-[#08BCEB] hover:bg-[#2BE4FF] text-[#070B1E] gp-feed-display font-extrabold text-xs sm:text-sm cursor-pointer active:scale-95 transition-transform gp-feed-cta-shadow whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {mode === 'tag'
                      ? `Swipe #${effectiveTag} Feed`
                      : mode === 'saved'
                        ? 'Swipe Saved Feed'
                        : mode === 'mine'
                          ? 'Swipe My Remixes'
                          : mode === 'remixes'
                            ? 'Swipe Remixes Feed'
                            : 'Swipe Creator Feed'}
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Search Quick Filter Pills */}
          {mode === 'search' && (
            <div className="flex items-center gap-2 overflow-x-auto gp-no-scrollbar pb-0.5">
              {(
                [
                  ['all', 'All'],
                  ['live', 'Live'],
                  ['video', 'Video Clips'],
                  ['saved', 'Saved'],
                  ['arcade', 'Arcade'],
                  ['puzzles', 'Puzzles'],
                  ['board', 'Board'],
                ] as const
              ).map(([id, label]) => {
                const active = quickFilter === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setQuickFilter(id)}
                    className={`min-h-[34px] px-3.5 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#08BCEB] border-[#08BCEB] text-[#070B1E]'
                        : 'bg-[var(--gp-feed-surface)] border-[var(--gp-feed-border)] text-[var(--gp-feed-muted)] hover:text-[var(--gp-feed-text)] hover:border-[#08BCEB]/50'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => onChangeMode({ mode: 'mine' })}
                className="min-h-[34px] px-3.5 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors bg-[var(--gp-feed-surface)] border-[#08BCEB]/40 text-[#7CEEFF] hover:bg-[#08BCEB]/15 inline-flex items-center gap-1"
              >
                <GitFork className="w-3 h-3" />
                My Remixes
              </button>
            </div>
          )}

          {/* Recent Searches */}
          {mode === 'search' && !queryInput.trim() && recentSearches.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--gp-feed-muted)]">
                <Clock className="w-3.5 h-3.5" />
                <span>Recent</span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {recentSearches.map((term) => (
                  <div
                    key={term}
                    className="inline-flex items-center rounded-full bg-[var(--gp-feed-surface)] border border-[var(--gp-feed-border)] pl-3 pr-1.5 py-1 gap-1"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setQueryInput(term);
                        setDebouncedQuery(term);
                      }}
                      className="text-xs font-semibold text-[var(--gp-feed-text)] hover:text-[#08BCEB] bg-transparent border-0 p-0 cursor-pointer"
                    >
                      {term}
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove recent search ${term}`}
                      onClick={() => handleRemoveRecent(term)}
                      className="w-5 h-5 rounded-full hover:bg-[var(--gp-feed-surface-2)] flex items-center justify-center text-[var(--gp-feed-muted)] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onChangeMode({ mode: 'mine' })}
                className="min-h-[34px] px-3.5 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors bg-[var(--gp-feed-surface)] border-[#08BCEB]/40 text-[#7CEEFF] hover:bg-[#08BCEB]/15 inline-flex items-center gap-1"
              >
                <GitFork className="w-3 h-3" />
                My Remixes
              </button>
            </div>
          )}

          {/* Trending #Hashtags Ribbon */}
          {localTags.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--gp-feed-muted)]">
                <Hash className="w-3.5 h-3.5 text-[#08BCEB]" />
                <span>{mode === 'tag' ? 'Explore More Tags' : 'Trending Hashtags'}</span>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto gp-no-scrollbar pb-1">
                {localTags.slice(0, 18).map((entry) => {
                  const isActive = mode === 'tag' && effectiveTag === entry.tag;
                  return (
                    <button
                      key={entry.tag}
                      type="button"
                      onClick={() => onChangeMode({ mode: 'tag', tag: entry.tag })}
                      className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[#08BCEB] border-[#08BCEB] text-[#070B1E]'
                          : 'bg-[var(--gp-feed-surface)] border-[var(--gp-feed-border)] text-[var(--gp-feed-text)] hover:border-[#08BCEB]/60'
                      }`}
                    >
                      <span>#{entry.tag}</span>
                      <span
                        className={`gp-feed-mono text-[10px] ${
                          isActive ? 'text-[#070B1E]/75' : 'text-[var(--gp-feed-muted)]'
                        }`}
                      >
                        {entry.count}
                      </span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => onChangeMode({ mode: 'mine' })}
                className="min-h-[34px] px-3.5 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors bg-[var(--gp-feed-surface)] border-[#08BCEB]/40 text-[#7CEEFF] hover:bg-[#08BCEB]/15 inline-flex items-center gap-1"
              >
                <GitFork className="w-3 h-3" />
                My Remixes
              </button>
            </div>
          )}

          {/* Results Header Row */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-xs font-bold text-[var(--gp-feed-muted)] gp-feed-mono">
              {loading
                ? 'Searching catalog…'
                : `${total} ${total === 1 ? 'result' : 'results'}${
                    effectiveQuery ? ` for “${effectiveQuery}”` : ''
                  }`}
            </span>
            {mode === 'search' && results.length > 0 && (effectiveQuery || quickFilter !== 'all') && (
              <button
                type="button"
                onClick={handleSwipeAll}
                className="inline-flex items-center gap-1.5 min-h-[32px] px-3 rounded-full bg-[#08BCEB]/15 hover:bg-[#08BCEB]/25 border border-[#08BCEB]/45 text-[#08BCEB] text-xs font-extrabold cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3 h-3 fill-current" />
                Swipe Results
              </button>
            )}
          </div>

          {/* 9:16 TikTok Results Grid */}
          <FeedResultsGrid
            items={results}
            loading={loading}
            emptyTitle={
              mode === 'saved' || effectiveSaved
                ? 'No saved games yet'
                : mode === 'mine'
                  ? 'No remixes saved yet'
                  : mode === 'remixes'
                    ? `No public remixes of ${effectiveRemixedFrom} yet`
                    : mode === 'tag'
                      ? `No games tagged #${effectiveTag}`
                      : 'No matching games found'
            }
            emptyDescription={
              mode === 'saved' || effectiveSaved
                ? 'Tap Save on any game in the feed to build your personal quick-play list.'
                : mode === 'mine'
                  ? 'Open Creator Studio to remix Cat Jump or any game. Remixes start Private so you can test before sharing.'
                  : mode === 'remixes'
                    ? 'Be the first to remix this game and publish it to the Public feed!'
                    : 'Try another keyword, remove a filter, or jump into a trending #hashtag.'
            }
            emptyAction={{
              label:
                mode === 'mine'
                  ? 'Open Studio'
                  : mode === 'remixes'
                    ? 'Remix This Game'
                    : mode === 'saved' || effectiveSaved
                      ? 'Browse All Games'
                      : 'Clear Filters',
              onClick: () => {
                if (mode === 'mine') {
                  window.location.href = resolveAppHref('/studio?tab=my-remixes');
                  return;
                }
                if (mode === 'remixes' && effectiveRemixedFrom) {
                  window.location.href = resolveAppHref(
                    `/studio?remix=${encodeURIComponent(effectiveRemixedFrom)}`
                  );
                  return;
                }
                setQueryInput('');
                setDebouncedQuery('');
                setQuickFilter('all');
                if (mode !== 'search') {
                  onChangeMode({ mode: 'search', q: '' });
                }
              },
            }}
            onSelectGame={(game) => handleLaunchGame(game)}
            onSelectTag={(tag) => onChangeMode({ mode: 'tag', tag })}
            onSelectCreator={(handle) => onChangeMode({ mode: 'creator', creator: handle })}
          />
        </div>
      </div>
    </div>
  );
}
