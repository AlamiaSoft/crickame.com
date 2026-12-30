import { useCallback, useEffect, useMemo, useState } from 'react';
import type { StudioScenePalette } from '@crickiq/game-engine';

export type StudioAssetPackCategory = 'biome' | 'platform' | 'planet' | 'orbiter';

export interface StudioAssetPackEntry {
  id: string;
  label: string;
  url: string;
  source?: string;
  tags?: string[];
  palette?: Partial<StudioScenePalette>;
}

export interface StudioAssetPackManifest {
  schemaVersion: number;
  updatedAt?: string;
  biomes: StudioAssetPackEntry[];
  platforms: StudioAssetPackEntry[];
  planets: StudioAssetPackEntry[];
  orbiters: StudioAssetPackEntry[];
}

export interface FlattenedStudioPackAsset {
  assetKey: string;
  category: StudioAssetPackCategory;
  entry: StudioAssetPackEntry;
}

export const STUDIO_ASSET_PACKS_URL = '/assets/studio-packs/manifest.json';

export const EMPTY_STUDIO_ASSET_PACKS: StudioAssetPackManifest = {
  schemaVersion: 1,
  biomes: [],
  platforms: [],
  planets: [],
  orbiters: [],
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function normalizeEntries(rawList: unknown): StudioAssetPackEntry[] {
  if (!Array.isArray(rawList)) return [];
  const normalized: StudioAssetPackEntry[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (!isNonEmptyString(rec.id) || !isNonEmptyString(rec.label) || !isNonEmptyString(rec.url)) {
      continue;
    }
    const entry: StudioAssetPackEntry = {
      id: rec.id.trim(),
      label: rec.label.trim(),
      url: rec.url.trim(),
    };
    if (isNonEmptyString(rec.source)) {
      entry.source = rec.source.trim();
    }
    if (Array.isArray(rec.tags)) {
      const tags = rec.tags.filter(isNonEmptyString).map((t) => t.trim());
      if (tags.length > 0) entry.tags = tags;
    }
    if (rec.palette && typeof rec.palette === 'object' && !Array.isArray(rec.palette)) {
      const palette: Partial<StudioScenePalette> = {};
      for (const [k, v] of Object.entries(rec.palette as Record<string, unknown>)) {
        if (isNonEmptyString(v)) {
          (palette as Record<string, string>)[k] = v.trim();
        }
      }
      if (Object.keys(palette).length > 0) {
        entry.palette = palette;
      }
    }
    normalized.push(entry);
  }
  return normalized;
}

export function normalizeStudioAssetPackManifest(raw: unknown): StudioAssetPackManifest {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      schemaVersion: 1,
      biomes: [],
      platforms: [],
      planets: [],
      orbiters: [],
    };
  }
  const rec = raw as Record<string, unknown>;
  const schemaVersion =
    typeof rec.schemaVersion === 'number' && Number.isFinite(rec.schemaVersion)
      ? rec.schemaVersion
      : 1;
  return {
    schemaVersion,
    ...(isNonEmptyString(rec.updatedAt) ? { updatedAt: rec.updatedAt.trim() } : {}),
    biomes: normalizeEntries(rec.biomes),
    platforms: normalizeEntries(rec.platforms),
    planets: normalizeEntries(rec.planets),
    orbiters: normalizeEntries(rec.orbiters),
  };
}

export function flattenStudioAssetPacks(
  manifest: StudioAssetPackManifest
): FlattenedStudioPackAsset[] {
  const out: FlattenedStudioPackAsset[] = [];
  const groups: ReadonlyArray<[StudioAssetPackCategory, StudioAssetPackEntry[]]> = [
    ['biome', manifest.biomes],
    ['platform', manifest.platforms],
    ['planet', manifest.planets],
    ['orbiter', manifest.orbiters],
  ];
  for (const [category, list] of groups) {
    for (const entry of list) {
      out.push({
        assetKey: `pack:${category}:${entry.id}`,
        category,
        entry,
      });
    }
  }
  return out;
}

let cachedManifest: StudioAssetPackManifest | null = null;
let inFlightPromise: Promise<StudioAssetPackManifest> | null = null;
let activeRequestId = 0;

export function resetStudioAssetPacksCache(): void {
  cachedManifest = null;
  inFlightPromise = null;
  activeRequestId += 1;
}

export async function fetchStudioAssetPacks(
  forceRefresh = false
): Promise<StudioAssetPackManifest> {
  if (!forceRefresh && cachedManifest) {
    return cachedManifest;
  }
  if (!forceRefresh && inFlightPromise) {
    return inFlightPromise;
  }

  const requestId = ++activeRequestId;
  const req = (async () => {
    try {
      const res = await fetch(STUDIO_ASSET_PACKS_URL, forceRefresh ? { cache: 'no-cache' } : undefined);
      if (!res.ok) {
        return EMPTY_STUDIO_ASSET_PACKS;
      }
      const data: unknown = await res.json();
      const normalized = normalizeStudioAssetPackManifest(data);
      if (requestId === activeRequestId) {
        cachedManifest = normalized;
      }
      return normalized;
    } catch {
      return EMPTY_STUDIO_ASSET_PACKS;
    } finally {
      if (requestId === activeRequestId) {
        inFlightPromise = null;
      }
    }
  })();

  inFlightPromise = req;
  return req;
}

export function useStudioAssetPacks(): {
  packs: StudioAssetPackManifest;
  loading: boolean;
  flatAssets: FlattenedStudioPackAsset[];
  totalCount: number;
  refresh: () => void;
} {
  const [packs, setPacks] = useState<StudioAssetPackManifest>(
    () => cachedManifest ?? EMPTY_STUDIO_ASSET_PACKS
  );
  const [loading, setLoading] = useState<boolean>(() => cachedManifest === null);

  const load = useCallback((forceRefresh: boolean) => {
    let active = true;
    if (forceRefresh || cachedManifest === null) {
      setLoading(true);
    }
    void fetchStudioAssetPacks(forceRefresh).then((manifest) => {
      if (!active) return;
      setPacks(manifest);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return load(false);
  }, [load]);

  const refresh = useCallback(() => {
    void load(true);
  }, [load]);

  const flatAssets = useMemo(() => flattenStudioAssetPacks(packs), [packs]);

  return {
    packs,
    loading,
    flatAssets,
    totalCount: flatAssets.length,
    refresh,
  };
}
