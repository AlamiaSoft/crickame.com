import {
  applyDeterministicWorldDirector,
  buildDeterministicWorldFromPrompt,
  compileVisualAssetPrompt,
  generateGameSpecId,
  getDeterministicSuggestions,
  getVisualIdentityByGameId,
  sanitizeStudioWorldSpec,
  sanitizeWorldBackdrop,
  worldBackdropToWorldSpec,
  worldSpecToLegacyBackdrop,
  type GameSpecEnvironment,
  type GameSpecMechanic,
  type GameSpecV1,
  type StudioScenePalette,
  type StudioWorldBackdrop,
  type StudioWorldDirectorMode,
  type StudioWorldSpec,
  type VisualAssetRecipeKind,
  type WizardAiSuggestions,
  type WizardBrief,
  validateAndNormalizeGameSpec,
  verifyAndRepairGameSpec,
} from '@crickiq/game-engine';
import type { Env } from './db/types';

export type AiProviderId =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'openrouter'
  | 'openai_compatible';

export interface AiProviderConfig {
  provider: AiProviderId;
  model: string;
  baseUrl: string;
  apiKeyEnvVar: string;
  updatedAt: number;
}

export interface AiProviderPreset {
  id: AiProviderId;
  label: string;
  defaultModel: string;
  suggestedModels: string[];
  defaultBaseUrl: string;
  defaultEnvVar: string;
  supportsCustomBaseUrl: boolean;
}

export const AI_PROVIDER_PRESETS: AiProviderPreset[] = [
  {
    id: 'gemini',
    label: 'Google Gemini',
    defaultModel: 'gemini-3.5-flash-lite',
    suggestedModels: ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'],
    defaultBaseUrl: 'https://generativelanguage.googleapis.com',
    defaultEnvVar: 'GEMINI_API_KEY',
    supportsCustomBaseUrl: false,
  },
  {
    id: 'openai',
    label: 'OpenAI',
    defaultModel: 'gpt-4.1-mini',
    suggestedModels: ['gpt-4.1-mini', 'gpt-4.1', 'gpt-4o-mini'],
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultEnvVar: 'OPENAI_API_KEY',
    supportsCustomBaseUrl: false,
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude',
    defaultModel: 'claude-sonnet-4-20250514',
    suggestedModels: ['claude-sonnet-4-20250514', 'claude-3-5-haiku-latest'],
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    defaultEnvVar: 'ANTHROPIC_API_KEY',
    supportsCustomBaseUrl: false,
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    defaultModel: 'openai/gpt-4.1-mini',
    suggestedModels: [
      'openai/gpt-4.1-mini',
      'anthropic/claude-sonnet-4',
      'deepseek/deepseek-chat',
      'meta-llama/llama-3.3-70b-instruct',
    ],
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    defaultEnvVar: 'OPENROUTER_API_KEY',
    supportsCustomBaseUrl: false,
  },
  {
    id: 'openai_compatible',
    label: 'OpenAI-Compatible Gateway',
    defaultModel: 'llama-3.3-70b-versatile',
    suggestedModels: [
      'llama-3.3-70b-versatile',
      'deepseek-chat',
      'mistral-small-latest',
    ],
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    defaultEnvVar: 'CUSTOM_LLM_API_KEY',
    supportsCustomBaseUrl: true,
  },
];

const ALLOWED_PROVIDER_HOSTS = new Set<string>([
  'generativelanguage.googleapis.com',
  'api.openai.com',
  'api.anthropic.com',
  'openrouter.ai',
  'api.groq.com',
  'api.together.xyz',
  'api.fireworks.ai',
  'api.deepseek.com',
  'api.mistral.ai',
  'gateway.ai.cloudflare.com',
]);

const ALLOWED_SECRET_KEYS = new Set<string>([
  'GEMINI_API_KEY',
  'OPENAI_API_KEY',
  'ANTHROPIC_API_KEY',
  'OPENROUTER_API_KEY',
  'CUSTOM_LLM_API_KEY',
]);

const ENV_VAR_NAME_RE = /^[A-Z][A-Z0-9_]{1,48}$/;
const MODEL_NAME_RE = /^[a-zA-Z0-9._:/-]{2,96}$/;

let fallbackAiConfig: AiProviderConfig = {
  provider: 'gemini',
  model: 'gemini-3.5-flash-lite',
  baseUrl: 'https://generativelanguage.googleapis.com',
  apiKeyEnvVar: 'GEMINI_API_KEY',
  updatedAt: Date.now(),
};

export function validateProviderBaseUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Base URL must be a valid HTTPS URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS provider endpoints are permitted.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Provider URLs must not contain embedded credentials.');
  }
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_PROVIDER_HOSTS.has(host)) {
    throw new Error(`Host "${host}" is not on the approved public LLM gateway allowlist.`);
  }
  return parsed.toString().replace(/\/+$/, '');
}

export function resolveValidatedConfig(input: {
  provider: unknown;
  model: unknown;
  baseUrl?: unknown;
  apiKeyEnvVar?: unknown;
}): AiProviderConfig {
  const preset = AI_PROVIDER_PRESETS.find((p) => p.id === input.provider);
  if (!preset) {
    throw new Error('Unsupported AI provider selected.');
  }

  const modelStr = typeof input.model === 'string' ? input.model.trim() : '';
  if (!MODEL_NAME_RE.test(modelStr)) {
    throw new Error('Model ID contains invalid characters or is empty.');
  }

  const envVarStr =
    typeof input.apiKeyEnvVar === 'string' && input.apiKeyEnvVar.trim()
      ? input.apiKeyEnvVar.trim().toUpperCase()
      : preset.defaultEnvVar;
  if (!ENV_VAR_NAME_RE.test(envVarStr)) {
    throw new Error(
      'API key environment variable name must be uppercase letters, numbers, and underscores.'
    );
  }

  const baseUrlStr = preset.supportsCustomBaseUrl
    ? validateProviderBaseUrl(
        typeof input.baseUrl === 'string' && input.baseUrl.trim()
          ? input.baseUrl
          : preset.defaultBaseUrl
      )
    : preset.defaultBaseUrl;

  return {
    provider: preset.id,
    model: modelStr,
    baseUrl: baseUrlStr,
    apiKeyEnvVar: envVarStr,
    updatedAt: Date.now(),
  };
}

function readEnvSecret(env: Env | undefined, varName: string): string | undefined {
  if (!env || !ALLOWED_SECRET_KEYS.has(varName)) {
    return undefined;
  }
  switch (varName) {
    case 'GEMINI_API_KEY':
      return env.GEMINI_API_KEY;
    case 'OPENAI_API_KEY':
      return env.OPENAI_API_KEY;
    case 'ANTHROPIC_API_KEY':
      return env.ANTHROPIC_API_KEY;
    case 'OPENROUTER_API_KEY':
      return env.OPENROUTER_API_KEY;
    case 'CUSTOM_LLM_API_KEY':
      return env.CUSTOM_LLM_API_KEY;
    default:
      return undefined;
  }
}

export async function getActiveAiConfig(env?: Env): Promise<AiProviderConfig> {
  if (env?.DB) {
    try {
      const row = await env.DB.prepare(
        'SELECT provider, model, base_url, api_key_env_var, updated_at FROM studio_ai_config WHERE id = 1'
      ).first<{
        provider: string;
        model: string;
        base_url: string;
        api_key_env_var: string;
        updated_at: number;
      }>();
      if (row) {
        return {
          ...resolveValidatedConfig({
            provider: row.provider,
            model: row.model,
            baseUrl: row.base_url,
            apiKeyEnvVar: row.api_key_env_var,
          }),
          updatedAt: Number(row.updated_at) || Date.now(),
        };
      }
    } catch {
      // Fallback gracefully if table doesn't exist yet in isolated unit test DBs
    }
  }
  return fallbackAiConfig;
}

export async function getPublicAiConfig(env?: Env): Promise<
  AiProviderConfig & {
    keyConfigured: boolean;
    presets: AiProviderPreset[];
    allowedHosts: string[];
  }
> {
  const cfg = await getActiveAiConfig(env);
  const keyVal = readEnvSecret(env, cfg.apiKeyEnvVar);
  const keyConfigured = Boolean(
    keyVal && keyVal.trim().length > 4 && !keyVal.trim().startsWith('MY_')
  );
  return {
    ...cfg,
    keyConfigured,
    presets: AI_PROVIDER_PRESETS,
    allowedHosts: Array.from(ALLOWED_PROVIDER_HOSTS),
  };
}

export async function updateAiConfig(
  env: Env | undefined,
  input: {
    provider: unknown;
    model: unknown;
    baseUrl?: unknown;
    apiKeyEnvVar?: unknown;
  }
): Promise<AiProviderConfig> {
  const resolved = resolveValidatedConfig(input);
  fallbackAiConfig = resolved;
  if (env?.DB) {
    try {
      await env.DB.prepare(
        `INSERT INTO studio_ai_config (id, provider, model, base_url, api_key_env_var, updated_at)
         VALUES (1, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           provider = excluded.provider,
           model = excluded.model,
           base_url = excluded.base_url,
           api_key_env_var = excluded.api_key_env_var,
           updated_at = excluded.updated_at`
      )
        .bind(
          resolved.provider,
          resolved.model,
          resolved.baseUrl,
          resolved.apiKeyEnvVar,
          resolved.updatedAt
        )
        .run();
    } catch {
      // Ignore if test D1 omits studio_ai_config
    }
  }
  return resolved;
}

const SYSTEM_PROMPT = `You are the GamePad.Win AI Game Designer (GameSpec V2, aligned with JuiceKit 0.1.2).
Reference architecture: https://juicekit.gamepad.win/llms.txt · https://juicekit.gamepad.win/llms-full.txt · MCP https://juicekit.gamepad.win/api/mcp (plan_game, list_templates, get_template).
Prefer reusing JuiceKit 0.1.2's 23 composable templates (14 KAPLAY v3001 games, 5 pure-TS systems, 4 GEC v1.1 starters), HiDPI pixelDensity, Juice.audio.play(hook, { pitchStep }), and typed @alamiasoft/juicekit-kaplay plugins when generating or scaffolding code.
Convert a user's plain-English game idea or structured 4-step Game Blueprint into a single coherent, playable JSON object conforming strictly to GameSpecV1.
Return ONLY valid JSON with NO markdown fences and NO extra prose.

GameSpecV1 JSON schema:
{
  "version": 1,
  "title": "Short punchy game title (max 32 chars)",
  "tagline": "Concise 1-line hook (max 80 chars)",
  "mechanic": "tile_maze" | "road_racer" | "platformer" | "sky_dodge" | "dodge_collect" | "lane_runner" | "brick_breaker" | "arena_shooter" | "tap_fly" | "target_flick",
  "theme": {
    "bgTop": "#RRGGBB sky/backdrop top color matching the world",
    "bgBottom": "#RRGGBB sky/backdrop bottom color matching the world",
    "accent": "#RRGGBB vibrant accent",
    "playerColor": "#RRGGBB vivid hero primary color contrasting strongly with bg",
    "targetColor": "#RRGGBB bright collectible color",
    "hazardColor": "#RRGGBB unmistakable enemy/hazard primary color",
    "gridOpacity": 0.0 for natural worlds (sky/jungle/meadow/city/ocean/desert/space/volcano), 0.12-0.22 for cyber/retro,
    "style": "daylight" | "neon" | "retro" | "pastel" | "minimal" | "space"
  },
  "visuals": {
    "environment": "meadow" | "city" | "ocean" | "sky" | "jungle" | "space" | "volcano" | "desert" | "cyber" | "retro",
    "playerSprite": "duck" | "parrot" | "starfish" | "car" | "bird" | "dragon" | "jet" | "rocket" | "hero" | "fish" | "wizard" | "ship" | "orb" | "paddle" | "cube",
    "playerSecondaryColor": "#RRGGBB wing/crest/bill/stripe secondary color",
    "hazardSprite": "eagle" | "octopus" | "police" | "shark" | "car" | "meteor" | "missile" | "drone" | "ghost" | "fireball" | "spike" | "pillar",
    "hazardSecondaryColor": "#RRGGBB enemy detail secondary color",
    "targetSprite": "fruit" | "feather" | "coin" | "star" | "gem" | "bolt" | "ring" | "key" | "nest" | "flag",
    "goalSprite": "nest" | "flag" | "gem" | "star" | "fruit",
    "hazardMode": "enemies" | "gates" | "mixed",
    "playerRig": "OPTIONAL array of 4-10 normalized [-1..1] shapes ONLY when hero is NOT in playerSprite.",
    "hazardRig": "OPTIONAL array of 4-10 shapes ONLY for custom enemies not in hazardSprite."
  },
  "abilities": {
    "nitroBoost": true/false,
    "doubleJump": true/false,
    "mazeKeys": true/false,
    "patrolEnemies": true/false,
    "mazeSize": 7 | 9 | 11 | 13,
    "raceDistance": 1200 to 3000
  },
  "player": {
    "shape": "circle" | "ship" | "paddle" | "cube" | "orb",
    "size": 14 to 24,
    "speed": 260 to 480,
    "lives": 1 to 5
  },
  "physics": {
    "gravity": 0 (or 1150 for platformer, 840 for tap_fly),
    "drag": 0.88 to 0.98,
    "bounce": 0.3 to 1.0,
    "speedScale": 0.8 to 1.45
  },
  "spawner": {
    "targetRate": 0.8 to 2.5,
    "hazardRate": 0.8 to 2.6,
    "hazardSpeed": 130 to 340,
    "maxHazards": 4 to 16,
    "pattern": "grid" | "lanes" | "waves" | "rain" | "radial"
  },
  "scoring": {
    "targetPoints": 50 to 250,
    "streakBonus": 15 to 75,
    "winScore": 0 (for tile_maze, road_racer, platformer where reaching Goal/Finish wins) or 1500 to 6000,
    "timeLimitSec": 0
  },
  "controls": {
    "gestureLabel": "2-4 word cue"
  },
  "audio": {
    "musicProfile": "auto" | "ocean_chill" | "city_synthwave" | "meadow_playful" | "sky_breeze" | "space_cosmic" | "volcano_tribal" | "jungle_percussion" | "desert_mirage" | "retro_chiptune" | "silent",
    "tempoScale": 0.85 to 1.25,
    "sfxIntensity": "subtle" | "arcade" | "punchy"
  },
  "rules": "OPTIONAL array (max 4) of safe declarative When->Do rules",
  "powerups": {
    "enabled": true/false,
    "types": ["shield" | "magnet" | "slow_mo" | "freeze" | "speed_surge"],
    "spawnIntervalSec": 5 to 18,
    "durationSec": 3 to 10
  }
}`;

function extractJsonObject(rawText: string): unknown {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('The selected AI model returned malformed JSON. Try again or switch models.');
  }
}

function formatUpstreamError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string; code?: number } };
    if (parsed?.error?.message) {
      const code = parsed.error.code ? ` (${parsed.error.code})` : '';
      return `${parsed.error.message}${code}`;
    }
  } catch {
    // Plain string message
  }
  return raw;
}

function isTransientStatus(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err);
  return /\b(429|503|UNAVAILABLE|overloaded|high demand)\b/i.test(text);
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function callProviderOnce(
  env: Env,
  cfg: AiProviderConfig,
  systemPrompt: string,
  userMessage: string
): Promise<string> {
  const apiKey = readEnvSecret(env, cfg.apiKeyEnvVar)?.trim();
  if (!apiKey || apiKey.startsWith('MY_')) {
    throw new Error(
      `${cfg.apiKeyEnvVar} is not configured on the server. Add it in Worker Secrets or switch provider in Admin AI Settings.`
    );
  }

  if (cfg.provider === 'gemini') {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      cfg.model
    )}:generateContent`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userMessage }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 180)}`);
    }
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) {
      throw new Error('Gemini returned an empty response.');
    }
    return text;
  }

  if (cfg.provider === 'anthropic') {
    const res = await fetch(`${validateProviderBaseUrl(cfg.baseUrl)}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: cfg.model,
        max_tokens: 1200,
        system: systemPrompt,
        messages: [{ role: 'user', content: userMessage }],
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Anthropic API error (${res.status}): ${errText.slice(0, 180)}`);
    }
    const data = (await res.json()) as {
      content?: Array<{ type?: string; text?: string }>;
    };
    const text = data.content?.find((c) => c.type === 'text')?.text?.trim();
    if (!text) throw new Error('Anthropic returned an empty response.');
    return text;
  }

  const endpoint = `${validateProviderBaseUrl(cfg.baseUrl)}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };
  if (cfg.provider === 'openrouter') {
    headers['HTTP-Referer'] = env?.WEB_APP_URL || 'https://gamepad.win';
    headers['X-Title'] = 'GamePad.Win AI Game Builder';
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: cfg.model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Provider API error (${res.status}): ${errText.slice(0, 180)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error('Provider returned an empty completion.');
  }
  return text;
}

async function callProviderWithRetry(
  env: Env,
  cfg: AiProviderConfig,
  systemPrompt: string,
  userMessage: string
): Promise<string> {
  const delays = [0, 600, 1200];
  let lastErr: unknown;
  for (let i = 0; i < delays.length; i++) {
    if ((delays[i] ?? 0) > 0) await sleep(delays[i]!);
    try {
      return await callProviderOnce(env, cfg, systemPrompt, userMessage);
    } catch (err) {
      lastErr = err;
      if (!isTransientStatus(err) || i === delays.length - 1) {
        throw new Error(formatUpstreamError(err));
      }
    }
  }
  throw new Error(formatUpstreamError(lastErr));
}

function formatWizardBriefPrompt(brief: WizardBrief): string {
  return [
    `Structured 4-Step Game Blueprint:`,
    `- World / Setting: ${brief.worldLabel} (worldId: ${brief.worldId})`,
    `- Chosen Mechanic / Controls: ${brief.mechanic}`,
    `- Hero Character: ${brief.hero}`,
    `- Enemies / Obstacles: ${brief.enemies}`,
    `- Win Goal / Collectibles: ${brief.goal}`,
    `- Special Twist / Feature: ${brief.twist || 'None'}`,
    `- Pacing: ${brief.pacing}, Lives: ${brief.lives}`,
    `Build a cohesive, joyful GameSpecV1 matching EVERY choice above accurately.`,
  ].join('\n');
}

export async function generateGameSpecWithActiveProvider(
  env: Env,
  params: {
    prompt?: string;
    wizardBrief?: WizardBrief | null;
    author: string;
    currentSpec?: GameSpecV1 | null;
  }
): Promise<{
  spec: GameSpecV1;
  provider: AiProviderId;
  model: string;
  verifiedChecks: string[];
}> {
  const activeConfig = await getActiveAiConfig(env);
  const cleanPrompt = (params.prompt ?? '').trim().slice(0, 800);
  const briefText = params.wizardBrief ? formatWizardBriefPrompt(params.wizardBrief) : '';
  const combinedRequest = briefText
    ? cleanPrompt
      ? `${briefText}\n\nExtra creator notes:\n${cleanPrompt}`
      : briefText
    : cleanPrompt;

  if (combinedRequest.length < 3) {
    throw new Error('Describe your game idea or complete the wizard steps first.');
  }

  const userMessage = params.currentSpec
    ? `Update this existing GameSpecV1 based on the user's tweak request. Keep unchanged fields intact when making minor adjustments, BUT if the user's request describes a different hero, enemy, or world, cleanly replace the entire theme, visuals, sprites, and mechanic so there is zero mismatch.\n\nCurrent GameSpecV1:\n${JSON.stringify(
        params.currentSpec
      )}\n\nUser request:\n${combinedRequest}`
    : `Design a completely fresh, cohesive GameSpecV1 from scratch for this game:\n${combinedRequest}`;

  const rawText = await callProviderWithRetry(env, activeConfig, SYSTEM_PROMPT, userMessage);
  const parsed = extractJsonObject(rawText);
  const normalized = validateAndNormalizeGameSpec(
    {
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
      id: params.currentSpec?.id || generateGameSpecId(),
      author: params.author,
      createdAt: Date.now(),
    },
    params.author
  );

  const verified = verifyAndRepairGameSpec(normalized);

  return {
    spec: verified.spec,
    provider: activeConfig.provider,
    model: activeConfig.model,
    verifiedChecks: verified.checks,
  };
}

const VALID_SUGGEST_MECHANICS: readonly GameSpecMechanic[] = [
  'tile_maze',
  'road_racer',
  'platformer',
  'sky_dodge',
  'dodge_collect',
  'lane_runner',
  'brick_breaker',
  'arena_shooter',
  'tap_fly',
  'target_flick',
];

function sanitizeStringList(raw: unknown, fallback: string[], max = 4): string[] {
  if (!Array.isArray(raw)) return fallback;
  const cleaned = raw
    .filter((v): v is string => typeof v === 'string' && v.trim().length >= 2)
    .map((v) => v.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 68))
    .slice(0, max);
  return cleaned.length >= 2 ? cleaned : fallback;
}

export async function suggestWizardOptionsWithActiveProvider(
  env: Env,
  params: {
    worldId: GameSpecEnvironment | 'custom';
    customWorld?: string;
    mechanic?: GameSpecMechanic;
    hero?: string;
  }
): Promise<WizardAiSuggestions> {
  const baseline = getDeterministicSuggestions({
    worldId: params.worldId,
    customWorld: params.customWorld,
    mechanic: params.mechanic,
  });

  const cfg = await getPublicAiConfig(env);
  if (!cfg.keyConfigured) {
    return baseline;
  }

  const worldDesc =
    params.worldId === 'custom' && params.customWorld?.trim()
      ? params.customWorld.trim().slice(0, 120)
      : baseline.worldSummary;

  const suggestSystem = `You are a creative 2D Arcade Game Designer assisting a progressive step-by-step Game Builder wizard.
Return ONLY valid JSON with NO markdown:
{
  "worldSummary": "Short catchy 4-8 word world hook",
  "recommendedMechanics": ["3 to 4 best-fit mechanics from: tile_maze, road_racer, platformer, sky_dodge, dodge_collect, lane_runner, brick_breaker, arena_shooter, tap_fly, target_flick"],
  "heroes": ["4 imaginative, strictly world-appropriate hero options (2-4 words each)"],
  "enemies": ["4 strictly world-appropriate enemy/obstacle options (2-4 words each)"],
  "goals": ["4 clear win goal or collectible options fitting this world (2-5 words each)"],
  "twists": ["4 fun gameplay twists tailored to the world and selected mechanic (3-7 words each)"]
}`;

  const suggestUser = [
    `Selected World: ${worldDesc}`,
    params.mechanic ? `Currently Selected Game Style: ${params.mechanic}` : '',
    params.hero ? `Currently Selected Hero: ${params.hero.slice(0, 48)}` : '',
    `Generate fresh, vivid, strictly world-matched wizard choices.`,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const raw = await callProviderWithRetry(env, cfg, suggestSystem, suggestUser);
    const parsed = extractJsonObject(raw) as Record<string, unknown>;
    const rawMechs = Array.isArray(parsed.recommendedMechanics)
      ? parsed.recommendedMechanics.filter(
          (m): m is GameSpecMechanic =>
            typeof m === 'string' && (VALID_SUGGEST_MECHANICS as readonly string[]).includes(m)
        )
      : [];

    return {
      worldSummary:
        typeof parsed.worldSummary === 'string' && parsed.worldSummary.trim()
          ? parsed.worldSummary.trim().slice(0, 72)
          : baseline.worldSummary,
      recommendedMechanics:
        rawMechs.length >= 2 ? rawMechs.slice(0, 4) : baseline.recommendedMechanics,
      heroes: sanitizeStringList(parsed.heroes, baseline.heroes, 4),
      enemies: sanitizeStringList(parsed.enemies, baseline.enemies, 4),
      goals: sanitizeStringList(parsed.goals, baseline.goals, 4),
      twists: sanitizeStringList(parsed.twists, baseline.twists, 4),
      source: 'ai',
      provider: cfg.provider,
      model: cfg.model,
    };
  } catch {
    return baseline;
  }
}

export async function testProviderConnection(
  env: Env,
  draft?: {
    provider?: unknown;
    model?: unknown;
    baseUrl?: unknown;
    apiKeyEnvVar?: unknown;
  }
): Promise<{
  ok: true;
  provider: AiProviderId;
  model: string;
  latencyMs: number;
}> {
  const cfg =
    draft && typeof draft.provider === 'string' && typeof draft.model === 'string'
      ? resolveValidatedConfig({
          provider: draft.provider,
          model: draft.model,
          baseUrl: draft.baseUrl,
          apiKeyEnvVar: draft.apiKeyEnvVar,
        })
      : await getActiveAiConfig(env);

  const started = Date.now();
  const raw = await callProviderWithRetry(
    env,
    cfg,
    'Return ONLY a compact JSON object {"ok":true}.',
    'Ping test. Reply with {"ok":true}.'
  );
  extractJsonObject(raw);

  return {
    ok: true,
    provider: cfg.provider,
    model: cfg.model,
    latencyMs: Math.max(1, Date.now() - started),
  };
}

export async function generateSpriteSheetImageWithActiveProvider(
  env: Env | undefined,
  params: {
    prompt: string;
    style?: string;
    frameCount?: number;
    referenceImageDataUrl?: string;
    gameId?: string;
    recipe?: VisualAssetRecipeKind;
    expressions?: readonly string[];
  }
): Promise<{
  dataUrl: string;
  provider: string;
  frameCount: number;
}> {
  const frameCount = Math.max(2, Math.min(6, Math.round(params.frameCount ?? 4)));
  const cleanPrompt = params.prompt.trim().slice(0, 300);
  const identity = params.gameId ? getVisualIdentityByGameId(params.gameId) : undefined;
  const compiledIdentityPrompt = identity
    ? compileVisualAssetPrompt({
        identity,
        recipe: params.recipe ?? 'expression_strip',
        subject: cleanPrompt,
        frameCount,
        expressions: params.expressions,
      }).positivePrompt
    : null;
  const styleLabel =
    params.style === 'cosmic3d'
      ? 'outline-free isometric 3D luminous jewel game sprite in GAMEPAD.win Cosmic Obsidian palette (Electric Cyan #2BE4FF, Royal Cobalt #1D6EFF, Cosmic Violet #B24BF3, Solar Amber #FFB81C), crisp top-left specular bevels, zero black comic outlines'
      : params.style === 'pixel'
      ? 'crisp 16-bit pixel art'
      : params.style === 'chibi'
      ? 'cute chibi 2D mobile game illustration'
      : 'clean bold 2D arcade vector game sprite';

  let refMime: string | null = null;
  let refB64: string | null = null;
  if (typeof params.referenceImageDataUrl === 'string' && params.referenceImageDataUrl.trim()) {
    const refMatch = params.referenceImageDataUrl
      .trim()
      .match(/^data:(image\/(?:png|webp|jpeg));base64,([A-Za-z0-9+/=]+)$/i);
    if (!refMatch) {
      throw new Error('Reference image must be a base64 PNG, WebP, or JPEG data URL.');
    }
    refMime = refMatch[1]!.toLowerCase();
    refB64 = refMatch[2]!;
    if (refB64.length > 1_650_000) {
      throw new Error('Reference image exceeds 1.2 MB limit.');
    }
  }

  const sheetPrompt = compiledIdentityPrompt
    ? refB64
      ? `Using the exact character appearance from the attached reference image: ${compiledIdentityPrompt}`
      : compiledIdentityPrompt
    : refB64
    ? [
        `Using the exact character appearance from the attached reference image, generate a horizontal 2D game sprite sheet strip of ${frameCount} distinct animation frames left-to-right (idle and walking cycle): ${cleanPrompt}.`,
        `Style: ${styleLabel}, consistent proportions and colors across every frame, facing right, generous clear spacing between frames, no overlapping characters, no text.`,
        `Solid uniform flat magenta #FF00FF chroma background with zero shadows or gradients.`,
      ].join(' ')
    : [
        `2D game sprite sheet horizontal strip of ${frameCount} distinct animation frames left-to-right (idle and walk poses) of: ${cleanPrompt}.`,
        `Style: ${styleLabel}, facing right, centered with clear spacing between every frame, no overlapping characters, no text, no UI.`,
        `Solid uniform flat magenta #FF00FF chroma key background with zero shadows or gradients.`,
      ].join(' ');

  const openAiKey = readEnvSecret(env, 'OPENAI_API_KEY')?.trim();
  const geminiKey = readEnvSecret(env, 'GEMINI_API_KEY')?.trim();
  const active = await getActiveAiConfig(env);

  const tryOpenAi =
    Boolean(openAiKey && !openAiKey.startsWith('MY_')) &&
    (active.provider === 'openai' || !geminiKey || geminiKey.startsWith('MY_'));

  if (tryOpenAi && openAiKey) {
    let res: Response;
    if (refB64 && refMime) {
      const binStr = atob(refB64);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
      const form = new FormData();
      form.append('model', 'gpt-image-1');
      form.append('prompt', sheetPrompt);
      form.append('size', '1024x1024');
      form.append('image', new Blob([bytes], { type: refMime }), `ref.${refMime.split('/')[1] || 'png'}`);
      res = await fetch('https://api.openai.com/v1/images/edits', {
        method: 'POST',
        headers: { Authorization: `Bearer ${openAiKey}` },
        body: form,
      });
    } else {
      res = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-image-1',
          prompt: sheetPrompt,
          n: 1,
          size: '1024x1024',
          background: 'transparent',
          output_format: 'png',
        }),
      });
    }
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`OpenAI image error (${res.status}): ${errText.slice(0, 180)}`);
    }
    const json = (await res.json()) as {
      data?: Array<{ b64_json?: string; url?: string }>;
    };
    const b64 = json.data?.[0]?.b64_json;
    if (!b64) {
      throw new Error('OpenAI did not return sprite image bytes.');
    }
    return {
      dataUrl: `data:image/png;base64,${b64}`,
      provider: refB64 ? 'openai/gpt-image-1-edit' : 'openai/gpt-image-1',
      frameCount,
    };
  }

  if (geminiKey && !geminiKey.startsWith('MY_')) {
    if (refB64 && refMime) {
      const endpoint =
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': geminiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: sheetPrompt },
                { inlineData: { mimeType: refMime, data: refB64 } },
              ],
            },
          ],
          generationConfig: { responseModalities: ['IMAGE'] },
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`Gemini Flash Image error (${res.status}): ${errText.slice(0, 180)}`);
      }
      const json = (await res.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }>;
          };
        }>;
      };
      const imgPart = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (!imgPart?.inlineData?.data) {
        throw new Error('Gemini Flash Image returned empty sprite output.');
      }
      const mime = imgPart.inlineData.mimeType || 'image/png';
      return {
        dataUrl: `data:${mime};base64,${imgPart.inlineData.data}`,
        provider: 'gemini/flash-image-ref',
        frameCount,
      };
    }

    const endpoint =
      'https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiKey,
      },
      body: JSON.stringify({
        instances: [{ prompt: sheetPrompt }],
        parameters: {
          sampleCount: 1,
          aspectRatio: '16:9',
        },
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Gemini Imagen error (${res.status}): ${errText.slice(0, 180)}`);
    }
    const json = (await res.json()) as {
      predictions?: Array<{ bytesBase64Encoded?: string; mimeType?: string }>;
    };
    const pred = json.predictions?.[0];
    if (!pred?.bytesBase64Encoded) {
      throw new Error('Gemini Imagen returned empty sprite output.');
    }
    const mime = pred.mimeType === 'image/webp' ? 'image/webp' : 'image/png';
    return {
      dataUrl: `data:${mime};base64,${pred.bytesBase64Encoded}`,
      provider: 'gemini/imagen-3.0',
      frameCount,
    };
  }

  throw new Error(
    'Sprite image provider key (OPENAI_API_KEY or GEMINI_API_KEY) is not configured on the server.'
  );
}

const PALETTE_HEX_RE = /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/;
const WORLD_PALETTE_KEYS: ReadonlyArray<keyof StudioScenePalette> = [
  'bgTop',
  'bgBottom',
  'surface',
  'primary',
  'accent',
  'danger',
  'text',
];

function sanitizeWorldPalettePatch(raw: unknown): Partial<StudioScenePalette> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Record<string, unknown>;
  const out: Partial<StudioScenePalette> = {};
  let count = 0;
  for (const key of WORLD_PALETTE_KEYS) {
    const val = src[key];
    if (typeof val === 'string' && PALETTE_HEX_RE.test(val.trim())) {
      out[key] = val.trim().toUpperCase();
      count += 1;
    }
  }
  return count > 0 ? out : undefined;
}

export async function generateWorldBackdropWithActiveProvider(
  env: Env | undefined,
  params: {
    prompt: string;
    mode?: StudioWorldDirectorMode;
    driverId?: string;
    currentWorld?: StudioWorldSpec;
    currentBackdrop?: StudioWorldBackdrop;
    currentPalette?: Partial<StudioScenePalette>;
    recentEdits?: string[];
  }
): Promise<{
  mode: StudioWorldDirectorMode;
  themeLabel: string;
  worldSpec: StudioWorldSpec;
  palette: Partial<StudioScenePalette>;
  backdrop: StudioWorldBackdrop;
  summary: string;
  changes: string[];
  source: 'ai' | 'offline_deterministic';
  provider?: AiProviderId;
  model?: string;
}> {
  const cleanPrompt = params.prompt.trim().slice(0, 500);
  const mode: StudioWorldDirectorMode =
    params.mode === 'create' || params.mode === 'transform' ? params.mode : params.currentWorld || params.currentBackdrop ? 'modify' : 'create';

  const seededCurrentWorld =
    params.currentWorld ??
    (params.currentBackdrop
      ? worldBackdropToWorldSpec(params.currentBackdrop, params.currentPalette)
      : undefined);

  const baselineDirector = applyDeterministicWorldDirector({
    mode,
    prompt: cleanPrompt,
    currentWorld: seededCurrentWorld,
    driverId: params.driverId,
  });
  const legacyBaseline = buildDeterministicWorldFromPrompt(
    cleanPrompt,
    params.currentBackdrop,
    params.currentPalette
  );

  const buildFallbackResult = () => ({
    mode,
    themeLabel: baselineDirector.worldSpec.name,
    worldSpec: baselineDirector.worldSpec,
    palette:
      mode === 'modify' && !params.currentWorld && params.currentBackdrop
        ? legacyBaseline.palette
        : baselineDirector.worldSpec.palette,
    backdrop:
      mode === 'modify' && !params.currentWorld && params.currentBackdrop
        ? legacyBaseline.backdrop
        : worldSpecToLegacyBackdrop(baselineDirector.worldSpec),
    summary: baselineDirector.summary,
    changes: baselineDirector.changes,
    source: 'offline_deterministic' as const,
  });

  const cfg = await getPublicAiConfig(env);
  if (!env || !cfg.keyConfigured) {
    return buildFallbackResult();
  }

  const worldSystem = `You are the AI World Director for GAMEPAD.win World Studio (supporting Canvas 2D and Three.js 3D games).
You operate in 3 explicit non-destructive modes:
- "create": build a complete new cohesive StudioWorldSpec from the creator's description.
- "modify": surgically add, adjust, or remove elements in currentWorld while preserving untouched layers and landmarks.
- "transform": preserve structural landmarks & layerOrder from currentWorld while shifting atmosphere, lighting, sky, palette, and mood.

Return ONLY valid JSON with NO markdown matching this structure:
{
  "summary": "1 sentence describing what changed",
  "changes": ["short bullet 1", "short bullet 2"],
  "worldSpec": {
    "schemaVersion": 1,
    "id": "slug",
    "name": "2-4 word world title",
    "environment": {
      "biomeId": "ocean|meadow|city|sky|jungle|space|volcano|desert|custom",
      "skyTop": "#RRGGBB",
      "skyMid": "#RRGGBB",
      "skyBottom": "#RRGGBB",
      "horizonRatio": 0.35..0.92,
      "groundSurface": "none|grass|sand|basalt|asphalt|coral|grid",
      "waterLevel": 0.0..0.6,
      "waterColor": "#RRGGBB"
    },
    "atmosphere": {
      "washes": [{ "id": "wash-1", "kind": "nebula|galaxy_swirl|aurora|light_rays|clouds|fog_band", "color": "#RRGGBB", "secondaryColor": "#RRGGBB", "intensity": 0.1..0.9, "scale": 0.5..2.0, "driftSpeed": 0.0..1.5, "depthBand": "far|mid|near", "visible": true }],
      "fogDensity": 0.0..0.9,
      "fogColor": "#RRGGBB",
      "weather": "clear|rain|snow|embers|mist|bubbles"
    },
    "particles": [{ "id": "part-1", "shape": "star|orb|rain|snow|ember|bubble|leaf|spark", "motion": "twinkle|fall|rise|drift|orbit", "density": 10..120, "speed": 0.2..3.0, "size": 1.0..6.0, "color": "#RRGGBB", "parallax": 0.1..0.8, "depthBand": "far|mid|near", "visible": true }],
    "lighting": { "timeOfDay": "dawn|day|sunset|dusk|night", "ambientColor": "#RRGGBB", "ambientIntensity": 0.4..1.5, "keyColor": "#RRGGBB", "keyIntensity": 0.5..2.0, "rimColor": "#RRGGBB", "rimIntensity": 0.5..2.5, "glowMultiplier": 0.4..1.6 },
    "landmarks": [{ "id": "lm-1", "kind": "floating_islands|planet_rings|city_skyline|mountains|forest|coral_reef|volcano_peaks|pyramids|waterfalls|clouds_bank|grid_floor", "color": "#RRGGBB", "accentColor": "#RRGGBB", "scale": 0.6..1.8, "opacity": 0.2..0.95, "parallax": 0.1..0.6, "depthBand": "far|mid|near", "visible": true }],
    "palette": { "bgTop": "#RRGGBB", "bgBottom": "#RRGGBB", "surface": "#RRGGBB", "primary": "#RRGGBB", "accent": "#RRGGBB", "danger": "#RRGGBB", "text": "#FFFFFF" },
    "surfaceFinish": "luminous|daylight|matte|glossy|metallic"
  }
}
Keep max 4 washes, max 4 particles, max 6 landmarks. Preserve foreground readability for gameplay sprites.`;

  const worldUser = [
    `Operation Mode: ${mode.toUpperCase()}`,
    params.driverId ? `Host Game Driver: ${params.driverId}` : '',
    params.recentEdits?.length ? `Recent Creator Edits: ${params.recentEdits.join(' -> ')}` : '',
    seededCurrentWorld ? `Current StudioWorldSpec: ${JSON.stringify(seededCurrentWorld)}` : '',
    `Creator Request: ${cleanPrompt}`,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const raw = await callProviderWithRetry(env, cfg, worldSystem, worldUser);
    const parsed = extractJsonObject(raw) as Record<string, unknown>;
    const aiWorld = sanitizeStudioWorldSpec(parsed.worldSpec ?? parsed);
    if (aiWorld) {
      const changes = Array.isArray(parsed.changes)
        ? parsed.changes.filter((c): c is string => typeof c === 'string').slice(0, 6)
        : baselineDirector.changes;
      return {
        mode,
        themeLabel: aiWorld.name,
        worldSpec: aiWorld,
        palette: aiWorld.palette,
        backdrop: worldSpecToLegacyBackdrop(aiWorld),
        summary:
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim().slice(0, 140)
            : baselineDirector.summary,
        changes: changes.length > 0 ? changes : [aiWorld.name],
        source: 'ai',
        provider: cfg.provider,
        model: cfg.model,
      };
    }

    const legacyBackdrop = sanitizeWorldBackdrop(parsed.backdrop);
    const legacyPal = sanitizeWorldPalettePatch(parsed.palette);
    if (legacyBackdrop) {
      const converted = worldBackdropToWorldSpec(
        legacyBackdrop,
        legacyPal,
        cleanPrompt.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'ai-world',
        typeof parsed.themeLabel === 'string' ? parsed.themeLabel : legacyBackdrop.themeLabel
      );
      return {
        mode,
        themeLabel: converted.name,
        worldSpec: converted,
        palette: legacyPal ?? converted.palette,
        backdrop: legacyBackdrop,
        summary:
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim().slice(0, 140)
            : baselineDirector.summary,
        changes: baselineDirector.changes,
        source: 'ai',
        provider: cfg.provider,
        model: cfg.model,
      };
    }
    return buildFallbackResult();
  } catch {
    return buildFallbackResult();
  }
}
