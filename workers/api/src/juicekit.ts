/**
 * JuiceKit Pro 0.1.2 Registry Proxy, Tier-Gated Blueprint Planner & Manifest Service
 *
 * Uses `@alamiasoft/juicekit-schema/blueprint` directly (zero duplicated planner logic).
 * Enforces strict server-side tier gating: Pro template manifests (`templates/pro/*.json`)
 * are NEVER leaked to free/guest callers and `JUICEKIT_PRO_KEY` stays strictly server-side.
 */

import {
  PRO_COMPONENT_NAMES,
  PRO_TEMPLATE_IDS,
  buildBlueprintCliCommand,
  planGameFromPrompt,
  recomputeBlueprintTier,
} from '@alamiasoft/juicekit-schema/blueprint';
import type {
  GameBlueprint,
  GamePlanResult,
  RegistryIndexEntry,
  TemplateIndexEntry,
} from '@alamiasoft/juicekit-schema';

export const DEFAULT_JUICEKIT_ORIGIN = 'https://juicekit.gamepad.win';
const REGISTRY_CACHE_TTL_MS = 60_000;

interface CachedRegistry<T> {
  expiresAt: number;
  items: T[];
}

const templateIndexCache = new Map<string, CachedRegistry<TemplateIndexEntry>>();
const componentIndexCache = new Map<string, CachedRegistry<RegistryIndexEntry>>();

/**
 * Fallback 23-template index (15 Free MIT, 8 Pro) used strictly when upstream
 * registry HTTP is unreachable (e.g., offline unit tests or transient edge errors).
 * Contains metadata only — zero Pro JSON or source code.
 */
const FALLBACK_TEMPLATE_INDEX: TemplateIndexEntry[] = [
  // 14 KAPLAY v3001 Games (7 Free, 7 Pro)
  { id: 'endless-runner', kind: 'game', tier: 'free', name: 'Endless Runner', description: '3-lane/tap endless runner with coins, hazards, and escalating speed.' },
  { id: 'side-scroller-runner', kind: 'game', tier: 'free', name: 'Side-Scroller Runner', description: 'High/Mid/Low route auto-runner with multi-zone progression and dash bursts.' },
  { id: 'catcher', kind: 'game', tier: 'free', name: 'Catcher', description: 'Catch falling collectibles, dodge hazards, chain multiplier combos.' },
  { id: 'puzzle-grid', kind: 'game', tier: 'free', name: 'Puzzle Grid', description: 'Grid-based match/clear puzzle with combo cascades and stage goals.' },
  { id: 'vertical-climber', kind: 'game', tier: 'free', name: 'Vertical Climber', description: 'Hop upward across moving/breakable platforms with height milestones.' },
  { id: 'drift-glider', kind: 'game', tier: 'free', name: 'Drift Glider', description: 'One-button momentum glider threading gaps and wind rings.' },
  { id: 'rhythm-breaker', kind: 'game', tier: 'free', name: 'Rhythm Breaker', description: 'Beat-synced brick/target breaker with pitch-step combo scaling.' },
  { id: 'platformer', kind: 'game', tier: 'pro', name: 'Platformer', description: 'Full side-scrolling platformer with double jump, enemies, checkpoints, and zones.' },
  { id: 'arcade-shooter', kind: 'game', tier: 'pro', name: 'Arcade Shooter', description: 'Wave-based shooter with power-ups, bosses, and rapid-fire upgrades.' },
  { id: 'idle-clicker', kind: 'game', tier: 'pro', name: 'Idle Clicker', description: 'Incremental generator loop with prestige multipliers and upgrade shop.' },
  { id: 'tower-defense', kind: 'game', tier: 'pro', name: 'Tower Defense', description: 'Path-based turret defense with wave pacing and tower upgrade economy.' },
  { id: 'slingshot-climber', kind: 'game', tier: 'pro', name: 'Slingshot Climber', description: 'Pull-and-launch physics climber with sticky surfaces and hazards.' },
  { id: 'drift-racer', kind: 'game', tier: 'pro', name: 'Drift Racer', description: 'Top-down drift racer with boost pads, lap timers, and ghost splits.' },
  { id: 'bullet-time-slasher', kind: 'game', tier: 'pro', name: 'Bullet-Time Slasher', description: 'Slow-mo dash slasher with chain kills and parry windows.' },
  // 5 Engine-Agnostic TS Systems (4 Free, 1 Pro)
  { id: 'stage-progression', kind: 'system', tier: 'free', name: 'Stage Progression', description: 'Pure-TS multi-stage unlock, stars, and checkpoint state machine.' },
  { id: 'wave-director', kind: 'system', tier: 'free', name: 'Wave Director', description: 'Deterministic wave spawner and boss cadence controller.' },
  { id: 'difficulty-curve', kind: 'system', tier: 'free', name: 'Difficulty Curve', description: 'Continuous easing ramp for speed, density, and reward scaling.' },
  { id: 'collectibles-powerups', kind: 'system', tier: 'free', name: 'Collectibles & Power-Ups', description: 'Shield, magnet, score-burst, and timed buff registry.' },
  { id: 'economy-rewards', kind: 'system', tier: 'pro', name: 'Economy & Rewards', description: 'Currency ledger, shop upgrades, and daily streak reward payout engine.' },
  // 4 GEC v1.1 Engine Starters (all Free)
  { id: 'kaplay-arcade', kind: 'starter', tier: 'free', name: 'KAPLAY Arcade Starter', description: 'GEC v1.1 KAPLAY v3001 starter with docked HUD and inputProfile.' },
  { id: 'vanilla-canvas', kind: 'starter', tier: 'free', name: 'Vanilla Canvas Starter', description: 'Zero-dependency HiDPI Canvas 2D starter with JuiceKit UMD.' },
  { id: 'phaser-scene', kind: 'starter', tier: 'free', name: 'Phaser Scene Starter', description: 'Phaser 3 scene lifecycle starter wired to JuiceKit shell.' },
  { id: 'three-arena', kind: 'starter', tier: 'free', name: 'Three.js Arena Starter', description: 'Three.js WebGL arena starter with JuiceKit HUD and audio bridge.' },
] as unknown as TemplateIndexEntry[];

export function resolveJuiceKitOrigin(envOrigin?: string): string {
  const cleaned = (envOrigin || '').trim().replace(/\/+$/, '');
  if (/^https:\/\/[a-z0-9.-]+$/i.test(cleaned)) return cleaned;
  return DEFAULT_JUICEKIT_ORIGIN;
}

export function buildAbsoluteBlueprintPreviewUrl(
  origin: string,
  blueprint: Pick<GameBlueprint, 'templateId' | 'config'>
): string {
  const encoded = encodeURIComponent(JSON.stringify(blueprint.config));
  // Use trailing slash directly to avoid the 307 redirect from /index.html
  return `${origin}/kit/template-previews/${encodeURIComponent(blueprint.templateId)}/?config=${encoded}`;
}

export async function fetchJuiceKitTemplateIndex(
  origin: string = DEFAULT_JUICEKIT_ORIGIN
): Promise<TemplateIndexEntry[]> {
  const now = Date.now();
  const cached = templateIndexCache.get(origin);
  if (cached && cached.expiresAt > now) return cached.items;

  try {
    const res = await fetch(`${origin}/api/registry/templates/index.json`, {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as { templates?: TemplateIndexEntry[] };
      if (Array.isArray(data.templates) && data.templates.length > 0) {
        templateIndexCache.set(origin, {
          expiresAt: now + REGISTRY_CACHE_TTL_MS,
          items: data.templates,
        });
        return data.templates;
      }
    }
  } catch {
    // Fall back to static metadata catalog below
  }
  return FALLBACK_TEMPLATE_INDEX;
}

export async function fetchJuiceKitComponentIndex(
  origin: string = DEFAULT_JUICEKIT_ORIGIN
): Promise<RegistryIndexEntry[]> {
  const now = Date.now();
  const cached = componentIndexCache.get(origin);
  if (cached && cached.expiresAt > now) return cached.items;

  try {
    const res = await fetch(`${origin}/api/registry/index.json`, {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as { components?: RegistryIndexEntry[] } | RegistryIndexEntry[];
      const list = Array.isArray(data) ? data : Array.isArray(data.components) ? data.components : [];
      if (list.length > 0) {
        componentIndexCache.set(origin, {
          expiresAt: now + REGISTRY_CACHE_TTL_MS,
          items: list,
        });
        return list;
      }
    }
  } catch {
    // Return empty list cleanly when unreachable
  }
  return [];
}

export function planJuiceKitBlueprintServer(opts: {
  prompt: string;
  title?: string;
  gameId?: string;
  freeOnly?: boolean;
  answers?: Record<string, string | string[]>;
  canUsePro: boolean;
  origin?: string;
}): {
  plan: GamePlanResult;
  blueprint: GameBlueprint;
  previewUrl: string;
  cliCommand: string;
  canUseProTemplates: boolean;
  enforcedFreeOnly: boolean;
} {
  const origin = resolveJuiceKitOrigin(opts.origin);
  const enforcedFreeOnly = !opts.canUsePro || Boolean(opts.freeOnly);
  const plan = planGameFromPrompt({
    prompt: opts.prompt,
    title: opts.title,
    gameId: opts.gameId,
    freeOnly: enforcedFreeOnly,
    answers: opts.answers,
  });

  const blueprint: GameBlueprint = {
    ...plan.blueprint,
    systems: enforcedFreeOnly
      ? plan.blueprint.systems.filter((s) => !PRO_TEMPLATE_IDS.has(s))
      : [...plan.blueprint.systems],
    components: enforcedFreeOnly
      ? plan.blueprint.components.filter((c) => !PRO_COMPONENT_NAMES.has(c))
      : [...plan.blueprint.components],
  };
  blueprint.tierRequired = recomputeBlueprintTier(blueprint);

  return {
    plan: { ...plan, blueprint },
    blueprint,
    previewUrl: buildAbsoluteBlueprintPreviewUrl(origin, blueprint),
    cliCommand: buildBlueprintCliCommand(blueprint),
    canUseProTemplates: opts.canUsePro,
    enforcedFreeOnly,
  };
}

export async function fetchProtectedTemplateManifest(opts: {
  id: string;
  canUsePro: boolean;
  proKey?: string;
  origin?: string;
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const id = (opts.id || '').trim().toLowerCase();
  if (!/^[a-z0-9-]{2,48}$/.test(id)) {
    return { status: 400, body: { error: 'Invalid template id' } };
  }
  const origin = resolveJuiceKitOrigin(opts.origin);
  const isPro = PRO_TEMPLATE_IDS.has(id);

  if (isPro) {
    if (!opts.canUsePro) {
      return {
        status: 403,
        body: {
          error: 'Creator Pass or Admin required for Pro templates',
          tierRequired: 'pro',
          templateId: id,
          upgradePath: '/studio?tab=settings',
        },
      };
    }
    const proKey = (opts.proKey || '').trim();
    if (!proKey) {
      return {
        status: 503,
        body: {
          error: 'Pro template registry key not configured on server',
          templateId: id,
        },
      };
    }
    try {
      const res = await fetch(`${origin}/api/registry/templates/pro/${encodeURIComponent(id)}.json`, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${proKey}`,
        },
      });
      if (!res.ok) {
        return {
          status: res.status === 404 ? 404 : 502,
          body: { error: 'Failed to load Pro template manifest from registry', templateId: id },
        };
      }
      const manifest = (await res.json()) as Record<string, unknown>;
      return { status: 200, body: manifest };
    } catch {
      return { status: 502, body: { error: 'JuiceKit Pro registry unreachable', templateId: id } };
    }
  }

  try {
    const res = await fetch(`${origin}/api/registry/templates/free/${encodeURIComponent(id)}.json`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return {
        status: res.status === 404 ? 404 : 502,
        body: { error: 'Failed to load Free template manifest from registry', templateId: id },
      };
    }
    const manifest = (await res.json()) as Record<string, unknown>;
    return { status: 200, body: manifest };
  } catch {
    return { status: 502, body: { error: 'JuiceKit Free registry unreachable', templateId: id } };
  }
}

export function resetJuiceKitRegistryCache(): void {
  templateIndexCache.clear();
  componentIndexCache.clear();
}
