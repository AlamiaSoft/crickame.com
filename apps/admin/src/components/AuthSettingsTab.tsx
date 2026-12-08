import React, { useEffect, useState } from 'react';
import { CheckCircle, Copy, Check, Key, RefreshCw, ShieldCheck, AlertTriangle } from 'lucide-react';

export interface PlatformAuthConfig {
  googleAuthEnabled: boolean;
  googleClientId: string;
  requireGoogleAuthForScores: boolean;
  hasClientSecret?: boolean;
  updatedBy: string;
  updatedAt: string;
}

interface AuthSettingsTabProps {
  apiBase: string;
  token: string;
  adminEmail: string;
  authConfig: PlatformAuthConfig | null;
  onConfigChange: (next: PlatformAuthConfig) => void;
}

const AUTHORIZED_ORIGINS = [
  'https://play.gamepad.win',
  'https://gamepad.win',
  'https://arcade.gamepad.win',
  'https://getaway.gamepad.win',
  'https://staging.gamepad.win',
  'http://localhost',
  'http://localhost:3000',
  'http://localhost:4173',
  'http://localhost:5173',
];

export const AuthSettingsTab: React.FC<AuthSettingsTabProps> = ({
  apiBase,
  token,
  adminEmail,
  authConfig,
  onConfigChange,
}) => {
  const [googleAuthEnabled, setGoogleAuthEnabled] = useState(true);
  const [googleClientId, setGoogleClientId] = useState('');
  const [requireGoogleAuthForScores, setRequireGoogleAuthForScores] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [copiedOrigins, setCopiedOrigins] = useState(false);

  useEffect(() => {
    if (!authConfig) return;
    setGoogleAuthEnabled(authConfig.googleAuthEnabled);
    setGoogleClientId(authConfig.googleClientId || '');
    setRequireGoogleAuthForScores(authConfig.requireGoogleAuthForScores);
  }, [authConfig]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch(`${apiBase}/api/admin/auth-config`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          googleAuthEnabled,
          googleClientId: googleClientId.trim(),
          requireGoogleAuthForScores,
          updatedBy: adminEmail,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ kind: 'err', text: data.error || 'Failed to save Google Auth configuration.' });
      } else if (data.authConfig) {
        onConfigChange(data.authConfig);
        setNotice({
          kind: 'ok',
          text: 'Google Auth & Score Persistence settings saved live to Cloudflare D1 (takes effect immediately across play.gamepad.win).',
        });
      }
    } catch (err: any) {
      setNotice({ kind: 'err', text: err?.message || 'Network error while saving settings.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Key className="w-5 h-5 text-cyan-400" />
            Google Auth &amp; Score Persistence
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Centralized OAuth 2.0 Web Client ID &amp; scoring persistence policy served live via{' '}
            <code className="text-cyan-300">GET /api/auth/config</code> — zero frontend redeploy needed.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
              authConfig?.hasClientSecret
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {authConfig?.hasClientSecret
              ? 'Worker Secret Encrypted ✓'
              : 'Worker Secret Not Set (Optional for GIS)'}
          </span>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            notice.kind === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/40 text-rose-200'
          }`}
        >
          {notice.kind === 'ok' ? (
            <CheckCircle className="w-4 h-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-slate-900/70 border border-slate-800 rounded-2xl p-5 space-y-5">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
              Google OAuth 2.0 Web Client ID
            </label>
            <input
              type="text"
              value={googleClientId}
              onChange={(e) => setGoogleClientId(e.target.value)}
              placeholder="1234567890-xxxxx.apps.googleusercontent.com"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono text-white focus:outline-none focus:border-cyan-400"
            />
            <p className="text-[11px] text-slate-400 mt-1.5">
              Public identifier used by both Google Identity Services on the browser and{' '}
              <code>aud</code> verification in <code>POST /api/auth/google</code>. Never paste your{' '}
              <code>GOCSPX-*</code> client secret here — keep secrets exclusively in Cloudflare Worker Secrets.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={googleAuthEnabled}
                onChange={(e) => setGoogleAuthEnabled(e.target.checked)}
                className="mt-1 accent-cyan-400 w-4 h-4"
              />
              <div>
                <div className="text-xs font-bold text-white">Enable Google Sign-In</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Allows players to link Google accounts across Play, Arcade &amp; Cards.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={requireGoogleAuthForScores}
                onChange={(e) => setRequireGoogleAuthForScores(e.target.checked)}
                className="mt-1 accent-amber-400 w-4 h-4"
              />
              <div>
                <div className="text-xs font-bold text-white">Require Google Auth to Save Scores</div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Guests play freely, but only Google-signed-in players persist scores, Coins &amp; Leaderboards.
                </div>
              </div>
            </label>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <span className="text-[11px] font-mono text-slate-500">
              {authConfig?.updatedAt
                ? `Last updated by ${authConfig.updatedBy} · ${new Date(authConfig.updatedAt).toLocaleString()}`
                : 'Loaded from environment defaults'}
            </span>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer"
            >
              {saving && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>{saving ? 'Saving...' : 'Save Auth Settings'}</span>
            </button>
          </div>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              Authorized JS Origins
            </h3>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(AUTHORIZED_ORIGINS.join('\n'));
                setCopiedOrigins(true);
                setTimeout(() => setCopiedOrigins(false), 1800);
              }}
              className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
            >
              {copiedOrigins ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedOrigins ? 'Copied' : 'Copy all'}</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            Ensure these exact origins are configured in Google Cloud Console for your Web Client ID:
          </p>
          <ul className="space-y-1 text-[11px] font-mono text-slate-300 bg-slate-950/80 border border-slate-800 rounded-xl p-3">
            {AUTHORIZED_ORIGINS.map((origin) => (
              <li key={origin}>{origin}</li>
            ))}
          </ul>
        </div>
      </form>
    </div>
  );
};
