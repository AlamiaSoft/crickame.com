export type PlatformVisualStyle = 'gamepad_neon' | 'classic_club';

export interface PlatformStudioLighting {
  /** 0..1 Neon glow intensity (HDR LED boost & bloom strength) */
  neonGlow: number;
  /** 0..1 Glow softness / blur spread */
  glowBlur: number;
  /** 0.7..1.4 Overall 3D studio exposure & key lighting */
  lighting: number;
  /** 0..1 Cyan/magenta rim lighting & arcade floor glow spill */
  neonRim: number;
}

export interface PlatformVisualSettings {
  visualStyle: PlatformVisualStyle;
  studio: PlatformStudioLighting;
}

export const PLATFORM_VISUAL_SETTINGS_KEY = 'gamepad_platform_visual_settings_v1';
export const PLATFORM_VISUAL_SETTINGS_EVENT = 'gamepad:visual-settings-change';
const LEGACY_POOL_SAVE_KEY = 'gamepad_eight_ball_legend_save_v1';

export const DEFAULT_PLATFORM_STUDIO_LIGHTING: PlatformStudioLighting = {
  neonGlow: 0.42,
  glowBlur: 0.22,
  lighting: 1.06,
  neonRim: 0.55,
};

export const DEFAULT_PLATFORM_VISUAL_SETTINGS: PlatformVisualSettings = {
  visualStyle: 'gamepad_neon',
  studio: { ...DEFAULT_PLATFORM_STUDIO_LIGHTING },
};

export interface PlatformStudioPreset {
  id: 'crisp' | 'arcade' | 'sharp';
  label: string;
  studio: PlatformStudioLighting;
}

export const PLATFORM_STUDIO_PRESETS: ReadonlyArray<PlatformStudioPreset> = [
  {
    id: 'crisp',
    label: 'Crisp Neon',
    studio: { ...DEFAULT_PLATFORM_STUDIO_LIGHTING },
  },
  {
    id: 'arcade',
    label: 'Arcade Glow',
    studio: { neonGlow: 0.74, glowBlur: 0.42, lighting: 1.12, neonRim: 0.8 },
  },
  {
    id: 'sharp',
    label: 'Ultra Sharp',
    studio: { neonGlow: 0, glowBlur: 0, lighting: 1.05, neonRim: 0.3 },
  },
];

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num * 100) / 100));
}

export function clampPlatformVisualSettings(
  input?: { visualStyle?: PlatformVisualStyle; studio?: Partial<PlatformStudioLighting> } | null
): PlatformVisualSettings {
  const visualStyle: PlatformVisualStyle =
    input?.visualStyle === 'classic_club' ? 'classic_club' : 'gamepad_neon';
  const rawStudio = input?.studio;
  return {
    visualStyle,
    studio: {
      neonGlow: clampNumber(
        rawStudio?.neonGlow,
        0,
        1,
        DEFAULT_PLATFORM_STUDIO_LIGHTING.neonGlow
      ),
      glowBlur: clampNumber(
        rawStudio?.glowBlur,
        0,
        1,
        DEFAULT_PLATFORM_STUDIO_LIGHTING.glowBlur
      ),
      lighting: clampNumber(
        rawStudio?.lighting,
        0.7,
        1.4,
        DEFAULT_PLATFORM_STUDIO_LIGHTING.lighting
      ),
      neonRim: clampNumber(
        rawStudio?.neonRim,
        0,
        1,
        DEFAULT_PLATFORM_STUDIO_LIGHTING.neonRim
      ),
    },
  };
}

export function applyPlatformVisualCssVars(settings: PlatformVisualSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (!root) return;
  root.style.setProperty('--gp-neon-glow', String(settings.studio.neonGlow));
  root.style.setProperty('--gp-glow-blur', String(settings.studio.glowBlur));
  root.style.setProperty('--gp-studio-lighting', String(settings.studio.lighting));
  root.style.setProperty('--gp-neon-rim', String(settings.studio.neonRim));
  root.setAttribute('data-gp-visual-style', settings.visualStyle);
}

export function getPlatformVisualSettings(): PlatformVisualSettings {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return clampPlatformVisualSettings(DEFAULT_PLATFORM_VISUAL_SETTINGS);
  }
  try {
    const raw = window.localStorage.getItem(PLATFORM_VISUAL_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlatformVisualSettings>;
      return clampPlatformVisualSettings(parsed);
    }

    // One-time migration from legacy Eight Ball Legend local settings if present
    const legacyRaw = window.localStorage.getItem(LEGACY_POOL_SAVE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as {
        tableVisualStyle?: PlatformVisualStyle;
        studioSettings?: Partial<PlatformStudioLighting>;
      };
      if (legacy && (legacy.tableVisualStyle || legacy.studioSettings)) {
        const migrated = clampPlatformVisualSettings({
          visualStyle: legacy.tableVisualStyle ?? 'gamepad_neon',
          studio: legacy.studioSettings,
        });
        window.localStorage.setItem(PLATFORM_VISUAL_SETTINGS_KEY, JSON.stringify(migrated));
        return migrated;
      }
    }
  } catch {
    // ignore storage/parse failures
  }
  return clampPlatformVisualSettings(DEFAULT_PLATFORM_VISUAL_SETTINGS);
}

export function setPlatformVisualSettings(
  next: { visualStyle?: PlatformVisualStyle; studio?: Partial<PlatformStudioLighting> }
): PlatformVisualSettings {
  const normalized = clampPlatformVisualSettings(next);
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    try {
      window.localStorage.setItem(PLATFORM_VISUAL_SETTINGS_KEY, JSON.stringify(normalized));
    } catch {
      // ignore quota/private-mode errors
    }
  }
  applyPlatformVisualCssVars(normalized);
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent<PlatformVisualSettings>(PLATFORM_VISUAL_SETTINGS_EVENT, {
          detail: normalized,
        })
      );
    } catch {
      // ignore
    }
  }
  return normalized;
}

export function updatePlatformVisualSettings(patch: {
  visualStyle?: PlatformVisualStyle;
  studio?: Partial<PlatformStudioLighting>;
}): PlatformVisualSettings {
  const current = getPlatformVisualSettings();
  return setPlatformVisualSettings({
    visualStyle: patch.visualStyle ?? current.visualStyle,
    studio: {
      ...current.studio,
      ...(patch.studio ?? {}),
    },
  });
}

export function resetPlatformVisualSettings(): PlatformVisualSettings {
  return setPlatformVisualSettings(DEFAULT_PLATFORM_VISUAL_SETTINGS);
}

export function subscribePlatformVisualSettings(
  listener: (settings: PlatformVisualSettings) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  const onCustom = (ev: Event) => {
    const customEv = ev as CustomEvent<PlatformVisualSettings>;
    listener(customEv.detail ? clampPlatformVisualSettings(customEv.detail) : getPlatformVisualSettings());
  };

  const onStorage = (ev: StorageEvent) => {
    if (ev.key === PLATFORM_VISUAL_SETTINGS_KEY) {
      const next = getPlatformVisualSettings();
      applyPlatformVisualCssVars(next);
      listener(next);
    }
  };

  window.addEventListener(PLATFORM_VISUAL_SETTINGS_EVENT, onCustom as EventListener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(PLATFORM_VISUAL_SETTINGS_EVENT, onCustom as EventListener);
    window.removeEventListener('storage', onStorage);
  };
}

// Hydrate :root CSS vars on module load in browser environments
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  applyPlatformVisualCssVars(getPlatformVisualSettings());
}
