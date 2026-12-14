/**
 * GAMEPAD Labs — Live Side-by-Side "Icon vs. Stage Audit" Visual Harness
 *
 * Compares every registered game's official 3D Studio SVG icon (`game-icons.ts`)
 * directly beside its live outline-free Luminous 3D gameplay primitives
 * (`luminous-primitives`) across Cosmic Dark and Daylight Paper Light themes.
 */

import { getGameIconSvg } from '../assets/game-icons';
import {
  drawLuminousBeam,
  drawLuminousBlock,
  drawLuminousOrb,
  drawLuminousRibbonSweep,
  drawLuminousStarFlare,
  drawLuminousViewportGrid,
  GAME_ART_CONTRACTS,
  LUMINOUS_FRAME_GRADIENTS,
  LUMINOUS_MATERIAL_PALETTES,
  renderLuminousRatingStars,
  renderLuminousTileMarkup,
  type FacetedEmblemShape,
  type GameArtDirectionContract,
} from '../ui/luminous-primitives';

export type IconAuditDomainFilter = 'all' | GameArtDirectionContract['domain'];
export type IconAuditTheme = 'dark' | 'light';

const DOMAIN_FILTERS: ReadonlyArray<{ id: IconAuditDomainFilter; label: string }> = [
  { id: 'all', label: 'All Contracts' },
  { id: 'Daily Puzzle', label: 'Daily Puzzles' },
  { id: 'Arcade Action', label: 'Arcade Action' },
  { id: 'Card Table', label: 'Card Table' },
  { id: 'Kids Zone', label: 'Kids Zone' },
];

const EMBLEM_BY_GAME: Record<string, FacetedEmblemShape> = {
  'daily-flip': 'diamond',
  gridlock: 'hex',
  'merge-rush': 'crown',
  'circuit-run': 'bolt',
  bhaabi: 'diamond',
  'kids-zone': 'orb',
};

function renderStatusLabel(status: GameArtDirectionContract['status']): string {
  if (status === 'reference') {
    return `<span class="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">Reference</span>`;
  }
  if (status === 'pilot') {
    return `<span class="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">Phase 2 Pilot</span>`;
  }
  return `<span class="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30">Contracted</span>`;
}

function renderStagePreview(contract: GameArtDirectionContract): string {
  if (contract.renderer === 'canvas-2d') {
    return `
      <div class="gp-luminous-board" data-luminous-stage="true" data-frame-archetype="${contract.frameArchetype}">
        <div class="gp-luminous-board-inner" data-luminous-stage="true">
          <canvas
            data-audit-canvas="${contract.id}"
            width="320"
            height="172"
            class="block w-full h-[172px]"
            aria-label="${contract.title} live Luminous Canvas 2D primitive preview"
          ></canvas>
        </div>
      </div>
    `;
  }

  const emblem = EMBLEM_BY_GAME[contract.id] ?? 'diamond';
  const { well, idle, active, locked } = contract.stateMaterials;

  const isGridLock = contract.id === 'gridlock';
  const isMerge = contract.id === 'merge-rush';
  const isCard = contract.id === 'bhaabi';

  const tilesHtml = [
    renderLuminousTileMarkup({
      role: well,
      label: isGridLock ? '' : isCard ? '♠' : '·',
      sublabel: 'Well',
    }),
    renderLuminousTileMarkup({
      role: idle,
      label: isMerge ? '4' : isCard ? 'A♥' : isGridLock ? '·' : undefined,
      emblem: isMerge || isCard || isGridLock ? undefined : emblem,
      sublabel: 'Idle',
    }),
    renderLuminousTileMarkup({
      role: active,
      label: isGridLock ? '7' : isMerge ? '16' : isCard ? 'K♦' : undefined,
      emblem: isGridLock || isMerge || isCard ? undefined : emblem,
      sublabel: 'Active',
      isCurrent: true,
    }),
    renderLuminousTileMarkup({
      role: locked,
      label: isGridLock ? '1' : isMerge ? '64' : isCard ? 'Q♠' : undefined,
      emblem: isGridLock || isMerge || isCard ? undefined : emblem,
      sublabel: 'Locked',
    }),
  ].join('');

  return `
    <div class="gp-luminous-board" data-luminous-stage="true" data-frame-archetype="${contract.frameArchetype}">
      <div class="gp-luminous-board-inner" data-luminous-stage="true">
        <div class="grid grid-cols-4 gap-2" data-audit-tiles="${contract.id}">
          ${tilesHtml}
        </div>
        <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono opacity-90">
          <span>${LUMINOUS_FRAME_GRADIENTS[contract.frameArchetype].label}</span>
          <div class="flex items-center gap-1.5">
            <button type="button" data-audit-cue="step" data-audit-target="${contract.id}" class="px-2 py-0.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-400/30 text-[10px] cursor-pointer whitespace-nowrap">Step</button>
            <button type="button" data-audit-cue="recoil" data-audit-target="${contract.id}" class="px-2 py-0.5 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-400/30 text-[10px] cursor-pointer whitespace-nowrap">Recoil</button>
            <button type="button" data-audit-cue="win" data-audit-target="${contract.id}" class="px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/30 text-[10px] cursor-pointer whitespace-nowrap">Win Wave</button>
          </div>
          ${renderLuminousRatingStars(3, 3, `audit-${contract.id}`)}
        </div>
      </div>
    </div>
  `;
}

function renderContractCard(contract: GameArtDirectionContract, theme: IconAuditTheme): string {
  const iconSvg = getGameIconSvg(contract.iconKey);
  const frameSpec = LUMINOUS_FRAME_GRADIENTS[contract.frameArchetype];
  const isLight = theme === 'light';

  const cardBg = isLight
    ? 'bg-[#FFFFFF] border-slate-200 text-slate-900 shadow-[0_12px_32px_rgba(15,23,42,0.08)]'
    : 'bg-[#0F1630]/95 border-white/10 text-slate-100 shadow-[0_16px_38px_rgba(2,6,23,0.45)]';
  const mutedText = isLight ? 'text-slate-600' : 'text-slate-400';
  const wellBg = isLight
    ? 'bg-[#F4F7FC] border-slate-200/90'
    : 'bg-[#080E22]/90 border-white/10';
  const linkClass = isLight
    ? 'text-sky-700 hover:text-sky-900 bg-sky-50 hover:bg-sky-100 border-sky-200'
    : 'text-cyan-300 hover:text-white bg-cyan-500/10 hover:bg-cyan-500/20 border-cyan-400/30';

  const swatchesHtml = contract.iconPalette
    .map(
      (hex) => `
      <span class="inline-flex items-center gap-1.5 font-mono text-[10px] ${mutedText}">
        <span class="w-3 h-3 rounded-sm inline-block shadow-sm" style="background:${hex}"></span>
        ${hex}
      </span>`,
    )
    .join('');

  const checksHtml = contract.parityChecks
    .map(
      (check) => `
      <li class="flex items-start gap-2 text-xs ${mutedText}">
        <span class="material-symbols-outlined text-[15px] text-emerald-400 shrink-0 mt-0.5">verified</span>
        <span>${check}</span>
      </li>`,
    )
    .join('');

  return `
    <article class="rounded-2xl border p-4 sm:p-5 transition-colors ${cardBg}" data-contract-id="${contract.id}">
      <!-- Card Header -->
      <div class="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b ${isLight ? 'border-slate-200' : 'border-white/10'}">
        <div class="flex items-center gap-2.5 min-w-0">
          <h3 class="text-base sm:text-lg font-extrabold tracking-tight m-0" style="font-family:'Bricolage Grotesque',sans-serif;">
            ${contract.title}
          </h3>
          ${renderStatusLabel(contract.status)}
          <span class="font-mono text-[10px] uppercase tracking-wider ${mutedText} hidden sm:inline">
            ${contract.domain} · ${frameSpec.label}
          </span>
        </div>
        <a
          href="${contract.route}"
          class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${linkClass}"
        >
          <span>Open Live Arena</span>
          <span class="material-symbols-outlined text-[14px]">open_in_new</span>
        </a>
      </div>

      <!-- Split Comparison: Icon Identity (Left) vs Luminous Stage (Right) -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <!-- Left: Official 3D Icon + Extracted Palette -->
        <div class="lg:col-span-5 rounded-xl border p-3.5 ${wellBg}">
          <div class="text-[10px] font-mono font-bold uppercase tracking-widest ${mutedText} mb-2.5">
            Layer 1 · Official 3D Studio Icon
          </div>
          <div class="flex items-center gap-3.5">
            <div class="w-20 h-20 shrink-0 rounded-2xl overflow-hidden shadow-lg" aria-label="${contract.title} official 3D icon">
              ${iconSvg}
            </div>
            <div class="min-w-0">
              <p class="text-xs leading-relaxed m-0 mb-2 ${isLight ? 'text-slate-700' : 'text-slate-300'}">
                ${contract.signatureMotif}
              </p>
              <div class="flex flex-wrap gap-x-2.5 gap-y-1">
                ${swatchesHtml}
              </div>
            </div>
          </div>
        </div>

        <!-- Right: Live Outline-Free Luminous Stage Preview -->
        <div class="lg:col-span-7">
          <div class="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-widest ${mutedText} mb-2">
            <span>Layer 3 &amp; 4 · Live Luminous Stage Primitives</span>
            <span>${contract.renderer === 'canvas-2d' ? 'Canvas 2D · 60fps' : 'DOM Glass · 4 States'}</span>
          </div>
          ${renderStagePreview(contract)}
        </div>
      </div>

      <!-- Choreography Contract -->
      <div class="mt-4 pt-3 border-t ${isLight ? 'border-slate-200' : 'border-white/10'} grid grid-cols-1 md:grid-cols-5 gap-2 text-[11px]">
        <div class="rounded-lg p-2 ${wellBg} border">
          <div class="font-mono text-[9px] font-bold uppercase tracking-wider text-cyan-400 mb-0.5">Move</div>
          <div class="${mutedText} leading-snug">${contract.choreography.onMove}</div>
        </div>
        <div class="rounded-lg p-2 ${wellBg} border">
          <div class="font-mono text-[9px] font-bold uppercase tracking-wider text-amber-400 mb-0.5">Checkpoint</div>
          <div class="${mutedText} leading-snug">${contract.choreography.onCheckpointOrMatch}</div>
        </div>
        <div class="rounded-lg p-2 ${wellBg} border">
          <div class="font-mono text-[9px] font-bold uppercase tracking-wider text-rose-400 mb-0.5">Invalid</div>
          <div class="${mutedText} leading-snug">${contract.choreography.onInvalid}</div>
        </div>
        <div class="rounded-lg p-2 ${wellBg} border">
          <div class="font-mono text-[9px] font-bold uppercase tracking-wider text-emerald-400 mb-0.5">Win</div>
          <div class="${mutedText} leading-snug">${contract.choreography.onWin}</div>
        </div>
        <div class="rounded-lg p-2 ${wellBg} border">
          <div class="font-mono text-[9px] font-bold uppercase tracking-wider text-violet-400 mb-0.5">Lose / Stall</div>
          <div class="${mutedText} leading-snug">${contract.choreography.onLose}</div>
        </div>
      </div>

      <!-- Parity Checklist -->
      <ul class="mt-3 pt-3 border-t ${isLight ? 'border-slate-200' : 'border-white/10'} grid grid-cols-1 md:grid-cols-3 gap-2 list-none p-0 m-0">
        ${checksHtml}
      </ul>
    </article>
  `;
}

/**
 * Renders the full Labs "Icon vs. Stage Audit" workbench view.
 */
export function renderIconStageAuditHtml(options: {
  filter: IconAuditDomainFilter;
  theme: IconAuditTheme;
}): string {
  const { filter, theme } = options;
  const visible =
    filter === 'all'
      ? GAME_ART_CONTRACTS
      : GAME_ART_CONTRACTS.filter((c) => c.domain === filter);

  const referenceCount = GAME_ART_CONTRACTS.filter((c) => c.status === 'reference').length;
  const pilotCount = GAME_ART_CONTRACTS.filter((c) => c.status === 'pilot').length;
  const isLight = theme === 'light';

  const filterButtons = DOMAIN_FILTERS.map((f) => {
    const active = f.id === filter;
    return `
      <button
        type="button"
        data-audit-filter="${f.id}"
        aria-pressed="${active}"
        class="px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
          active
            ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
            : isLight
              ? 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
        }"
      >${f.label}</button>`;
  }).join('');

  return `
    <section
      class="min-h-full p-4 sm:p-6 transition-colors ${isLight ? 'bg-[#F4F6FA] text-slate-900' : 'bg-[#070B1E] text-slate-100'}"
      data-luminous-theme="${theme}"
    >
      <div class="max-w-6xl mx-auto">
        <!-- Audit Workbench Header -->
        <div class="flex flex-wrap items-end justify-between gap-4 mb-5">
          <div>
            <p class="font-mono text-[11px] font-bold uppercase tracking-widest ${isLight ? 'text-sky-700' : 'text-cyan-400'} m-0 mb-1">
              Luminous Design System · Visual Verification
            </p>
            <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight m-0" style="font-family:'Bricolage Grotesque',sans-serif;">
              Icon vs. Stage Audit Harness
            </h2>
            <p class="text-xs sm:text-sm ${isLight ? 'text-slate-600' : 'text-slate-400'} mt-1 mb-0">
              Side-by-side verification of official 3D Studio SVG game icons against live outline-free Luminous stage primitives.
            </p>
          </div>

          <!-- Telemetry Summary (Zero-Pill Tabular Mono) -->
          <div class="font-mono text-xs tabular-nums flex items-center gap-3 ${isLight ? 'text-slate-700' : 'text-slate-300'}">
            <span><strong class="${isLight ? 'text-slate-900' : 'text-white'}">${GAME_ART_CONTRACTS.length}</strong> Contracts</span>
            <span class="opacity-35">·</span>
            <span><strong class="text-emerald-400">${referenceCount}</strong> Reference</span>
            <span class="opacity-35">·</span>
            <span><strong class="text-cyan-400">${pilotCount}</strong> Pilot</span>
          </div>
        </div>

        <!-- Filters & Theme Switcher -->
        <div class="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b ${isLight ? 'border-slate-200' : 'border-white/10'}">
          <div class="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Filter contracts by domain">
            ${filterButtons}
          </div>

          <div class="inline-flex items-center rounded-lg p-0.5 border ${isLight ? 'bg-slate-200/70 border-slate-300' : 'bg-white/5 border-white/10'}" role="group" aria-label="Preview Surface Theme">
            <button
              type="button"
              data-audit-theme="dark"
              aria-pressed="${!isLight}"
              class="px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-all ${!isLight ? 'bg-[#121C3F] text-cyan-300 shadow-sm' : 'text-slate-600 hover:text-slate-900'}"
            >Cosmic Dark</button>
            <button
              type="button"
              data-audit-theme="light"
              aria-pressed="${isLight}"
              class="px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-all ${isLight ? 'bg-white text-sky-700 shadow-sm' : 'text-slate-400 hover:text-white'}"
            >Daylight Paper</button>
          </div>
        </div>

        <!-- Contract Cards -->
        <div class="space-y-4">
          ${visible.map((c) => renderContractCard(c, theme)).join('')}
        </div>
      </div>
    </section>
  `;
}

/**
 * Hydrates all live HTML5 Canvas 2D arcade previews inside the Icon vs. Stage Audit harness
 * using the exact shared `drawLuminous*` primitives from `luminous-primitives/canvas.ts`.
 */
export function hydrateIconStageAuditCanvases(mount: HTMLElement): void {
  const canvases = mount.querySelectorAll<HTMLCanvasElement>('canvas[data-audit-canvas]');
  canvases.forEach((canvas) => {
    const id = canvas.dataset.auditCanvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle cosmic viewport grid
    drawLuminousViewportGrid(ctx, w, h, 32, 'rgba(56, 189, 248, 0.075)');

    if (id === 'brickit') {
      const palettes: ReadonlyArray<readonly [string, string, string]> = [
        LUMINOUS_MATERIAL_PALETTES.cyan.darkStops,
        LUMINOUS_MATERIAL_PALETTES.amethyst.darkStops,
        LUMINOUS_MATERIAL_PALETTES.ruby.darkStops,
        LUMINOUS_MATERIAL_PALETTES.gold.darkStops,
      ];
      const cols = 6;
      const rows = 4;
      const padX = 16;
      const gap = 6;
      const bw = (w - padX * 2 - gap * (cols - 1)) / cols;
      const bh = 16;

      for (let r = 0; r < rows; r += 1) {
        const stops = palettes[r % palettes.length]!;
        for (let c = 0; c < cols; c += 1) {
          if (r === 2 && c === 3) continue; // Shattered gap
          drawLuminousBlock(ctx, {
            x: padX + c * (bw + gap),
            y: 14 + r * (bh + gap),
            width: bw,
            height: bh,
            radius: 5,
            stops,
            damageRatio: r === 3 && c === 2 ? 0.5 : 0,
          });
        }
      }

      // Luminous cyan paddle beam
      drawLuminousBeam(ctx, {
        x: w * 0.5 - 46,
        y: h - 22,
        width: 92,
        height: 11,
      });

      // Plasma orb + subtle comet trail
      for (let t = 1; t <= 4; t += 1) {
        ctx.beginPath();
        ctx.arc(w * 0.54 - t * 8, h - 52 + t * 6, 4.5 - t * 0.6, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(56, 242, 255, ${(0.35 - t * 0.06).toFixed(2)})`;
        ctx.fill();
      }
      drawLuminousOrb(ctx, {
        x: w * 0.54,
        y: h - 52,
        radius: 7,
      });
    } else if (id === 'cosmic-dash') {
      // Starfield streaks
      ctx.fillStyle = 'rgba(248, 250, 255, 0.55)';
      const stars = [
        [24, 28, 1.5], [76, 18, 1.2], [142, 42, 1.8], [218, 24, 1.4],
        [284, 52, 1.6], [48, 118, 1.2], [186, 128, 1.5], [272, 112, 1.3],
      ];
      for (const [sx, sy, sr] of stars) {
        ctx.beginPath();
        ctx.arc(sx!, sy!, sr!, 0, Math.PI * 2);
        ctx.fill();
      }

      // Amethyst laser gates
      drawLuminousBlock(ctx, {
        x: 178,
        y: 16,
        width: 18,
        height: 54,
        radius: 6,
        stops: LUMINOUS_MATERIAL_PALETTES.amethyst.darkStops,
        glowColor: 'rgba(168, 85, 247, 0.55)',
        glowBlur: 10,
      });
      drawLuminousBlock(ctx, {
        x: 242,
        y: 102,
        width: 18,
        height: 54,
        radius: 6,
        stops: LUMINOUS_MATERIAL_PALETTES.ruby.darkStops,
        glowColor: 'rgba(244, 63, 94, 0.55)',
        glowBlur: 10,
      });

      // Cyan thruster beam + craft
      drawLuminousBeam(ctx, {
        x: 24,
        y: 80,
        width: 48,
        height: 8,
        stops: ['#E0F7FF', '#08BCEB', '#1769F5'],
        glowBlur: 10,
      });
      drawLuminousOrb(ctx, {
        x: 84,
        y: 84,
        radius: 11,
        stops: ['#FFFFFF', '#38F2FF', '#1769F5'],
        glowColor: 'rgba(8, 188, 235, 0.65)',
        glowBlur: 12,
      });

      // Gold pickup orb + studio star flare & kinetic ribbon
      drawLuminousRibbonSweep(ctx, {
        width: w,
        height: h,
        progress: 0.42,
      });
      drawLuminousOrb(ctx, {
        x: 214,
        y: 84,
        radius: 8,
      });
      drawLuminousStarFlare(ctx, {
        x: 214,
        y: 84,
        radius: 14,
        color: '#FFF6CC',
        alpha: 0.9,
      });
    }
  });

  // Bind interactive choreography preview cue buttons
  mount.querySelectorAll<HTMLButtonElement>('button[data-audit-cue]').forEach((btn) => {
    btn.onclick = () => {
      const targetId = btn.dataset.auditTarget;
      const cue = btn.dataset.auditCue;
      if (!targetId || !cue) return;
      const grid = mount.querySelector<HTMLElement>(`[data-audit-tiles="${targetId}"]`);
      if (!grid) return;
      const tiles = Array.from(grid.querySelectorAll<HTMLElement>('.gp-luminous-tile'));
      tiles.forEach((tile, idx) => {
        tile.classList.remove('gp-anim-step', 'gp-anim-recoil', 'gp-anim-win');
        void tile.offsetWidth;
        if (cue === 'step' && idx === 2) {
          tile.classList.add('gp-anim-step');
        } else if (cue === 'recoil' && idx === 2) {
          tile.classList.add('gp-anim-recoil');
        } else if (cue === 'win') {
          tile.style.setProperty('--gp-wave-delay', `${idx * 65}ms`);
          tile.classList.add('gp-anim-win');
        }
      });
    };
  });
}
