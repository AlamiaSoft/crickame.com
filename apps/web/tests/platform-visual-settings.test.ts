import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PLATFORM_VISUAL_SETTINGS,
  PLATFORM_STUDIO_PRESETS,
  PLATFORM_VISUAL_SETTINGS_EVENT,
  PLATFORM_VISUAL_SETTINGS_KEY,
  clampPlatformVisualSettings,
  getPlatformVisualSettings,
  resetPlatformVisualSettings,
  setPlatformVisualSettings,
  subscribePlatformVisualSettings,
  updatePlatformVisualSettings,
} from '../src/services/platform-visual-settings';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe('Global Platform Visual & Neon Settings Store', () => {
  let listeners: Map<string, Set<EventListener>>;
  let cssVars: Map<string, string>;
  let attrs: Map<string, string>;

  beforeEach(() => {
    listeners = new Map();
    cssVars = new Map();
    attrs = new Map();
    const localStorage = createMemoryStorage();

    vi.stubGlobal('document', {
      documentElement: {
        style: {
          setProperty: (k: string, v: string) => cssVars.set(k, v),
        },
        setAttribute: (k: string, v: string) => attrs.set(k, v),
      },
    });

    vi.stubGlobal('window', {
      localStorage,
      addEventListener: (type: string, fn: EventListener) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(fn);
      },
      removeEventListener: (type: string, fn: EventListener) => {
        listeners.get(type)?.delete(fn);
      },
      dispatchEvent: (ev: Event) => {
        listeners.get(ev.type)?.forEach((fn) => fn(ev));
        return true;
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns Arcade Glow defaults and clamps out-of-range inputs cleanly', () => {
    expect(DEFAULT_PLATFORM_VISUAL_SETTINGS.studio).toEqual({
      neonGlow: 0.3,
      glowBlur: 0.4,
      lighting: 0.9,
      neonRim: 0.8,
    });
    expect(getPlatformVisualSettings()).toEqual(DEFAULT_PLATFORM_VISUAL_SETTINGS);
    const arcadePreset = PLATFORM_STUDIO_PRESETS.find((p) => p.id === 'arcade')!;
    expect(arcadePreset.studio).toEqual(DEFAULT_PLATFORM_VISUAL_SETTINGS.studio);

    const clamped = clampPlatformVisualSettings({
      visualStyle: 'classic_club',
      studio: { neonGlow: 2.5, glowBlur: -1, lighting: 0.2, neonRim: 99 },
    });
    expect(clamped).toEqual({
      visualStyle: 'classic_club',
      studio: { neonGlow: 1, glowBlur: 0, lighting: 0.7, neonRim: 1 },
    });

    const highLighting = clampPlatformVisualSettings({
      studio: { lighting: 3.0 },
    });
    expect(highLighting.studio.lighting).toBe(1.4);
  });

  it('migrates legacy Eight Ball Legend settings once if new key is absent', () => {
    window.localStorage.setItem(
      'gamepad_eight_ball_legend_save_v1',
      JSON.stringify({
        tableVisualStyle: 'classic_club',
        studioSettings: { neonGlow: 0.1, glowBlur: 0.05, lighting: 1.2, neonRim: 0.25 },
      })
    );

    const loaded = getPlatformVisualSettings();
    expect(loaded).toEqual({
      visualStyle: 'classic_club',
      studio: { neonGlow: 0.1, glowBlur: 0.05, lighting: 1.2, neonRim: 0.25 },
    });
    expect(window.localStorage.getItem(PLATFORM_VISUAL_SETTINGS_KEY)).toBeTruthy();
  });

  it('persists updates, applies :root CSS tokens, notifies subscribers, and resets cleanly', () => {
    const received: string[] = [];
    const unsub = subscribePlatformVisualSettings((s) => {
      received.push(`${s.visualStyle}:${s.studio.neonGlow}`);
    });

    const crispPreset = PLATFORM_STUDIO_PRESETS.find((p) => p.id === 'crisp')!;
    const updated = updatePlatformVisualSettings({
      visualStyle: 'classic_club',
      studio: { ...crispPreset.studio },
    });

    expect(updated.visualStyle).toBe('classic_club');
    expect(updated.studio).toEqual(crispPreset.studio);
    expect(cssVars.get('--gp-neon-glow')).toBe(String(crispPreset.studio.neonGlow));
    expect(cssVars.get('--gp-glow-blur')).toBe(String(crispPreset.studio.glowBlur));
    expect(cssVars.get('--gp-studio-lighting')).toBe(String(crispPreset.studio.lighting));
    expect(cssVars.get('--gp-neon-rim')).toBe(String(crispPreset.studio.neonRim));
    expect(attrs.get('data-gp-visual-style')).toBe('classic_club');
    expect(received).toEqual([`classic_club:${crispPreset.studio.neonGlow}`]);

    const reset = resetPlatformVisualSettings();
    expect(reset).toEqual(DEFAULT_PLATFORM_VISUAL_SETTINGS);
    expect(attrs.get('data-gp-visual-style')).toBe('gamepad_neon');
    expect(received.length).toBe(2);

    unsub();
    setPlatformVisualSettings({ visualStyle: 'classic_club' });
    expect(received.length).toBe(2);
    expect(PLATFORM_VISUAL_SETTINGS_EVENT).toBe('gamepad:visual-settings-change');
  });
});
