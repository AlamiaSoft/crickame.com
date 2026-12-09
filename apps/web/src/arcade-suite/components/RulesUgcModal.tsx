import { Check, Copy, Dices, Layers, Pencil, Play, Plus, ShieldCheck, Sliders, Sparkles, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  ArcadeUgcCreation,
  buildArcadeUgcShareUrl,
  ClassicLudoUgcData,
  createStarterUgc,
  generateRandomUgc,
  generateUgcId,
  getUgcStudioMeta,
  LudoHouseRules,
  MergeUgcData,
  StackUgcData,
} from '../game/arcadeUgc';
import { SNACK_TIERS } from '../game/mergeEngine';
import { ClassicLudoFormat } from '../game/types';

type RulesGameId = 'classic_ludo' | 'ludo' | 'merge' | 'stack';

interface RulesUgcModalProps {
  game: RulesGameId;
  initialCreation: ArcadeUgcCreation<RulesGameId>;
  myCreations: ArcadeUgcCreation[];
  playerName: string;
  onClose: () => void;
  onSaveCreation: (creation: ArcadeUgcCreation) => void;
  onTestVerify: (creation: ArcadeUgcCreation) => void;
  onPlayCreation: (creation: ArcadeUgcCreation) => void;
  onDeleteCreation: (id: string) => void;
}

const LUDO_FORMATS: Array<{ id: ClassicLudoFormat; label: string }> = [
  { id: '1v1', label: '1v1 Duel' },
  { id: '3p', label: '3 Players' },
  { id: '4p', label: '4 Players' },
  { id: '2v2', label: '2v2 Teams' },
];

export function RulesUgcModal({
  game,
  initialCreation,
  myCreations,
  playerName,
  onClose,
  onSaveCreation,
  onTestVerify,
  onPlayCreation,
  onDeleteCreation,
}: RulesUgcModalProps) {
  const [creation, setCreation] = useState<ArcadeUgcCreation<RulesGameId>>(() => ({
    ...initialCreation,
    data: JSON.parse(JSON.stringify(initialCreation.data)),
  }));
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const meta = useMemo(() => getUgcStudioMeta(game), [game]);
  const gameLibrary = useMemo(
    () => myCreations.filter((item): item is ArcadeUgcCreation<RulesGameId> => item.game === game),
    [myCreations, game]
  );

  const mutateData = (updater: (prev: ArcadeUgcCreation<RulesGameId>) => ArcadeUgcCreation<RulesGameId>) => {
    setCreation((prev) => {
      const next = updater(prev);
      return {
        ...next,
        verified: false,
        verifiedMetric: undefined,
      };
    });
    setCopied(false);
    setNotice(null);
  };

  const handleGenerateRandom = () => {
    const generated = generateRandomUgc(game, playerName);
    setCreation(generated);
    setCopied(false);
    setNotice(`Generated "${generated.title}" — fine-tune or Test & Verify to share.`);
  };

  const preparePayload = (): ArcadeUgcCreation<RulesGameId> => {
    const cleanTitle = creation.title.trim().slice(0, 28) || meta.studioTitle;
    return {
      ...creation,
      title: cleanTitle,
      author: creation.author || playerName,
      data: JSON.parse(JSON.stringify(creation.data)),
    };
  };

  const handleCopyShareLink = async () => {
    const payload = preparePayload();
    onSaveCreation(payload);
    const url = buildArcadeUgcShareUrl(payload);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setNotice(
        payload.verified
          ? 'Verified preset link copied!'
          : 'Preset link copied! Win Test & Verify to stamp a Verified badge.'
      );
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setNotice('Clipboard blocked — save and share manually.');
    }
  };

  const renderLudoMutators = (rules: LudoHouseRules, showFormat: boolean) => {
    const items: Array<{ key: keyof LudoHouseRules; title: string; desc: string }> = [
      {
        key: 'preDeployedPawn',
        title: game === 'classic_ludo' ? 'Pre-Deployed Opener' : 'Dual Pawn Start',
        desc:
          game === 'classic_ludo'
            ? 'Every seat begins with 1 token already deployed outside its yard.'
            : 'Start both Turbo pawns active on your opening square.',
      },
      {
        key: 'doubleDice',
        title: 'Twin-Die Roll',
        desc: 'You roll two dice on every turn and automatically keep the higher face.',
      },
      {
        key: 'extraSafeStars',
        title: 'Extra Safe Stars',
        desc: 'Adds 4 additional Safe Star sanctuaries around the outer perimeter track.',
      },
      {
        key: 'captureRequiredToHome',
        title: 'Capture Unlocks Home',
        desc: 'Players must score at least 1 capture before entering the final Home lane.',
      },
      {
        key: 'fastMode',
        title: game === 'classic_ludo' ? 'Express 2-Token Match' : '2x Turbo Tempo',
        desc:
          game === 'classic_ludo'
            ? 'Race 2 tokens per player with 2x faster hops and bot turns.'
            : 'Doubles hop speed and bot decision tempo.',
      },
    ];

    return (
      <div className="space-y-3">
        {showFormat && (
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-400 block">Match Format</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {LUDO_FORMATS.map((f) => {
                const fmt = (creation.data as ClassicLudoUgcData).format;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() =>
                      mutateData((prev) => ({
                        ...prev,
                        data: { ...(prev.data as ClassicLudoUgcData), format: f.id },
                      }))
                    }
                    className={`min-h-[44px] px-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      fmt === f.id
                        ? 'bg-emerald-400 text-slate-950 font-bold'
                        : 'bg-slate-900 text-slate-300 border border-white/10 hover:bg-slate-800'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {items.map((item) => {
            const active = rules[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  mutateData((prev) => {
                    const prevRules = prev.data as LudoHouseRules;
                    return {
                      ...prev,
                      data: { ...prevRules, [item.key]: !prevRules[item.key] },
                    };
                  })
                }
                className={`min-h-[64px] p-3.5 rounded-2xl border text-left transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-400/50'
                    : 'bg-slate-900/70 border-white/10 hover:bg-slate-800/70'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">{item.title}</div>
                  <p className="mt-1 text-[11px] text-slate-400 leading-snug">{item.desc}</p>
                </div>
                <span
                  className={`shrink-0 w-9 h-5 rounded-full transition-colors relative mt-0.5 ${
                    active ? 'bg-emerald-400' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`block w-3.5 h-3.5 rounded-full bg-slate-950 absolute top-[3px] transition-transform ${
                      active ? 'translate-x-[18px]' : 'translate-x-[3px]'
                    }`}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderMergeDesigner = (d: MergeUgcData) => {
    const starterSpec = SNACK_TIERS[d.maxStarterTier] ?? SNACK_TIERS[3];
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <label className="p-3.5 rounded-2xl bg-slate-900/70 border border-white/10 space-y-2 block">
          <div className="flex justify-between text-xs text-slate-200 font-semibold">
            <span>Target Score Goal</span>
            <span className="font-mono-tabular text-amber-300">{d.targetScore} pts</span>
          </div>
          <input
            type="range"
            min={600}
            max={3000}
            step={200}
            value={d.targetScore}
            onChange={(e) =>
              mutateData((prev) => ({
                ...prev,
                data: { ...(prev.data as MergeUgcData), targetScore: Number(e.target.value) },
              }))
            }
            className="w-full accent-amber-400 cursor-pointer"
          />
        </label>

        <label className="p-3.5 rounded-2xl bg-slate-900/70 border border-white/10 space-y-2 block">
          <div className="flex justify-between text-xs text-slate-200 font-semibold">
            <span>Gravity Scale</span>
            <span className="font-mono-tabular text-sky-300">{d.gravityScale.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min={0.6}
            max={1.8}
            step={0.1}
            value={d.gravityScale}
            onChange={(e) =>
              mutateData((prev) => ({
                ...prev,
                data: { ...(prev.data as MergeUgcData), gravityScale: Number(e.target.value) },
              }))
            }
            className="w-full accent-sky-400 cursor-pointer"
          />
        </label>

        <label className="p-3.5 rounded-2xl bg-slate-900/70 border border-white/10 space-y-2 block">
          <div className="flex justify-between text-xs text-slate-200 font-semibold">
            <span>Bounciness</span>
            <span className="font-mono-tabular text-emerald-300">{d.bounceScale.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={2.2}
            step={0.15}
            value={d.bounceScale}
            onChange={(e) =>
              mutateData((prev) => ({
                ...prev,
                data: { ...(prev.data as MergeUgcData), bounceScale: Number(e.target.value) },
              }))
            }
            className="w-full accent-emerald-400 cursor-pointer"
          />
        </label>

        <label className="p-3.5 rounded-2xl bg-slate-900/70 border border-white/10 space-y-2 block">
          <div className="flex justify-between text-xs text-slate-200 font-semibold">
            <span>Starting Jar Clutter</span>
            <span className="font-mono-tabular text-rose-300">{d.clutterCount} snacks</span>
          </div>
          <input
            type="range"
            min={0}
            max={6}
            step={1}
            value={d.clutterCount}
            onChange={(e) =>
              mutateData((prev) => ({
                ...prev,
                data: { ...(prev.data as MergeUgcData), clutterCount: Number(e.target.value) },
              }))
            }
            className="w-full accent-rose-400 cursor-pointer"
          />
        </label>

        <label className="sm:col-span-2 p-3.5 rounded-2xl bg-slate-900/70 border border-white/10 space-y-2 block">
          <div className="flex justify-between text-xs text-slate-200 font-semibold">
            <span>Max Drop Tier</span>
            <span className="font-mono-tabular text-amber-300">
              {starterSpec.emoji} {starterSpec.name} (Tier {d.maxStarterTier})
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={5}
            step={1}
            value={d.maxStarterTier}
            onChange={(e) =>
              mutateData((prev) => ({
                ...prev,
                data: { ...(prev.data as MergeUgcData), maxStarterTier: Number(e.target.value) },
              }))
            }
            className="w-full accent-amber-400 cursor-pointer"
          />
        </label>
      </div>
    );
  };

  const renderStackDesigner = (d: StackUgcData) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      <label className="p-3.5 rounded-2xl bg-slate-900/70 border border-white/10 space-y-2 block">
        <div className="flex justify-between text-xs text-slate-200 font-semibold">
          <span>Target Floors Goal</span>
          <span className="font-mono-tabular text-rose-300">{d.targetFloors} floors</span>
        </div>
        <input
          type="range"
          min={6}
          max={30}
          step={2}
          value={d.targetFloors}
          onChange={(e) =>
            mutateData((prev) => ({
              ...prev,
              data: { ...(prev.data as StackUgcData), targetFloors: Number(e.target.value) },
            }))
          }
          className="w-full accent-rose-400 cursor-pointer"
        />
      </label>

      <label className="p-3.5 rounded-2xl bg-slate-900/70 border border-white/10 space-y-2 block">
        <div className="flex justify-between text-xs text-slate-200 font-semibold">
          <span>Starting Slab Width</span>
          <span className="font-mono-tabular text-sky-300">{d.baseWidth}px</span>
        </div>
        <input
          type="range"
          min={100}
          max={230}
          step={10}
          value={d.baseWidth}
          onChange={(e) =>
            mutateData((prev) => ({
              ...prev,
              data: { ...(prev.data as StackUgcData), baseWidth: Number(e.target.value) },
            }))
          }
          className="w-full accent-sky-400 cursor-pointer"
        />
      </label>

      <label className="p-3.5 rounded-2xl bg-slate-900/70 border border-white/10 space-y-2 block">
        <div className="flex justify-between text-xs text-slate-200 font-semibold">
          <span>Swing Speed Multiplier</span>
          <span className="font-mono-tabular text-amber-300">{d.speedScale.toFixed(2)}x</span>
        </div>
        <input
          type="range"
          min={0.75}
          max={1.6}
          step={0.05}
          value={d.speedScale}
          onChange={(e) =>
            mutateData((prev) => ({
              ...prev,
              data: { ...(prev.data as StackUgcData), speedScale: Number(e.target.value) },
            }))
          }
          className="w-full accent-amber-400 cursor-pointer"
        />
      </label>

      <label className="p-3.5 rounded-2xl bg-slate-900/70 border border-white/10 space-y-2 block">
        <div className="flex justify-between text-xs text-slate-200 font-semibold">
          <span>Crush Combo Threshold</span>
          <span className="font-mono-tabular text-emerald-300">{d.crushThreshold} perfects</span>
        </div>
        <input
          type="range"
          min={2}
          max={6}
          step={1}
          value={d.crushThreshold}
          onChange={(e) =>
            mutateData((prev) => ({
              ...prev,
              data: { ...(prev.data as StackUgcData), crushThreshold: Number(e.target.value) },
            }))
          }
          className="w-full accent-emerald-400 cursor-pointer"
        />
      </label>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-md overflow-y-auto"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-2xl my-auto bg-[#0D1426] border border-white/10 rounded-3xl p-4 sm:p-6 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-400">
              <Sliders className="w-3.5 h-3.5 shrink-0" />
              <span>{meta.badge}</span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className={creation.verified ? 'text-emerald-400' : 'text-amber-300'}>
                {creation.verified
                  ? `Verified (${creation.verifiedMetric ?? ''} ${meta.metricLabel})`
                  : 'Unverified Draft'}
              </span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white truncate">
              {meta.studioTitle}
            </h2>
            <p className="text-xs text-slate-400">{meta.verifyRule}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close studio"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="rules-ugc-title" className="text-xs font-medium text-slate-400">
              Preset Title
            </label>
            <button
              type="button"
              onClick={handleGenerateRandom}
              className="min-h-[32px] px-2.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-xs font-semibold text-indigo-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Dices className="w-3.5 h-3.5" />
              <span>Auto-Generate</span>
            </button>
          </div>
          <input
            id="rules-ugc-title"
            type="text"
            maxLength={28}
            value={creation.title}
            onChange={(e) => setCreation((prev) => ({ ...prev, title: e.target.value }))}
            placeholder={meta.studioTitle}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-900 border border-white/10 text-sm text-white focus:outline-none focus:border-teal-400"
          />
        </div>

        {game === 'classic_ludo' && renderLudoMutators(creation.data as ClassicLudoUgcData, true)}
        {game === 'ludo' && renderLudoMutators(creation.data as LudoHouseRules, false)}
        {game === 'merge' && renderMergeDesigner(creation.data as MergeUgcData)}
        {game === 'stack' && renderStackDesigner(creation.data as StackUgcData)}

        {notice && (
          <p className="text-xs font-medium text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3.5 py-2.5">
            {notice}
          </p>
        )}

        {/* Primary Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              const payload = preparePayload();
              onSaveCreation(payload);
              onTestVerify(payload);
            }}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{creation.verified ? 'Re-Verify' : 'Test & Verify'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const payload = preparePayload();
              onSaveCreation(payload);
              onPlayCreation(payload);
            }}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            <span>Play Preset</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyShareLink()}
            className={`min-h-[48px] px-4 py-2.5 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              creation.verified
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold'
                : 'bg-slate-900 text-slate-300 border border-white/10 hover:bg-slate-800'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 shrink-0" />
                <span>Copied Link</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 shrink-0" />
                <span>Copy Share Link</span>
              </>
            )}
          </button>
        </div>

        {/* Saved Presets Library */}
        <div className="pt-3 border-t border-white/10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Layers className="w-3.5 h-3.5 text-teal-400" />
              <span>My Saved Presets ({gameLibrary.length})</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const saved = preparePayload();
                  onSaveCreation(saved);
                  setNotice('Saved preset to My Creations.');
                }}
                className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreation(createStarterUgc(game, playerName));
                  setNotice('Created new editable preset.');
                }}
                className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-teal-300 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New</span>
              </button>
            </div>
          </div>

          {gameLibrary.length > 0 ? (
            <div className="max-h-36 overflow-y-auto divide-y divide-white/10 rounded-xl bg-slate-950/60 border border-white/10">
              {gameLibrary.map((saved) => {
                const isCurrent = saved.id === creation.id;
                return (
                  <div
                    key={saved.id}
                    className={`px-3 py-2 flex items-center justify-between gap-2 ${
                      isCurrent ? 'bg-teal-500/10' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCreation({
                          ...saved,
                          id: saved.id || generateUgcId(),
                          data: JSON.parse(JSON.stringify(saved.data)),
                        });
                        setNotice(null);
                      }}
                      className="flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                        <Pencil className="w-3 h-3 text-teal-400 shrink-0" />
                        <span className="truncate">{saved.title}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono-tabular">
                        {saved.verified ? `Verified · ${saved.verifiedMetric ?? ''} ${meta.metricLabel}` : 'Draft'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteCreation(saved.id)}
                      aria-label={`Delete ${saved.title}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="px-3.5 py-3 rounded-xl bg-slate-950/50 border border-white/5 text-xs text-slate-400 flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-teal-400 shrink-0" />
              <span>Save drafts or verify rulesets to share custom challenges with friends.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
