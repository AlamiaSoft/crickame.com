/**
 * Bidirectional TikTok-Feed Embedding Contract v1.0 & Social Feed DTOs
 *
 * Wire-compatible 1:1 with `@alamiasoft/juicekit-shell` (`feed-contract.ts`).
 */

export const FEED_CONTRACT_VERSION = '1.0' as const;
export const JUICEKIT_FEED_SOURCE = 'juicekit' as const;
export const GAMEPAD_HOST_SOURCE = 'gamepad-host' as const;

export type InboundFeedCommandType =
  | 'feed:engage'
  | 'feed:disengage'
  | 'feed:mute'
  | 'feed:kids_mode'
  | 'feed:insets'
  | 'feed:pause'
  | 'feed:resume';

export type OutboundFeedEventType =
  | 'ready'
  | 'feed:engaged_ack'
  | 'score'
  | 'stage_clear'
  | 'game_over'
  | 'pause'
  | 'resume'
  | 'compliance:blocked';

export interface FeedInsets {
  topPx?: number;
  rightPx?: number;
  bottomPx?: number;
  leftPx?: number;
  adBottomPx?: number;
}

export interface HostFeedMessage {
  source: typeof GAMEPAD_HOST_SOURCE;
  type: InboundFeedCommandType;
  data?: {
    muted?: boolean;
    kidsSafe?: boolean;
    insets?: FeedInsets;
  };
}

export interface GameFeedEventMessage {
  source: typeof JUICEKIT_FEED_SOURCE;
  contractVersion: typeof FEED_CONTRACT_VERSION;
  gameId: string;
  version?: string;
  type: OutboundFeedEventType;
  data?: Record<string, unknown>;
}

const INBOUND_TYPES: ReadonlySet<string> = new Set<InboundFeedCommandType>([
  'feed:engage',
  'feed:disengage',
  'feed:mute',
  'feed:kids_mode',
  'feed:insets',
  'feed:pause',
  'feed:resume',
]);

const OUTBOUND_TYPES: ReadonlySet<string> = new Set<OutboundFeedEventType>([
  'ready',
  'feed:engaged_ack',
  'score',
  'stage_clear',
  'game_over',
  'pause',
  'resume',
  'compliance:blocked',
]);

export function isHostFeedMessage(msg: unknown): msg is HostFeedMessage {
  if (!msg || typeof msg !== 'object') return false;
  const candidate = msg as Record<string, unknown>;
  return (
    candidate.source === GAMEPAD_HOST_SOURCE &&
    typeof candidate.type === 'string' &&
    INBOUND_TYPES.has(candidate.type)
  );
}

export function isGameFeedEventMessage(msg: unknown): msg is GameFeedEventMessage {
  if (!msg || typeof msg !== 'object') return false;
  const candidate = msg as Record<string, unknown>;
  return (
    candidate.source === JUICEKIT_FEED_SOURCE &&
    candidate.contractVersion === FEED_CONTRACT_VERSION &&
    typeof candidate.gameId === 'string' &&
    candidate.gameId.length > 0 &&
    typeof candidate.type === 'string' &&
    OUTBOUND_TYPES.has(candidate.type)
  );
}

export type FeedTab = 'for-you' | 'following' | 'trending';
export type FeedTelemetryEventType = 'impression' | 'play_start' | 'complete';
export type FeedPreviewMode = 'live-attract' | 'video-clip' | 'poster';

export interface FeedGameStatsDTO {
  plays: number;
  likes: number;
  bookmarks: number;
  comments: number;
  remixes: number;
}

export interface FeedViewerStateDTO {
  liked: boolean;
  bookmarked: boolean;
  following: boolean;
}

export type FeedVisibility = 'private' | 'friends' | 'unlisted' | 'public';

export interface FeedGameCardDTO {
  id: string;
  name: string;
  category: string;
  subgenre: string;
  metaLabel: string;
  shortDescription: string;
  route: string;
  iconKey: string;
  gradient: [string, string];
  orientationPolicy: 'portrait' | 'landscape' | 'adaptive';
  previewMode: FeedPreviewMode;
  previewVideoUrl?: string | null;
  previewAudioIncluded?: boolean;
  creatorHandle: string;
  creatorName: string;
  source: 'official' | 'ugc';
  remixedFromId?: string | null;
  visibility?: FeedVisibility;
  version: number;
  stats: FeedGameStatsDTO;
  viewer: FeedViewerStateDTO;
  feedRankScore: number;
  tags: string[];
}

export interface FeedTagSummaryDTO {
  tag: string;
  count: number;
  totalPlays: number;
}

export function normalizeHashtag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
}

export interface FeedResponseDTO {
  tab: FeedTab;
  items: FeedGameCardDTO[];
  total: number;
  nextCursor: number | null;
  kidsSafe: boolean;
  popularTags?: FeedTagSummaryDTO[];
}

export interface GameCommentDTO {
  id: string;
  gameId: string;
  authorName: string;
  authorHandle: string;
  avatarUrl: string | null;
  text: string;
  isMine: boolean;
  createdAt: string;
}

export const CARTRIDGE_MANIFEST_VERSION = '1.0' as const;

export interface GamepadCartridgeManifest {
  manifestVersion: typeof CARTRIDGE_MANIFEST_VERSION;
  id: string;
  name: string;
  category: 'arcade' | 'puzzles' | 'board' | 'cards';
  subgenre: string;
  metaLabel: string;
  shortDescription: string;
  howToPlay: string[];
  gradient: [string, string];
  orientationPolicy: 'portrait' | 'landscape' | 'adaptive';
  engine?: string;
  route?: string;
  creatorHandle?: string;
  creatorName?: string;
  iconPath?: string;
  version?: number;
  featuredInFeed?: boolean;
  tags?: string[];
}
