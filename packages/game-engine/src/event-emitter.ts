/**
 * GamePad Synchronous Engine Event Emitter (P5-09)
 */

import type { EventEnvelope } from '@crickiq/shared';

export type EngineEventListener<TPayload = unknown> = (event: EventEnvelope<TPayload>) => void;

export class EngineEventEmitter {
  private readonly listeners = new Map<string, Set<EngineEventListener<any>>>();
  private readonly globalListeners = new Set<EngineEventListener<any>>();

  on<TPayload = unknown>(eventType: string, listener: EngineEventListener<TPayload>): () => void {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }
    this.listeners.get(eventType)!.add(listener);

    return () => {
      this.listeners.get(eventType)?.delete(listener);
    };
  }

  onAny(listener: EngineEventListener<any>): () => void {
    this.globalListeners.add(listener);
    return () => {
      this.globalListeners.delete(listener);
    };
  }

  emit<TPayload>(event: EventEnvelope<TPayload>): void {
    const typeListeners = this.listeners.get(event.type);
    if (typeListeners) {
      for (const listener of typeListeners) {
        listener(event);
      }
    }

    for (const listener of this.globalListeners) {
      listener(event);
    }
  }

  clear(): void {
    this.listeners.clear();
    this.globalListeners.clear();
  }
}
