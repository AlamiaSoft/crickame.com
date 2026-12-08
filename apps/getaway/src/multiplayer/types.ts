import type {
  RungLastTrickSummary,
  RungPhase,
  RungTrickPlay,
} from '../engine/rungEngine.ts';
import type {
  AnimationSpeed,
  BotTier,
  Card,
  GameDifficulty,
  GameType,
  HouseRules,
  LastTrickSummary,
  RungTeam,
  RungVariant,
  Suit,
  TrickPlay,
} from '../engine/types.ts';

export type RoomRole = 'player' | 'guest';

export type RoomPhase = 'lobby' | 'playing';

export type RoomVisibility = 'public' | 'private';

export interface LobbySeat {
  seatIndex: number;
  kind: 'empty' | 'human' | 'bot';
  name: string;
  clientId?: string;
  connected?: boolean;
  isHost?: boolean;
  difficulty?: GameDifficulty;
  coins?: number;
}

export interface GuestInfo {
  clientId: string;
  name: string;
  connected: boolean;
}

export interface SanitizedPlayerState {
  id: number;
  name: string;
  isHuman: boolean;
  connected: boolean;
  botTakeover: boolean;
  botTakeoverReason: 'disconnected' | 'manual' | null;
  tier: BotTier;
  expertisePct: number | null;
  cardCount: number;
  hand: Card[];
  escaped: boolean;
  escapeOrder: number | null;
  escapeTurn: number | null;
  thullasDelivered: number;
  thullasPickedUp: number;
  coins: number;
  coinReward: number;
  streakBonus: number;
  coinNetDelta: number;
}

export interface SanitizedGameState {
  dealNumber: number;
  bootAmount: number;
  players: SanitizedPlayerState[];
  burnedPile: Card[];
  currentTrick: TrickPlay[];
  ledSuit: Suit | null;
  trickLeaderId: number;
  currentTurnId: number;
  trickNumber: number;
  turnNumber: number;
  rules: HouseRules;
  escapeCount: number;
  isGameOver: boolean;
  bhabhiId: number | null;
  lastTrick: LastTrickSummary | null;
  totalThullas: number;
  activeParticipantsAtTrickStart: number[];
  legalCardIds: string[];
  resolvingSummary: LastTrickSummary | null;
  turnEndsAt: number | null;
  turnDurationMs: number;
}

export interface SanitizedRungPlayerState {
  id: number;
  name: string;
  team: RungTeam;
  isHuman: boolean;
  connected: boolean;
  botTakeover: boolean;
  botTakeoverReason: 'disconnected' | 'manual' | null;
  cardCount: number;
  hand: Card[];
  tricksWonPersonally: number;
  coins: number;
  coinReward: number;
  streakBonus: number;
  coinNetDelta: number;
}

export interface SanitizedRungGameState {
  dealNumber: number;
  bootAmount: number;
  variant: RungVariant;
  phase: RungPhase;
  players: SanitizedRungPlayerState[];
  trumpCallerId: number;
  trumpSuit: Suit | null;
  canSelectTrump: boolean;
  currentTrick: RungTrickPlay[];
  ledSuit: Suit | null;
  trickLeaderId: number;
  currentTurnId: number;
  trickNumber: number;
  turnNumber: number;
  teamTricks: Record<RungTeam, number>;
  doubleSarPile: number;
  doubleSarLastWinnerTeam: RungTeam | null;
  doubleSarConsecutive: number;
  lastTrick: RungLastTrickSummary | null;
  resolvingSummary: RungLastTrickSummary | null;
  isGameOver: boolean;
  winnerTeam: RungTeam | null;
  isKot: boolean;
  legalCardIds: string[];
  turnEndsAt: number | null;
  turnDurationMs: number;
}

export interface RoomNotice {
  id: string;
  text: string;
  tone: 'info' | 'warning' | 'success';
  createdAt: number;
}

export interface RoomSnapshot {
  code: string;
  gameType: GameType;
  rungVariant: RungVariant;
  visibility: RoomVisibility;
  phase: RoomPhase;
  hostClientId: string;
  maxPlayers: number;
  bootAmount: number;
  difficulty: GameDifficulty;
  rules: HouseRules;
  speed: AnimationSpeed;
  paceSeconds: number;
  seats: LobbySeat[];
  guests: GuestInfo[];
  myClientId: string;
  myRole: RoomRole;
  mySeatIndex: number | null;
  game: SanitizedGameState | null;
  rungGame: SanitizedRungGameState | null;
  notices: RoomNotice[];
  serverTime: number;
}

export interface PublicRoomPreview {
  exists: boolean;
  code: string;
  gameType?: GameType;
  rungVariant?: RungVariant;
  visibility?: RoomVisibility;
  phase?: RoomPhase;
  hostName?: string;
  maxPlayers?: number;
  bootAmount?: number;
  filledSeats?: number;
  openSeats?: number;
  guestCount?: number;
  difficulty?: GameDifficulty;
  rules?: HouseRules;
}

export interface OngoingPublicMatch {
  code: string;
  gameType: GameType;
  rungVariant?: RungVariant;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  humanCount: number;
  bootAmount: number;
  potAmount: number;
  trickNumber: number;
  guestCount: number;
  difficulty: GameDifficulty;
  startedAt: number;
}

export interface MatchInvite {
  code: string;
  gameType: GameType;
  rungVariant?: RungVariant;
  requesterClientId: string;
  requesterName: string;
  bootAmount: number;
  maxPlayers: number;
  filledSeats: number;
  difficulty: GameDifficulty;
  createdAt: number;
}

export interface LobbySummary {
  onlineCount: number;
  availableCount: number;
  ongoingMatches: OngoingPublicMatch[];
  invites: MatchInvite[];
  serverTime: number;
}

export type ClientWSMessage =
  | {
      type: 'presence:hello';
      clientId: string;
      name: string;
      coins: number;
      currentStreak: number;
    }
  | {
      type: 'presence:update';
      name?: string;
      coins?: number;
      currentStreak?: number;
    }
  | {
      type: 'match:create_public';
      clientId: string;
      name: string;
      coins: number;
      currentStreak: number;
      gameType?: GameType;
      rungVariant?: RungVariant;
      maxPlayers: number;
      bootAmount: number;
      difficulty: GameDifficulty;
      rules: HouseRules;
      speed: AnimationSpeed;
      paceSeconds?: number;
    }
  | {
      type: 'match:accept';
      code: string;
      clientId: string;
      name: string;
      coins: number;
      currentStreak: number;
    }
  | {
      type: 'match:decline';
      code: string;
    }
  | {
      type: 'room:join';
      code: string;
      clientId: string;
      name: string;
      role: RoomRole;
      coins?: number;
      currentStreak?: number;
    }
  | {
      type: 'room:switch_role';
      role: RoomRole;
      seatIndex?: number;
    }
  | {
      type: 'room:swap_seat';
      seatIndex: number;
    }
  | {
      type: 'room:fill_bot';
      seatIndex: number;
    }
  | {
      type: 'room:clear_seat';
      seatIndex: number;
    }
  | {
      type: 'room:update_settings';
      maxPlayers?: number;
      bootAmount?: number;
      difficulty?: GameDifficulty;
      rules?: HouseRules;
      rungVariant?: RungVariant;
      speed?: AnimationSpeed;
      paceSeconds?: number;
    }
  | {
      type: 'room:start_game';
    }
  | {
      type: 'room:select_trump';
      suit: Suit;
    }
  | {
      type: 'room:play_card';
      cardId: string;
    }
  | {
      type: 'room:toggle_auto_bot';
      enabled: boolean;
    }
  | {
      type: 'room:deal_again';
    }
  | {
      type: 'room:return_lobby';
    }
  | {
      type: 'room:leave';
    };

export type ServerWSMessage =
  | {
      type: 'lobby:state';
      summary: LobbySummary;
    }
  | {
      type: 'room:state';
      snapshot: RoomSnapshot;
    }
  | {
      type: 'room:error';
      message: string;
      fatal?: boolean;
    }
  | {
      type: 'room:left';
    };
