/**
 * Host-Side Feed Bridge, Slot Memory Policy & Safe Iframe Utilities
 *
 * Wire-compatible 1:1 with `@crickiq/shared` (`feed-contract.ts`) and
 * `E:\Alamia\Alamia-JuiceKit-Pro\packages\shell\src\feed-contract.ts`.
 */

import { MOBILE_VIDEO_FAST_PATH_GAME_IDS } from '@crickiq/game-engine';
import {
  GAMEPAD_HOST_SOURCE,
  isGameFeedEventMessage,
  type FeedGameCardDTO,
  type FeedInsets,
  type GameFeedEventMessage,
  type HostFeedMessage,
  type InboundFeedCommandType,
} from '@crickiq/shared';

export type FeedSlotRole = 'active' | 'adjacent' | 'unmounted';

export function resolveFeedSlotRole(index: number, activeIndex: number): FeedSlotRole {
  if (index === activeIndex) return 'active';
  if (Math.abs(index - activeIndex) === 1) return 'adjacent';
  return 'unmounted';
}

export function shouldUseVideoClipPreview(
  game: Pick<FeedGameCardDTO, 'id' | 'previewMode' | 'previewVideoUrl'>,
  isMobileCoarsePointer: boolean
): boolean {
  if (!game.previewVideoUrl) return false;
  if (game.previewMode === 'video-clip') return true;
  if (isMobileCoarsePointer && MOBILE_VIDEO_FAST_PATH_GAME_IDS.has(game.id)) {
    return true;
  }
  return false;
}

export function createHostFeedMessage(
  type: InboundFeedCommandType,
  data?: HostFeedMessage['data']
): HostFeedMessage {
  return data !== undefined
    ? { source: GAMEPAD_HOST_SOURCE, type, data }
    : { source: GAMEPAD_HOST_SOURCE, type };
}

export function isCapacitorNativeWebView(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  if (Boolean(w.__JUICEKIT_ANDROID__)) return true;
  if (window.location?.protocol === 'capacitor:') return true;
  if (window.location?.origin === 'https://localhost') return true;
  return false;
}

export function buildFeedIframeUrl(
  route: string,
  options?: { autoplay?: boolean; attract?: boolean }
): string | null {
  if (typeof route !== 'string') return null;
  const trimmed = route.trim();
  // Only allow safe relative same-origin paths (reject protocol-relative, absolute, javascript:)
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  if (/[\s\\]/.test(trimmed)) return null;

  const hashIdx = trimmed.indexOf('#');
  const hash = hashIdx >= 0 ? trimmed.slice(hashIdx) : '';
  const withoutHash = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;

  const queryIdx = withoutHash.indexOf('?');
  const pathPart = queryIdx >= 0 ? withoutHash.slice(0, queryIdx) : withoutHash;
  const queryPart = queryIdx >= 0 ? withoutHash.slice(queryIdx + 1) : '';

  const params = new URLSearchParams(queryPart);
  params.set('feed', '1');
  params.set('embed', '1');
  if (options?.autoplay) {
    params.set('autoplay', '1');
  }
  if (options?.attract) {
    params.set('attract', '1');
  }
  const qs = params.toString();
  if (isCapacitorNativeWebView() && pathPart.startsWith('/games/')) {
    return `https://play.gamepad.win${pathPart}?${qs}${hash}`;
  }
  return `${pathPart}?${qs}${hash}`;
}

export function resolveIframeSandboxPolicy(source: 'official' | 'ugc'): string {
  return source === 'official'
    ? 'allow-scripts allow-same-origin allow-pointer-lock allow-popups'
    : 'allow-scripts allow-same-origin allow-pointer-lock';
}

export interface FeedHostBridgeOptions {
  gameId: string;
  getTargetWindow: () => { postMessage: (msg: unknown, targetOrigin: string) => void } | null;
  targetOrigin?: string;
  onReady?: (capabilities?: string[]) => void;
  onEngagedAck?: (engaged: boolean, contractVersion: string) => void;
  onScore?: (score: number, stage?: number) => void;
  onStageClear?: (stage: number, stars?: number, score?: number) => void;
  onGameOver?: (score: number, stage?: number) => void;
  onPause?: () => void;
  onResume?: () => void;
  onComplianceBlocked?: (reason: string) => void;
  postMessageFn?: (msg: HostFeedMessage, targetOrigin: string) => void;
}

export interface HostMessageEventLike {
  source?: unknown;
  origin?: string;
  data?: unknown;
}

export class FeedHostBridge {
  private readonly opts: FeedHostBridgeOptions;
  private boundListener: ((ev: MessageEvent) => void) | null = null;

  constructor(opts: FeedHostBridgeOptions) {
    this.opts = opts;
  }

  private getTargetOrigin(): string {
    if (this.opts.targetOrigin) return this.opts.targetOrigin;
    if (isCapacitorNativeWebView()) return '*';
    if (typeof window !== 'undefined' && window.location?.origin) {
      return window.location.origin;
    }
    return '*';
  }

  sendCommand(type: InboundFeedCommandType, data?: HostFeedMessage['data']): boolean {
    const msg = createHostFeedMessage(type, data);
    const origin = this.getTargetOrigin();
    if (this.opts.postMessageFn) {
      this.opts.postMessageFn(msg, origin);
      return true;
    }
    const targetWin = this.opts.getTargetWindow();
    if (!targetWin) return false;
    try {
      targetWin.postMessage(msg, origin);
      return true;
    } catch {
      return false;
    }
  }

  engage(): boolean {
    return this.sendCommand('feed:engage', {});
  }

  disengage(): boolean {
    return this.sendCommand('feed:disengage', {});
  }

  setMuted(muted: boolean): boolean {
    return this.sendCommand('feed:mute', { muted: Boolean(muted) });
  }

  setKidsSafe(kidsSafe: boolean): boolean {
    return this.sendCommand('feed:kids_mode', { kidsSafe: Boolean(kidsSafe) });
  }

  setInsets(insets: FeedInsets): boolean {
    return this.sendCommand('feed:insets', { insets });
  }

  pause(): boolean {
    return this.sendCommand('feed:pause', {});
  }

  resume(): boolean {
    return this.sendCommand('feed:resume', {});
  }

  handleMessageEvent(event: HostMessageEventLike): boolean {
    const expectedWin = this.opts.getTargetWindow();
    if (expectedWin && event.source && event.source !== expectedWin) {
      return false;
    }
    if (!isGameFeedEventMessage(event.data)) {
      return false;
    }
    const msg: GameFeedEventMessage = event.data;
    if (msg.gameId !== this.opts.gameId) {
      return false;
    }
    const data = msg.data ?? {};

    switch (msg.type) {
      case 'ready': {
        const caps = Array.isArray(data.capabilities)
          ? data.capabilities.filter((c): c is string => typeof c === 'string')
          : undefined;
        this.opts.onReady?.(caps);
        return true;
      }
      case 'feed:engaged_ack':
        this.opts.onEngagedAck?.(Boolean(data.engaged), msg.contractVersion);
        return true;
      case 'score': {
        const score = typeof data.score === 'number' && Number.isFinite(data.score) ? data.score : 0;
        const stage = typeof data.stage === 'number' && Number.isFinite(data.stage) ? data.stage : undefined;
        this.opts.onScore?.(score, stage);
        return true;
      }
      case 'stage_clear': {
        const stage = typeof data.stage === 'number' && Number.isFinite(data.stage) ? data.stage : 1;
        const stars = typeof data.stars === 'number' && Number.isFinite(data.stars) ? data.stars : undefined;
        const score = typeof data.score === 'number' && Number.isFinite(data.score) ? data.score : undefined;
        this.opts.onStageClear?.(stage, stars, score);
        return true;
      }
      case 'game_over': {
        const score = typeof data.score === 'number' && Number.isFinite(data.score) ? data.score : 0;
        const stage = typeof data.stage === 'number' && Number.isFinite(data.stage) ? data.stage : undefined;
        this.opts.onGameOver?.(score, stage);
        return true;
      }
      case 'pause':
        this.opts.onPause?.();
        return true;
      case 'resume':
        this.opts.onResume?.();
        return true;
      case 'compliance:blocked':
        this.opts.onComplianceBlocked?.(
          typeof data.reason === 'string' ? data.reason : 'blocked'
        );
        return true;
      default:
        return false;
    }
  }

  attach(): void {
    if (this.boundListener || typeof window === 'undefined') return;
    if (typeof window.addEventListener !== 'function') return;
    this.boundListener = (ev: MessageEvent) => {
      this.handleMessageEvent(ev);
    };
    window.addEventListener('message', this.boundListener);
  }

  destroy(): void {
    if (this.boundListener && typeof window !== 'undefined') {
      if (typeof window.removeEventListener === 'function') {
        window.removeEventListener('message', this.boundListener);
      }
    }
    this.boundListener = null;
  }
}
