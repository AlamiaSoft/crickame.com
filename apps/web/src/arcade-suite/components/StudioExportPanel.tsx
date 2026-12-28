import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  Globe,
  Package,
  Rocket,
  ShieldCheck,
  Smartphone,
  XCircle,
} from 'lucide-react';
import {
  EXPORT_TARGETS,
  generateMultiTargetScaffold,
  injectExportScaffoldIntoHtml,
  runExportPreflightChecks,
  type ExportOrientation,
  type ExportTarget,
} from '@crickiq/game-engine';

const TARGET_META: Record<
  ExportTarget,
  { label: string; badge: string; desc: string; Icon: typeof Globe }
> = {
  'gamepad-win': {
    label: 'GAMEPAD.win Feed',
    badge: 'v1.0',
    desc: 'Native feedContractVersion 1.0 manifest + bidirectional host bridge.',
    Icon: Rocket,
  },
  pwa: {
    label: 'Standalone PWA',
    badge: 'FREE',
    desc: 'Installable manifest, offline Service Worker, and adaptive SVG icon.',
    Icon: Globe,
  },
  poki: {
    label: 'Poki HTML5',
    badge: 'PORTAL',
    desc: 'Poki SDK v2 wrapper (gameplayStart/Stop, commercial & rewarded breaks).',
    Icon: Package,
  },
  crazygames: {
    label: 'CrazyGames HTML5',
    badge: 'PORTAL',
    desc: 'CrazyGames SDK v3 bridge (happytime, gameplay state & ad breaks).',
    Icon: ShieldCheck,
  },
  'android-twa': {
    label: 'Android TWA / Cap',
    badge: 'MOBILE',
    desc: 'Bubblewrap TWA manifest, Capacitor config & assetlinks.json guide.',
    Icon: Smartphone,
  },
};

export interface StudioExportPanelProps {
  initialGameId?: string;
  initialTitle?: string;
  initialThemeColor?: string;
}

export function StudioExportPanel({
  initialGameId = 'my-gamepad-game',
  initialTitle = 'My GAMEPAD Game',
  initialThemeColor = '#08BCEB',
}: StudioExportPanelProps) {
  const [target, setTarget] = useState<ExportTarget>('gamepad-win');
  const [gameId, setGameId] = useState(initialGameId);
  const [title, setTitle] = useState(initialTitle);
  const [version, setVersion] = useState('1.0.0');
  const [orientation, setOrientation] = useState<ExportOrientation>('any');
  const [host, setHost] = useState('play.gamepad.win');
  const [packageId, setPackageId] = useState(
    `win.gamepad.${initialGameId.toLowerCase().replace(/[^a-z0-9]/g, '') || 'game'}`
  );
  const [themeColor, setThemeColor] = useState(initialThemeColor);
  const [backgroundColor, setBackgroundColor] = useState('#070B1E');
  const [selectedFilePath, setSelectedFilePath] = useState<string>('');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const scaffold = useMemo(
    () =>
      generateMultiTargetScaffold({
        target,
        gameId,
        title,
        version,
        orientation,
        host,
        packageId,
        themeColor,
        backgroundColor,
        gecProfile: 'arcade-meta',
      }),
    [target, gameId, title, version, orientation, host, packageId, themeColor, backgroundColor]
  );

  const sampleIndexHtml = useMemo(() => {
    const base = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${title}</title>
</head>
<body>
  <canvas id="game"></canvas>
</body>
</html>`;
    return injectExportScaffoldIntoHtml(base, scaffold);
  }, [title, scaffold]);

  const report = useMemo(() => {
    const combined = `${sampleIndexHtml}\n${scaffold.files.map((f) => f.content).join('\n')}`;
    const totalBytes = new TextEncoder().encode(combined).length;
    return runExportPreflightChecks(
      { target, gameId, title, version, orientation, host, packageId, themeColor, backgroundColor },
      combined,
      { totalBytes, fileCount: scaffold.files.length + 1 },
      scaffold.files.map((f) => f.path)
    );
  }, [
    target,
    gameId,
    title,
    version,
    orientation,
    host,
    packageId,
    themeColor,
    backgroundColor,
    sampleIndexHtml,
    scaffold,
  ]);

  const allPreviewFiles = useMemo(
    () => [{ path: 'index.html (injected)', content: sampleIndexHtml }, ...scaffold.files],
    [sampleIndexHtml, scaffold.files]
  );

  const activeFile =
    allPreviewFiles.find((f) => f.path === selectedFilePath) ?? allPreviewFiles[0]!;

  const handleCopyFile = async (path: string, content: string) => {
    try {
      await navigator.clipboard?.writeText(content);
      setCopiedPath(path);
      window.setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadBundle = () => {
    const bundle = {
      target: scaffold.target,
      tier: scaffold.tier,
      scopeNotice: scaffold.scopeNotice,
      report,
      files: allPreviewFiles,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.gameId}-${target}-export-scaffold.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
            Create Once, Publish Everywhere
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
            Multi-Target Export Scaffolds
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Generate JuiceKit shell wrappers, feed bridges, and portal pre-flight checks for GAMEPAD.win, Standalone PWA, Poki, CrazyGames, and Android TWA / Capacitor.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadBundle}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Download Scaffold Bundle</span>
        </button>
      </div>

      {/* Target Picker */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {EXPORT_TARGETS.map((id) => {
          const meta = TARGET_META[id];
          const Icon = meta.Icon;
          const active = target === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTarget(id);
                setSelectedFilePath('');
              }}
              className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                active
                  ? 'bg-[#172544] border-cyan-400/70 shadow-lg shadow-cyan-500/10'
                  : 'bg-[#0F1523] border-[#26334C] hover:border-slate-500'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <Icon className={`w-4 h-4 ${active ? 'text-cyan-300' : 'text-slate-400'}`} />
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-slate-200">
                  {meta.badge}
                </span>
              </div>
              <div className="text-xs font-extrabold text-white mt-2">{meta.label}</div>
              <p className="text-[11px] text-slate-400 mt-1 leading-snug">{meta.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Configuration + Pre-flight */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-2xl border border-[#26334C] bg-[#0E1422] p-4 space-y-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
            Export Configuration
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="flex flex-col gap-1">
              <span className="text-slate-400 font-semibold">Game Slug / ID</span>
              <input
                type="text"
                value={gameId}
                onChange={(e) => setGameId(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#070B16] border border-[#26334C] text-white"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-slate-400 font-semibold">Display Title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#070B16] border border-[#26334C] text-white"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-slate-400 font-semibold">Version</span>
              <input
                type="text"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#070B16] border border-[#26334C] text-white font-mono"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-slate-400 font-semibold">Orientation</span>
              <select
                value={orientation}
                onChange={(e) => setOrientation(e.target.value as ExportOrientation)}
                className="px-3 py-2 rounded-xl bg-[#070B16] border border-[#26334C] text-white"
              >
                <option value="any">Any / Adaptive</option>
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </label>
            {target === 'android-twa' && (
              <>
                <label className="flex flex-col gap-1">
                  <span className="text-slate-400 font-semibold">Android Package ID</span>
                  <input
                    type="text"
                    value={packageId}
                    onChange={(e) => setPackageId(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#070B16] border border-[#26334C] text-white font-mono"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-slate-400 font-semibold">HTTPS Host Domain</span>
                  <input
                    type="text"
                    value={host}
                    onChange={(e) => setHost(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#070B16] border border-[#26334C] text-white font-mono"
                  />
                </label>
              </>
            )}
            <label className="flex flex-col gap-1">
              <span className="text-slate-400 font-semibold">Theme Color</span>
              <input
                type="text"
                value={themeColor}
                onChange={(e) => setThemeColor(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#070B16] border border-[#26334C] text-white font-mono"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-slate-400 font-semibold">Background Color</span>
              <input
                type="text"
                value={backgroundColor}
                onChange={(e) => setBackgroundColor(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#070B16] border border-[#26334C] text-white font-mono"
              />
            </label>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-[#26334C] bg-[#0E1422] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
              Pre-Flight Checks
            </h3>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                report.passed
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                  : 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
              }`}
            >
              {report.passed ? 'READY' : 'FIX ERRORS'}
            </span>
          </div>

          <ul className="space-y-2 text-xs">
            {report.checks.map((chk) => (
              <li
                key={chk.id}
                className="flex items-start gap-2 rounded-xl bg-[#070B16] border border-[#26334C] p-2.5"
              >
                {chk.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : chk.severity === 'error' ? (
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                )}
                <span className="text-slate-200 leading-snug">{chk.message}</span>
              </li>
            ))}
          </ul>

          <p className="text-[11px] text-slate-400 leading-snug border-t border-[#26334C] pt-2.5">
            {scaffold.scopeNotice}
          </p>
        </div>
      </div>

      {/* Generated Files Viewer */}
      <div className="rounded-2xl border border-[#26334C] bg-[#0E1422] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[#26334C] bg-[#0B101C]">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {allPreviewFiles.map((f) => {
              const active = f.path === activeFile.path;
              return (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => setSelectedFilePath(f.path)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                      : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  <span>{f.path}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void handleCopyFile(activeFile.path, activeFile.content)}
            className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            {copiedPath === activeFile.path ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        <pre className="p-4 text-[11px] leading-relaxed text-cyan-100/90 font-mono overflow-x-auto max-h-[360px] bg-[#060911]">
          {activeFile.content}
        </pre>
      </div>
    </div>
  );
}
