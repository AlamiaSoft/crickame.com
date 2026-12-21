import type { StudioWorldSpec } from '../studio-factory/types';

function slugifyId(input: string, fallback: string): string {
  const s = (input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || fallback;
}
import { applyDeterministicWorldDirector } from '../studio-factory/world-spec';
import { STUDIO_ENTITY_REGISTRY } from './entity-registry';
import { STUDIO_FX_REGISTRY } from './fx-registry';
import { patchProjectSlot } from './project-registry';
import type {
  StudioFxPreset,
  StudioProjectManifest,
  StudioUiThemeSpec,
} from './types';
import { STUDIO_UI_REGISTRY } from './ui-registry';
import { STUDIO_WORLD_REGISTRY } from './world-registry';
import {
  generateVerifiedCritterlinkStage,
  type CritterlinkJourneyAxis,
  type CritterlinkStageSpec,
  type CritterlinkTransitionKind,
} from '../games/critterlink';

const COLOR_MOODS: Array<{
  keywords: readonly string[];
  primary: string;
  secondary: string;
  label: string;
}> = [
  {
    keywords: ['emerald', 'jade', 'forest', 'toxic', 'mint', 'green'],
    primary: '#34D399',
    secondary: '#A7F3D0',
    label: 'Emerald',
  },
  {
    keywords: ['fire', 'flame', 'crimson', 'ember', 'lava', 'volcan', 'inferno', 'hell', 'red'],
    primary: '#FB7185',
    secondary: '#FDE047',
    label: 'Inferno',
  },
  {
    keywords: ['gold', 'amber', 'solar', 'sun', 'honey', 'warm', 'sunset'],
    primary: '#F59E0B',
    secondary: '#FEF08A',
    label: 'Solar Gold',
  },
  {
    keywords: ['ice', 'frost', 'cyan', 'arctic', 'glacier', 'ocean', 'aqua', 'blue'],
    primary: '#2BE4FF',
    secondary: '#BAE6FD',
    label: 'Glacier Cyan',
  },
  {
    keywords: ['violet', 'amethyst', 'purple', 'nebula', 'cosmic', 'galaxy', 'cyber'],
    primary: '#A78BFA',
    secondary: '#F472B6',
    label: 'Cosmic Violet',
  },
  {
    keywords: ['sakura', 'rose', 'pink', 'blossom', 'magenta'],
    primary: '#F472B6',
    secondary: '#FBCFE8',
    label: 'Sakura Rose',
  },
];

function detectColorMood(prompt: string) {
  const lower = prompt.toLowerCase();
  for (const mood of COLOR_MOODS) {
    if (mood.keywords.some((kw) => lower.includes(kw))) {
      return mood;
    }
  }
  return COLOR_MOODS[3]!;
}

export function designDeterministicFxFromPrompt(
  prompt: string,
  baseFx?: StudioFxPreset
): {
  fx: StudioFxPreset;
  summary: string;
  changes: string[];
} {
  const clean = (prompt || '').trim() || 'Cosmic Neon Sparks';
  const lower = clean.toLowerCase();
  const mood = detectColorMood(clean);

  const isAmbient =
    lower.includes('rain') ||
    lower.includes('snow') ||
    lower.includes('bubble') ||
    lower.includes('ambient') ||
    lower.includes('starfield');
  const fxSystem: StudioFxPreset['fxSystem'] = isAmbient
    ? 'ambient'
    : (baseFx?.fxSystem ?? 'gameplay');

  let category: StudioFxPreset['category'] = baseFx?.category ?? 'trail';
  if (lower.includes('rain') || lower.includes('snow') || lower.includes('ember')) {
    category = 'weather';
  } else if (lower.includes('star') || lower.includes('ambient') || lower.includes('fog')) {
    category = 'ambience';
  } else if (lower.includes('burst') || lower.includes('shatter') || lower.includes('break')) {
    category = 'destruction';
  } else if (lower.includes('impact') || lower.includes('shock') || lower.includes('ripple')) {
    category = 'impact';
  } else if (lower.includes('trail') || lower.includes('comet') || lower.includes('spark')) {
    category = 'trail';
  }

  const baseId = baseFx?.id ?? 'fx-ai-custom';
  const shortSlug = slugifyId(`${mood.label}-${category}`, 'ai-fx').slice(0, 28);
  const nextVersion = (baseFx?.version ?? 1) + 1;
  const fxId = baseFx ? `${baseId.replace(/-ai-[a-z0-9-]+$/, '')}-ai-${shortSlug}` : `fx-${shortSlug}`;
  const name = `${mood.label} ${category === 'destruction' ? 'Shatter' : category === 'impact' ? 'Pulse' : category === 'weather' ? 'Weather' : 'Sparks'}`;

  const fx: StudioFxPreset = {
    id: fxId,
    slug: fxId,
    version: nextVersion,
    registry: 'fx',
    fxSystem,
    category,
    name,
    description: `AI-tuned ${fxSystem} ${category} preset: ${clean.slice(0, 120)}`,
    sourceGameId: baseFx?.sourceGameId ?? 'gamepad-studio',
    sourceGameName: 'AI Director Studio',
    editability: 'native_editable',
    renderTargets: baseFx?.renderTargets ?? ['canvas2d', 'three3d'],
    tags: [mood.label.toLowerCase(), category, fxSystem, 'ai-director'],
    primaryColor: mood.primary,
    secondaryColor: mood.secondary,
    triggerHint: `Tuned ${fxSystem} ${category} (${mood.primary} -> ${mood.secondary})`,
  };

  return {
    fx,
    summary: `Synthesized ${fx.name} (${fx.primaryColor} / ${fx.secondaryColor})`,
    changes: [
      `Set primary FX hue to ${fx.primaryColor} (${mood.label})`,
      `Paired secondary core highlight ${fx.secondaryColor}`,
      `Configured ${fxSystem} ${category} emission profile (v${nextVersion})`,
    ],
  };
}

export function designDeterministicUiThemeFromPrompt(
  prompt: string,
  baseUi?: StudioUiThemeSpec
): {
  uiTheme: StudioUiThemeSpec;
  summary: string;
  changes: string[];
} {
  const clean = (prompt || '').trim() || 'Cosmic Luminous HUD';
  const lower = clean.toLowerCase();
  const mood = detectColorMood(clean);

  const isLight =
    lower.includes('daylight') ||
    lower.includes('paper') ||
    lower.includes('light mode') ||
    lower.includes('clean white');
  const isCalm =
    lower.includes('subtle') ||
    lower.includes('calm') ||
    lower.includes('classic') ||
    lower.includes('club') ||
    lower.includes('minimal');

  const bgVoid = isLight ? '#F6F8FC' : '#07090F';
  const surface = isLight ? '#FFFFFF' : '#101728';
  const neonGlow = isCalm ? 0.16 : 0.42;
  const glowBlur = isCalm ? 0.24 : 0.48;
  const lighting = isLight ? 1.05 : isCalm ? 0.92 : 0.98;
  const visualStyle = isCalm && !isLight ? 'classic_club' : 'gamepad_neon';

  const shortSlug = slugifyId(`${mood.label}-${isLight ? 'paper' : 'studio'}`, 'ai-ui').slice(0, 28);
  const nextVersion = (baseUi?.version ?? 1) + 1;
  const themeId = `ui-${shortSlug}`;

  const uiTheme: StudioUiThemeSpec = {
    id: themeId,
    slug: themeId,
    version: nextVersion,
    registry: 'ui_theme',
    category: 'theme',
    name: `${mood.label} ${isLight ? 'Paper Light' : isCalm ? 'Club Glass' : 'Luminous Neon'}`,
    description: `AI-designed HUD & platform tokens: ${clean.slice(0, 120)}`,
    sourceGameId: baseUi?.sourceGameId ?? 'gamepad-platform',
    sourceGameName: 'AI Director Studio',
    editability: 'native_editable',
    renderTargets: ['dom', 'canvas2d', 'three3d'],
    tags: [mood.label.toLowerCase(), isLight ? 'light' : 'dark', 'ai-director'],
    swatches: [bgVoid, surface, mood.primary, mood.secondary, '#FFC96B'],
    tokens: {
      bgVoid,
      surface,
      primary: mood.primary,
      secondary: mood.secondary,
      accentHex: mood.secondary,
      visualStyle,
      neonGlow,
      glowBlur,
      lighting,
      surfaceOpacity: isLight ? 0.96 : 0.84,
      backdropBlur: isCalm ? 10 : 18,
    },
  };

  return {
    uiTheme,
    summary: `Synthesized UI theme "${uiTheme.name}" (${mood.primary} accent)`,
    changes: [
      `Set HUD surface mode to ${isLight ? 'Daylight Paper' : 'Cosmic Dark'} (${bgVoid})`,
      `Applied ${mood.label} accents (${mood.primary} / ${mood.secondary})`,
      `Tuned Arcade Glow lighting: ${Math.round(neonGlow * 100)}% glow · ${Math.round(glowBlur * 100)}% blur`,
    ],
  };
}

function matchBestWorldFromPrompt(
  prompt: string,
  currentWorld: StudioWorldSpec
): { worldId: string; version: number; worldSpec: StudioWorldSpec; matchedExisting: boolean } {
  const lower = prompt.toLowerCase();
  const directMatches: Array<{ keywords: readonly string[]; worldId: string }> = [
    { keywords: ['hellfire', 'highway', 'midnight'], worldId: 'hellfire-highway' },
    { keywords: ['skyscraper', 'cyber', 'rooftop', 'city'], worldId: 'hellfire-skyscraper' },
    { keywords: ['brimstone', 'volcan', 'lava', 'inferno', 'fiery', 'magma'], worldId: 'hellfire-bridge' },
    { keywords: ['catacomb', 'dungeon', 'cursed', 'cemetery'], worldId: 'hellfire-cemetery' },
    { keywords: ['citadel', 'throne'], worldId: 'hellfire-citadel' },
    { keywords: ['warm music', 'lounge', 'studio'], worldId: 'arcade3d-warm-music-studio' },
    { keywords: ['obsidian chamber', 'vault'], worldId: 'arcade3d-obsidian-chamber' },
    { keywords: ['ocean', 'underwater', 'reef', 'aqua'], worldId: 'ocean' },
    { keywords: ['desert', 'canyon', 'dune'], worldId: 'desert' },
    { keywords: ['jungle', 'tropical', 'rainforest'], worldId: 'jungle' },
    { keywords: ['meadow', 'pond', 'garden'], worldId: 'meadow' },
    { keywords: ['floating', 'island', 'sky'], worldId: 'floating-islands' },
    { keywords: ['aurora', 'arctic', 'snow'], worldId: 'aurora-starlight' },
    { keywords: ['classic cosmos', 'original cosmos'], worldId: 'orbit-classic-cosmos' },
  ];

  for (const candidate of directMatches) {
    if (candidate.keywords.some((kw) => lower.includes(kw))) {
      const entry = STUDIO_WORLD_REGISTRY.find((w) => w.id === candidate.worldId);
      if (entry) {
        const refined = applyDeterministicWorldDirector({
          mode: 'modify',
          prompt,
          currentWorld: entry.worldSpec,
        });
        return {
          worldId: entry.id,
          version: entry.version,
          worldSpec: refined.worldSpec,
          matchedExisting: true,
        };
      }
    }
  }

  const directed = applyDeterministicWorldDirector({
    mode: 'modify',
    prompt,
    currentWorld,
  });
  return {
    worldId: directed.worldSpec.id,
    version: 2,
    worldSpec: directed.worldSpec,
    matchedExisting: false,
  };
}

export function proposeProjectSlotEditFromPrompt(
  manifest: StudioProjectManifest,
  prompt: string,
  author = 'AI Director'
): {
  manifest: StudioProjectManifest;
  summary: string;
  willChange: string[];
  willPreserve: string[];
  appliedSlots: string[];
  rejectedNotes: string[];
  worldSpec?: StudioWorldSpec;
  fxPreset?: StudioFxPreset;
  uiTheme?: StudioUiThemeSpec;
} {
  const clean = (prompt || '').trim();
  const lower = clean.toLowerCase();

  let working = manifest;
  const willChange: string[] = [];
  const appliedSlots: string[] = [];
  const rejectedNotes: string[] = [];
  let proposedWorld: StudioWorldSpec | undefined;
  let proposedFx: StudioFxPreset | undefined;
  let proposedUi: StudioUiThemeSpec | undefined;

  const worldSlot = working.slots.find((s) => s.slotId === 'world.backdrop');
  const entitySlot = working.slots.find((s) => s.slotId === 'entity.primary');
  const fxSlot = working.slots.find((s) => s.slotId === 'fx.gameplay');
  const uiSlot = working.slots.find((s) => s.slotId === 'ui.theme');

  const mentionsWorld =
    /world|sky|cosmos|nebula|biome|horizon|star|volcan|fire|fiery|lava|ocean|desert|jungle|highway|hellfire|studio|obsidian|sunset|backdrop|stage/.test(
      lower
    );
  const mentionsEntity =
    /material|domino|ice|frost|walnut|wood|sakura|rose|candy|neon|sprite|cat|fox|marble|tile|cube|ship/.test(
      lower
    );
  const mentionsFx =
    /fx|trail|spark|flame|comet|ember|burst|shatter|impact|ripple|particle|glow|emerald|gold|amber|crimson|violet|cyan/.test(
      lower
    );
  const mentionsUi =
    /ui|hud|theme|daylight|paper|light|dark|glass|club|preset|font|interface|menu/.test(lower);

  const anyExplicit = mentionsWorld || mentionsEntity || mentionsFx || mentionsUi;

  if (/physics|gravity|hitbox|score|scoring|speed|collision|rules|anti-?cheat/.test(lower)) {
    rejectedNotes.push(
      'Core gameplay physics, collision tolerances & scoring rules stay preserved outside visual slots.'
    );
  }

  // 1. World slot
  if (worldSlot && (mentionsWorld || !anyExplicit)) {
    if (worldSlot.editability === 'reference_only') {
      if (mentionsWorld) {
        rejectedNotes.push(
          `Slot "${worldSlot.label}" is currently reference_only on ${manifest.title}; World swap requires Wave A/B/C adapter.`
        );
      }
    } else {
      const currentRef = worldSlot.activeRef ?? worldSlot.defaultRef;
      const baseWorld =
        (working.pinnedSnapshots[`world:${currentRef.assetId}@${currentRef.version}`] as
          | StudioWorldSpec
          | undefined) ??
        STUDIO_WORLD_REGISTRY.find((w) => w.id === currentRef.assetId)?.worldSpec ??
        STUDIO_WORLD_REGISTRY[0]!.worldSpec;

      const worldPlan = matchBestWorldFromPrompt(clean, baseWorld);
      const res = patchProjectSlot(
        working,
        'world.backdrop',
        { registry: 'world', assetId: worldPlan.worldId, version: worldPlan.version },
        worldPlan.worldSpec,
        author
      );
      if (res.ok) {
        working = res.manifest;
        proposedWorld = worldPlan.worldSpec;
        appliedSlots.push('world.backdrop');
        willChange.push(`World -> ${worldPlan.worldSpec.name} (${worldPlan.worldSpec.environment.biomeId})`);
      }
    }
  }

  // 2. Entity / Material slot
  if (entitySlot && mentionsEntity) {
    if (entitySlot.editability === 'reference_only') {
      rejectedNotes.push(
        `Slot "${entitySlot.label}" is preserved as reference_only on ${manifest.title}.`
      );
    } else {
      const candidates = STUDIO_ENTITY_REGISTRY.filter((e) =>
        entitySlot.acceptedRegistries.includes(e.registry)
      );
      const matched =
        candidates.find((e) =>
          e.tags.some((t) => lower.includes(t.toLowerCase())) ||
          lower.includes(e.name.toLowerCase().split(' ')[0]!)
        ) ??
        (lower.includes('ice') || lower.includes('frost')
          ? candidates.find((c) => c.id.includes('ice'))
          : lower.includes('walnut') || lower.includes('wood')
            ? candidates.find((c) => c.id.includes('walnut'))
            : lower.includes('sakura') || lower.includes('rose')
              ? candidates.find((c) => c.id.includes('sakura'))
              : candidates[0]);

      if (matched) {
        const res = patchProjectSlot(
          working,
          'entity.primary',
          { registry: matched.registry, assetId: matched.id, version: matched.version },
          matched,
          author
        );
        if (res.ok) {
          working = res.manifest;
          appliedSlots.push('entity.primary');
          willChange.push(`${entitySlot.label} -> ${matched.name}`);
        }
      }
    }
  }

  // 3. FX slot
  if (fxSlot && (mentionsFx || (!anyExplicit && appliedSlots.length === 0) || (mentionsWorld && fxSlot.editability !== 'reference_only'))) {
    if (fxSlot.editability === 'reference_only') {
      if (mentionsFx) {
        rejectedNotes.push(
          `Slot "${fxSlot.label}" is currently reference_only on ${manifest.title}.`
        );
      }
    } else {
      const currentRef = fxSlot.activeRef ?? fxSlot.defaultRef;
      const baseFx = STUDIO_FX_REGISTRY.find((f) => f.id === currentRef.assetId);
      const fxPlan = designDeterministicFxFromPrompt(clean, baseFx);
      const res = patchProjectSlot(
        working,
        'fx.gameplay',
        { registry: 'fx', assetId: fxPlan.fx.id, version: fxPlan.fx.version },
        fxPlan.fx,
        author
      );
      if (res.ok) {
        working = res.manifest;
        proposedFx = fxPlan.fx;
        appliedSlots.push('fx.gameplay');
        willChange.push(`Gameplay FX -> ${fxPlan.fx.name} (${fxPlan.fx.primaryColor})`);
      }
    }
  }

  // 4. UI slot
  if (uiSlot && (mentionsUi || appliedSlots.length === 0)) {
    if (uiSlot.editability === 'reference_only') {
      if (mentionsUi) {
        rejectedNotes.push(
          `Slot "${uiSlot.label}" is currently reference_only on ${manifest.title}.`
        );
      }
    } else {
      const currentRef = uiSlot.activeRef ?? uiSlot.defaultRef;
      const baseUi = STUDIO_UI_REGISTRY.find((u) => u.id === currentRef.assetId);
      const uiPlan = designDeterministicUiThemeFromPrompt(clean, baseUi);
      const res = patchProjectSlot(
        working,
        'ui.theme',
        { registry: 'ui_theme', assetId: uiPlan.uiTheme.id, version: uiPlan.uiTheme.version },
        uiPlan.uiTheme,
        author
      );
      if (res.ok) {
        working = res.manifest;
        proposedUi = uiPlan.uiTheme;
        appliedSlots.push('ui.theme');
        willChange.push(`Game UI -> ${uiPlan.uiTheme.name}`);
      }
    }
  }

  const willPreserve = [
    `Official baseline (${manifest.projectId})`,
    'Core gameplay physics & scoring integrity',
    ...working.slots
      .filter((s) => !appliedSlots.includes(s.slotId))
      .map((s) => `${s.label} (${(s.activeRef ?? s.defaultRef).assetId})`),
  ];

  const summary =
    appliedSlots.length > 0
      ? `Prepared ${appliedSlots.length} slot update${appliedSlots.length > 1 ? 's' : ''} for ${manifest.title}`
      : `No editable slots changed on ${manifest.title} — see preservation notes`;

  return {
    manifest: working,
    summary,
    willChange: willChange.length > 0 ? willChange : ['No editable slots matched instruction'],
    willPreserve,
    appliedSlots,
    rejectedNotes,
    worldSpec: proposedWorld,
    fxPreset: proposedFx,
    uiTheme: proposedUi,
  };
}

/**
 * AI / Game Director deterministic story-to-journey compiler.
 * Turns natural-language prompts (e.g. "Hazel the mother hen crossing a 2-zone
 * river ferry and wooden bridges to reach her baby chicks") into a verified,
 * multi-zone `CritterlinkStageSpec` with zero runtime solvers.
 */
export function designDeterministicJourneyFromPrompt(
  prompt: string,
  seed = 20261219,
): {
  stage: CritterlinkStageSpec;
  summary: string;
  interpreted: {
    travelerId: string;
    destinationId: string;
    biomeId: string;
    zoneCount: number;
    gridSize: 3 | 4 | 5;
    includeBrook: boolean;
    transitionKind: CritterlinkTransitionKind;
    journeyAxis: CritterlinkJourneyAxis;
    waypointCount: number;
  };
} {
  const clean = (prompt || '').trim() || 'Hazel the mother hen crossing a river ferry to reach her baby chicks';
  const lower = clean.toLowerCase();

  let travelerId = 'hazel-hen';
  if (lower.includes('fox') || lower.includes('pip')) travelerId = 'pip-fox';
  else if (lower.includes('owl') || lower.includes('bramble')) travelerId = 'bramble-owl';
  else if (lower.includes('bunny') || lower.includes('rabbit') || lower.includes('clover')) travelerId = 'clover-bunny';
  else if (lower.includes('hedgehog') || lower.includes('barnaby')) travelerId = 'barnaby-hedgehog';
  else if (lower.includes('hen') || lower.includes('chicken') || lower.includes('hazel')) travelerId = 'hazel-hen';

  let destinationId = travelerId === 'hazel-hen' ? 'chicks-nest' : 'bramble-owl';
  if (lower.includes('chick') || lower.includes('nest')) destinationId = 'chicks-nest';
  else if (lower.includes('owl') && travelerId !== 'bramble-owl') destinationId = 'bramble-owl';
  else if (lower.includes('fox') && travelerId !== 'pip-fox') destinationId = 'pip-fox';
  else if ((lower.includes('bunny') || lower.includes('rabbit')) && travelerId !== 'clover-bunny') destinationId = 'clover-bunny';
  else if (lower.includes('hedgehog') && travelerId !== 'barnaby-hedgehog') destinationId = 'barnaby-hedgehog';

  let biomeId = 'sunlit-meadow';
  if (lower.includes('lantern') || lower.includes('golden') || lower.includes('autumn') || lower.includes('night')) {
    biomeId = 'golden-lantern-grove';
  } else if (lower.includes('blossom') || lower.includes('sakura') || lower.includes('petal') || lower.includes('river')) {
    biomeId = 'blossom-canopy';
  } else if (lower.includes('mushroom') || lower.includes('hollow') || lower.includes('brook') || lower.includes('stream')) {
    biomeId = 'mushroom-hollow';
  }

  let zoneCount = 1;
  const zoneNumMatch = lower.match(/\b(\d{1,2})\s*-?\s*zones?\b/);
  if (zoneNumMatch) {
    zoneCount = Math.max(1, Math.min(12, Number(zoneNumMatch[1]) || 1));
  } else if (lower.includes('twelve') || lower.includes('epic') || lower.includes('grand')) {
    zoneCount = 12;
  } else if (lower.includes('six')) {
    zoneCount = 6;
  } else if (lower.includes('three') || lower.includes('3-zone')) {
    zoneCount = 3;
  } else if (
    lower.includes('two') ||
    lower.includes('multi') ||
    lower.includes('ferry') ||
    lower.includes('boat') ||
    lower.includes('river')
  ) {
    zoneCount = 2;
  }

  const gridSize: 3 | 4 | 5 =
    lower.includes('5x5') || lower.includes('5×5') || lower.includes('hard') || lower.includes('large')
      ? 5
      : lower.includes('3x3') || lower.includes('3×3') || lower.includes('easy') || lower.includes('simple')
        ? 3
        : 4;

  const includeBrook =
    lower.includes('brook') ||
    lower.includes('bridge') ||
    lower.includes('water') ||
    lower.includes('stream') ||
    lower.includes('river') ||
    zoneCount >= 2;

  const transitionKind: CritterlinkTransitionKind =
    lower.includes('boat') || lower.includes('ferry') || lower.includes('river') ? 'ferry' : 'bridge';

  const journeyAxis: CritterlinkJourneyAxis =
    lower.includes('vertical') ||
    lower.includes('climb') ||
    lower.includes('upward') ||
    lower.includes('mountain') ||
    lower.includes('cliff') ||
    lower.includes('tower') ||
    lower.includes('portrait') ||
    lower.includes('ascend') ||
    lower.includes('waterfall')
      ? 'vertical'
      : 'horizontal';

  const waypointCount =
    lower.includes('no waypoint')
      ? 0
      : lower.includes('2 waypoint') || lower.includes('two chick') || lower.includes('two lantern')
        ? 2
        : lower.includes('chick') || lower.includes('lantern') || lower.includes('berry') || lower.includes('waypoint')
          ? 1
          : 0;

  const title = clean
    .replace(/[.!?]+$/, '')
    .split(/\s+/)
    .slice(0, 5)
    .join(' ')
    .replace(/^[a-z]/, (ch) => ch.toUpperCase());

  const act: 1 | 2 | 3 | 4 = zoneCount >= 6 ? 4 : zoneCount >= 2 ? 3 : includeBrook || waypointCount > 0 ? 2 : 1;

  const stage = generateVerifiedCritterlinkStage({
    id: Math.abs(seed % 9000) + 100,
    slug: slugifyId(title, 'custom-story').slice(0, 32),
    title,
    storyIntro: clean.length > 120 ? `${clean.slice(0, 117)}...` : clean,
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

  return {
    stage,
    summary: `Designed "${stage.title}" (${stage.zones.length} zone${stage.zones.length > 1 ? 's' : ''}, ${journeyAxis}, ${gridSize}×${gridSize}, Par ${stage.totalPar}, ${transitionKind} transition).`,
    interpreted: {
      travelerId,
      destinationId,
      biomeId,
      zoneCount,
      gridSize,
      includeBrook,
      transitionKind,
      journeyAxis,
      waypointCount,
    },
  };
}
