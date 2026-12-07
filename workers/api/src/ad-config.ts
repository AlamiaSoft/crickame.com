/**
 * Platform Live Ads & Monetization Configuration Service (Layer 3)
 * Handles D1 persistence, instant pause/resume kill-switch, validation, and 30s isolate caching
 * for GAMEPAD.win (`play.gamepad.win` and `arcade.gamepad.win`).
 *
 * COPPA Invariant: Kids Zone (/kids, /learn, /piano, /bubbles, /number-steps) is hard-blocked
 * on the client and never receives ad scripts regardless of this configuration.
 */

import type {
  AdProviderType,
  AdSenseSettingsDTO,
  AdsterraBannerUnitDTO,
  AdsterraSettingsDTO,
  AdSurfaceSettingsDTO,
  PlatformAdConfigDTO,
  PopunderMode,
  UpdatePlatformAdConfigRequestDTO,
} from '@crickiq/shared';

interface AdConfigRow {
  id: string;
  enabled: number;
  provider: string;
  config_json: string;
  ads_txt: string;
  updated_by: string;
  updated_at: string;
}

const VALID_PROVIDERS: AdProviderType[] = ['none', 'adsterra', 'adsense', 'monetag', 'custom'];
const VALID_POPUNDER_MODES: PopunderMode[] = ['off', 'hubs', 'all'];

export function createDefaultPlatformAdConfig(): PlatformAdConfigDTO {
  return {
    version: 'default:paused',
    enabled: false,
    provider: 'adsterra',
    surfaces: {
      playHubs: true,
      playArenas: true,
      arcadeSubdomain: true,
    },
    popunderMode: 'hubs',
    disabledGames: [],
    adsterra: {
      siteId: '6260796',
      banner728x90: {
        key: '73229f088a89da77ea47b313cb5c73b9',
        src: 'https://bauval.org/22/73229f088a89da77ea47b313cb5c73b9',
        width: 728,
        height: 90,
      },
      banner320x50: {
        key: '16918e7c712ba4bf37d3bbcf3555d22c',
        src: 'https://bauval.org/22/16918e7c712ba4bf37d3bbcf3555d22c',
        width: 320,
        height: 50,
      },
      banner300x250: {
        key: 'd24a002d69774270ebd05bcb66a1c52f',
        src: 'https://bauval.org/22/d24a002d69774270ebd05bcb66a1c52f',
        width: 300,
        height: 250,
      },
      popunderSrc: 'https://abscloud.org/1/213e34da3fc54a52ad6f724af4ec2917',
    },
    adsense: {
      clientId: '',
      slots: {},
    },
    customScriptUrl: '',
    adsTxt: '# GAMEPAD.win Authorized Digital Sellers (ads.txt)\n# Managed live from platformadmin.gamepad.win',
    notes: 'Paused pending Adsterra Mainstream-only (non-adult) filter confirmation for website 6260796.',
    updatedBy: 'system',
    updatedAt: '2026-12-07T00:00:00.000Z',
  };
}

let memoryConfig: PlatformAdConfigDTO | null = null;
let cachedConfig: { data: PlatformAdConfigDTO; expiresAt: number } | null = null;
const CACHE_TTL_MS = 30_000;

export function invalidateAdConfigCache(): void {
  cachedConfig = null;
}

export function clearMemoryAdConfig(): void {
  memoryConfig = null;
  cachedConfig = null;
}

function sanitizeHttpUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error(`Unsupported script URL protocol: ${parsed.protocol}`);
    }
    return parsed.toString();
  } catch {
    throw new Error(`Invalid ad script URL: ${trimmed}`);
  }
}

function sanitizeBannerUnit(
  val: unknown,
  fallbackWidth: number,
  fallbackHeight: number
): AdsterraBannerUnitDTO | null {
  if (val === null || val === undefined) return null;
  if (typeof val !== 'object' || Array.isArray(val)) {
    throw new Error('Banner unit must be an object or null');
  }
  const obj = val as Record<string, unknown>;
  const key = typeof obj.key === 'string' ? obj.key.trim() : '';
  const src = sanitizeHttpUrl(obj.src);
  if (!key && !src) return null;
  if (!/^[a-zA-Z0-9_-]{6,80}$/.test(key)) {
    throw new Error(`Invalid Adsterra banner key: ${key}`);
  }
  if (!src) {
    throw new Error('Banner unit requires a valid script src URL');
  }
  const width = Number(obj.width) || fallbackWidth;
  const height = Number(obj.height) || fallbackHeight;
  if (width < 50 || width > 1200 || height < 30 || height > 800) {
    throw new Error(`Invalid banner dimensions: ${width}x${height}`);
  }
  return { key, src, width, height };
}

function rowToDTO(row: AdConfigRow): PlatformAdConfigDTO {
  const base = createDefaultPlatformAdConfig();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(row.config_json) || {};
  } catch {
    parsed = {};
  }

  const provider: AdProviderType = VALID_PROVIDERS.includes(row.provider as AdProviderType)
    ? (row.provider as AdProviderType)
    : base.provider;

  const surfacesRaw = (parsed.surfaces as Partial<AdSurfaceSettingsDTO>) || {};
  const surfaces: AdSurfaceSettingsDTO = {
    playHubs: surfacesRaw.playHubs ?? base.surfaces.playHubs,
    playArenas: surfacesRaw.playArenas ?? base.surfaces.playArenas,
    arcadeSubdomain: surfacesRaw.arcadeSubdomain ?? base.surfaces.arcadeSubdomain,
  };

  const popunderMode: PopunderMode = VALID_POPUNDER_MODES.includes(parsed.popunderMode as PopunderMode)
    ? (parsed.popunderMode as PopunderMode)
    : base.popunderMode;

  const disabledGames = Array.isArray(parsed.disabledGames)
    ? parsed.disabledGames
        .filter((g): g is string => typeof g === 'string' && /^[a-z0-9_-]{2,64}$/i.test(g.trim()))
        .map((g) => g.trim().toLowerCase())
    : [];

  const adsterraRaw = (parsed.adsterra as Partial<AdsterraSettingsDTO>) || {};
  const adsterra: AdsterraSettingsDTO = {
    siteId: typeof adsterraRaw.siteId === 'string' ? adsterraRaw.siteId : base.adsterra.siteId,
    banner728x90:
      adsterraRaw.banner728x90 !== undefined ? adsterraRaw.banner728x90 : base.adsterra.banner728x90,
    banner320x50:
      adsterraRaw.banner320x50 !== undefined ? adsterraRaw.banner320x50 : base.adsterra.banner320x50,
    banner300x250:
      adsterraRaw.banner300x250 !== undefined ? adsterraRaw.banner300x250 : base.adsterra.banner300x250,
    popunderSrc:
      typeof adsterraRaw.popunderSrc === 'string'
        ? adsterraRaw.popunderSrc
        : base.adsterra.popunderSrc,
  };

  const adsenseRaw = (parsed.adsense as Partial<AdSenseSettingsDTO>) || {};
  const adsense: AdSenseSettingsDTO = {
    clientId: typeof adsenseRaw.clientId === 'string' ? adsenseRaw.clientId : '',
    slots: {
      ...(adsenseRaw.slots || {}),
    },
  };

  const enabled = Boolean(row.enabled) && provider !== 'none';
  const updatedAt = row.updated_at || base.updatedAt;

  return {
    version: `${enabled ? 'live' : 'paused'}:${provider}:${updatedAt}`,
    enabled,
    provider,
    surfaces,
    popunderMode,
    disabledGames,
    adsterra,
    adsense,
    customScriptUrl: typeof parsed.customScriptUrl === 'string' ? parsed.customScriptUrl : '',
    adsTxt: typeof row.ads_txt === 'string' ? row.ads_txt : base.adsTxt,
    notes: typeof parsed.notes === 'string' ? parsed.notes : '',
    updatedBy: row.updated_by || 'admin',
    updatedAt,
  };
}

export async function getPlatformAdConfig(
  db?: D1Database,
  options: { bypassCache?: boolean } = {}
): Promise<PlatformAdConfigDTO> {
  const now = Date.now();
  if (!options.bypassCache && cachedConfig && cachedConfig.expiresAt > now) {
    return cachedConfig.data;
  }

  if (!db) {
    const data = memoryConfig || createDefaultPlatformAdConfig();
    cachedConfig = { data, expiresAt: now + CACHE_TTL_MS };
    return data;
  }

  try {
    const row = await db
      .prepare(
        `SELECT id, enabled, provider, config_json, ads_txt, updated_by, updated_at
         FROM platform_ad_config
         WHERE id = 'default'
         LIMIT 1`
      )
      .first<AdConfigRow>();

    const data = row ? rowToDTO(row) : createDefaultPlatformAdConfig();
    cachedConfig = { data, expiresAt: now + CACHE_TTL_MS };
    return data;
  } catch (err) {
    console.warn('[AdConfig] Read fallback (table may not exist yet):', err);
    return memoryConfig || createDefaultPlatformAdConfig();
  }
}

export async function updatePlatformAdConfig(
  db: D1Database | undefined,
  payload: UpdatePlatformAdConfigRequestDTO
): Promise<PlatformAdConfigDTO> {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Invalid ad configuration payload');
  }

  const current = await getPlatformAdConfig(db, { bypassCache: true });

  let provider = current.provider;
  if (payload.provider !== undefined) {
    if (!VALID_PROVIDERS.includes(payload.provider)) {
      throw new Error(`Invalid ad provider: ${String(payload.provider)}`);
    }
    provider = payload.provider;
  }

  let popunderMode = current.popunderMode;
  if (payload.popunderMode !== undefined) {
    if (!VALID_POPUNDER_MODES.includes(payload.popunderMode)) {
      throw new Error(`Invalid popunder mode: ${String(payload.popunderMode)}`);
    }
    popunderMode = payload.popunderMode;
  }

  const enabled =
    payload.enabled !== undefined ? Boolean(payload.enabled) : current.enabled;

  const surfaces: AdSurfaceSettingsDTO = {
    playHubs:
      payload.surfaces?.playHubs !== undefined
        ? Boolean(payload.surfaces.playHubs)
        : current.surfaces.playHubs,
    playArenas:
      payload.surfaces?.playArenas !== undefined
        ? Boolean(payload.surfaces.playArenas)
        : current.surfaces.playArenas,
    arcadeSubdomain:
      payload.surfaces?.arcadeSubdomain !== undefined
        ? Boolean(payload.surfaces.arcadeSubdomain)
        : current.surfaces.arcadeSubdomain,
  };

  const disabledGames =
    payload.disabledGames !== undefined
      ? Array.from(
          new Set(
            payload.disabledGames
              .filter((g): g is string => typeof g === 'string' && /^[a-z0-9_-]{2,64}$/i.test(g.trim()))
              .map((g) => g.trim().toLowerCase())
          )
        )
      : current.disabledGames;

  const adsterra: AdsterraSettingsDTO = {
    siteId:
      payload.adsterra?.siteId !== undefined
        ? String(payload.adsterra.siteId).trim().slice(0, 32)
        : current.adsterra.siteId,
    banner728x90:
      payload.adsterra?.banner728x90 !== undefined
        ? sanitizeBannerUnit(payload.adsterra.banner728x90, 728, 90)
        : current.adsterra.banner728x90,
    banner320x50:
      payload.adsterra?.banner320x50 !== undefined
        ? sanitizeBannerUnit(payload.adsterra.banner320x50, 320, 50)
        : current.adsterra.banner320x50,
    banner300x250:
      payload.adsterra?.banner300x250 !== undefined
        ? sanitizeBannerUnit(payload.adsterra.banner300x250, 300, 250)
        : current.adsterra.banner300x250,
    popunderSrc:
      payload.adsterra?.popunderSrc !== undefined
        ? sanitizeHttpUrl(payload.adsterra.popunderSrc)
        : current.adsterra.popunderSrc,
  };

  const adsense: AdSenseSettingsDTO = {
    clientId:
      payload.adsense?.clientId !== undefined
        ? String(payload.adsense.clientId).trim().slice(0, 64)
        : current.adsense.clientId,
    slots: {
      'hub-bottom':
        payload.adsense?.slots?.['hub-bottom'] !== undefined
          ? String(payload.adsense.slots['hub-bottom']).trim().slice(0, 64)
          : current.adsense.slots['hub-bottom'] || '',
      'arena-footer':
        payload.adsense?.slots?.['arena-footer'] !== undefined
          ? String(payload.adsense.slots['arena-footer']).trim().slice(0, 64)
          : current.adsense.slots['arena-footer'] || '',
      'arena-sidebar':
        payload.adsense?.slots?.['arena-sidebar'] !== undefined
          ? String(payload.adsense.slots['arena-sidebar']).trim().slice(0, 64)
          : current.adsense.slots['arena-sidebar'] || '',
    },
  };

  const customScriptUrl =
    payload.customScriptUrl !== undefined
      ? sanitizeHttpUrl(payload.customScriptUrl)
      : current.customScriptUrl || '';

  const adsTxt =
    payload.adsTxt !== undefined
      ? String(payload.adsTxt).slice(0, 16_384)
      : current.adsTxt;

  const notes =
    payload.notes !== undefined
      ? String(payload.notes).trim().slice(0, 500)
      : current.notes || '';

  const updatedBy = (payload.updatedBy || 'admin').slice(0, 64);
  const nowIso = new Date().toISOString();

  const storedConfigObj = {
    surfaces,
    popunderMode,
    disabledGames,
    adsterra,
    adsense,
    customScriptUrl,
    notes,
  };
  const configJson = JSON.stringify(storedConfigObj);
  if (configJson.length > 32_768) {
    throw new Error('Ad configuration payload exceeds 32KB safety limit');
  }

  const nextDto: PlatformAdConfigDTO = {
    version: `${enabled && provider !== 'none' ? 'live' : 'paused'}:${provider}:${nowIso}`,
    enabled: enabled && provider !== 'none',
    provider,
    surfaces,
    popunderMode,
    disabledGames,
    adsterra,
    adsense,
    customScriptUrl,
    adsTxt,
    notes,
    updatedBy,
    updatedAt: nowIso,
  };

  if (!db) {
    memoryConfig = nextDto;
    invalidateAdConfigCache();
    return nextDto;
  }

  // Defensive table creation in case an environment hasn't run migration 0020 yet
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS platform_ad_config (
        id TEXT PRIMARY KEY DEFAULT 'default',
        enabled INTEGER NOT NULL DEFAULT 0,
        provider TEXT NOT NULL DEFAULT 'adsterra',
        config_json TEXT NOT NULL,
        ads_txt TEXT NOT NULL DEFAULT '',
        updated_by TEXT NOT NULL DEFAULT 'system',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`
    )
    .run();

  await db
    .prepare(
      `INSERT INTO platform_ad_config (id, enabled, provider, config_json, ads_txt, updated_by, created_at, updated_at)
       VALUES ('default', ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         enabled = excluded.enabled,
         provider = excluded.provider,
         config_json = excluded.config_json,
         ads_txt = excluded.ads_txt,
         updated_by = excluded.updated_by,
         updated_at = excluded.updated_at`
    )
    .bind(
      nextDto.enabled ? 1 : 0,
      nextDto.provider,
      configJson,
      nextDto.adsTxt,
      updatedBy,
      nowIso,
      nowIso
    )
    .run();

  invalidateAdConfigCache();
  return getPlatformAdConfig(db, { bypassCache: true });
}

export async function setPlatformAdsEnabled(
  db: D1Database | undefined,
  enabled: boolean,
  updatedBy = 'admin',
  notes?: string
): Promise<PlatformAdConfigDTO> {
  return updatePlatformAdConfig(db, {
    enabled,
    updatedBy,
    ...(notes !== undefined ? { notes } : {}),
  });
}
