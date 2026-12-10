import {
  CheckCircle2,
  KeyRound,
  Lock,
  LogOut,
  Save,
  Server,
  ShieldCheck,
  Wifi,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  type AdminAiConfigResponse,
  type AdminAuthStatusResponse,
  type AiProviderId,
  claimAdminPasscode,
  fetchAdminAiConfig,
  fetchAdminAuthStatus,
  loginAdminPasscode,
  logoutAdminSession,
  saveAdminAiConfig,
  testAdminAiConnection,
} from '../game/aiBuilderClient';

interface AdminAiConfigModalProps {
  adminToken: string | null;
  onTokenChange: (token: string | null) => void;
  onClose: () => void;
}

export function AdminAiConfigModal({
  adminToken,
  onTokenChange,
  onClose,
}: AdminAiConfigModalProps) {
  const [authStatus, setAuthStatus] = useState<AdminAuthStatusResponse | null>(null);
  const [passcode, setPasscode] = useState('');
  const [config, setConfig] = useState<AdminAiConfigResponse | null>(null);

  const [provider, setProvider] = useState<AiProviderId>('gemini');
  const [model, setModel] = useState('gemini-3.5-flash-lite');
  const [baseUrl, setBaseUrl] = useState('https://generativelanguage.googleapis.com');
  const [apiKeyEnvVar, setApiKeyEnvVar] = useState('GEMINI_API_KEY');

  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadConfig = async (token: string) => {
    const cfg = await fetchAdminAiConfig(token);
    setConfig(cfg);
    setProvider(cfg.provider);
    setModel(cfg.model);
    setBaseUrl(cfg.baseUrl);
    setApiKeyEnvVar(cfg.apiKeyEnvVar);
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const st = await fetchAdminAuthStatus(adminToken);
        if (!active) return;
        setAuthStatus(st);
        if (st.authenticated && adminToken) {
          await loadConfig(adminToken);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load admin status.');
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [adminToken]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const token =
        authStatus?.mode === 'claim_required'
          ? await claimAdminPasscode(passcode)
          : await loginAdminPasscode(passcode);
      setPasscode('');
      onTokenChange(token);
      setAuthStatus({ mode: authStatus?.mode === 'env' ? 'env' : 'claimed', authenticated: true });
      await loadConfig(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSelectProvider = (nextProvider: AiProviderId) => {
    setProvider(nextProvider);
    const preset = config?.presets.find((p) => p.id === nextProvider);
    if (preset) {
      setModel(preset.defaultModel);
      setBaseUrl(preset.defaultBaseUrl);
      setApiKeyEnvVar(preset.defaultEnvVar);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await saveAdminAiConfig(adminToken, {
        provider,
        model,
        baseUrl,
        apiKeyEnvVar,
      });
      setConfig(updated);
      setNotice(`Active AI provider switched to ${updated.provider} (${updated.model}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save provider settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async () => {
    if (!adminToken) return;
    setTesting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await testAdminAiConnection(adminToken, {
        provider,
        model,
        baseUrl,
        apiKeyEnvVar,
      });
      setNotice(
        `Verified ${res.provider} (${res.model}) in ${res.latencyMs}ms.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection test failed.');
    } finally {
      setTesting(false);
    }
  };

  const handleLogout = async () => {
    await logoutAdminSession(adminToken);
    onTokenChange(null);
    setConfig(null);
    setAuthStatus((prev) => (prev ? { ...prev, authenticated: false } : null));
  };

  const activePreset = config?.presets.find((p) => p.id === provider);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-sm"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className="w-full max-w-lg bg-[#0D1426] border border-white/10 rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[92dvh] overflow-y-auto"
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold text-white truncate">
                Admin AI Provider Config
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Select LLM provider, model, and server secret binding
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Admin AI Settings"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!authStatus?.authenticated ? (
          <form onSubmit={(e) => void handleAuthSubmit(e)} className="mt-5 space-y-4">
            <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-white/10 text-xs text-slate-300 leading-relaxed">
              {authStatus?.mode === 'claim_required' ? (
                <span>
                  First-run setup: create an admin passcode (8+ characters) to lock provider
                  configuration on this server, or set <code className="text-amber-300">ADMIN_PASSCODE</code> in Settings &gt; Secrets.
                </span>
              ) : (
                <span>
                  Enter your server admin passcode to manage AI provider routing and model selection.
                </span>
              )}
            </div>

            <div>
              <label
                htmlFor="admin-passcode-input"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                {authStatus?.mode === 'claim_required'
                  ? 'Create Admin Passcode'
                  : 'Admin Passcode'}
              </label>
              <input
                id="admin-passcode-input"
                type="password"
                required
                minLength={authStatus?.mode === 'claim_required' ? 8 : 1}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter passcode"
                className="w-full h-11 px-3.5 rounded-xl bg-slate-950 border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>
                {busy
                  ? 'Verifying…'
                  : authStatus?.mode === 'claim_required'
                  ? 'Claim Admin Access'
                  : 'Unlock Admin Panel'}
              </span>
            </button>
          </form>
        ) : (
          <form onSubmit={(e) => void handleSave(e)} className="mt-5 space-y-4">
            {/* Provider Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                AI Provider
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(config?.presets ?? []).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectProvider(p.id)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      provider === p.id
                        ? 'bg-cyan-400/15 border-cyan-400 text-cyan-200'
                        : 'bg-slate-950/60 border-white/10 text-slate-300 hover:bg-slate-900'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Model ID */}
            <div>
              <label
                htmlFor="admin-model-id"
                className="block text-xs font-semibold text-slate-300 mb-1.5"
              >
                Model ID
              </label>
              <input
                id="admin-model-id"
                type="text"
                required
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-slate-950 border border-white/15 text-sm font-mono-tabular text-white focus:outline-none focus:border-cyan-400"
              />
              {activePreset && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {activePreset.suggestedModels.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setModel(m)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-[11px] font-mono-tabular text-slate-300 cursor-pointer"
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Optional Custom Base URL for OpenAI-Compatible Gateways */}
            {activePreset?.supportsCustomBaseUrl && (
              <div>
                <label
                  htmlFor="admin-base-url"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  Gateway Base URL (HTTPS allowlisted)
                </label>
                <input
                  id="admin-base-url"
                  type="url"
                  required
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-slate-950 border border-white/15 text-xs font-mono-tabular text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
            )}

            {/* Server-Side Secret Env Var Name (Never raw API keys in browser UI) */}
            <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                  <span>Server Secret Variable</span>
                </span>
                <span
                  className={`text-[11px] font-mono-tabular font-semibold inline-flex items-center gap-1 ${
                    config?.keyConfigured ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {config?.keyConfigured ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Configured on server</span>
                    </>
                  ) : (
                    <>
                      <Server className="w-3.5 h-3.5" />
                      <span>Set in Settings &gt; Secrets</span>
                    </>
                  )}
                </span>
              </div>

              <input
                type="text"
                value={apiKeyEnvVar}
                onChange={(e) => setApiKeyEnvVar(e.target.value.toUpperCase())}
                aria-label="Server API key environment variable name"
                className="w-full h-10 px-3 rounded-xl bg-slate-900 border border-white/10 text-xs font-mono-tabular text-amber-200 focus:outline-none focus:border-amber-400"
              />
              <p className="text-[11px] text-slate-400 leading-snug">
                API keys are read exclusively on the server from this environment variable (or Cloudflare Worker Secret in production) and never sent to the browser.
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-200">
                {error}
              </div>
            )}

            {notice && !error && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs text-emerald-200">
                {notice}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Save className="w-4 h-4" />
                <span>{busy ? 'Saving…' : 'Save Provider'}</span>
              </button>

              <button
                type="button"
                disabled={testing}
                onClick={() => void handleTest()}
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Wifi className="w-4 h-4 text-emerald-400" />
                <span>{testing ? 'Testing…' : 'Test'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleLogout()}
                aria-label="Sign out admin"
                className="min-h-[46px] min-w-[46px] flex items-center justify-center rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-400 hover:text-white cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
