/**
 * Game-Side TikTok-Feed Embedding Controller & Auto-Bridge
 *
 * Wire-compatible 1:1 with `E:\Alamia\Alamia-JuiceKit-Pro\packages\shell\src\feed-contract.ts`
 * and `@crickiq/shared` (`feed-contract.ts`).
 */

import { adultSound } from '@crickiq/game-engine';
import {
  FEED_CONTRACT_VERSION,
  GAMEPAD_HOST_SOURCE,
  JUICEKIT_FEED_SOURCE,
  isHostFeedMessage,
  type FeedInsets,
  type HostFeedMessage,
  type OutboundFeedEventType,
} from '@crickiq/shared';

export {
  FEED_CONTRACT_VERSION,
  GAMEPAD_HOST_SOURCE,
  JUICEKIT_FEED_SOURCE,
  type FeedInsets,
  type HostFeedMessage,
  type OutboundFeedEventType,
};

export interface FeedMessageEventLike {
  origin?: string;
  data?: unknown;
}

export interface FeedEmbedOptions {
  gameId: string;
  version?: string;
  feedMode?: boolean;
  initialEngaged?: boolean;
  allowedHostOrigins?: string[];
  targetElement?: HTMLElement | null;
  onEngagedChange?: (engaged: boolean) => void;
  onMuteChange?: (muted: boolean) => void;
  onKidsSafeChange?: (kidsSafe: boolean) => void;
  onInsetsChange?: (insets: FeedInsets) => void;
  onPauseChange?: (paused: boolean) => void;
  postMessageFn?: (msg: unknown, targetOrigin: string) => void;
}

export function isFeedEmbedMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('feed') === '1';
  } catch {
    return false;
  }
}

export function isFeedAttractMode(): boolean {
  if (!isFeedEmbedMode()) return false;
  try {
    return new URLSearchParams(window.location.search).get('attract') === '1';
  } catch {
    return false;
  }
}

export class FeedEmbedController {
  private readonly gameId: string;
  private readonly version: string;
  private readonly allowedHostOrigins: Set<string> | null;
  private readonly targetElement: HTMLElement | null;
  private readonly onEngagedChange?: (engaged: boolean) => void;
  private readonly onMuteChange?: (muted: boolean) => void;
  private readonly onKidsSafeChange?: (kidsSafe: boolean) => void;
  private readonly onInsetsChange?: (insets: FeedInsets) => void;
  private readonly onPauseChange?: (paused: boolean) => void;
  private readonly postMessageFn?: (msg: unknown, targetOrigin: string) => void;

  private engaged: boolean;
  private boundListener: ((ev: MessageEvent) => void) | null = null;

  constructor(options: FeedEmbedOptions) {
    this.gameId = options.gameId;
    this.version = options.version ?? '1.0.0';
    this.allowedHostOrigins =
      options.allowedHostOrigins && options.allowedHostOrigins.length > 0
        ? new Set(options.allowedHostOrigins)
        : null;
    this.targetElement = options.targetElement ?? null;
    this.onEngagedChange = options.onEngagedChange;
    this.onMuteChange = options.onMuteChange;
    this.onKidsSafeChange = options.onKidsSafeChange;
    this.onInsetsChange = options.onInsetsChange;
    this.onPauseChange = options.onPauseChange;
    this.postMessageFn = options.postMessageFn;
    this.engaged = options.initialEngaged ?? !options.feedMode;
    this.applyDomEngagement();
  }

  private applyDomEngagement(): void {
    const el = this.targetElement;
    if (!el) return;
    if (typeof el.setAttribute === 'function') {
      el.setAttribute('data-feed-engaged', this.engaged ? 'true' : 'false');
    }
    if (el.style) {
      el.style.touchAction = this.engaged ? 'none' : 'pan-y';
    }
  }

  isEngaged(): boolean {
    return this.engaged;
  }

  setFeedEngaged(engaged: boolean): boolean {
    const next = Boolean(engaged);
    const changed = next !== this.engaged;
    this.engaged = next;
    this.applyDomEngagement();
    if (changed) {
      this.onEngagedChange?.(next);
    }
    this.postEvent('feed:engaged_ack', {
      engaged: next,
      contractVersion: FEED_CONTRACT_VERSION,
    });
    return next;
  }

  postEvent(type: OutboundFeedEventType, data: Record<string, unknown> = {}): void {
    const payload = {
      source: JUICEKIT_FEED_SOURCE,
      contractVersion: FEED_CONTRACT_VERSION,
      gameId: this.gameId,
      version: this.version,
      type,
      data,
    };
    const targetOrigin =
      this.allowedHostOrigins && this.allowedHostOrigins.size === 1
        ? Array.from(this.allowedHostOrigins)[0]!
        : '*';

    if (this.postMessageFn) {
      this.postMessageFn(payload, targetOrigin);
      return;
    }
    if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
      try {
        window.parent.postMessage(payload, targetOrigin);
      } catch {
        // Ignore cross-origin postMessage restrictions
      }
    }
  }

  handleHostMessage(event: FeedMessageEventLike): boolean {
    if (
      this.allowedHostOrigins &&
      (!event.origin || !this.allowedHostOrigins.has(event.origin))
    ) {
      return false;
    }
    if (!isHostFeedMessage(event.data)) {
      return false;
    }
    const msg = event.data as HostFeedMessage;

    switch (msg.type) {
      case 'feed:engage':
        this.setFeedEngaged(true);
        return true;
      case 'feed:disengage':
        this.setFeedEngaged(false);
        return true;
      case 'feed:mute':
        this.onMuteChange?.(Boolean(msg.data?.muted));
        return true;
      case 'feed:kids_mode':
        this.onKidsSafeChange?.(Boolean(msg.data?.kidsSafe));
        return true;
      case 'feed:insets':
        if (msg.data?.insets) {
          this.onInsetsChange?.(msg.data.insets);
        }
        return true;
      case 'feed:pause':
        this.onPauseChange?.(true);
        return true;
      case 'feed:resume':
        this.onPauseChange?.(false);
        return true;
      default:
        return false;
    }
  }

  attach(): void {
    if (this.boundListener || typeof window === 'undefined') return;
    if (typeof window.addEventListener !== 'function') return;
    this.boundListener = (ev: MessageEvent) => {
      this.handleHostMessage(ev);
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

export interface FeedEmbedBridgeOptions extends Omit<FeedEmbedOptions, 'feedMode'> {
  capabilities?: string[];
  force?: boolean;
}

export interface FeedEmbedBridgeHandle {
  controller: FeedEmbedController;
  postScore: (score: number, stage?: number) => void;
  postStageClear: (stage: number, stars?: number, score?: number) => void;
  postGameOver: (score: number, stage?: number) => void;
  requestExitToFeed: () => void;
  destroy: () => void;
}

export function mountFeedEmbedBridge(
  options: FeedEmbedBridgeOptions
): FeedEmbedBridgeHandle | null {
  if (!options.force && !isFeedEmbedMode()) {
    return null;
  }

  const allowedHostOrigins =
    options.allowedHostOrigins ??
    (typeof window !== 'undefined' && window.location?.origin
      ? [window.location.origin]
      : undefined);

  const controller = new FeedEmbedController({
    ...options,
    feedMode: true,
    initialEngaged: options.initialEngaged ?? false,
    allowedHostOrigins,
    onMuteChange: (muted) => {
      try {
        adultSound.setMuted(muted);
      } catch {
        // Ignore if audio bus unavailable
      }
      options.onMuteChange?.(muted);
    },
    onKidsSafeChange: (kidsSafe) => {
      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.dataset.kidsSafe = kidsSafe ? '1' : '0';
      }
      options.onKidsSafeChange?.(kidsSafe);
    },
    onInsetsChange: (insets) => {
      if (typeof document !== 'undefined' && document.documentElement?.style) {
        const style = document.documentElement.style;
        if (typeof insets.topPx === 'number') {
          style.setProperty('--gp-feed-inset-top', `${Math.max(0, insets.topPx)}px`);
        }
        if (typeof insets.bottomPx === 'number') {
          style.setProperty('--gp-feed-inset-bottom', `${Math.max(0, insets.bottomPx)}px`);
        }
        if (typeof insets.adBottomPx === 'number') {
          style.setProperty('--j-ad-bottom', `${Math.max(0, insets.adBottomPx)}px`);
        }
      }
      options.onInsetsChange?.(insets);
    },
  });

  controller.attach();
  controller.postEvent('ready', {
    capabilities: options.capabilities ?? ['engage', 'mute', 'insets'],
  });

  return {
    controller,
    postScore: (score: number, stage?: number) => {
      controller.postEvent('score', stage !== undefined ? { score, stage } : { score });
    },
    postStageClear: (stage: number, stars?: number, score?: number) => {
      const data: Record<string, unknown> = { stage };
      if (stars !== undefined) data.stars = stars;
      if (score !== undefined) data.score = score;
      controller.postEvent('stage_clear', data);
    },
    postGameOver: (score: number, stage?: number) => {
      controller.postEvent('game_over', stage !== undefined ? { score, stage } : { score });
    },
    requestExitToFeed: () => {
      controller.setFeedEngaged(false);
    },
    destroy: () => {
      controller.destroy();
    },
  };
}
