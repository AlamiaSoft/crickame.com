/**
 * Runtime-agnostic Card Club store for Private Clubs, Knockout Tournaments,
 * and Stripe Billing Checkout/Entitlements.
 *
 * Works identically inside Node Express (`server.ts`) and Cloudflare Durable Objects (`worker.ts`).
 */

export type ClubGameType = 'getaway' | 'rung';
export type ClubTableTheme = 'emerald' | 'midnight' | 'burgundy' | 'obsidian';
export type ClubPlanId = 'club_host_monthly' | 'club_host_annual';

export interface ClubMember {
  clientId: string;
  name: string;
  role: 'founder' | 'member';
  joinedAt: number;
  matchesPlayed: number;
  wins: number;
  bhabis: number;
  points: number;
}

export interface ClubMatchLogEntry {
  id: string;
  gameType: ClubGameType;
  roomCode?: string;
  winnerName: string;
  bhabiName?: string;
  netCoins: number;
  playedAt: number;
}

export interface ClubRecord {
  code: string;
  name: string;
  motto: string;
  founderClientId: string;
  founderName: string;
  defaultGame: ClubGameType;
  rungVariant: 'single_sar' | 'double_sar';
  defaultSeats: number;
  defaultBoot: number;
  theme: ClubTableTheme;
  isPublic: boolean;
  activeRoomCode: string | null;
  createdAt: number;
  members: ClubMember[];
  recentMatches: ClubMatchLogEntry[];
}

export interface TournamentMatch {
  id: string;
  roundIndex: number; // 0 = QF or SF, 1 = SF or Final, 2 = Final
  matchIndex: number;
  playerA: { id: string; name: string; isBot: boolean } | null;
  playerB: { id: string; name: string; isBot: boolean } | null;
  winnerId: string | null;
  winnerName: string | null;
  status: 'pending' | 'ready' | 'completed';
}

export interface TournamentRecord {
  id: string;
  name: string;
  gameType: ClubGameType;
  rungVariant: 'single_sar' | 'double_sar';
  size: 4 | 8;
  bootAmount: number;
  status: 'open' | 'active' | 'completed';
  createdBy: string;
  createdAt: number;
  entrants: Array<{ id: string; name: string; isBot: boolean }>;
  rounds: TournamentMatch[][];
  championId: string | null;
  championName: string | null;
}

export interface BillingEntitlement {
  clientId: string;
  active: boolean;
  planId: ClubPlanId | null;
  mode: 'stripe' | 'preview_trial' | 'none';
  activatedAt: number | null;
  expiresAt: number | null;
  stripeCustomerId: string | null;
}

export interface StripeEnvConfig {
  secretKey?: string;
  priceMonthly?: string;
  priceAnnual?: string;
  allowedOrigin?: string;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BOT_ROSTER = [
  'Rohan',
  'Zoya',
  'Kabir',
  'Nadia',
  'Vikram',
  'Aisha',
  'Tariq',
  'Meera',
  'Farhan',
  'Sana',
  'Arjun',
  'Leila',
];

function sanitizeText(raw: unknown, maxLen: number, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, maxLen);
  return cleaned || fallback;
}

function sanitizeClientId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{4,80}$/.test(trimmed)) return '';
  return trimmed;
}

function sanitizeClubCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

function randomCode(len: number): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

function clampSeats(n: unknown, game: ClubGameType): number {
  if (game === 'rung') return 4;
  const parsed = Math.floor(Number(n));
  if (!Number.isFinite(parsed)) return 4;
  return Math.max(2, Math.min(8, parsed));
}

function clampBoot(n: unknown): number {
  const parsed = Math.floor(Number(n));
  const allowed = [0, 50, 100, 250, 500, 1000];
  if (allowed.includes(parsed)) return parsed;
  return 100;
}

function sanitizeTheme(raw: unknown): ClubTableTheme {
  if (raw === 'midnight' || raw === 'burgundy' || raw === 'obsidian') return raw;
  return 'emerald';
}

export class ClubStore {
  private clubs = new Map<string, ClubRecord>();
  private tournaments = new Map<string, TournamentRecord>();
  private entitlements = new Map<string, BillingEntitlement>();

  constructor() {
    this.seedCommunityDefaults();
  }

  private seedCommunityDefaults(): void {
    const now = Date.now();
    // Seed 2 real open community clubs so first-time visitors can join & launch a table immediately
    const heritageClub: ClubRecord = {
      code: 'ROYAL4',
      name: 'Royal Felt Parlor',
      motto: 'Classic 4-seat Bhabi Thulla evenings',
      founderClientId: 'club_host_royal',
      founderName: 'Club Steward',
      defaultGame: 'getaway',
      rungVariant: 'single_sar',
      defaultSeats: 4,
      defaultBoot: 100,
      theme: 'emerald',
      isPublic: true,
      activeRoomCode: null,
      createdAt: now - 86_400_000 * 14,
      members: [
        {
          clientId: 'club_host_royal',
          name: 'Club Steward',
          role: 'founder',
          joinedAt: now - 86_400_000 * 14,
          matchesPlayed: 12,
          wins: 8,
          bhabis: 2,
          points: 240,
        },
        {
          clientId: 'member_zoya',
          name: 'Zoya',
          role: 'member',
          joinedAt: now - 86_400_000 * 10,
          matchesPlayed: 9,
          wins: 5,
          bhabis: 1,
          points: 165,
        },
      ],
      recentMatches: [],
    };

    const rungClub: ClubRecord = {
      code: 'TRUMP8',
      name: 'Double Sar Society',
      motto: '4-player partnership Rung — call trump sharp',
      founderClientId: 'club_host_rung',
      founderName: 'Captain Kabir',
      defaultGame: 'rung',
      rungVariant: 'double_sar',
      defaultSeats: 4,
      defaultBoot: 250,
      theme: 'midnight',
      isPublic: true,
      activeRoomCode: null,
      createdAt: now - 86_400_000 * 9,
      members: [
        {
          clientId: 'club_host_rung',
          name: 'Captain Kabir',
          role: 'founder',
          joinedAt: now - 86_400_000 * 9,
          matchesPlayed: 10,
          wins: 7,
          bhabis: 0,
          points: 215,
        },
      ],
      recentMatches: [],
    };

    this.clubs.set(heritageClub.code, heritageClub);
    this.clubs.set(rungClub.code, rungClub);

    // Seed 2 ready-to-enter weekly Knockout Cups
    const getawayCup = this.buildTournamentRecord({
      id: 'cup_bhabi_weekend',
      name: 'Weekend Bhabi Cup',
      gameType: 'getaway',
      rungVariant: 'single_sar',
      size: 4,
      bootAmount: 100,
      createdBy: 'Card Club',
      entrants: [
        { id: 'bot_seed_1', name: 'Rohan', isBot: true },
        { id: 'bot_seed_2', name: 'Zoya', isBot: true },
        { id: 'bot_seed_3', name: 'Kabir', isBot: true },
      ],
    });
    const rungCup = this.buildTournamentRecord({
      id: 'cup_rung_masters',
      name: 'Rung Trump Masters',
      gameType: 'rung',
      rungVariant: 'single_sar',
      size: 4,
      bootAmount: 250,
      createdBy: 'Card Club',
      entrants: [
        { id: 'bot_seed_4', name: 'Nadia', isBot: true },
        { id: 'bot_seed_5', name: 'Vikram', isBot: true },
        { id: 'bot_seed_6', name: 'Aisha', isBot: true },
      ],
    });
    this.tournaments.set(getawayCup.id, getawayCup);
    this.tournaments.set(rungCup.id, rungCup);
  }

  // ── Private Clubs ─────────────────────────────────────────────────────────

  listClubs(clientId?: string): ClubRecord[] {
    const cleanId = sanitizeClientId(clientId);
    const list: ClubRecord[] = [];
    for (const club of this.clubs.values()) {
      const isMember = cleanId
        ? club.members.some((m) => m.clientId === cleanId)
        : false;
      if (club.isPublic || isMember) {
        list.push(this.cloneClub(club));
      }
    }
    list.sort((a, b) => {
      const aMember = cleanId && a.members.some((m) => m.clientId === cleanId) ? 1 : 0;
      const bMember = cleanId && b.members.some((m) => m.clientId === cleanId) ? 1 : 0;
      if (aMember !== bMember) return bMember - aMember;
      return b.createdAt - a.createdAt;
    });
    return list;
  }

  getClub(rawCode: string): ClubRecord | null {
    const code = sanitizeClubCode(rawCode);
    const club = this.clubs.get(code);
    return club ? this.cloneClub(club) : null;
  }

  createClub(input: {
    clientId: unknown;
    founderName: unknown;
    name: unknown;
    motto?: unknown;
    defaultGame?: unknown;
    rungVariant?: unknown;
    defaultSeats?: unknown;
    defaultBoot?: unknown;
    theme?: unknown;
    isPublic?: unknown;
  }): { ok: true; club: ClubRecord } | { ok: false; error: string } {
    const clientId = sanitizeClientId(input.clientId);
    if (!clientId) return { ok: false, error: 'INVALID_CLIENT_ID' };

    const name = sanitizeText(input.name, 42, '');
    if (name.length < 2) return { ok: false, error: 'CLUB_NAME_REQUIRED' };

    const founderName = sanitizeText(input.founderName, 24, 'Host');
    const motto = sanitizeText(input.motto, 96, 'Private card table for friends');
    const defaultGame: ClubGameType = input.defaultGame === 'rung' ? 'rung' : 'getaway';
    const rungVariant = input.rungVariant === 'double_sar' ? 'double_sar' : 'single_sar';
    const defaultSeats = clampSeats(input.defaultSeats, defaultGame);
    const defaultBoot = clampBoot(input.defaultBoot);
    const theme = sanitizeTheme(input.theme);
    const isPublic = Boolean(input.isPublic);

    let code = randomCode(6);
    while (this.clubs.has(code)) {
      code = randomCode(6);
    }

    const now = Date.now();
    const club: ClubRecord = {
      code,
      name,
      motto,
      founderClientId: clientId,
      founderName,
      defaultGame,
      rungVariant,
      defaultSeats,
      defaultBoot,
      theme,
      isPublic,
      activeRoomCode: null,
      createdAt: now,
      members: [
        {
          clientId,
          name: founderName,
          role: 'founder',
          joinedAt: now,
          matchesPlayed: 0,
          wins: 0,
          bhabis: 0,
          points: 0,
        },
      ],
      recentMatches: [],
    };

    this.clubs.set(code, club);
    return { ok: true, club: this.cloneClub(club) };
  }

  joinClub(
    rawCode: unknown,
    clientIdRaw: unknown,
    playerNameRaw: unknown
  ): { ok: true; club: ClubRecord } | { ok: false; error: string } {
    const code = sanitizeClubCode(rawCode);
    const clientId = sanitizeClientId(clientIdRaw);
    if (!code) return { ok: false, error: 'INVALID_CLUB_CODE' };
    if (!clientId) return { ok: false, error: 'INVALID_CLIENT_ID' };

    const club = this.clubs.get(code);
    if (!club) return { ok: false, error: 'CLUB_NOT_FOUND' };

    const name = sanitizeText(playerNameRaw, 24, 'Player');
    const existing = club.members.find((m) => m.clientId === clientId);
    if (existing) {
      existing.name = name;
    } else if (club.members.length < 64) {
      club.members.push({
        clientId,
        name,
        role: 'member',
        joinedAt: Date.now(),
        matchesPlayed: 0,
        wins: 0,
        bhabis: 0,
        points: 0,
      });
    } else {
      return { ok: false, error: 'CLUB_FULL' };
    }

    return { ok: true, club: this.cloneClub(club) };
  }

  setActiveRoom(rawCode: string, roomCode: string | null): ClubRecord | null {
    const code = sanitizeClubCode(rawCode);
    const club = this.clubs.get(code);
    if (!club) return null;
    club.activeRoomCode = roomCode ? sanitizeClubCode(roomCode) || null : null;
    return this.cloneClub(club);
  }

  recordClubResult(
    rawCode: string,
    input: {
      clientId: unknown;
      playerName: unknown;
      gameType: unknown;
      didWin: unknown;
      wasBhabi?: unknown;
      netCoins?: unknown;
      roomCode?: unknown;
      bhabiName?: unknown;
    }
  ): { ok: true; club: ClubRecord } | { ok: false; error: string } {
    const code = sanitizeClubCode(rawCode);
    const clientId = sanitizeClientId(input.clientId);
    if (!code || !clientId) return { ok: false, error: 'INVALID_REQUEST' };

    const club = this.clubs.get(code);
    if (!club) return { ok: false, error: 'CLUB_NOT_FOUND' };

    const name = sanitizeText(input.playerName, 24, 'Player');
    let member = club.members.find((m) => m.clientId === clientId);
    if (!member) {
      member = {
        clientId,
        name,
        role: 'member',
        joinedAt: Date.now(),
        matchesPlayed: 0,
        wins: 0,
        bhabis: 0,
        points: 0,
      };
      club.members.push(member);
    } else {
      member.name = name;
    }

    const didWin = Boolean(input.didWin);
    const wasBhabi = Boolean(input.wasBhabi);
    const netCoins = Math.max(-50000, Math.min(50000, Math.round(Number(input.netCoins) || 0)));
    const gameType: ClubGameType = input.gameType === 'rung' ? 'rung' : 'getaway';

    member.matchesPlayed += 1;
    if (didWin) {
      member.wins += 1;
      member.points += 30;
    } else if (wasBhabi) {
      member.bhabis += 1;
      member.points = Math.max(0, member.points - 5);
    } else {
      member.points += 12;
    }

    club.recentMatches.unshift({
      id: `cm_${Date.now()}_${randomCode(4)}`,
      gameType,
      roomCode: typeof input.roomCode === 'string' ? sanitizeClubCode(input.roomCode) : undefined,
      winnerName: didWin ? name : sanitizeText(input.playerName, 24, 'Table Rival'),
      bhabiName: wasBhabi
        ? name
        : typeof input.bhabiName === 'string' && input.bhabiName.trim()
        ? sanitizeText(input.bhabiName, 24, '')
        : undefined,
      netCoins,
      playedAt: Date.now(),
    });
    if (club.recentMatches.length > 20) {
      club.recentMatches.length = 20;
    }

    return { ok: true, club: this.cloneClub(club) };
  }

  private cloneClub(club: ClubRecord): ClubRecord {
    return {
      ...club,
      members: [...club.members].sort((a, b) => b.points - a.points || b.wins - a.wins),
      recentMatches: [...club.recentMatches],
    };
  }

  // ── Knockout Tournaments ──────────────────────────────────────────────────

  listTournaments(): TournamentRecord[] {
    return Array.from(this.tournaments.values())
      .map((t) => this.cloneTournament(t))
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  createTournament(input: {
    clientId: unknown;
    playerName: unknown;
    name: unknown;
    gameType?: unknown;
    rungVariant?: unknown;
    size?: unknown;
    bootAmount?: unknown;
  }): { ok: true; tournament: TournamentRecord } | { ok: false; error: string } {
    const clientId = sanitizeClientId(input.clientId);
    if (!clientId) return { ok: false, error: 'INVALID_CLIENT_ID' };

    const name = sanitizeText(input.name, 44, 'Club Knockout Cup');
    const playerName = sanitizeText(input.playerName, 24, 'Host');
    const gameType: ClubGameType = input.gameType === 'rung' ? 'rung' : 'getaway';
    const rungVariant = input.rungVariant === 'double_sar' ? 'double_sar' : 'single_sar';
    const size: 4 | 8 = Number(input.size) === 8 ? 8 : 4;
    const bootAmount = clampBoot(input.bootAmount);

    const id = `cup_${Date.now().toString(36)}_${randomCode(4)}`;
    const entrants: Array<{ id: string; name: string; isBot: boolean }> = [
      { id: clientId, name: playerName, isBot: false },
    ];
    let botCursor = 0;
    while (entrants.length < size) {
      const botName = BOT_ROSTER[botCursor % BOT_ROSTER.length];
      botCursor += 1;
      entrants.push({
        id: `bot_${id}_${botCursor}`,
        name: botName,
        isBot: true,
      });
    }

    const tournament = this.buildTournamentRecord({
      id,
      name,
      gameType,
      rungVariant,
      size,
      bootAmount,
      createdBy: playerName,
      entrants,
      autoStart: true,
    });
    this.tournaments.set(id, tournament);
    return { ok: true, tournament: this.cloneTournament(tournament) };
  }

  joinTournament(
    tournamentId: string,
    clientIdRaw: unknown,
    playerNameRaw: unknown
  ): { ok: true; tournament: TournamentRecord } | { ok: false; error: string } {
    const clientId = sanitizeClientId(clientIdRaw);
    if (!clientId) return { ok: false, error: 'INVALID_CLIENT_ID' };

    const tournament = this.tournaments.get(tournamentId);
    if (!tournament) return { ok: false, error: 'TOURNAMENT_NOT_FOUND' };

    const playerName = sanitizeText(playerNameRaw, 24, 'Player');
    const alreadyIn = tournament.entrants.some((e) => e.id === clientId);
    if (alreadyIn) {
      return { ok: true, tournament: this.cloneTournament(tournament) };
    }

    if (tournament.status !== 'open') {
      return { ok: false, error: 'TOURNAMENT_ALREADY_STARTED' };
    }

    tournament.entrants.unshift({ id: clientId, name: playerName, isBot: false });
    if (tournament.entrants.length > tournament.size) {
      // Remove last bot to keep bracket exact
      const lastBotIdx = [...tournament.entrants].reverse().findIndex((e) => e.isBot);
      if (lastBotIdx >= 0) {
        tournament.entrants.splice(tournament.entrants.length - 1 - lastBotIdx, 1);
      } else {
        tournament.entrants.length = tournament.size;
      }
    }

    // Fill remaining seats with bots and lock bracket so the player can immediately play Round 1
    let botCounter = 1;
    while (tournament.entrants.length < tournament.size) {
      tournament.entrants.push({
        id: `bot_${tournament.id}_${botCounter}`,
        name: BOT_ROSTER[(botCounter + 3) % BOT_ROSTER.length],
        isBot: true,
      });
      botCounter += 1;
    }

    const started = this.buildTournamentRecord({
      id: tournament.id,
      name: tournament.name,
      gameType: tournament.gameType,
      rungVariant: tournament.rungVariant,
      size: tournament.size,
      bootAmount: tournament.bootAmount,
      createdBy: tournament.createdBy,
      entrants: tournament.entrants,
      autoStart: true,
    });
    this.tournaments.set(tournament.id, started);
    return { ok: true, tournament: this.cloneTournament(started) };
  }

  reportTournamentMatchResult(
    tournamentId: string,
    matchId: string,
    input: {
      clientId: unknown;
      didWin: unknown;
    }
  ): { ok: true; tournament: TournamentRecord } | { ok: false; error: string } {
    const clientId = sanitizeClientId(input.clientId);
    if (!clientId) return { ok: false, error: 'INVALID_CLIENT_ID' };

    const tournament = this.tournaments.get(tournamentId);
    if (!tournament) return { ok: false, error: 'TOURNAMENT_NOT_FOUND' };

    let targetRound = -1;
    let targetMatch: TournamentMatch | null = null;
    for (let r = 0; r < tournament.rounds.length; r++) {
      const found = tournament.rounds[r].find((m) => m.id === matchId);
      if (found) {
        targetRound = r;
        targetMatch = found;
        break;
      }
    }
    if (!targetMatch || targetRound < 0) {
      return { ok: false, error: 'MATCH_NOT_FOUND' };
    }
    if (targetMatch.status === 'completed') {
      return { ok: true, tournament: this.cloneTournament(tournament) };
    }

    const isPlayerA = targetMatch.playerA?.id === clientId;
    const isPlayerB = targetMatch.playerB?.id === clientId;
    if (!isPlayerA && !isPlayerB) {
      return { ok: false, error: 'NOT_A_MATCH_PARTICIPANT' };
    }

    const didWin = Boolean(input.didWin);
    const winner = didWin
      ? isPlayerA
        ? targetMatch.playerA
        : targetMatch.playerB
      : isPlayerA
      ? targetMatch.playerB
      : targetMatch.playerA;

    if (!winner) return { ok: false, error: 'MATCH_NOT_READY' };

    targetMatch.winnerId = winner.id;
    targetMatch.winnerName = winner.name;
    targetMatch.status = 'completed';

    // Resolve any parallel bot-vs-bot matches in the same round deterministically
    for (const m of tournament.rounds[targetRound]) {
      if (
        m.status !== 'completed' &&
        m.playerA &&
        m.playerB &&
        m.playerA.isBot &&
        m.playerB.isBot
      ) {
        const botWinner = (m.matchIndex + targetRound) % 2 === 0 ? m.playerA : m.playerB;
        m.winnerId = botWinner.id;
        m.winnerName = botWinner.name;
        m.status = 'completed';
      }
    }

    this.propagateBracket(tournament);
    return { ok: true, tournament: this.cloneTournament(tournament) };
  }

  private buildTournamentRecord(cfg: {
    id: string;
    name: string;
    gameType: ClubGameType;
    rungVariant: 'single_sar' | 'double_sar';
    size: 4 | 8;
    bootAmount: number;
    createdBy: string;
    entrants: Array<{ id: string; name: string; isBot: boolean }>;
    autoStart?: boolean;
  }): TournamentRecord {
    const totalRounds = cfg.size === 8 ? 3 : 2;
    const rounds: TournamentMatch[][] = [];

    for (let r = 0; r < totalRounds; r++) {
      const matchCount = cfg.size / Math.pow(2, r + 1);
      const roundMatches: TournamentMatch[] = [];
      for (let m = 0; m < matchCount; m++) {
        const playerA = r === 0 ? cfg.entrants[m * 2] ?? null : null;
        const playerB = r === 0 ? cfg.entrants[m * 2 + 1] ?? null : null;
        roundMatches.push({
          id: `${cfg.id}_r${r}_m${m}`,
          roundIndex: r,
          matchIndex: m,
          playerA,
          playerB,
          winnerId: null,
          winnerName: null,
          status: cfg.autoStart && playerA && playerB ? 'ready' : 'pending',
        });
      }
      rounds.push(roundMatches);
    }

    const record: TournamentRecord = {
      id: cfg.id,
      name: cfg.name,
      gameType: cfg.gameType,
      rungVariant: cfg.rungVariant,
      size: cfg.size,
      bootAmount: cfg.bootAmount,
      status: cfg.autoStart ? 'active' : 'open',
      createdBy: cfg.createdBy,
      createdAt: Date.now(),
      entrants: [...cfg.entrants],
      rounds,
      championId: null,
      championName: null,
    };

    if (cfg.autoStart) {
      this.propagateBracket(record);
    }

    return record;
  }

  private propagateBracket(tournament: TournamentRecord): void {
    for (let r = 0; r < tournament.rounds.length - 1; r++) {
      const currentRound = tournament.rounds[r];
      const nextRound = tournament.rounds[r + 1];
      for (let i = 0; i < currentRound.length; i++) {
        const match = currentRound[i];
        if (match.status === 'completed' && match.winnerId) {
          const winnerObj =
            match.playerA?.id === match.winnerId ? match.playerA : match.playerB;
          const nextMatch = nextRound[Math.floor(i / 2)];
          if (nextMatch && winnerObj) {
            if (i % 2 === 0) {
              nextMatch.playerA = winnerObj;
            } else {
              nextMatch.playerB = winnerObj;
            }
            if (nextMatch.playerA && nextMatch.playerB && nextMatch.status === 'pending') {
              nextMatch.status = 'ready';
            }
          }
        }
      }
    }

    // Check final match
    const finalRound = tournament.rounds[tournament.rounds.length - 1];
    const finalMatch = finalRound?.[0];
    if (finalMatch && finalMatch.status === 'completed' && finalMatch.winnerId) {
      tournament.status = 'completed';
      tournament.championId = finalMatch.winnerId;
      tournament.championName = finalMatch.winnerName;
    }
  }

  private cloneTournament(t: TournamentRecord): TournamentRecord {
    return {
      ...t,
      entrants: [...t.entrants],
      rounds: t.rounds.map((r) => r.map((m) => ({ ...m }))),
    };
  }

  // ── Billing & Club Host Pass ──────────────────────────────────────────────

  getBillingStatus(clientIdRaw: unknown, stripeConfigured: boolean): {
    stripeConfigured: boolean;
    entitlement: BillingEntitlement;
    plans: Array<{
      id: ClubPlanId;
      name: string;
      priceLabel: string;
      interval: 'month' | 'year';
      savingsLabel?: string;
    }>;
  } {
    const clientId = sanitizeClientId(clientIdRaw) || 'guest';
    const existing = this.entitlements.get(clientId);
    const entitlement: BillingEntitlement = existing ?? {
      clientId,
      active: false,
      planId: null,
      mode: 'none',
      activatedAt: null,
      expiresAt: null,
      stripeCustomerId: null,
    };

    return {
      stripeConfigured,
      entitlement,
      plans: [
        {
          id: 'club_host_monthly',
          name: 'Club Host Pass',
          priceLabel: '$4.99 / mo',
          interval: 'month',
        },
        {
          id: 'club_host_annual',
          name: 'Club Host Pass (Annual)',
          priceLabel: '$39.99 / yr',
          interval: 'year',
          savingsLabel: 'Save 33%',
        },
      ],
    };
  }

  setPreviewTrial(
    clientIdRaw: unknown,
    planIdRaw: unknown,
    active: boolean
  ): { ok: true; entitlement: BillingEntitlement } | { ok: false; error: string } {
    const clientId = sanitizeClientId(clientIdRaw);
    if (!clientId) return { ok: false, error: 'INVALID_CLIENT_ID' };
    const planId: ClubPlanId =
      planIdRaw === 'club_host_annual' ? 'club_host_annual' : 'club_host_monthly';

    const entitlement: BillingEntitlement = active
      ? {
          clientId,
          active: true,
          planId,
          mode: 'preview_trial',
          activatedAt: Date.now(),
          expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
          stripeCustomerId: null,
        }
      : {
          clientId,
          active: false,
          planId: null,
          mode: 'none',
          activatedAt: null,
          expiresAt: null,
          stripeCustomerId: null,
        };

    this.entitlements.set(clientId, entitlement);
    return { ok: true, entitlement };
  }

  async createStripeCheckoutSession(
    input: {
      clientId: unknown;
      planId: unknown;
      returnUrl: unknown;
    },
    stripeConfig: StripeEnvConfig
  ): Promise<
    | { ok: true; checkoutUrl: string; sessionId: string }
    | { ok: false; status: number; error: string; stripeConfigured: boolean; message: string }
  > {
    const clientId = sanitizeClientId(input.clientId);
    if (!clientId) {
      return {
        ok: false,
        status: 400,
        error: 'INVALID_CLIENT_ID',
        stripeConfigured: Boolean(stripeConfig.secretKey),
        message: 'Valid player ID is required.',
      };
    }

    const planId = input.planId === 'club_host_annual'
      ? 'club_host_annual'
      : input.planId === 'club_host_monthly'
      ? 'club_host_monthly'
      : null;
    if (!planId) {
      return {
        ok: false,
        status: 400,
        error: 'INVALID_PLAN_ID',
        stripeConfigured: Boolean(stripeConfig.secretKey),
        message: 'Unsupported billing plan.',
      };
    }

    const secretKey = (stripeConfig.secretKey || '').trim();
    if (!secretKey) {
      return {
        ok: false,
        status: 503,
        error: 'STRIPE_NOT_CONFIGURED',
        stripeConfigured: false,
        message: 'Stripe secret key is not set on this server. Add STRIPE_SECRET_KEY to enable live checkout, or activate the preview trial.',
      };
    }

    // Validate returnUrl to prevent open redirects
    let safeReturn = (stripeConfig.allowedOrigin || 'http://localhost:3000').replace(/\/+$/, '');
    if (typeof input.returnUrl === 'string' && input.returnUrl.trim()) {
      try {
        const u = new URL(input.returnUrl.trim());
        if (
          (u.protocol === 'https:' || u.protocol === 'http:') &&
          (!stripeConfig.allowedOrigin || u.origin === new URL(stripeConfig.allowedOrigin).origin)
        ) {
          safeReturn = `${u.origin}${u.pathname}`;
        }
      } catch {
        // Keep safeReturn fallback
      }
    }

    const isAnnual = planId === 'club_host_annual';
    const configuredPrice = (isAnnual ? stripeConfig.priceAnnual : stripeConfig.priceMonthly || '').trim();

    const params = new URLSearchParams();
    params.set('mode', 'subscription');
    params.set('client_reference_id', clientId);
    params.set('success_url', `${safeReturn}?billing=success&plan=${planId}`);
    params.set('cancel_url', `${safeReturn}?billing=canceled`);
    params.set('metadata[playerId]', clientId);
    params.set('metadata[passId]', 'vip_all_access');
    params.set('metadata[planId]', planId);
    params.set('line_items[0][quantity]', '1');

    if (configuredPrice) {
      params.set('line_items[0][price]', configuredPrice);
    } else {
      params.set('line_items[0][price_data][currency]', 'usd');
      params.set('line_items[0][price_data][unit_amount]', isAnnual ? '3999' : '499');
      params.set('line_items[0][price_data][recurring][interval]', isAnnual ? 'year' : 'month');
      params.set(
        'line_items[0][price_data][product_data][name]',
        isAnnual ? 'Card Club Host Pass (Annual)' : 'Card Club Host Pass (Monthly)'
      );
    }

    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    const payload = (await res.json().catch(() => ({}))) as {
      id?: string;
      url?: string;
      error?: { message?: string };
    };
    if (!res.ok || !payload.url || !payload.id) {
      return {
        ok: false,
        status: 502,
        error: 'STRIPE_CHECKOUT_FAILED',
        stripeConfigured: true,
        message: payload?.error?.message || 'Stripe rejected checkout session creation.',
      };
    }

    return { ok: true, checkoutUrl: payload.url, sessionId: payload.id };
  }
}
