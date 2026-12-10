import { getApiBaseUrl } from '../../services/storage';
import type { GameSpecEnvironment, GameSpecMechanic, GameSpecV1 } from './gameSpec';
import { validateAndNormalizeGameSpec } from './gameSpec';
import {
  getDeterministicSuggestions,
  type WizardAiSuggestions,
  type WizardBrief,
} from './wizardOntology';

export type AiProviderId =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'openrouter'
  | 'openai_compatible';

export interface PublicAiBuilderConfig {
  provider: AiProviderId;
  model: string;
  keyConfigured: boolean;
  apiKeyEnvVar: string;
}

export interface AiProviderPresetClient {
  id: AiProviderId;
  label: string;
  defaultModel: string;
  suggestedModels: string[];
  defaultBaseUrl: string;
  defaultEnvVar: string;
  supportsCustomBaseUrl: boolean;
}

export interface AdminAiConfigResponse extends PublicAiBuilderConfig {
  baseUrl: string;
  updatedAt: number;
  presets: AiProviderPresetClient[];
  allowedHosts: string[];
}

export interface AdminAuthStatusResponse {
  mode: 'env' | 'claimed' | 'claim_required';
  authenticated: boolean;
}

export interface TestConnectionResponse {
  ok: true;
  provider: AiProviderId;
  model: string;
  latencyMs: number;
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const rawText = await res.text().catch(() => '');
  let parsed: Record<string, unknown> | null = null;
  if (rawText.trim()) {
    try {
      const val = JSON.parse(rawText);
      if (val && typeof val === 'object') {
        parsed = val as Record<string, unknown>;
      }
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    const msg =
      parsed && typeof parsed.error === 'string' && parsed.error.trim()
        ? parsed.error
        : `Request failed (HTTP ${res.status})`;
    throw new Error(msg);
  }

  if (!parsed) {
    throw new Error(
      'Server returned an unexpected non-JSON response. Reload the page and try again.'
    );
  }

  return parsed as T;
}

export async function fetchPublicAiConfig(): Promise<PublicAiBuilderConfig | null> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/studio/ai/config`, { credentials: 'include' });
    if (!res.ok) return null;
    const data = await parseJsonOrThrow<PublicAiBuilderConfig>(res);
    if (typeof data.provider !== 'string' || typeof data.model !== 'string') {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export async function generateGameSpecViaApi(params: {
  prompt?: string;
  wizardBrief?: WizardBrief | null;
  author: string;
  currentSpec?: GameSpecV1 | null;
}): Promise<{
  spec: GameSpecV1;
  provider: AiProviderId;
  model: string;
  verifiedChecks: string[];
}> {
  const res = await fetch(`${getApiBaseUrl()}/api/studio/ai/generate`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await parseJsonOrThrow<{
    spec: unknown;
    provider: AiProviderId;
    model: string;
    verifiedChecks?: string[];
  }>(res);

  if (!data.spec || typeof data.provider !== 'string' || typeof data.model !== 'string') {
    throw new Error('Unexpected response format from AI generator.');
  }

  return {
    spec: validateAndNormalizeGameSpec(data.spec, params.author),
    provider: data.provider,
    model: data.model,
    verifiedChecks: Array.isArray(data.verifiedChecks) ? data.verifiedChecks : [],
  };
}

export async function fetchWizardAiSuggestions(params: {
  worldId: GameSpecEnvironment | 'custom';
  customWorld?: string;
  mechanic?: GameSpecMechanic;
  hero?: string;
}): Promise<WizardAiSuggestions> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/studio/ai/suggest`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await parseJsonOrThrow<WizardAiSuggestions>(res);
    if (!Array.isArray(data.heroes) || !Array.isArray(data.enemies)) {
      return getDeterministicSuggestions(params);
    }
    return data;
  } catch {
    return getDeterministicSuggestions(params);
  }
}

export async function fetchAdminAuthStatus(
  token: string | null
): Promise<AdminAuthStatusResponse> {
  const res = await fetch(`${getApiBaseUrl()}/api/studio/admin/auth/status`, {
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return parseJsonOrThrow<AdminAuthStatusResponse>(res);
}

export async function claimAdminPasscode(passcode: string): Promise<string> {
  const res = await fetch(`${getApiBaseUrl()}/api/studio/admin/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = await parseJsonOrThrow<{ token?: string }>(res);
  if (typeof data.token !== 'string' || !data.token) {
    throw new Error('Admin session token was not returned by the server.');
  }
  return data.token;
}

export async function loginAdminPasscode(passcode: string): Promise<string> {
  const res = await fetch(`${getApiBaseUrl()}/api/studio/admin/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = await parseJsonOrThrow<{ token?: string }>(res);
  if (typeof data.token !== 'string' || !data.token) {
    throw new Error('Admin session token was not returned by the server.');
  }
  return data.token;
}

export async function logoutAdminSession(token: string | null): Promise<void> {
  if (!token) return;
  await fetch(`${getApiBaseUrl()}/api/studio/admin/auth/logout`, {
    method: 'POST',
    credentials: 'include',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => undefined);
}

export async function fetchAdminAiConfig(
  token: string
): Promise<AdminAiConfigResponse> {
  const res = await fetch(`${getApiBaseUrl()}/api/studio/admin/ai-config`, {
    credentials: 'include',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonOrThrow<AdminAiConfigResponse>(res);
  if (!Array.isArray(data.presets)) {
    throw new Error('Could not load AI provider presets from server.');
  }
  return data;
}

export async function saveAdminAiConfig(
  token: string,
  payload: {
    provider: AiProviderId;
    model: string;
    baseUrl: string;
    apiKeyEnvVar: string;
  }
): Promise<AdminAiConfigResponse> {
  const res = await fetch(`${getApiBaseUrl()}/api/studio/admin/ai-config`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<AdminAiConfigResponse>(res);
}

export async function testAdminAiConnection(
  token: string,
  draft?: {
    provider: AiProviderId;
    model: string;
    baseUrl: string;
    apiKeyEnvVar: string;
  }
): Promise<TestConnectionResponse> {
  const res = await fetch(`${getApiBaseUrl()}/api/studio/admin/ai-config/test`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(draft ?? {}),
  });
  const data = await parseJsonOrThrow<Partial<TestConnectionResponse>>(res);
  if (
    !data.ok ||
    typeof data.provider !== 'string' ||
    typeof data.model !== 'string' ||
    typeof data.latencyMs !== 'number'
  ) {
    throw new Error('Connection test did not return a valid server response.');
  }
  return data as TestConnectionResponse;
}
