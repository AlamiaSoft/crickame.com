import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  Flag,
  Flame,
  Gamepad2,
  GitFork,
  Hash,
  Heart,
  Home,
  LayoutGrid,
  MessageCircle,
  Moon,
  Music,
  Play,
  Search,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
  UserCheck,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { adultSound } from '@crickiq/game-engine';
import {
  normalizeHashtag,
  type FeedGameCardDTO,
  type FeedTab,
  type FeedTagSummaryDTO,
  type GameCommentDTO,
} from '@crickiq/shared';
import {
  bootPlatformBrandSkin,
  getPreferredThemeMode,
  togglePlayerThemeMode,
} from '../services/brand-skin';
import { resolveAppHref } from '../services/native-routes';
import {
  fetchFeed,
  fetchGameComments,
  fetchGameLeaderboard,
  postGameComment,
  recordFeedEvent,
  reportGame,
  toggleCreatorFollow,
  toggleGameBookmark,
  toggleGameLike,
  type FeedLeaderboardEntry,
} from './feed-api';
import { resolveFeedSlotRole } from './feed-bridge';
import {
  FeedDiscoverOverlay,
  type DiscoverMode,
  type FeedActiveFilter,
} from './FeedDiscoverOverlay';
import { UniversalFeedPlayer } from './UniversalFeedPlayer';

type DrawerMode = 'none' | 'comments' | 'leaderboard' | 'report';

interface SessionSummary {
  nickname: string;
  streak: number;
  credits: number;
}

interface HeartBurst {
  id: number;
  x: number;
  y: number;
}

interface DiscoverState {
  open: boolean;
  mode: DiscoverMode;
  q: string;
  tag: string | null;
  creator: string | null;
  remixedFrom: string | null;
}

const SWIPE_HINT_KEY = 'gamepad_feed_swipe_hint_seen';
const FEED_SWR_CACHE_KEY = 'gamepad_feed_swr_v1';
const FEED_SWR_MAX_AGE_MS = 24 * 60 * 60 * 1000;

interface FeedSwrCache {
  items: FeedGameCardDTO[];
  total: number;
  popularTags: FeedTagSummaryDTO[];
  savedAt: number;
}

function readSwrFeedCache(): FeedSwrCache | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(FEED_SWR_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FeedSwrCache;
    if (
      !parsed ||
      !Array.isArray(parsed.items) ||
      parsed.items.length === 0 ||
      typeof parsed.savedAt !== 'number' ||
      Date.now() - parsed.savedAt > FEED_SWR_MAX_AGE_MS
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeSwrFeedCache(items: FeedGameCardDTO[], total: number, popularTags: FeedTagSummaryDTO[]): void {
  if (typeof localStorage === 'undefined' || items.length === 0) return;
  try {
    const payload: FeedSwrCache = {
      items: items.slice(0, 24),
      total,
      popularTags,
      savedAt: Date.now(),
    };
    localStorage.setItem(FEED_SWR_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

function readInitialUrlContext(): {
  pinnedSlug: string | null;
  activeFilter: FeedActiveFilter | null;
  discover: DiscoverState;
} {
  const defaultDiscover: DiscoverState = {
    open: false,
    mode: 'search',
    q: '',
    tag: null,
    creator: null,
    remixedFrom: null,
  };
  if (typeof window === 'undefined') {
    return { pinnedSlug: null, activeFilter: null, discover: defaultDiscover };
  }
  const sp = new URLSearchParams(window.location.search);
  const rawGame = sp.get('game') || sp.get('g');
  const pinnedSlug = rawGame ? rawGame.trim().toLowerCase() : null;
  const rawQ = (sp.get('q') || '').trim();
  const rawTag = normalizeHashtag(sp.get('tag') || '');
  const rawCreator = (sp.get('creator') || '').trim().toLowerCase();
  const normCreator = rawCreator ? (rawCreator.startsWith('@') ? rawCreator : `@${rawCreator}`) : '';
  const rawRemixedFrom = (sp.get('remixedFrom') || '').trim().toLowerCase();
  const saved = sp.get('saved') === '1' || sp.get('saved') === 'true';
  const mine = sp.get('mine') === '1' || sp.get('mine') === 'true';

  if (rawRemixedFrom) {
    const filter: FeedActiveFilter = {
      remixedFrom: rawRemixedFrom,
      label: `Remixes of ${rawRemixedFrom}`,
    };
    return {
      pinnedSlug,
      activeFilter: pinnedSlug ? filter : null,
      discover: {
        open: !pinnedSlug,
        mode: 'remixes',
        q: '',
        tag: null,
        creator: null,
        remixedFrom: rawRemixedFrom,
      },
    };
  }
  if (mine) {
    const filter: FeedActiveFilter = { mine: true, label: 'My Remixes' };
    return {
      pinnedSlug,
      activeFilter: pinnedSlug ? filter : null,
      discover: {
        open: !pinnedSlug,
        mode: 'mine',
        q: '',
        tag: null,
        creator: null,
        remixedFrom: null,
      },
    };
  }
  if (rawTag) {
    const filter: FeedActiveFilter = { tag: rawTag, label: `#${rawTag}` };
    return {
      pinnedSlug,
      activeFilter: pinnedSlug ? filter : null,
      discover: { open: !pinnedSlug, mode: 'tag', q: '', tag: rawTag, creator: null, remixedFrom: null },
    };
  }
  if (rawQ) {
    const filter: FeedActiveFilter = { q: rawQ, label: `Search: "${rawQ}"` };
    return {
      pinnedSlug,
      activeFilter: pinnedSlug ? filter : null,
      discover: { open: !pinnedSlug, mode: 'search', q: rawQ, tag: null, creator: null, remixedFrom: null },
    };
  }
  if (normCreator) {
    const filter: FeedActiveFilter = { creator: normCreator, label: normCreator };
    return {
      pinnedSlug,
      activeFilter: pinnedSlug ? filter : null,
      discover: { open: !pinnedSlug, mode: 'creator', q: '', tag: null, creator: normCreator, remixedFrom: null },
    };
  }
  if (saved) {
    const filter: FeedActiveFilter = { saved: true, label: 'Saved' };
    return {
      pinnedSlug,
      activeFilter: pinnedSlug ? filter : null,
      discover: { open: !pinnedSlug, mode: 'saved', q: '', tag: null, creator: null, remixedFrom: null },
    };
  }
  return { pinnedSlug, activeFilter: null, discover: defaultDiscover };
}

const REPORT_REASONS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'broken', label: 'Broken / won’t load' },
  { id: 'inappropriate', label: 'Inappropriate content' },
  { id: 'spam', label: 'Spam or misleading' },
  { id: 'copyright', label: 'Copyright issue' },
];

function formatCompact(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.max(0, n));
}

function readInitialSessionSummary(): SessionSummary | null {
  if (typeof window === 'undefined') return null;
  const s = (window as any).__SESSION_STATE__;
  if (!s?.player) return null;
  return {
    nickname: String(s.player.nickname || 'Player'),
    streak: Number(s.player.streak?.current ?? 0),
    credits: Number(s.player.wallet?.balance ?? 0),
  };
}

export function FeedApp() {
  const initialCtx = useMemo(() => readInitialUrlContext(), []);
  const initialSwr = useMemo(
    () =>
      !initialCtx.pinnedSlug && !initialCtx.activeFilter && !initialCtx.discover.open
        ? readSwrFeedCache()
        : null,
    [initialCtx.pinnedSlug, initialCtx.activeFilter, initialCtx.discover.open]
  );

  const [tab, setTab] = useState<FeedTab>('for-you');
  const [items, setItems] = useState<FeedGameCardDTO[]>(() => initialSwr?.items ?? []);
  const [totalCount, setTotalCount] = useState(() => initialSwr?.total ?? 0);
  const [popularTags, setPopularTags] = useState<FeedTagSummaryDTO[]>(
    () => initialSwr?.popularTags ?? []
  );
  const [nextCursor, setNextCursor] = useState<number | null>(null);
  const [loading, setLoading] = useState(() => initialSwr === null);
  const [offline, setOffline] = useState(false);

  const [activeFilter, setActiveFilter] = useState<FeedActiveFilter | null>(initialCtx.activeFilter);
  const [discover, setDiscover] = useState<DiscoverState>(initialCtx.discover);
  const [hearts, setHearts] = useState<HeartBurst[]>([]);
  const [showSwipeHint, setShowSwipeHint] = useState<boolean>(() => {
    if (typeof sessionStorage === 'undefined') return false;
    try {
      return sessionStorage.getItem(SWIPE_HINT_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [followSeedBusy, setFollowSeedBusy] = useState(false);

  const [activeIndex, setActiveIndex] = useState(0);
  const [engaged, setEngaged] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return adultSound.isMuted();
    } catch {
      return false;
    }
  });
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>(() => getPreferredThemeMode());
  const [hasUserInteracted, setHasUserInteracted] = useState(false);

  useEffect(() => {
    const markInteracted = () => setHasUserInteracted(true);
    window.addEventListener('pointerdown', markInteracted, { once: true, capture: true });
    window.addEventListener('keydown', markInteracted, { once: true, capture: true });
    window.addEventListener('touchstart', markInteracted, { once: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', markInteracted, true);
      window.removeEventListener('keydown', markInteracted, true);
      window.removeEventListener('touchstart', markInteracted, true);
    };
  }, []);

  const [drawerMode, setDrawerMode] = useState<DrawerMode>('none');
  const [commentsByGame, setCommentsByGame] = useState<Record<string, GameCommentDTO[]>>({});
  const [leaderboardByGame, setLeaderboardByGame] = useState<Record<string, FeedLeaderboardEntry[]>>({});
  const [commentText, setCommentText] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [reportReason, setReportReason] = useState('broken');
  const [reportDetails, setReportDetails] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [sessionSummary, setSessionSummary] = useState<SessionSummary | null>(() =>
    readInitialSessionSummary()
  );

  const feedRef = useRef<HTMLDivElement | null>(null);
  const impressionSetRef = useRef<Set<string>>(new Set());
  const loadingMoreRef = useRef(false);
  const feedEpochRef = useRef(0);
  const skipNextFetchRef = useRef(false);
  const lastTapRef = useRef<{ time: number; gameId: string }>({ time: 0, gameId: '' });
  const singleTapTimerRef = useRef<number | null>(null);
  const heartIdRef = useRef(0);
  const [pinnedSlug, setPinnedSlug] = useState<string | null>(initialCtx.pinnedSlug);
  const engagedAtRef = useRef<number>(0);
  const engagedStateRef = useRef(engaged);
  engagedStateRef.current = engaged;
  const discoverOpenRef = useRef(discover.open);
  discoverOpenRef.current = discover.open;
  const drawerModeRef = useRef(drawerMode);
  drawerModeRef.current = drawerMode;
  const exitToFeedFnRef = useRef<() => void>(() => {});
  const closeDiscoverFnRef = useRef<() => void>(() => {});

  const clampedIndex = items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;
  const currentGame = items[clampedIndex] ?? null;
  const lookaheadGame = !engaged ? items[clampedIndex + 2] ?? null : null;
  const lookaheadVideoUrl =
    lookaheadGame &&
    lookaheadGame.previewMode === 'video-clip' &&
    lookaheadGame.previewVideoUrl
      ? lookaheadGame.previewVideoUrl
      : null;

  const dismissSwipeHint = useCallback(() => {
    setShowSwipeHint(false);
    try {
      sessionStorage.setItem(SWIPE_HINT_KEY, '1');
    } catch {
      // Ignore storage error
    }
  }, []);

  const syncUrlParams = useCallback(
    (next: { filter: FeedActiveFilter | null; discoverState?: DiscoverState; gameSlug?: string | null }) => {
      if (typeof window === 'undefined' || !window.history?.replaceState) return;
      const qs = new URLSearchParams();
      if (next.discoverState?.open) {
        if (next.discoverState.mode === 'tag' && next.discoverState.tag) {
          qs.set('tag', next.discoverState.tag);
        } else if (next.discoverState.mode === 'creator' && next.discoverState.creator) {
          qs.set('creator', next.discoverState.creator);
        } else if (next.discoverState.mode === 'remixes' && next.discoverState.remixedFrom) {
          qs.set('remixedFrom', next.discoverState.remixedFrom);
        } else if (next.discoverState.mode === 'mine') {
          qs.set('mine', '1');
        } else if (next.discoverState.mode === 'saved') {
          qs.set('saved', '1');
        } else if (next.discoverState.q.trim()) {
          qs.set('q', next.discoverState.q.trim());
        }
      } else if (next.filter) {
        if (next.filter.tag) qs.set('tag', next.filter.tag);
        if (next.filter.q) qs.set('q', next.filter.q);
        if (next.filter.creator) qs.set('creator', next.filter.creator);
        if (next.filter.remixedFrom) qs.set('remixedFrom', next.filter.remixedFrom);
        if (next.filter.mine) qs.set('mine', '1');
        if (next.filter.saved) qs.set('saved', '1');
      }
      if (next.gameSlug && !next.discoverState?.open) {
        qs.set('game', next.gameSlug);
      }
      const query = qs.toString();
      const target = query ? `${window.location.pathname}?${query}` : window.location.pathname;
      window.history.replaceState(null, '', target);
    },
    []
  );

  const openDiscover = useCallback(
    (next: { mode: DiscoverMode; q?: string; tag?: string; creator?: string; remixedFrom?: string }) => {
      setDrawerMode('none');
      const state: DiscoverState = {
        open: true,
        mode: next.mode,
        q: next.q ?? '',
        tag: next.tag ? normalizeHashtag(next.tag) : null,
        creator: next.creator ?? null,
        remixedFrom: next.remixedFrom ? next.remixedFrom.trim().toLowerCase() : null,
      };
      setDiscover(state);
      syncUrlParams({ filter: activeFilter, discoverState: state });
    },
    [activeFilter, syncUrlParams]
  );

  const closeDiscover = useCallback(() => {
    setDiscover((prev) => ({ ...prev, open: false }));
    syncUrlParams({ filter: activeFilter, gameSlug: pinnedSlug });
  }, [activeFilter, pinnedSlug, syncUrlParams]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2600);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    bootPlatformBrandSkin();
    const onSession = (ev: Event) => {
      const detail = (ev as CustomEvent).detail;
      if (!detail?.player) return;
      setSessionSummary({
        nickname: String(detail.player.nickname || 'Player'),
        streak: Number(detail.player.streak?.current ?? 0),
        credits: Number(detail.player.wallet?.balance ?? 0),
      });
    };
    window.addEventListener('gamepad-session-updated', onSession);
    return () => window.removeEventListener('gamepad-session-updated', onSession);
  }, []);

  useEffect(() => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }
    let cancelled = false;
    feedEpochRef.current += 1;
    loadingMoreRef.current = false;
    const isDefaultForYou = tab === 'for-you' && !pinnedSlug && !activeFilter;
    const hasWarmItems = isDefaultForYou && initialSwr !== null && items.length > 0;
    if (!hasWarmItems) {
      setLoading(true);
    }
    void fetchFeed({
      tab,
      cursor: 0,
      limit: 40,
      game: pinnedSlug,
      q: activeFilter?.q,
      tag: activeFilter?.tag,
      creator: activeFilter?.creator,
      remixedFrom: activeFilter?.remixedFrom,
      saved: activeFilter?.saved,
      mine: activeFilter?.mine,
      mode: activeFilter?.mode,
      category: activeFilter?.category,
      includeTags: true,
    }).then((res) => {
      if (cancelled) return;
      setItems(res.data.items);
      setTotalCount(res.data.total);
      const nextTags =
        res.data.popularTags && res.data.popularTags.length > 0
          ? res.data.popularTags
          : popularTags;
      if (res.data.popularTags && res.data.popularTags.length > 0) {
        setPopularTags(res.data.popularTags);
      }
      if (isDefaultForYou && !res.offline) {
        writeSwrFeedCache(res.data.items, res.data.total, nextTags);
      }
      setNextCursor(res.data.nextCursor);
      setOffline(res.offline);
      if (!hasWarmItems) {
        setActiveIndex(0);
        setEngaged(false);
        setDrawerMode('none');
        if (feedRef.current) {
          feedRef.current.scrollTo({ top: 0, behavior: 'auto' });
        }
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [tab, pinnedSlug, activeFilter]);

  // Infinite scroll prefetch when approaching the end of loaded feed items
  useEffect(() => {
    if (loading || loadingMoreRef.current || nextCursor === null) return;
    if (clampedIndex < Math.max(0, items.length - 6)) return;

    const reqEpoch = feedEpochRef.current;
    loadingMoreRef.current = true;
    void fetchFeed({
      tab,
      cursor: nextCursor,
      limit: 40,
      q: activeFilter?.q,
      tag: activeFilter?.tag,
      creator: activeFilter?.creator,
      remixedFrom: activeFilter?.remixedFrom,
      saved: activeFilter?.saved,
      mine: activeFilter?.mine,
      mode: activeFilter?.mode,
      category: activeFilter?.category,
    })
      .then((res) => {
        if (feedEpochRef.current !== reqEpoch) return;
        setItems((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          const extra = res.data.items.filter((item) => !seen.has(item.id));
          return extra.length > 0 ? [...prev, ...extra] : prev;
        });
        setTotalCount(res.data.total);
        setNextCursor(res.data.nextCursor);
      })
      .finally(() => {
        if (feedEpochRef.current === reqEpoch) {
          loadingMoreRef.current = false;
        }
      });
  }, [clampedIndex, items.length, loading, nextCursor, tab, activeFilter]);

  // Fire impression telemetry once per game per session
  useEffect(() => {
    if (!currentGame) return;
    if (impressionSetRef.current.has(currentGame.id)) return;
    impressionSetRef.current.add(currentGame.id);
    void recordFeedEvent(currentGame.id, 'impression');
  }, [currentGame]);

  // Hydrate comments & leaderboard when context drawer or desktop companion rail displays active game
  useEffect(() => {
    if (!currentGame || engaged) return;
    const gid = currentGame.id;
    const shouldFetchDesktop =
      typeof window !== 'undefined' && window.innerWidth >= 1280;

    if (drawerMode === 'comments' || shouldFetchDesktop) {
      if (commentsByGame[gid] === undefined) {
        void fetchGameComments(gid).then((list) => {
          setCommentsByGame((prev) => ({ ...prev, [gid]: list }));
        });
      }
    }
    if (drawerMode === 'leaderboard' || shouldFetchDesktop) {
      if (leaderboardByGame[gid] === undefined) {
        void fetchGameLeaderboard(gid, currentGame.category).then((rows) => {
          setLeaderboardByGame((prev) => ({ ...prev, [gid]: rows }));
        });
      }
    }
  }, [currentGame, engaged, drawerMode, commentsByGame, leaderboardByGame]);

  const scrollToIndex = useCallback(
    (nextIdx: number) => {
      if (engaged || items.length === 0) return;
      const clamped = Math.max(0, Math.min(items.length - 1, nextIdx));
      setActiveIndex(clamped);
      const el = feedRef.current;
      if (el) {
        el.scrollTo({ top: clamped * el.clientHeight, behavior: 'smooth' });
      }
    },
    [engaged, items.length]
  );

  // Cleanup pending single-tap engage timer
  useEffect(() => {
    return () => {
      if (singleTapTimerRef.current !== null) {
        window.clearTimeout(singleTapTimerRef.current);
      }
    };
  }, []);

  // Keyboard navigation while browsing feed + global Search shortcut (/ or Ctrl/Cmd+K)
  useEffect(() => {
    if (engaged) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = Boolean(
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      );

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openDiscover({ mode: 'search', q: '' });
        return;
      }
      if (!discover.open && !isTyping && e.key === '/') {
        e.preventDefault();
        openDiscover({ mode: 'search', q: '' });
        return;
      }
      if (discover.open) return;

      if (e.key === 'Escape' && drawerMode !== 'none') {
        setDrawerMode('none');
        return;
      }
      if (drawerMode !== 'none' || isTyping) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        dismissSwipeHint();
        scrollToIndex(clampedIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        scrollToIndex(clampedIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [engaged, discover.open, drawerMode, clampedIndex, scrollToIndex, openDiscover, dismissSwipeHint]);

  const handleScroll = () => {
    if (engaged) return;
    const el = feedRef.current;
    if (!el || el.clientHeight <= 0) return;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (idx !== activeIndex && idx >= 0 && idx < items.length) {
      if (idx > 0) dismissSwipeHint();
      setActiveIndex(idx);
      setDrawerMode('none');
    }
  };

  const handleEngage = useCallback(
    (game: FeedGameCardDTO) => {
      dismissSwipeHint();
      setDrawerMode('none');
      engagedStateRef.current = true;
      setEngaged(true);
      engagedAtRef.current = Date.now();
      void recordFeedEvent(game.id, 'play_start');
      setItems((prev) =>
        prev.map((item) =>
          item.id === game.id
            ? { ...item, stats: { ...item.stats, plays: item.stats.plays + 1 } }
            : item
        )
      );
    },
    [dismissSwipeHint]
  );

  const handleExitToFeed = useCallback(() => {
    const dur = engagedAtRef.current > 0 ? Math.round((Date.now() - engagedAtRef.current) / 1000) : 0;
    engagedAtRef.current = 0;
    if (currentGame && dur > 0) {
      void recordFeedEvent(currentGame.id, 'complete', dur);
    }
    engagedStateRef.current = false;
    setEngaged(false);
  }, [currentGame]);

  exitToFeedFnRef.current = handleExitToFeed;
  closeDiscoverFnRef.current = closeDiscover;

  // Register Android hardware Back handler with JuiceKit native shell bridge
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as {
      __JUICEKIT_SHELL__?: { handleBack: () => boolean };
    };
    const prevShell = w.__JUICEKIT_SHELL__;
    const shell = {
      handleBack: (): boolean => {
        if (engagedStateRef.current) {
          exitToFeedFnRef.current();
          return true;
        }
        if (discoverOpenRef.current) {
          closeDiscoverFnRef.current();
          return true;
        }
        if (drawerModeRef.current !== 'none') {
          setDrawerMode('none');
          return true;
        }
        return prevShell?.handleBack?.() ?? false;
      },
    };
    w.__JUICEKIT_SHELL__ = shell;
    return () => {
      if (w.__JUICEKIT_SHELL__ === shell) {
        if (prevShell) w.__JUICEKIT_SHELL__ = prevShell;
        else delete w.__JUICEKIT_SHELL__;
      }
    };
  }, []);

  const handleRunComplete = useCallback(
    (_score: number, _stage?: number) => {
      if (!currentGame) return;
      const dur = engagedAtRef.current > 0 ? Math.round((Date.now() - engagedAtRef.current) / 1000) : 0;
      void recordFeedEvent(currentGame.id, 'complete', dur);
    },
    [currentGame]
  );

  const handleToggleMute = useCallback(() => {
    setHasUserInteracted(true);
    setMuted((prev) => {
      const next = !prev;
      try {
        adultSound.setMuted(next);
      } catch {
        // Ignore audio bus error
      }
      return next;
    });
  }, []);

  const handleToggleTheme = useCallback(() => {
    const next = togglePlayerThemeMode();
    setThemeMode(next);
  }, []);

  const handleLike = useCallback(async (game: FeedGameCardDTO) => {
    const optimisticLiked = !game.viewer.liked;
    setItems((prev) =>
      prev.map((item) =>
        item.id === game.id
          ? {
              ...item,
              viewer: { ...item.viewer, liked: optimisticLiked },
              stats: {
                ...item.stats,
                likes: Math.max(0, item.stats.likes + (optimisticLiked ? 1 : -1)),
              },
            }
          : item
      )
    );
    const res = await toggleGameLike(game.id);
    if (!res.ok) {
      setItems((prev) =>
        prev.map((item) =>
          item.id === game.id
            ? { ...item, viewer: game.viewer, stats: game.stats }
            : item
        )
      );
      showToast('Could not update like right now');
      return;
    }
    if (typeof res.liked === 'boolean' && typeof res.likesCount === 'number') {
      setItems((prev) =>
        prev.map((item) =>
          item.id === game.id
            ? {
                ...item,
                viewer: { ...item.viewer, liked: res.liked! },
                stats: { ...item.stats, likes: res.likesCount! },
              }
            : item
        )
      );
    }
  }, [showToast]);

  const handleBookmark = useCallback(async (game: FeedGameCardDTO) => {
    const optimisticSaved = !game.viewer.bookmarked;
    setItems((prev) =>
      prev.map((item) =>
        item.id === game.id
          ? {
              ...item,
              viewer: { ...item.viewer, bookmarked: optimisticSaved },
              stats: {
                ...item.stats,
                bookmarks: Math.max(0, item.stats.bookmarks + (optimisticSaved ? 1 : -1)),
              },
            }
          : item
      )
    );
    const res = await toggleGameBookmark(game.id);
    if (!res.ok) {
      setItems((prev) =>
        prev.map((item) =>
          item.id === game.id
            ? { ...item, viewer: game.viewer, stats: game.stats }
            : item
        )
      );
      showToast('Could not save bookmark');
      return;
    }
    if (typeof res.bookmarked === 'boolean' && typeof res.bookmarksCount === 'number') {
      setItems((prev) =>
        prev.map((item) =>
          item.id === game.id
            ? {
                ...item,
                viewer: { ...item.viewer, bookmarked: res.bookmarked! },
                stats: { ...item.stats, bookmarks: res.bookmarksCount! },
              }
            : item
        )
      );
      showToast(res.bookmarked ? `Saved ${game.name}` : `Removed ${game.name} from saved`);
    }
  }, [showToast]);

  const handleFollowHandle = useCallback(
    async (handle: string, currentlyFollowing: boolean) => {
      const optimisticFollow = !currentlyFollowing;
      setItems((prev) =>
        prev.map((item) =>
          item.creatorHandle === handle
            ? { ...item, viewer: { ...item.viewer, following: optimisticFollow } }
            : item
        )
      );
      const res = await toggleCreatorFollow(handle);
      if (!res.ok) {
        setItems((prev) =>
          prev.map((item) =>
            item.creatorHandle === handle
              ? { ...item, viewer: { ...item.viewer, following: currentlyFollowing } }
              : item
          )
        );
        showToast('Could not update follow status');
        return;
      }
      showToast(res.following ? `Following ${handle}` : `Unfollowed ${handle}`);
    },
    [showToast]
  );

  const handleFollow = useCallback(
    async (game: FeedGameCardDTO) => {
      await handleFollowHandle(game.creatorHandle, game.viewer.following);
    },
    [handleFollowHandle]
  );

  const handleNextGameFromPlayer = useCallback(() => {
    const dur = engagedAtRef.current > 0 ? Math.round((Date.now() - engagedAtRef.current) / 1000) : 0;
    engagedAtRef.current = 0;
    if (currentGame && dur > 0) {
      void recordFeedEvent(currentGame.id, 'complete', dur);
    }
    setEngaged(false);
    const nextIdx = Math.min(items.length - 1, clampedIndex + 1);
    window.setTimeout(() => {
      setActiveIndex(nextIdx);
      const el = feedRef.current;
      if (el && el.clientHeight > 0) {
        el.scrollTo({ top: nextIdx * el.clientHeight, behavior: 'smooth' });
      }
    }, 60);
  }, [currentGame, items.length, clampedIndex]);

  const handleStageTap = useCallback(
    (game: FeedGameCardDTO, ev: React.MouseEvent<HTMLButtonElement>) => {
      dismissSwipeHint();
      const now = Date.now();
      const isDoubleTap = lastTapRef.current.gameId === game.id && now - lastTapRef.current.time < 240;

      if (isDoubleTap) {
        if (singleTapTimerRef.current !== null) {
          window.clearTimeout(singleTapTimerRef.current);
          singleTapTimerRef.current = null;
        }
        lastTapRef.current = { time: 0, gameId: '' };

        const burstId = ++heartIdRef.current;
        const rect = ev.currentTarget.getBoundingClientRect();
        const x = ev.clientX > 0 ? ev.clientX : rect.left + rect.width / 2;
        const y = ev.clientY > 0 ? ev.clientY : rect.top + rect.height / 2;
        setHearts((prev) => [...prev, { id: burstId, x, y }]);
        window.setTimeout(() => {
          setHearts((prev) => prev.filter((h) => h.id !== burstId));
        }, 720);

        try {
          navigator.vibrate?.(18);
          if (!muted) adultSound.playPop();
        } catch {
          // Ignore haptic/audio error
        }

        if (!game.viewer.liked) {
          void handleLike(game);
        }
        return;
      }

      lastTapRef.current = { time: now, gameId: game.id };
      if (singleTapTimerRef.current !== null) {
        window.clearTimeout(singleTapTimerRef.current);
      }
      singleTapTimerRef.current = window.setTimeout(() => {
        singleTapTimerRef.current = null;
        handleEngage(game);
      }, 240);
    },
    [dismissSwipeHint, handleEngage, handleLike, muted]
  );

  const handleLaunchFilteredFeed = useCallback(
    (params: {
      filter: FeedActiveFilter | null;
      startGameId?: string;
      items?: FeedGameCardDTO[];
      total?: number;
    }) => {
      setDiscover((prev) => ({ ...prev, open: false }));
      setDrawerMode('none');
      setEngaged(false);
      setTab('for-you');
      setPinnedSlug(null);

      if (params.items && params.items.length > 0) {
        skipNextFetchRef.current = true;
        setActiveFilter(params.filter);
        setItems(params.items);
        setTotalCount(params.total ?? params.items.length);
        setNextCursor(null);
        setLoading(false);
        const startIdx = params.startGameId
          ? Math.max(0, params.items.findIndex((i) => i.id === params.startGameId))
          : 0;
        setActiveIndex(startIdx);
        window.setTimeout(() => {
          const el = feedRef.current;
          if (el && el.clientHeight > 0) {
            el.scrollTo({ top: startIdx * el.clientHeight, behavior: 'auto' });
          }
        }, 20);
        syncUrlParams({ filter: params.filter, gameSlug: params.startGameId ?? null });
        return;
      }

      setActiveFilter(params.filter);
      setPinnedSlug(params.startGameId ?? null);
      syncUrlParams({ filter: params.filter, gameSlug: params.startGameId ?? null });
    },
    [syncUrlParams]
  );

  const handleClearActiveFilter = useCallback(() => {
    setActiveFilter(null);
    setPinnedSlug(null);
    syncUrlParams({ filter: null });
  }, [syncUrlParams]);

  const handleFollowSeedCreator = useCallback(async () => {
    if (followSeedBusy) return;
    setFollowSeedBusy(true);
    const res = await toggleCreatorFollow('@gamepad');
    setFollowSeedBusy(false);
    if (!res.ok) {
      showToast('Could not follow @gamepad right now');
      return;
    }
    showToast(res.following ? 'Following @gamepad' : 'Unfollowed @gamepad');
    // Reload following tab immediately
    feedEpochRef.current += 1;
    setLoading(true);
    void fetchFeed({ tab: 'following', cursor: 0, limit: 40, includeTags: true }).then((feedRes) => {
      setItems(feedRes.data.items);
      setTotalCount(feedRes.data.total);
      setNextCursor(feedRes.data.nextCursor);
      setLoading(false);
    });
  }, [followSeedBusy, showToast]);

  const handleShare = useCallback(
    async (game: FeedGameCardDTO) => {
      const shareUrl = `${window.location.origin}/?game=${encodeURIComponent(game.id)}`;
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({
            title: `${game.name} on GAMEPAD.win`,
            text: game.shortDescription,
            url: shareUrl,
          });
          return;
        } catch {
          // User cancelled or share unsupported — fall back to clipboard
        }
      }
      try {
        await navigator.clipboard?.writeText(shareUrl);
        showToast(`Link copied for ${game.name}`);
      } catch {
        showToast(`Direct link: /?game=${game.id}`);
      }
    },
    [showToast]
  );

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentGame || commentSubmitting) return;
    const trimmed = commentText.trim();
    if (!trimmed) return;
    setCommentSubmitting(true);
    const res = await postGameComment(currentGame.id, trimmed);
    setCommentSubmitting(false);
    if (!res.ok || !res.comment) {
      showToast(res.error || 'Could not post comment');
      return;
    }
    setCommentText('');
    setCommentsByGame((prev) => ({
      ...prev,
      [currentGame.id]: [res.comment!, ...(prev[currentGame.id] || [])],
    }));
    if (typeof res.commentsCount === 'number') {
      setItems((prev) =>
        prev.map((item) =>
          item.id === currentGame.id
            ? { ...item, stats: { ...item.stats, comments: res.commentsCount! } }
            : item
        )
      );
    }
  };

  const handleSubmitReport = async () => {
    if (!currentGame) return;
    const target = currentGame;
    const res = await reportGame(target.id, reportReason, reportDetails.trim() || undefined);
    setDrawerMode('none');
    setReportDetails('');
    if (!res.ok) {
      showToast('Could not submit report right now');
      return;
    }
    setItems((prev) => prev.filter((item) => item.id !== target.id));
    setActiveIndex((prev) => Math.max(0, Math.min(prev, items.length - 2)));
    showToast(`Hidden ${target.name} from your feed`);
  };

  const activeComments = currentGame ? commentsByGame[currentGame.id] ?? [] : [];
  const activeBoard = currentGame ? leaderboardByGame[currentGame.id] ?? [] : [];

  return (
    <div className="h-[100dvh] w-screen overflow-hidden flex flex-col md:flex-row bg-[var(--gp-feed-bg)] text-[var(--gp-feed-text)]">
      {/* Desktop Left Navigation Rail (auto-hides during active fullscreen gameplay) */}
      {!engaged && (
        <aside className="hidden md:flex flex-col justify-between w-20 lg:w-56 shrink-0 h-full border-r border-[var(--gp-feed-border)] bg-[var(--gp-feed-surface)] px-3 py-5">
          <div className="flex flex-col gap-6">
            <a
              href={resolveAppHref('/')}
              className="flex items-center justify-center lg:justify-start gap-2.5 px-2 text-left no-underline"
            >
              <span className="w-9 h-9 rounded-xl bg-[#08BCEB] text-[#070B1E] flex items-center justify-center shrink-0 shadow-lg">
                <Gamepad2 className="w-5 h-5" />
              </span>
              <span className="hidden lg:block min-w-0">
                <span className="gp-feed-display block text-base font-extrabold tracking-tight leading-none text-[var(--gp-feed-text)]">
                  GAMEPAD.win
                </span>
                <span className="block text-[11px] font-semibold text-[var(--gp-feed-muted)] mt-0.5">
                  Instant-Play Feed
                </span>
              </span>
            </a>

            <nav aria-label="Main navigation" className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => openDiscover({ mode: 'search', q: '' })}
                className="min-h-[44px] px-3 rounded-xl flex items-center justify-center lg:justify-start gap-3 text-sm font-bold transition-colors whitespace-nowrap text-[var(--gp-feed-muted)] hover:text-[var(--gp-feed-text)] hover:bg-[var(--gp-feed-surface-2)] cursor-pointer bg-transparent border-0"
              >
                <Search className="w-5 h-5 shrink-0" />
                <span className="hidden lg:inline">Search</span>
              </button>
              <button
                type="button"
                onClick={() => openDiscover({ mode: 'saved' })}
                className="min-h-[44px] px-3 rounded-xl flex items-center justify-center lg:justify-start gap-3 text-sm font-bold transition-colors whitespace-nowrap text-[var(--gp-feed-muted)] hover:text-[var(--gp-feed-text)] hover:bg-[var(--gp-feed-surface-2)] cursor-pointer bg-transparent border-0"
              >
                <Bookmark className="w-5 h-5 shrink-0" />
                <span className="hidden lg:inline">Saved</span>
              </button>
              <button
                type="button"
                onClick={() => openDiscover({ mode: 'mine' })}
                className="min-h-[44px] px-3 rounded-xl flex items-center justify-center lg:justify-start gap-3 text-sm font-bold transition-colors whitespace-nowrap text-[var(--gp-feed-muted)] hover:text-[var(--gp-feed-text)] hover:bg-[var(--gp-feed-surface-2)] cursor-pointer bg-transparent border-0"
              >
                <GitFork className="w-5 h-5 shrink-0 text-[#7CEEFF]" />
                <span className="hidden lg:inline">My Remixes</span>
              </button>
              {[
                { href: '/', label: 'Feed', Icon: Flame, active: true },
                { href: '/categories', label: 'Categories', Icon: LayoutGrid, active: false },
                { href: '/studio', label: 'Studio', Icon: Sparkles, active: false },
                { href: '/ranks', label: 'Ranks', Icon: Trophy, active: false },
                { href: '/hub', label: 'Classic Hub', Icon: Home, active: false },
                { href: '/kids', label: 'Kids Safe', Icon: ShieldCheck, active: false },
              ].map(({ href, label, Icon, active }) => (
                <a
                  key={href}
                  href={resolveAppHref(href)}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-[44px] px-3 rounded-xl flex items-center justify-center lg:justify-start gap-3 text-sm font-bold transition-colors whitespace-nowrap no-underline ${
                    active
                      ? 'bg-[#08BCEB] text-[#070B1E] shadow-md'
                      : 'text-[var(--gp-feed-muted)] hover:text-[var(--gp-feed-text)] hover:bg-[var(--gp-feed-surface-2)]'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="hidden lg:inline">{label}</span>
                </a>
              ))}
            </nav>
          </div>

          <a
            href={resolveAppHref('/stats')}
            className="hidden lg:flex flex-col gap-0.5 border-t border-[var(--gp-feed-border)] pt-4 px-2 text-xs no-underline hover:opacity-90"
          >
            <span className="font-bold truncate text-[var(--gp-feed-text)]">
              {sessionSummary?.nickname || 'Profile & Stats'}
            </span>
            <span className="gp-feed-mono text-[var(--gp-feed-muted)]">
              {sessionSummary
                ? `${sessionSummary.streak}d streak · ${sessionSummary.credits} coins`
                : 'View career stats'}
            </span>
          </a>
        </aside>
      )}

      {/* Main Feed Column */}
      <div className="relative flex-1 min-w-0 h-full overflow-hidden">
        {/* Top Translucent Feed Switcher (hidden while actively playing) */}
        {!engaged && (
          <header className="pointer-events-none absolute top-0 inset-x-0 z-30 flex items-center justify-between gap-1 sm:gap-2 px-2 sm:px-5 pt-3 pt-safe max-w-full overflow-hidden">
            <a
              href={resolveAppHref('/hub')}
              aria-label="GAMEPAD.win Classic Hub"
              className="pointer-events-auto hidden min-[430px]:inline-flex md:hidden items-center gap-1.5 min-h-[34px] px-2.5 rounded-full bg-[#101733]/70 backdrop-blur-md border border-white/15 text-white text-xs font-extrabold gp-feed-display no-underline shrink-0"
            >
              <Gamepad2 className="w-3.5 h-3.5 text-[#08BCEB]" />
              <span>GP</span>
            </a>

            <nav
              aria-label="Feed tabs"
              className="pointer-events-auto inline-flex items-center gap-0.5 sm:gap-1 rounded-full bg-[#070B1E]/65 backdrop-blur-md border border-white/15 p-0.5 sm:p-1 mx-auto md:mx-0 min-w-0"
            >
              {(
                [
                  ['for-you', 'For You'],
                  ['following', 'Following'],
                  ['trending', 'Trending'],
                ] as const
              ).map(([id, label]) => {
                const isActive = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setPinnedSlug(null);
                      setActiveFilter(null);
                      setTab(id);
                      syncUrlParams({ filter: null });
                    }}
                    className={`min-h-[32px] px-2 sm:px-3 rounded-full text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#08BCEB] text-[#070B1E]'
                        : 'text-white/80 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </nav>

            <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
              {items.length > 0 && (
                <span className="hidden min-[430px]:inline-flex items-center gp-feed-mono px-2.5 h-8 rounded-full bg-[#070B1E]/60 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-white/85 whitespace-nowrap">
                  {clampedIndex + 1} / {Math.max(totalCount, items.length)}
                </span>
              )}
              <button
                type="button"
                onClick={() => openDiscover({ mode: 'search', q: '' })}
                aria-label="Search games"
                className="w-8 h-8 rounded-full bg-[#070B1E]/65 backdrop-blur-md border border-white/15 text-white flex items-center justify-center cursor-pointer active:scale-95 hover:border-[#08BCEB]/60"
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="w-8 h-8 rounded-full bg-[#070B1E]/65 backdrop-blur-md border border-white/15 text-white flex items-center justify-center cursor-pointer active:scale-95"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleToggleTheme}
                aria-label={themeMode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                className="w-8 h-8 rounded-full bg-[#070B1E]/65 backdrop-blur-md border border-white/15 text-white flex items-center justify-center cursor-pointer active:scale-95"
              >
                {themeMode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </header>
        )}

        {/* Active Search / Hashtag / Creator / Saved Filter Pill */}
        {activeFilter && !engaged && (
          <div className="absolute top-14 left-3 sm:left-5 z-30 flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full bg-[#08BCEB]/25 border border-[#08BCEB]/60 text-[#B4F6FF] text-xs font-extrabold backdrop-blur-md shadow-lg max-w-[85vw]">
            <button
              type="button"
              onClick={() => {
                if (activeFilter.tag) {
                  openDiscover({ mode: 'tag', tag: activeFilter.tag });
                } else if (activeFilter.remixedFrom) {
                  openDiscover({ mode: 'remixes', remixedFrom: activeFilter.remixedFrom });
                } else if (activeFilter.mine) {
                  openDiscover({ mode: 'mine' });
                } else if (activeFilter.creator) {
                  openDiscover({ mode: 'creator', creator: activeFilter.creator });
                } else if (activeFilter.saved) {
                  openDiscover({ mode: 'saved' });
                } else {
                  openDiscover({ mode: 'search', q: activeFilter.q || '' });
                }
              }}
              className="truncate bg-transparent border-0 p-0 text-[#B4F6FF] font-extrabold cursor-pointer"
            >
              {activeFilter.label} · {Math.max(totalCount, items.length)}
            </button>
            <button
              type="button"
              onClick={handleClearActiveFilter}
              aria-label="Clear feed filter"
              className="w-5 h-5 rounded-full bg-[#070B1E]/60 hover:bg-[#070B1E] text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Offline Banner */}
        {offline && !engaged && (
          <div className={`pointer-events-none absolute ${activeFilter ? 'top-24' : 'top-14'} left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-[#FFC21C]/20 border border-[#FFC21C]/50 text-[#FFE074] text-[11px] font-bold backdrop-blur-md`}>
            Offline catalog mode · Live stats resume online
          </div>
        )}

        {/* Vertical Snap Feed Container */}
        <div
          ref={feedRef}
          onScroll={handleScroll}
          className={`relative w-full h-full ${
            engaged ? 'overflow-hidden' : 'overflow-y-scroll snap-y snap-mandatory gp-snap-feed'
          }`}
        >
          {loading ? (
            <div className="h-full w-full flex flex-col items-center justify-center gap-3 bg-[#070B1E]">
              <div className="w-10 h-10 rounded-full border-2 border-[#08BCEB]/30 border-t-[#08BCEB] animate-spin" />
              <p className="text-xs font-semibold text-[#9FB0D9]">Loading instant-play feed…</p>
            </div>
          ) : items.length === 0 ? (
            <div className="h-full w-full flex flex-col items-center justify-center gap-4 px-6 text-center bg-[var(--gp-feed-bg)]">
              <Compass className="w-10 h-10 text-[#08BCEB]" />
              <p className="gp-feed-display text-xl font-extrabold text-[var(--gp-feed-text)] m-0">
                {tab === 'following'
                  ? 'No creators followed yet'
                  : activeFilter
                    ? `No games match ${activeFilter.label}`
                    : 'No games available right now'}
              </p>
              <p className="text-sm text-[var(--gp-feed-muted)] max-w-sm m-0">
                {tab === 'following'
                  ? 'Follow @gamepad or pick a trending #hashtag below to jump straight into games.'
                  : 'Try another search, clear the active filter, or explore trending #hashtags.'}
              </p>

              <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
                {tab === 'following' && (
                  <button
                    type="button"
                    disabled={followSeedBusy}
                    onClick={() => void handleFollowSeedCreator()}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-2xl bg-white text-[#070B1E] font-extrabold text-sm cursor-pointer active:scale-95"
                  >
                    <UserPlus className="w-4 h-4" />
                    Follow @gamepad
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openDiscover({ mode: 'search', q: '' })}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-2xl bg-[var(--gp-feed-surface)] border border-[var(--gp-feed-border)] text-[var(--gp-feed-text)] font-extrabold text-sm cursor-pointer active:scale-95"
                >
                  <Search className="w-4 h-4" />
                  Search Games
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPinnedSlug(null);
                    setActiveFilter(null);
                    setTab('for-you');
                    syncUrlParams({ filter: null });
                  }}
                  className="min-h-[44px] px-5 rounded-2xl bg-[#08BCEB] text-[#070B1E] font-extrabold text-sm cursor-pointer active:scale-95"
                >
                  Explore For You
                </button>
              </div>

              {popularTags.length > 0 && (
                <div className="flex items-center justify-center gap-2 flex-wrap max-w-md pt-2">
                  {popularTags.slice(0, 6).map((t) => (
                    <button
                      key={t.tag}
                      type="button"
                      onClick={() => openDiscover({ mode: 'tag', tag: t.tag })}
                      className="inline-flex items-center gap-1 min-h-[32px] px-3 rounded-full bg-[var(--gp-feed-surface)] border border-[var(--gp-feed-border)] hover:border-[#08BCEB]/60 text-xs font-bold text-[#7CEEFF] cursor-pointer"
                    >
                      <Hash className="w-3 h-3" />
                      {t.tag}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            items.map((game, idx) => {
              const slotRole = resolveFeedSlotRole(idx, clampedIndex);
              const isEngagedHere = engaged && idx === clampedIndex;
              return (
                <section
                  key={game.id}
                  aria-label={game.name}
                  className="relative w-full h-full snap-start snap-always overflow-hidden bg-[#070B1E]"
                >
                  <UniversalFeedPlayer
                    game={game}
                    slotRole={slotRole}
                    engaged={isEngagedHere}
                    muted={muted}
                    hasUserInteracted={hasUserInteracted}
                    hasNextGame={idx < items.length - 1}
                    onNextGame={handleNextGameFromPlayer}
                    onToggleMute={handleToggleMute}
                    onExitToFeed={handleExitToFeed}
                    onRunComplete={handleRunComplete}
                  />

                  {/* Browse Chrome Overlay (hidden while playing) */}
                  {!engaged && (
                    <>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 z-10"
                        style={{ background: 'var(--gp-feed-scrim)' }}
                      />

                      {/* Center tap-to-play / double-tap-to-like target (leaves swipe/scroll unobstructed) */}
                      <button
                        type="button"
                        aria-label={`Play ${game.name} (double tap to like)`}
                        onClick={(e) => handleStageTap(game, e)}
                        className="absolute inset-x-0 top-16 bottom-48 z-10 bg-transparent cursor-pointer focus-visible:outline-none"
                      />

                      {/* Desktop Vertical Chevrons */}
                      <div className="hidden md:flex flex-col gap-2 absolute left-5 top-1/2 -translate-y-1/2 z-20">
                        <button
                          type="button"
                          aria-label="Previous game"
                          disabled={idx === 0}
                          onClick={() => scrollToIndex(idx - 1)}
                          className="w-11 h-11 rounded-full bg-[#070B1E]/60 backdrop-blur-md border border-white/15 text-white flex items-center justify-center disabled:opacity-30 hover:bg-[#101733]/80 cursor-pointer"
                        >
                          <ChevronUp className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Next game"
                          disabled={idx === items.length - 1}
                          onClick={() => scrollToIndex(idx + 1)}
                          className="w-11 h-11 rounded-full bg-[#070B1E]/60 backdrop-blur-md border border-white/15 text-white flex items-center justify-center disabled:opacity-30 hover:bg-[#101733]/80 cursor-pointer"
                        >
                          <ChevronDown className="w-5 h-5" />
                        </button>
                      </div>

                      {/* Right-Hand Ergonomic Social Action Rail */}
                      <aside
                        aria-label="Game social actions"
                        className="absolute right-3 sm:right-5 bottom-20 md:bottom-8 z-20 flex flex-col items-center gap-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => void handleLike(game)}
                          aria-label={game.viewer.liked ? 'Unlike game' : 'Like game'}
                          className="min-w-[44px] flex flex-col items-center gap-0.5 text-white cursor-pointer"
                        >
                          <span
                            className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md border transition-transform active:scale-90 ${
                              game.viewer.liked
                                ? 'bg-rose-500/90 border-rose-300/70 text-white'
                                : 'bg-[#070B1E]/60 border-white/20 hover:bg-[#101733]/80'
                            }`}
                          >
                            <Heart className={`w-5 h-5 ${game.viewer.liked ? 'fill-current' : ''}`} />
                          </span>
                          <span className="gp-feed-mono text-[11px] font-bold drop-shadow">
                            {formatCompact(game.stats.likes)}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setDrawerMode((m) => (m === 'comments' ? 'none' : 'comments'))
                          }
                          aria-label="Open comments"
                          className="min-w-[44px] flex flex-col items-center gap-0.5 text-white cursor-pointer"
                        >
                          <span className="w-11 h-11 rounded-full bg-[#070B1E]/60 backdrop-blur-md border border-white/20 flex items-center justify-center hover:bg-[#101733]/80 active:scale-90 transition-transform">
                            <MessageCircle className="w-5 h-5" />
                          </span>
                          <span className="gp-feed-mono text-[11px] font-bold drop-shadow">
                            {formatCompact(game.stats.comments)}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setDrawerMode((m) => (m === 'leaderboard' ? 'none' : 'leaderboard'))
                          }
                          aria-label="Open leaderboard"
                          className="min-w-[44px] flex flex-col items-center gap-0.5 text-white cursor-pointer"
                        >
                          <span className="w-11 h-11 rounded-full bg-[#070B1E]/60 backdrop-blur-md border border-white/20 flex items-center justify-center hover:bg-[#101733]/80 active:scale-90 transition-transform">
                            <Trophy className="w-5 h-5 text-[#FFC21C]" />
                          </span>
                          <span className="text-[11px] font-bold drop-shadow">Ranks</span>
                        </button>

                        <a
                          href={resolveAppHref(`/studio?remix=${encodeURIComponent(game.id)}`)}
                          aria-label={`Remix ${game.name} in Studio`}
                          className="min-w-[44px] flex flex-col items-center gap-0.5 text-white no-underline"
                        >
                          <span className="w-11 h-11 rounded-full bg-[#070B1E]/60 backdrop-blur-md border border-white/20 flex items-center justify-center hover:bg-[#101733]/80 active:scale-90 transition-transform">
                            <GitFork className="w-5 h-5 text-[#7CEEFF]" />
                          </span>
                          <span className="text-[11px] font-bold drop-shadow">
                            {game.stats.remixes > 0 ? formatCompact(game.stats.remixes) : 'Remix'}
                          </span>
                        </a>

                        <button
                          type="button"
                          onClick={() => void handleShare(game)}
                          aria-label={`Share ${game.name}`}
                          className="min-w-[44px] flex flex-col items-center gap-0.5 text-white cursor-pointer"
                        >
                          <span className="w-11 h-11 rounded-full bg-[#070B1E]/60 backdrop-blur-md border border-white/20 flex items-center justify-center hover:bg-[#101733]/80 active:scale-90 transition-transform">
                            <Share2 className="w-5 h-5" />
                          </span>
                          <span className="text-[11px] font-bold drop-shadow">Share</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleBookmark(game)}
                          aria-label={game.viewer.bookmarked ? 'Remove bookmark' : 'Save game'}
                          className="min-w-[44px] flex flex-col items-center gap-0.5 text-white cursor-pointer"
                        >
                          <span
                            className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md border transition-transform active:scale-90 ${
                              game.viewer.bookmarked
                                ? 'bg-[#FFC21C] border-[#FFE074] text-[#070B1E]'
                                : 'bg-[#070B1E]/60 border-white/20 hover:bg-[#101733]/80'
                            }`}
                          >
                            <Bookmark
                              className={`w-5 h-5 ${game.viewer.bookmarked ? 'fill-current' : ''}`}
                            />
                          </span>
                          <span className="text-[11px] font-bold drop-shadow">Save</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setDrawerMode('report')}
                          aria-label={`Report ${game.name}`}
                          className="w-9 h-9 flex items-center justify-center text-white/70 hover:text-white cursor-pointer"
                        >
                          <Flag className="w-4 h-4" />
                        </button>
                      </aside>

                      {/* Bottom-Left Game Info & Primary CTA */}
                      <div className="absolute left-4 right-20 sm:left-8 sm:right-24 bottom-20 md:bottom-8 z-20 max-w-lg flex flex-col gap-2.5 text-white">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openDiscover({ mode: 'creator', creator: game.creatorHandle })}
                            className="text-sm font-extrabold tracking-tight drop-shadow text-white hover:text-[#7CEEFF] bg-transparent border-0 p-0 cursor-pointer"
                          >
                            {game.creatorHandle}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleFollow(game)}
                            className={`inline-flex items-center gap-1 min-h-[28px] px-2.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                              game.viewer.following
                                ? 'bg-white/15 border-white/25 text-white'
                                : 'bg-white text-[#070B1E] border-white'
                            }`}
                          >
                            {game.viewer.following ? (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                Following
                              </>
                            ) : (
                              <>
                                <UserPlus className="w-3.5 h-3.5" />
                                Follow
                              </>
                            )}
                          </button>
                          {game.visibility === 'private' && (
                            <span className="px-2 py-0.5 rounded-full bg-slate-800/80 border border-white/20 text-[10px] font-extrabold uppercase tracking-wider text-slate-200">
                              Private
                            </span>
                          )}
                          {(game.visibility === 'friends' || game.visibility === 'unlisted') && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/25 border border-amber-400/50 text-[10px] font-extrabold uppercase tracking-wider text-amber-100">
                              Friends
                            </span>
                          )}
                          {game.remixedFromId && (
                            <button
                              type="button"
                              onClick={() => openDiscover({ mode: 'remixes', remixedFrom: game.remixedFromId! })}
                              className="inline-flex items-center gap-1 min-h-[26px] px-2 rounded-full bg-[#08BCEB]/20 border border-[#08BCEB]/45 text-[#B4F6FF] text-[10px] font-bold cursor-pointer backdrop-blur-sm"
                            >
                              <GitFork className="w-2.5 h-2.5" />
                              From {game.remixedFromId}
                            </button>
                          )}
                          {game.stats.remixes > 0 && (
                            <button
                              type="button"
                              onClick={() => openDiscover({ mode: 'remixes', remixedFrom: game.id })}
                              className="inline-flex items-center gap-1 min-h-[26px] px-2 rounded-full bg-[#7C3AED]/30 border border-[#A78BFA]/55 text-[#EDE9FE] text-[10px] font-bold cursor-pointer backdrop-blur-sm"
                            >
                              <GitFork className="w-2.5 h-2.5" />
                              {game.stats.remixes} {game.stats.remixes === 1 ? 'Remix' : 'Remixes'}
                            </button>
                          )}
                        </div>

                        <div>
                          <h1 className="gp-feed-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight drop-shadow m-0">
                            {game.name}
                          </h1>
                          <p className="mt-1 text-xs sm:text-sm text-white/85 leading-snug line-clamp-2 drop-shadow m-0">
                            {game.shortDescription}
                          </p>
                        </div>

                        {/* Clickable #Hashtag Pills */}
                        {(() => {
                          const visibleTags = game.tags
                            .map((t) => normalizeHashtag(t))
                            .filter((t) => t && t !== 'featured')
                            .slice(0, 4);
                          if (visibleTags.length === 0) return null;
                          return (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {visibleTags.map((tag) => (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => openDiscover({ mode: 'tag', tag })}
                                  className="px-2 py-0.5 rounded-full bg-[#070B1E]/55 hover:bg-[#08BCEB]/30 border border-white/20 hover:border-[#08BCEB]/70 text-[#7CEEFF] text-[11px] font-bold backdrop-blur-sm cursor-pointer transition-colors"
                                >
                                  #{tag}
                                </button>
                              ))}
                            </div>
                          );
                        })()}

                        <p className="gp-feed-mono text-xs font-medium text-white/75 drop-shadow m-0 capitalize flex items-center flex-wrap gap-x-1.5 gap-y-1">
                          {game.previewMode === 'live-attract' && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 text-[10px] font-bold uppercase tracking-wider">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                              Live
                            </span>
                          )}
                          {game.previewMode === 'video-clip' && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#08BCEB]/25 border border-[#08BCEB]/50 text-[#7CEEFF] text-[10px] font-bold uppercase tracking-wider">
                              <Music className="w-3 h-3" />
                              Preview
                            </span>
                          )}
                          <span>
                            {game.category}
                            {' · '}
                            {game.subgenre}
                            {' · '}
                            {formatCompact(game.stats.plays)} plays
                            {game.source === 'ugc' ? ` · v${game.version}` : ''}
                          </span>
                        </p>

                        <div className="flex items-center gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => handleEngage(game)}
                            className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-2xl bg-[#08BCEB] hover:bg-[#2BE4FF] text-[#070B1E] gp-feed-display font-extrabold text-sm sm:text-base gp-feed-cta-shadow active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Play className="w-4 h-4 fill-current" />
                            Play Now
                          </button>

                          <a
                            href={resolveAppHref(game.route)}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[46px] px-4 rounded-2xl bg-[#070B1E]/60 backdrop-blur-md text-white border border-white/20 hover:bg-[#101733]/80 font-bold text-xs sm:text-sm no-underline whitespace-nowrap shrink-0"
                          >
                            <ExternalLink className="w-4 h-4" />
                            Full Page
                          </a>
                        </div>
                      </div>
                    </>
                  )}
                </section>
              );
            })
          )}
        </div>
      </div>

      {/* Desktop Companion Context Rail (hidden while playing) */}
      {!engaged && currentGame && (
        <aside className="hidden xl:flex flex-col w-80 shrink-0 h-full border-l border-[var(--gp-feed-border)] bg-[var(--gp-feed-surface)] text-[var(--gp-feed-text)] p-5 gap-5 overflow-y-auto">
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#08BCEB]">
              Now Showing
            </span>
            <h2 className="gp-feed-display text-lg font-extrabold tracking-tight m-0">
              {currentGame.name}
            </h2>
            <p className="text-xs text-[var(--gp-feed-muted)] leading-relaxed m-0">
              {currentGame.shortDescription}
            </p>
          </div>

          {/* Live D1 Top Scores */}
          <div className="flex flex-col gap-2.5 border-t border-[var(--gp-feed-border)] pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--gp-feed-muted)] m-0">
                Top Scores
              </h3>
              <a href={resolveAppHref('/ranks')} className="text-[11px] font-bold text-[#08BCEB] no-underline hover:underline">
                Full Board
              </a>
            </div>
            {activeBoard.length === 0 ? (
              <p className="text-xs text-[var(--gp-feed-muted)] m-0">
                No ranked scores recorded yet. Play a run to claim #1.
              </p>
            ) : (
              <ol className="flex flex-col gap-1.5 list-none p-0 m-0">
                {activeBoard.slice(0, 5).map((entry) => (
                  <li
                    key={`${entry.rank}-${entry.nickname}`}
                    className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-xl bg-[var(--gp-feed-bg)] border border-[var(--gp-feed-border)]"
                  >
                    <span className="font-bold truncate">
                      {entry.rank}. {entry.nickname}
                    </span>
                    <span className="gp-feed-mono font-bold text-[#08BCEB]">
                      {entry.score.toLocaleString()}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Live D1 Comments */}
          <div className="flex flex-col gap-2.5 border-t border-[var(--gp-feed-border)] pt-4 flex-1 min-h-0">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--gp-feed-muted)] m-0">
              Comments ({currentGame.stats.comments})
            </h3>
            <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1">
              {activeComments.length === 0 ? (
                <p className="text-xs text-[var(--gp-feed-muted)] m-0">
                  Be the first to share a tip or high score.
                </p>
              ) : (
                activeComments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl bg-[var(--gp-feed-bg)] border border-[var(--gp-feed-border)] p-2.5 text-xs"
                  >
                    <span className="font-bold block text-[var(--gp-feed-text)]">
                      {c.authorHandle}
                    </span>
                    <p className="text-[var(--gp-feed-muted)] mt-0.5 leading-snug m-0">
                      {c.text}
                    </p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handlePostComment} className="flex gap-2 pt-1">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add a comment…"
                maxLength={240}
                className="flex-1 min-h-[40px] px-3 rounded-xl text-xs bg-[var(--gp-feed-bg)] border border-[var(--gp-feed-border)] text-[var(--gp-feed-text)] placeholder:text-[var(--gp-feed-muted)] focus:outline-none focus:border-[#08BCEB]"
              />
              <button
                type="submit"
                disabled={commentSubmitting}
                aria-label="Post comment"
                className="min-w-[40px] min-h-[40px] rounded-xl bg-[#08BCEB] text-[#070B1E] flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </aside>
      )}

      {/* Mobile Bottom Navigation (4 canonical tabs; hidden during active play) */}
      {!engaged && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--gp-feed-border)] bg-[var(--gp-feed-surface)]/95 backdrop-blur-xl pb-safe"
        >
          <div className="grid grid-cols-4 h-[60px] max-w-md mx-auto">
            {[
              { href: '/', label: 'Feed', Icon: Flame, active: true },
              { href: '/categories', label: 'Categories', Icon: LayoutGrid, active: false },
              { href: '/studio', label: 'Studio', Icon: Sparkles, active: false },
              { href: '/ranks', label: 'Ranks', Icon: Trophy, active: false },
            ].map(({ href, label, Icon, active }) => (
              <a
                key={href}
                href={resolveAppHref(href)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold no-underline ${
                  active ? 'text-[#08BCEB]' : 'text-[var(--gp-feed-muted)]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{label}</span>
              </a>
            ))}
          </div>
        </nav>
      )}

      {/* Mobile & Tablet Slide-Up Drawers (Comments / Leaderboard / Report) */}
      {drawerMode !== 'none' && currentGame && !engaged && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setDrawerMode('none')}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              drawerMode === 'comments'
                ? `Comments for ${currentGame.name}`
                : drawerMode === 'leaderboard'
                  ? `Leaderboard for ${currentGame.name}`
                  : `Report ${currentGame.name}`
            }
            className="w-full sm:max-w-md max-h-[76vh] rounded-t-3xl sm:rounded-3xl bg-[var(--gp-feed-surface)] text-[var(--gp-feed-text)] border border-[var(--gp-feed-border)] p-5 flex flex-col gap-4 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--gp-feed-border)] pb-3">
              <h3 className="gp-feed-display text-base font-extrabold m-0">
                {drawerMode === 'comments'
                  ? `Comments · ${currentGame.name}`
                  : drawerMode === 'leaderboard'
                    ? `Leaderboard · ${currentGame.name}`
                    : `Report ${currentGame.name}`}
              </h3>
              <button
                type="button"
                aria-label="Close drawer"
                onClick={() => setDrawerMode('none')}
                className="w-9 h-9 rounded-full bg-[var(--gp-feed-bg)] border border-[var(--gp-feed-border)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {drawerMode === 'comments' && (
              <>
                <div className="flex-1 overflow-y-auto flex flex-col gap-2.5 pr-1">
                  {activeComments.length === 0 ? (
                    <p className="text-sm text-[var(--gp-feed-muted)] py-6 text-center m-0">
                      No comments yet. Share a strategy or challenge a friend!
                    </p>
                  ) : (
                    activeComments.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-2xl bg-[var(--gp-feed-bg)] border border-[var(--gp-feed-border)] p-3 text-sm"
                      >
                        <span className="font-bold text-xs block">{c.authorHandle}</span>
                        <p className="mt-1 text-xs text-[var(--gp-feed-muted)] leading-relaxed m-0">
                          {c.text}
                        </p>
                      </div>
                    ))
                  )}
                </div>
                <form onSubmit={handlePostComment} className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Write a comment…"
                    maxLength={240}
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl text-sm bg-[var(--gp-feed-bg)] border border-[var(--gp-feed-border)] text-[var(--gp-feed-text)] placeholder:text-[var(--gp-feed-muted)] focus:outline-none focus:border-[#08BCEB]"
                  />
                  <button
                    type="submit"
                    disabled={commentSubmitting}
                    aria-label="Send comment"
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-[#08BCEB] text-[#070B1E] flex items-center justify-center cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </>
            )}

            {drawerMode === 'leaderboard' && (
              <div className="flex-1 overflow-y-auto flex flex-col gap-2">
                {activeBoard.length === 0 ? (
                  <p className="text-sm text-[var(--gp-feed-muted)] py-6 text-center m-0">
                    No ranked scores yet. Complete a run to claim #1!
                  </p>
                ) : (
                  activeBoard.map((entry) => (
                    <div
                      key={`${entry.rank}-${entry.nickname}`}
                      className="flex items-center justify-between rounded-2xl bg-[var(--gp-feed-bg)] border border-[var(--gp-feed-border)] px-4 py-3 text-sm"
                    >
                      <span className="font-extrabold">
                        #{entry.rank} {entry.nickname}
                      </span>
                      <span className="gp-feed-mono text-base font-bold text-[#08BCEB]">
                        {entry.score.toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}

            {drawerMode === 'report' && (
              <div className="flex flex-col gap-3">
                <p className="text-xs text-[var(--gp-feed-muted)] leading-relaxed m-0">
                  Flagging hides this game from your personal feed and queues it for review.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {REPORT_REASONS.map((r) => {
                    const selected = reportReason === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setReportReason(r.id)}
                        className={`min-h-[40px] px-3 rounded-xl text-xs font-bold border text-left cursor-pointer ${
                          selected
                            ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                            : 'bg-[var(--gp-feed-bg)] border-[var(--gp-feed-border)] text-[var(--gp-feed-muted)]'
                        }`}
                      >
                        {r.label}
                      </button>
                    );
                  })}
                </div>
                <textarea
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Optional details…"
                  maxLength={280}
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-[var(--gp-feed-bg)] border border-[var(--gp-feed-border)] text-[var(--gp-feed-text)] placeholder:text-[var(--gp-feed-muted)] focus:outline-none focus:border-rose-400"
                />
                <div className="flex gap-2 justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setDrawerMode('none')}
                    className="min-h-[42px] px-4 rounded-xl text-xs font-bold bg-[var(--gp-feed-bg)] border border-[var(--gp-feed-border)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSubmitReport()}
                    className="min-h-[42px] px-4 rounded-xl text-xs font-bold bg-rose-500 hover:bg-rose-400 text-white cursor-pointer"
                  >
                    Report &amp; Hide
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* First-Visit Swipe-Up Hint */}
      {showSwipeHint && !engaged && !discover.open && clampedIndex === 0 && items.length > 1 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-30 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#070B1E]/75 border border-white/20 text-white/90 text-[11px] font-bold backdrop-blur-md gp-feed-swipe-bounce"
        >
          <ChevronUp className="w-3.5 h-3.5 text-[#08BCEB]" />
          <span>Swipe up for next game</span>
        </div>
      )}

      {/* Double-Tap Floating Heart Bursts */}
      {hearts.map((h) => (
        <span
          key={h.id}
          aria-hidden="true"
          style={{ left: h.x, top: h.y }}
          className="pointer-events-none fixed z-[90] gp-feed-heart-pop"
        >
          <Heart className="w-20 h-20 fill-rose-500 text-rose-300 drop-shadow-2xl" />
        </span>
      ))}

      {/* Unified Search / Hashtag / Creator / Saved / My Remixes / Public Remixes Discovery Overlay */}
      <FeedDiscoverOverlay
        open={discover.open}
        mode={discover.mode}
        initialQuery={discover.q}
        activeTag={discover.tag}
        activeCreator={discover.creator}
        activeRemixedFrom={discover.remixedFrom}
        popularTags={popularTags}
        onClose={closeDiscover}
        onChangeMode={(next) => openDiscover(next)}
        onLaunchFilteredFeed={handleLaunchFilteredFeed}
        onToggleFollowCreator={handleFollowHandle}
      />

      {/* Lookahead idx+2 video preloader (warms HTTP cache before entering adjacent slot) */}
      {lookaheadVideoUrl && (
        <video
          key={lookaheadVideoUrl}
          src={lookaheadVideoUrl}
          preload="auto"
          muted
          playsInline
          crossOrigin="anonymous"
          aria-hidden="true"
          className="hidden"
        />
      )}

      {/* Non-Blocking Toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-2xl bg-[#101733] text-[#F8FAFF] border border-[#08BCEB]/50 shadow-2xl text-xs font-bold whitespace-nowrap max-w-[90vw] truncate"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
