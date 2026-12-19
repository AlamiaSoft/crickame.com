import { useCallback, useEffect, useMemo, useState } from 'react';
import { getApiUrl } from '../multiplayer/serverUrl';
import type {
  BillingEntitlement,
  ClubGameType,
  ClubPlanId,
  ClubRecord,
  ClubTableTheme,
  TournamentRecord,
} from '../server/clubStore';

export type CardBackStyle = 'lattice' | 'crimson' | 'obsidian_gold' | 'emerald_guild';

export interface MatchHistoryRecord {
  id: string;
  gameType: ClubGameType;
  mode: 'solo' | 'online' | 'club' | 'tournament';
  won: boolean;
  wasBhabi: boolean;
  isKot: boolean;
  placement: number;
  playerCount: number;
  bootAmount: number;
  netCoins: number;
  clubCode?: string;
  tournamentName?: string;
  playedAt: number;
}

export interface ActiveTournamentMatchContext {
  tournamentId: string;
  tournamentName: string;
  matchId: string;
  roundLabel: string;
  opponentName: string;
  gameType: ClubGameType;
  rungVariant: 'single_sar' | 'double_sar';
  bootAmount: number;
}

export interface CardClubBillingState {
  stripeConfigured: boolean;
  entitlement: BillingEntitlement;
  loading: boolean;
  error: string | null;
}

const THEME_STORAGE_KEY = 'card_club_table_theme_v1';
const CARD_BACK_STORAGE_KEY = 'card_club_card_back_v1';
const HISTORY_STORAGE_KEY = 'card_club_match_history_v1';
const CLIENT_ID_STORAGE_KEY = 'getaway_mp_client_id_v1';

export const TABLE_THEMES: ReadonlyArray<{
  id: ClubTableTheme;
  name: string;
  subtitle: string;
  feltHex: string;
  railHex: string;
  premium: boolean;
}> = [
  {
    id: 'emerald',
    name: 'Heritage Emerald',
    subtitle: 'Classic tournament felt & warm walnut rail',
    feltHex: '#0e4f2d',
    railHex: '#4d2914',
    premium: false,
  },
  {
    id: 'midnight',
    name: 'Royal Midnight',
    subtitle: 'Deep navy baize & slate timber trim',
    feltHex: '#132c52',
    railHex: '#272f3d',
    premium: true,
  },
  {
    id: 'burgundy',
    name: 'Velvet Parlor',
    subtitle: 'Rich burgundy cloth & mahogany rail',
    feltHex: '#4d1321',
    railHex: '#492313',
    premium: true,
  },
  {
    id: 'obsidian',
    name: 'Obsidian Gold',
    subtitle: 'Charcoal tournament baize & brass edge',
    feltHex: '#1b1f1e',
    railHex: '#4a371b',
    premium: true,
  },
];

export const CARD_BACK_STYLES: ReadonlyArray<{
  id: CardBackStyle;
  name: string;
  subtitle: string;
  premium: boolean;
}> = [
  {
    id: 'lattice',
    name: 'Royal Navy Lattice',
    subtitle: 'Signature gold diamond filigree',
    premium: false,
  },
  {
    id: 'emerald_guild',
    name: 'Emerald Guild',
    subtitle: 'Forest parlor crest & antique gold',
    premium: false,
  },
  {
    id: 'crimson',
    name: 'Imperial Crimson',
    subtitle: 'Velvet ruby deck with champagne foil',
    premium: true,
  },
  {
    id: 'obsidian_gold',
    name: 'Obsidian Sovereign',
    subtitle: 'Matte onyx back with gilt medallion',
    premium: true,
  },
];

function getOrCreateClientId(): string {
  try {
    const existing = window.localStorage.getItem(CLIENT_ID_STORAGE_KEY);
    if (existing && existing.length >= 6) return existing;
    const generated = `cc_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    window.localStorage.setItem(CLIENT_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `cc_${Date.now().toString(36)}`;
  }
}

function loadTheme(): ClubTableTheme {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'midnight' || raw === 'burgundy' || raw === 'obsidian') return raw;
    return 'emerald';
  } catch {
    return 'emerald';
  }
}

function loadCardBack(): CardBackStyle {
  try {
    const raw = window.localStorage.getItem(CARD_BACK_STORAGE_KEY);
    if (raw === 'crimson' || raw === 'obsidian_gold' || raw === 'emerald_guild') return raw;
    return 'lattice';
  } catch {
    return 'lattice';
  }
}

function loadMatchHistory(): MatchHistoryRecord[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 50) : [];
  } catch {
    return [];
  }
}

export function useCardClub() {
  const [clientId] = useState<string>(getOrCreateClientId);
  const [tableTheme, setTableThemeState] = useState<ClubTableTheme>(loadTheme);
  const [cardBack, setCardBackState] = useState<CardBackStyle>(loadCardBack);
  const [matchHistory, setMatchHistory] = useState<MatchHistoryRecord[]>(loadMatchHistory);

  const [clubs, setClubs] = useState<ClubRecord[]>([]);
  const [clubsLoading, setClubsLoading] = useState(false);
  const [clubError, setClubError] = useState<string | null>(null);
  const [activeClubCode, setActiveClubCode] = useState<string | null>(null);

  const [tournaments, setTournaments] = useState<TournamentRecord[]>([]);
  const [tournamentsLoading, setTournamentsLoading] = useState(false);
  const [tournamentError, setTournamentError] = useState<string | null>(null);
  const [activeTournamentMatch, setActiveTournamentMatch] =
    useState<ActiveTournamentMatchContext | null>(null);

  const [billing, setBilling] = useState<CardClubBillingState>({
    stripeConfigured: false,
    entitlement: {
      clientId,
      active: false,
      planId: null,
      mode: 'none',
      activatedAt: null,
      expiresAt: null,
      stripeCustomerId: null,
    },
    loading: false,
    error: null,
  });

  // Apply live CSS data attributes whenever theme or card back changes
  useEffect(() => {
    document.documentElement.dataset.tableTheme = tableTheme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, tableTheme);
    } catch {
      // ignore
    }
  }, [tableTheme]);

  useEffect(() => {
    document.documentElement.dataset.cardBack = cardBack;
    try {
      window.localStorage.setItem(CARD_BACK_STORAGE_KEY, cardBack);
    } catch {
      // ignore
    }
  }, [cardBack]);

  const refreshClubs = useCallback(async () => {
    setClubsLoading(true);
    try {
      const res = await fetch(getApiUrl(`/api/clubs?clientId=${encodeURIComponent(clientId)}`));
      if (!res.ok) throw new Error('Failed to load clubs');
      const data = (await res.json()) as { clubs?: ClubRecord[] };
      if (Array.isArray(data.clubs)) {
        setClubs(data.clubs);
      }
      setClubError(null);
    } catch {
      setClubError('Unable to reach club server right now.');
    } finally {
      setClubsLoading(false);
    }
  }, [clientId]);

  const refreshTournaments = useCallback(async () => {
    setTournamentsLoading(true);
    try {
      const res = await fetch(getApiUrl('/api/tournaments'));
      if (!res.ok) throw new Error('Failed to load tournaments');
      const data = (await res.json()) as { tournaments?: TournamentRecord[] };
      if (Array.isArray(data.tournaments)) {
        setTournaments(data.tournaments);
      }
      setTournamentError(null);
    } catch {
      setTournamentError('Unable to load tournament brackets right now.');
    } finally {
      setTournamentsLoading(false);
    }
  }, []);

  const refreshBilling = useCallback(async () => {
    setBilling((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const res = await fetch(
        getApiUrl(`/api/billing/status?clientId=${encodeURIComponent(clientId)}`)
      );
      if (!res.ok) throw new Error('Failed to load billing status');
      const data = (await res.json()) as {
        stripeConfigured: boolean;
        entitlement: BillingEntitlement;
      };
      setBilling({
        stripeConfigured: Boolean(data.stripeConfigured),
        entitlement: data.entitlement,
        loading: false,
        error: null,
      });
    } catch {
      setBilling((prev) => ({ ...prev, loading: false }));
    }
  }, [clientId]);

  useEffect(() => {
    void refreshClubs();
    void refreshTournaments();
    void refreshBilling();
  }, [refreshClubs, refreshTournaments, refreshBilling]);

  const createClub = useCallback(
    async (input: {
      founderName: string;
      name: string;
      motto: string;
      defaultGame: ClubGameType;
      rungVariant: 'single_sar' | 'double_sar';
      defaultSeats: number;
      defaultBoot: number;
      theme: ClubTableTheme;
      isPublic: boolean;
    }): Promise<ClubRecord | null> => {
      setClubError(null);
      try {
        const res = await fetch(getApiUrl('/api/clubs'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...input, clientId }),
        });
        const data = (await res.json()) as { club?: ClubRecord; error?: string };
        if (!res.ok || !data.club) {
          setClubError(data.error === 'CLUB_NAME_REQUIRED' ? 'Enter a club name (2+ characters).' : 'Could not create club.');
          return null;
        }
        setClubs((prev) => [data.club!, ...prev.filter((c) => c.code !== data.club!.code)]);
        return data.club;
      } catch {
        setClubError('Network error creating club.');
        return null;
      }
    },
    [clientId]
  );

  const joinClub = useCallback(
    async (code: string, playerName: string): Promise<ClubRecord | null> => {
      setClubError(null);
      const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (clean.length < 4) {
        setClubError('Enter a valid 6-character club invite code.');
        return null;
      }
      try {
        const res = await fetch(getApiUrl(`/api/clubs/${encodeURIComponent(clean)}/join`), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clientId, playerName }),
        });
        const data = (await res.json()) as { club?: ClubRecord; error?: string };
        if (!res.ok || !data.club) {
          setClubError(data.error === 'CLUB_NOT_FOUND' ? `No club found for code "${clean}".` : 'Could not join club.');
          return null;
        }
        setClubs((prev) => [data.club!, ...prev.filter((c) => c.code !== data.club!.code)]);
        return data.club;
      } catch {
        setClubError('Network error joining club.');
        return null;
      }
    },
    [clientId]
  );

  const attachClubRoom = useCallback(
    async (clubCode: string, roomCode: string | null) => {
      try {
        const res = await fetch(getApiUrl(`/api/clubs/${encodeURIComponent(clubCode)}/room`), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomCode }),
        });
        const data = (await res.json()) as { club?: ClubRecord };
        if (res.ok && data.club) {
          setClubs((prev) => prev.map((c) => (c.code === data.club!.code ? data.club! : c)));
        }
      } catch {
        // non-blocking
      }
    },
    []
  );

  const recordClubMatchResult = useCallback(
    async (
      clubCode: string,
      payload: {
        playerName: string;
        gameType: ClubGameType;
        didWin: boolean;
        wasBhabi?: boolean;
        netCoins: number;
        roomCode?: string;
        bhabiName?: string;
      }
    ) => {
      try {
        const res = await fetch(getApiUrl(`/api/clubs/${encodeURIComponent(clubCode)}/results`), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, clientId }),
        });
        const data = (await res.json()) as { club?: ClubRecord };
        if (res.ok && data.club) {
          setClubs((prev) => prev.map((c) => (c.code === data.club!.code ? data.club! : c)));
        }
      } catch {
        // non-blocking
      }
    },
    [clientId]
  );

  const createTournament = useCallback(
    async (input: {
      playerName: string;
      name: string;
      gameType: ClubGameType;
      rungVariant: 'single_sar' | 'double_sar';
      size: 4 | 8;
      bootAmount: number;
    }): Promise<TournamentRecord | null> => {
      setTournamentError(null);
      try {
        const res = await fetch(getApiUrl('/api/tournaments'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...input, clientId }),
        });
        const data = (await res.json()) as { tournament?: TournamentRecord; error?: string };
        if (!res.ok || !data.tournament) {
          setTournamentError('Could not create tournament bracket.');
          return null;
        }
        setTournaments((prev) => [data.tournament!, ...prev]);
        return data.tournament;
      } catch {
        setTournamentError('Network error creating tournament.');
        return null;
      }
    },
    [clientId]
  );

  const joinTournament = useCallback(
    async (tournamentId: string, playerName: string): Promise<TournamentRecord | null> => {
      setTournamentError(null);
      try {
        const res = await fetch(
          getApiUrl(`/api/tournaments/${encodeURIComponent(tournamentId)}/join`),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ clientId, playerName }),
          }
        );
        const data = (await res.json()) as { tournament?: TournamentRecord; error?: string };
        if (!res.ok || !data.tournament) {
          setTournamentError('Unable to join this cup.');
          return null;
        }
        setTournaments((prev) =>
          prev.map((t) => (t.id === data.tournament!.id ? data.tournament! : t))
        );
        return data.tournament;
      } catch {
        setTournamentError('Network error joining tournament.');
        return null;
      }
    },
    [clientId]
  );

  const reportTournamentMatch = useCallback(
    async (
      tournamentId: string,
      matchId: string,
      didWin: boolean
    ): Promise<TournamentRecord | null> => {
      try {
        const res = await fetch(
          getApiUrl(`/api/tournaments/${encodeURIComponent(tournamentId)}/matches/${encodeURIComponent(matchId)}/result`),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ clientId, didWin }),
          }
        );
        const data = (await res.json()) as { tournament?: TournamentRecord };
        if (res.ok && data.tournament) {
          setTournaments((prev) =>
            prev.map((t) => (t.id === data.tournament!.id ? data.tournament! : t))
          );
          return data.tournament;
        }
      } catch {
        // non-blocking
      }
      return null;
    },
    [clientId]
  );

  const startStripeCheckout = useCallback(
    async (planId: ClubPlanId): Promise<{ ok: boolean; checkoutUrl?: string; message?: string; stripeConfigured?: boolean }> => {
      setBilling((prev) => ({ ...prev, loading: true, error: null }));
      try {
        const res = await fetch(getApiUrl('/api/billing/checkout'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientId,
            planId,
            returnUrl: `${window.location.origin}${window.location.pathname}`,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          checkoutUrl?: string;
          message?: string;
          stripeConfigured?: boolean;
        };
        setBilling((prev) => ({
          ...prev,
          loading: false,
          stripeConfigured:
            typeof data.stripeConfigured === 'boolean'
              ? data.stripeConfigured
              : prev.stripeConfigured,
          error: res.ok ? null : data.message || 'Unable to start checkout.',
        }));
        if (res.ok && data.checkoutUrl) {
          return { ok: true, checkoutUrl: data.checkoutUrl, stripeConfigured: true };
        }
        return {
          ok: false,
          message: data.message,
          stripeConfigured: data.stripeConfigured,
        };
      } catch {
        setBilling((prev) => ({
          ...prev,
          loading: false,
          error: 'Could not connect to billing service.',
        }));
        return { ok: false, message: 'Could not connect to billing service.' };
      }
    },
    [clientId]
  );

  const togglePreviewTrial = useCallback(
    async (planId: ClubPlanId, active: boolean) => {
      setBilling((prev) => ({ ...prev, loading: true, error: null }));
      try {
        const res = await fetch(getApiUrl('/api/billing/preview-trial'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clientId, planId, active }),
        });
        const data = (await res.json()) as { entitlement?: BillingEntitlement };
        if (res.ok && data.entitlement) {
          setBilling((prev) => ({
            ...prev,
            loading: false,
            entitlement: data.entitlement!,
            error: null,
          }));
          return;
        }
        setBilling((prev) => ({ ...prev, loading: false }));
      } catch {
        setBilling((prev) => ({ ...prev, loading: false }));
      }
    },
    [clientId]
  );

  const recordMatchHistory = useCallback(
    (entry: Omit<MatchHistoryRecord, 'id' | 'playedAt'>) => {
      const record: MatchHistoryRecord = {
        ...entry,
        id: `mh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        playedAt: Date.now(),
      };
      setMatchHistory((prev) => {
        const next = [record, ...prev].slice(0, 50);
        try {
          window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  const hasClubPass = billing.entitlement.active;

  const setTableTheme = useCallback(
    (theme: ClubTableTheme) => {
      const def = TABLE_THEMES.find((t) => t.id === theme);
      if (def?.premium && !hasClubPass) return false;
      setTableThemeState(theme);
      return true;
    },
    [hasClubPass]
  );

  const setCardBack = useCallback(
    (style: CardBackStyle) => {
      const def = CARD_BACK_STYLES.find((c) => c.id === style);
      if (def?.premium && !hasClubPass) return false;
      setCardBackState(style);
      return true;
    },
    [hasClubPass]
  );

  const statsSummary = useMemo(() => {
    const bhabi = matchHistory.filter((m) => m.gameType === 'getaway');
    const rung = matchHistory.filter((m) => m.gameType === 'rung');
    const bhabiWins = bhabi.filter((m) => m.won).length;
    const bhabiCount = bhabi.filter((m) => m.wasBhabi).length;
    const rungWins = rung.filter((m) => m.won).length;
    const rungKots = rung.filter((m) => m.won && m.isKot).length;
    const totalNetCoins = matchHistory.reduce((sum, m) => sum + m.netCoins, 0);
    const trophies = tournaments.filter((t) => t.championId === clientId).length;
    return {
      totalHands: matchHistory.length,
      totalWins: bhabiWins + rungWins,
      winRate: matchHistory.length > 0 ? Math.round(((bhabiWins + rungWins) / matchHistory.length) * 100) : 0,
      totalNetCoins,
      trophies,
      bhabi: {
        played: bhabi.length,
        wins: bhabiWins,
        bhabis: bhabiCount,
        escapeRate: bhabi.length > 0 ? Math.round(((bhabi.length - bhabiCount) / bhabi.length) * 100) : 0,
        netCoins: bhabi.reduce((s, m) => s + m.netCoins, 0),
      },
      rung: {
        played: rung.length,
        wins: rungWins,
        kots: rungKots,
        winRate: rung.length > 0 ? Math.round((rungWins / rung.length) * 100) : 0,
        netCoins: rung.reduce((s, m) => s + m.netCoins, 0),
      },
    };
  }, [matchHistory, tournaments, clientId]);

  return {
    clientId,
    tableTheme,
    cardBack,
    setTableTheme,
    setCardBack,
    matchHistory,
    recordMatchHistory,
    statsSummary,
    clubs,
    clubsLoading,
    clubError,
    activeClubCode,
    setActiveClubCode,
    refreshClubs,
    createClub,
    joinClub,
    attachClubRoom,
    recordClubMatchResult,
    tournaments,
    tournamentsLoading,
    tournamentError,
    activeTournamentMatch,
    setActiveTournamentMatch,
    refreshTournaments,
    createTournament,
    joinTournament,
    reportTournamentMatch,
    billing,
    hasClubPass,
    refreshBilling,
    startStripeCheckout,
    togglePreviewTrial,
  };
}
