import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  EMPTY_STUDIO_ASSET_PACKS,
  fetchStudioAssetPacks,
  flattenStudioAssetPacks,
  normalizeStudioAssetPackManifest,
  resetStudioAssetPacksCache,
} from '../src/services/studio-asset-packs';

afterEach(() => {
  resetStudioAssetPacksCache();
  vi.restoreAllMocks();
});

describe('studio-asset-packs', () => {
  it('normalizes valid manifest data and drops malformed entries', () => {
    const manifest = normalizeStudioAssetPackManifest({
      schemaVersion: 2,
      updatedAt: ' 2026-12-29T14:28:09Z ',
      biomes: [
        {
          id: 'mountain-river-valley',
          label: 'Mountain River Valley',
          url: '/assets/studio-packs/biomes/mountain-river-valley.webp',
          source: 'comfyui',
          tags: ['nature', '', 42, 'river'],
          palette: {
            bgTop: '#1E6FA8',
            bgBottom: '#134E4A',
            primary: '#38BDF8',
          },
        },
        { id: '', label: 'Missing ID', url: '/x.webp' },
        { id: 'missing-url', label: 'No URL' },
        null,
      ],
      platforms: [
        {
          id: 'comfy-mario-brick',
          label: 'Classic Brick',
          url: '/assets/studio-packs/platforms/comfy-mario-brick.webp',
        },
      ],
      planets: 'not-an-array',
    });

    expect(manifest.schemaVersion).toBe(2);
    expect(manifest.updatedAt).toBe('2026-12-29T14:28:09Z');
    expect(manifest.biomes).toHaveLength(1);
    expect(manifest.biomes[0]).toEqual({
      id: 'mountain-river-valley',
      label: 'Mountain River Valley',
      url: '/assets/studio-packs/biomes/mountain-river-valley.webp',
      source: 'comfyui',
      tags: ['nature', 'river'],
      palette: {
        bgTop: '#1E6FA8',
        bgBottom: '#134E4A',
        primary: '#38BDF8',
      },
    });
    expect(manifest.platforms).toHaveLength(1);
    expect(manifest.planets).toEqual([]);
    expect(manifest.orbiters).toEqual([]);
  });

  it('returns empty normalized structure for null or non-object input', () => {
    expect(normalizeStudioAssetPackManifest(null)).toEqual(EMPTY_STUDIO_ASSET_PACKS);
    expect(normalizeStudioAssetPackManifest([])).toEqual(EMPTY_STUDIO_ASSET_PACKS);
    expect(normalizeStudioAssetPackManifest('bad')).toEqual(EMPTY_STUDIO_ASSET_PACKS);
  });

  it('flattens all 4 categories with deterministic asset keys', () => {
    const manifest = normalizeStudioAssetPackManifest({
      schemaVersion: 1,
      biomes: [{ id: 'b1', label: 'Biome 1', url: '/b1.webp' }],
      platforms: [{ id: 'p1', label: 'Platform 1', url: '/p1.webp' }],
      planets: [{ id: 'pl1', label: 'Planet 1', url: '/pl1.webp' }],
      orbiters: [{ id: 'o1', label: 'Orbiter 1', url: '/o1.webp' }],
    });

    const flat = flattenStudioAssetPacks(manifest);
    expect(flat.map((item) => item.assetKey)).toEqual([
      'pack:biome:b1',
      'pack:platform:p1',
      'pack:planet:pl1',
      'pack:orbiter:o1',
    ]);
    expect(flat.map((item) => item.category)).toEqual([
      'biome',
      'platform',
      'planet',
      'orbiter',
    ]);
  });

  it('caches successful fetch responses and supports forceRefresh', async () => {
    const payload = {
      schemaVersion: 1,
      biomes: [{ id: 'b1', label: 'Biome 1', url: '/b1.webp' }],
      platforms: [],
      planets: [],
      orbiters: [],
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => payload,
    });
    vi.stubGlobal('fetch', fetchMock);

    const first = await fetchStudioAssetPacks();
    const second = await fetchStudioAssetPacks();
    expect(first).toEqual(second);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await fetchStudioAssetPacks(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('falls back to EMPTY_STUDIO_ASSET_PACKS on non-OK HTTP responses without throwing', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({}),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchStudioAssetPacks();
    expect(result).toEqual(EMPTY_STUDIO_ASSET_PACKS);
  });
});
