import { describe, it, expect, beforeEach, vi } from 'vitest';

const storageMap = new Map<string, string>();
const listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();

const mockStorage = {
  getItem: (k: string) => storageMap.get(k) ?? null,
  setItem: (k: string, v: string) => { storageMap.set(k, String(v)); },
  removeItem: (k: string) => { storageMap.delete(k); },
  clear: () => { storageMap.clear(); },
};

const mockWindow = {
  addEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type)!.add(fn);
  },
  removeEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
    listeners.get(type)?.delete(fn);
  },
  dispatchEvent: (ev: Event) => {
    const set = listeners.get(ev.type);
    if (set) {
      for (const fn of set) {
        if (typeof fn === 'function') fn(ev);
        else fn.handleEvent(ev);
      }
    }
    return true;
  },
};

(globalThis as any).localStorage = mockStorage;
(globalThis as any).window = mockWindow;
if (typeof (globalThis as any).CustomEvent === 'undefined') {
  (globalThis as any).CustomEvent = class MockCustomEvent extends Event {
    detail: any;
    constructor(type: string, init?: { detail?: any }) {
      super(type);
      this.detail = init?.detail;
    }
  };
}

import { AUDIO_SETTINGS_EVENT, setMasterVolume } from '@crickiq/game-engine';
import { SoundEngine } from '../src/arcade-suite/game/audio';

describe('Arcade SoundEngine Unification with Platform Audio Bus (T3.3)', () => {
  beforeEach(() => {
    storageMap.clear();
    listeners.clear();
    setMasterVolume(0.85);
  });

  it('initializes muted state from platform gpad_sound_muted key', () => {
    mockStorage.setItem('gpad_sound_muted', 'true');
    const engine = new SoundEngine();
    expect(engine.isMuted()).toBe(true);
  });

  it('reacts immediately when <gamepad-header> toggles platform SFX mute', () => {
    const engine = new SoundEngine();
    expect(engine.isMuted()).toBe(false);

    mockWindow.dispatchEvent(
      new CustomEvent(AUDIO_SETTINGS_EVENT, { detail: { audience: 'adult', muted: true } })
    );
    expect(engine.isMuted()).toBe(true);

    mockWindow.dispatchEvent(
      new CustomEvent(AUDIO_SETTINGS_EVENT, { detail: { audience: 'adult', muted: false } })
    );
    expect(engine.isMuted()).toBe(false);
  });

  it('silences output when platform Master Volume is dragged to 0 and restores above 0', () => {
    const engine = new SoundEngine();
    expect(engine.isMuted()).toBe(false);

    setMasterVolume(0);
    expect(engine.isMuted()).toBe(true);

    setMasterVolume(0.75);
    expect(engine.isMuted()).toBe(false);
  });

  it('persists mute toggle to gpad_sound_muted and notifies header mixer', () => {
    const spy = vi.fn();
    mockWindow.addEventListener(AUDIO_SETTINGS_EVENT, spy);

    const engine = new SoundEngine();
    engine.setMuted(true);

    expect(mockStorage.getItem('gpad_sound_muted')).toBe('true');
    expect(spy).toHaveBeenCalled();
  });
});
