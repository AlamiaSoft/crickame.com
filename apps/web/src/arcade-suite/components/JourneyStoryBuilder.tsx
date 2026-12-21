import { useMemo, useState } from 'react';
import {
  CRITTERLINK_CRITTERS,
  CRITTERLINK_WORLDS,
  designDeterministicJourneyFromPrompt,
  generateVerifiedCritterlinkStage,
  verifyCritterlinkStage,
  type CritterlinkJourneyAxis,
  type CritterlinkStageSpec,
  type CritterlinkTransitionKind,
} from '@crickiq/game-engine';
import { Compass, Play, RefreshCw, Sparkles, UploadCloud } from 'lucide-react';
import { getApiBaseUrl } from '../../services/storage';

export const CUSTOM_STORY_STORAGE_KEY = 'gamepad_critterlink_custom_story_v1';

export function JourneyStoryBuilder() {
  const [prompt, setPrompt] = useState(
    'Hazel the mother hen crossing a 2-zone river ferry and wooden bridges to reach her baby chicks',
  );
  const [title, setTitle] = useState('Whispering Brook Rescue');
  const [travelerId, setTravelerId] = useState('hazel-hen');
  const [destinationId, setDestinationId] = useState('chicks-nest');
  const [biomeId, setBiomeId] = useState('blossom-canopy');
  const [zoneCount, setZoneCount] = useState<number>(2);
  const [gridSize, setGridSize] = useState<3 | 4 | 5>(4);
  const [includeBrook, setIncludeBrook] = useState(true);
  const [waypointCount, setWaypointCount] = useState<number>(1);
  const [transitionKind, setTransitionKind] = useState<CritterlinkTransitionKind>('ferry');
  const [journeyAxis, setJourneyAxis] = useState<CritterlinkJourneyAxis>('horizontal');
  const [seed, setSeed] = useState<number>(20261219);
  const [directorNote, setDirectorNote] = useState<string>('');
  const [publishState, setPublishState] = useState<{ status: 'idle' | 'saving' | 'ok' | 'err'; msg?: string; playUrl?: string }>({
    status: 'idle',
  });

  const stage: CritterlinkStageSpec = useMemo(() => {
    const act: 1 | 2 | 3 | 4 =
      zoneCount >= 6 ? 4 : zoneCount >= 2 ? 3 : includeBrook || waypointCount > 0 ? 2 : 1;
    return generateVerifiedCritterlinkStage({
      id: 900 + (Math.abs(seed) % 99),
      slug: 'studio-story',
      title: title.trim() || 'Woodland Story',
      storyIntro: prompt.trim() || `Guide your friend across ${zoneCount} zones!`,
      act,
      biomeId,
      journeyAxis,
      travelerId,
      destinationId,
      zoneCount,
      gridSize,
      includeBrook,
      waypointCount,
      transitionKind,
      seed,
    });
  }, [title, prompt, biomeId, journeyAxis, travelerId, destinationId, zoneCount, gridSize, includeBrook, waypointCount, transitionKind, seed]);

  const verification = useMemo(() => verifyCritterlinkStage(stage), [stage]);

  const handleApplyPrompt = () => {
    const nextSeed = Math.floor(Math.random() * 900000) + 1000;
    const res = designDeterministicJourneyFromPrompt(prompt, nextSeed);
    setTitle(res.stage.title);
    setTravelerId(res.interpreted.travelerId);
    setDestinationId(res.interpreted.destinationId);
    setBiomeId(res.interpreted.biomeId);
    setZoneCount(res.interpreted.zoneCount);
    setGridSize(res.interpreted.gridSize);
    setIncludeBrook(res.interpreted.includeBrook);
    setWaypointCount(res.interpreted.waypointCount);
    setTransitionKind(res.interpreted.transitionKind);
    setJourneyAxis(res.interpreted.journeyAxis);
    setSeed(nextSeed);
    setDirectorNote(res.summary);
    setPublishState({ status: 'idle' });
  };

  const handlePlayLocal = () => {
    try {
      window.localStorage.setItem(CUSTOM_STORY_STORAGE_KEY, JSON.stringify(stage));
      window.open('/puzzles/critterlink?localStory=1', '_blank', 'noopener,noreferrer');
    } catch {
      setDirectorNote('Unable to save story to localStorage.');
    }
  };

  const handlePublish = async () => {
    setPublishState({ status: 'saving' });
    try {
      const apiBase = getApiBaseUrl();
      const res = await fetch(`${apiBase}/api/ugc/levels`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameId: 'critterlink',
          title: stage.title.slice(0, 40),
          payload: stage,
          isPublic: true,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        level?: { id: string };
      };
      if (!res.ok) {
        setPublishState({
          status: 'err',
          msg: data.message || data.error || 'Sign in with Google + Creator Pass to publish publicly.',
        });
        return;
      }
      const id = data.level?.id;
      setPublishState({
        status: 'ok',
        msg: 'Published & verified!',
        playUrl: id ? `/puzzles/critterlink?story=${encodeURIComponent(id)}` : '/puzzles/critterlink',
      });
    } catch {
      setPublishState({ status: 'err', msg: 'Network error while publishing story.' });
    }
  };

  const hero = CRITTERLINK_CRITTERS.find((c) => c.id === travelerId) ?? CRITTERLINK_CRITTERS[0]!;
  const dest = CRITTERLINK_CRITTERS.find((c) => c.id === destinationId) ?? CRITTERLINK_CRITTERS[1]!;

  return (
    <section className="rounded-2xl border border-emerald-400/25 bg-[#0D1629]/85 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-emerald-300">
            <Compass className="w-3.5 h-3.5" />
            AI / Game Director &bull; Journey Story Builder
          </div>
          <h3 className="font-display text-lg sm:text-xl font-extrabold text-white mt-0.5">
            Critterlink Multi-Zone Story Studio
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Describe a woodland journey or tune zones, brook bridges, waypoints, and river ferries — every story is deterministically verified before play.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
              verification.valid
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
            }`}
          >
            {verification.valid ? `Verified • Par ${verification.totalPar}` : 'Invalid Stage'}
          </span>
        </div>
      </div>

      {/* AI Director natural-language prompt bar */}
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe your story: e.g. Hazel the hen crossing a 2-zone river ferry to reach her baby chicks..."
          className="flex-1 px-3 py-2 rounded-xl bg-slate-950/70 border border-white/15 text-xs sm:text-sm text-white placeholder:text-slate-500 outline-none focus:border-emerald-400/60"
        />
        <button
          type="button"
          onClick={handleApplyPrompt}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Direct with AI
        </button>
      </div>
      {directorNote && (
        <div className="text-[11px] text-emerald-200/90 bg-emerald-500/10 border border-emerald-400/20 rounded-lg px-3 py-1.5">
          {directorNote}
        </div>
      )}

      {/* Structured controls */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 col-span-2 sm:col-span-2">
          Story Title
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-white/15 text-xs font-semibold text-white normal-case tracking-normal"
          />
        </label>
        <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Hero
          <select
            value={travelerId}
            onChange={(e) => setTravelerId(e.target.value)}
            className="px-2 py-1.5 rounded-lg bg-slate-950/70 border border-white/15 text-xs font-semibold text-white normal-case"
          >
            {CRITTERLINK_CRITTERS.filter((c) => c.id !== 'chicks-nest').map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.species})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Goal
          <select
            value={destinationId}
            onChange={(e) => setDestinationId(e.target.value)}
            className="px-2 py-1.5 rounded-lg bg-slate-950/70 border border-white/15 text-xs font-semibold text-white normal-case"
          >
            {CRITTERLINK_CRITTERS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.species})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Biome
          <select
            value={biomeId}
            onChange={(e) => setBiomeId(e.target.value)}
            className="px-2 py-1.5 rounded-lg bg-slate-950/70 border border-white/15 text-xs font-semibold text-white normal-case"
          >
            {CRITTERLINK_WORLDS.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Zones / Size
          <div className="flex gap-1">
            <select
              value={zoneCount}
              onChange={(e) => setZoneCount(Number(e.target.value))}
              className="flex-1 px-1.5 py-1.5 rounded-lg bg-slate-950/70 border border-white/15 text-xs font-semibold text-white"
            >
              {[1, 2, 3, 4, 6, 7, 9, 12].map((n) => (
                <option key={n} value={n}>{n}Z</option>
              ))}
            </select>
            <select
              value={gridSize}
              onChange={(e) => setGridSize(Number(e.target.value) as 3 | 4 | 5)}
              className="flex-1 px-1.5 py-1.5 rounded-lg bg-slate-950/70 border border-white/15 text-xs font-semibold text-white"
            >
              <option value={3}>3×3</option>
              <option value={4}>4×4</option>
              <option value={5}>5×5</option>
            </select>
          </div>
        </label>
        <label className="flex flex-col gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Crossing
          <select
            value={transitionKind}
            onChange={(e) => setTransitionKind(e.target.value as CritterlinkTransitionKind)}
            className="px-2 py-1.5 rounded-lg bg-slate-950/70 border border-white/15 text-xs font-semibold text-white normal-case"
          >
            <option value="ferry">River Ferry</option>
            <option value="bridge">Timber Bridge</option>
          </select>
        </label>
      </div>

      {/* Options row + Multi-Zone Schematic */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeBrook}
              onChange={(e) => setIncludeBrook(e.target.checked)}
              className="accent-emerald-400"
            />
            Brook Bridges
          </label>
          <label className="inline-flex items-center gap-1.5">
            Waypoints:
            <select
              value={waypointCount}
              onChange={(e) => setWaypointCount(Number(e.target.value))}
              className="px-2 py-1 rounded-md bg-slate-950/70 border border-white/15 text-xs text-white"
            >
              <option value={0}>0</option>
              <option value={1}>1</option>
              <option value={2}>2</option>
            </select>
          </label>
          <label className="inline-flex items-center gap-1.5">
            Flow:
            <select
              value={journeyAxis}
              onChange={(e) => setJourneyAxis(e.target.value as CritterlinkJourneyAxis)}
              className="px-2 py-1 rounded-md bg-slate-950/70 border border-white/15 text-xs text-white"
            >
              <option value="horizontal">Horizontal (Landscape)</option>
              <option value="vertical">Vertical (Portrait)</option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => setSeed(Math.floor(Math.random() * 900000) + 1000)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            Shuffle Seed
          </button>
        </div>

        {/* Schematic strip */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-slate-200">
          <span className="px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-200">
            {hero.name}
          </span>
          {stage.zones.length <= 4 ? (
            stage.zones.map((z, i) => (
              <span key={z.id} className="inline-flex items-center gap-1.5">
                <span className="px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-100">
                  {z.title} ({z.size}×{z.size} &bull; Par {z.par})
                </span>
                {i < stage.zones.length - 1 && (
                  <span className="text-cyan-300 font-extrabold">
                    {z.transitionToNext?.kind === 'ferry' ? '≈ Boat ≈>' : '═ Bridge ═>'}
                  </span>
                )}
              </span>
            ))
          ) : (
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-100">
              {stage.zones.length} Zones ({stage.zones[0]!.size}×{stage.zones[0]!.size}) &bull; Ferries &amp; Bridges &bull; Par {stage.totalPar}
            </span>
          )}
          <span className="px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-200">
            &rarr; {dest.name}
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
        <button
          type="button"
          onClick={handlePlayLocal}
          disabled={!verification.valid}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
        >
          <Play className="w-3.5 h-3.5" />
          Play Story Now
        </button>
        <button
          type="button"
          onClick={() => void handlePublish()}
          disabled={!verification.valid || publishState.status === 'saving'}
          className="px-4 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
        >
          <UploadCloud className="w-3.5 h-3.5 text-cyan-300" />
          {publishState.status === 'saving' ? 'Publishing...' : 'Publish Community Story'}
        </button>
        {publishState.status === 'ok' && (
          <a
            href={publishState.playUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-bold text-emerald-300 hover:underline"
          >
            {publishState.msg} Open &rarr;
          </a>
        )}
        {publishState.status === 'err' && (
          <span className="text-xs text-amber-300">{publishState.msg}</span>
        )}
      </div>
    </section>
  );
}
