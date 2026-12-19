/**
 * BrickIt — 60 FPS Responsive Canvas Arcade Client
 * Dynamically fills available horizontal & vertical stage space at native DPR
 * with zero black-bar cramping or paddle clipping across desktop, mobile landscape, and portrait.
 */

import {
  AUDIO_SETTINGS_EVENT,
  adultSound,
  applyBrickItCommand,
  BRICKIT_TOTAL_LEVELS,
  createInitialBrickItState,
  DEFAULT_BRICKIT_CONFIG,
  getBrickItStageMeta,
  getWingPadCenters,
  haptics,
  juice,
  type BrickItBall,
  type BrickItBeamFlash,
  type BrickItState,
} from '@crickiq/game-engine';
import { bindFullscreenButton } from '../services/fullscreen';
import { mountDomStandardHud } from '../components/hud/dom-standard-hud';
import {
  clientToLogicalPoint,
  computeSafeStageViewport,
  getHudSafeInsets,
  type SafeStageViewport,
} from '../components/hud/responsive-stage';
import { reportGameScore } from '../services/score-reporter';

if (typeof window !== 'undefined') {
  const mountHud = () =>
    mountDomStandardHud({
      gameId: 'brickit',
      backHref: '/arcade',
      primaryMetric: { label: 'Score', selector: '#hud-score' },
      secondaryMetric: { label: 'Lives', selector: '#hud-lives' },
      menuSelectors: ['#brickit-stage-select', '#btn-pause', '#btn-restart', '#btn-fullscreen'],
      settingsSelectors: ['#btn-sound'],
      statusSelector: '#hud-level',
      stageSelector: '#stage-wrap',
    });
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => setTimeout(mountHud, 0));
  } else {
    setTimeout(mountHud, 0);
  }
}
import {
  applyDomThemeOverride,
  hydrateActiveStudioProject,
  mountStudioRemixBanner,
  resolveFxColorOverride,
  resolveWorldSpecOverride,
} from '../services/studio-slot-runtime';
import { renderStudioWorldSpec2D } from '../services/world-backdrop-2d';

let studioWorldOverride = resolveWorldSpecOverride(null);
let studioFxOverride = resolveFxColorOverride(null);
if (typeof window !== 'undefined') {
  const applyBrickItStudio = (proj: ReturnType<typeof hydrateActiveStudioProject>) => {
    studioWorldOverride = resolveWorldSpecOverride(proj);
    studioFxOverride = resolveFxColorOverride(proj);
    if (proj) {
      applyDomThemeOverride(proj);
      mountStudioRemixBanner(proj, '/arcade/brickit');
    }
  };
  applyBrickItStudio(hydrateActiveStudioProject('brickit', applyBrickItStudio));
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

interface ShockRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
}

interface FloatingCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  ttl: number;
  maxTtl: number;
}

const MELODY_SEQUENCE = [0, 2, 4, 5, 4, 2, 3, 5, 7, 5, 4, 2, 0, 2, 3, 5] as const;

const ROW_PALETTE: ReadonlyArray<[string, string, string]> = [
  ['#38F2FF', '#06B6D4', '#0E7490'], // Cyan
  ['#60A5FA', '#2563EB', '#1E3A8A'], // Sapphire
  ['#C084FC', '#9333EA', '#581C87'], // Violet
  ['#FB7185', '#E11D48', '#881337'], // Ruby
  ['#34D399', '#10B981', '#065F46'], // Emerald
  ['#FBBF24', '#F59E0B', '#92400E'], // Amber
];

class BrickItApp {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private stageWrap: HTMLElement;
  private state: BrickItState;
  private paused = false;
  private overlayVisible = true;
  private lastTs = 0;
  private rafId = 0;
  private keys = { left: false, right: false };
  private trail: Array<{ x: number; y: number }> = [];
  private sparks: Spark[] = [];
  private rings: ShockRing[] = [];
  private beams: BrickItBeamFlash[] = [];
  private callouts: FloatingCallout[] = [];

  // Transform mapping logical 1000x620 world into actual full stage canvas (uniform scale)
  private viewW = 1000;
  private viewH = 620;
  private stage: SafeStageViewport = computeSafeStageViewport(
    1000,
    620,
    DEFAULT_BRICKIT_CONFIG.worldWidth,
    DEFAULT_BRICKIT_CONFIG.worldHeight
  );

  // DOM refs
  private hudLevel = document.getElementById('hud-level')!;
  private hudScore = document.getElementById('hud-score')!;
  private hudLives = document.getElementById('hud-lives')!;
  private hudCombo = document.getElementById('hud-combo')!;
  private overlay = document.getElementById('stage-overlay')!;
  private overlayKicker = document.getElementById('overlay-kicker')!;
  private overlayTitle = document.getElementById('overlay-title')!;
  private overlayDesc = document.getElementById('overlay-desc')!;
  private overlayStats = document.getElementById('overlay-stats')!;
  private statScore = document.getElementById('stat-score')!;
  private statStage = document.getElementById('stat-stage')!;
  private statCombo = document.getElementById('stat-combo')!;
  private overlayCta = document.getElementById('overlay-cta') as HTMLButtonElement;
  private overlayCtaLabel = document.getElementById('overlay-cta-label')!;
  private soundIcon = document.getElementById('sound-icon')!;
  private pauseIcon = document.getElementById('pause-icon')!;
  private stageSelect = document.getElementById('brickit-stage-select') as HTMLSelectElement | null;

  constructor() {
    this.canvas = document.getElementById('brickit-canvas') as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.stageWrap = document.getElementById('stage-wrap')!;
    this.state = createInitialBrickItState(DEFAULT_BRICKIT_CONFIG, 1);

    this.populateStageSelector();
    this.resizeCanvas();
    this.bindEvents();
    this.syncHud();
    this.updateSoundIcon();
    this.rafId = requestAnimationFrame((ts) => this.loop(ts));
  }

  private populateStageSelector(): void {
    if (!this.stageSelect) return;
    this.stageSelect.innerHTML = '';
    for (let i = 1; i <= BRICKIT_TOTAL_LEVELS; i++) {
      const meta = getBrickItStageMeta(i);
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = `${i}. ${meta.name}`;
      if (i === this.state.level) opt.selected = true;
      this.stageSelect.appendChild(opt);
    }
  }

  private resizeCanvas(): void {
    const rect = this.stageWrap.getBoundingClientRect();
    const cssW = Math.max(240, Math.round(rect.width || window.innerWidth));
    const cssH = Math.max(200, Math.round(rect.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.viewW = cssW;
    this.viewH = cssH;
    this.stage = computeSafeStageViewport(
      cssW,
      cssH,
      DEFAULT_BRICKIT_CONFIG.worldWidth,
      DEFAULT_BRICKIT_CONFIG.worldHeight,
      getHudSafeInsets(false)
    );
  }

  private clientToWorldX(clientX: number): number {
    const rect = this.canvas.getBoundingClientRect();
    const pt = clientToLogicalPoint(clientX, 0, rect, this.stage);
    return Math.max(0, Math.min(DEFAULT_BRICKIT_CONFIG.worldWidth, pt.x));
  }

  private bindEvents(): void {
    const ro = new ResizeObserver(() => this.resizeCanvas());
    ro.observe(this.stageWrap);
    window.addEventListener('resize', () => this.resizeCanvas());

    // Unified Pointer / Touch Drag Steering
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      if (this.overlayVisible || this.paused) return;
      const worldX = this.clientToWorldX(e.clientX);
      this.state = applyBrickItCommand(this.state, { type: 'SET_PADDLE_X', x: worldX });
      if (this.state.phase === 'READY') {
        this.state = applyBrickItCommand(this.state, { type: 'LAUNCH' });
        this.handleEvents();
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.overlayVisible || this.paused) return;
      if (e.pointerType === 'mouse' || e.buttons > 0 || e.pressure > 0) {
        const worldX = this.clientToWorldX(e.clientX);
        this.state = applyBrickItCommand(this.state, { type: 'SET_PADDLE_X', x: worldX });
      }
    });

    // Keyboard controls
    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keys.right = true;
      if (e.key === ' ' || e.key === 'Enter') {
        if (this.overlayVisible) {
          e.preventDefault();
          this.handleOverlayAction();
        } else if (!this.paused && this.state.phase === 'READY') {
          e.preventDefault();
          this.state = applyBrickItCommand(this.state, { type: 'LAUNCH' });
          this.handleEvents();
        }
      }
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (!this.overlayVisible || this.paused) this.togglePause();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keys.right = false;
    });

    this.overlayCta.addEventListener('click', () => this.handleOverlayAction());

    document.getElementById('btn-sound')?.addEventListener('click', () => {
      adultSound.setMuted(!adultSound.isMuted());
      this.updateSoundIcon();
    });
    window.addEventListener(AUDIO_SETTINGS_EVENT, () => this.updateSoundIcon());
    this.updateSoundIcon();

    document.getElementById('btn-pause')?.addEventListener('click', () => this.togglePause());

    document.getElementById('btn-restart')?.addEventListener('click', () => {
      this.paused = false;
      this.pauseIcon.textContent = 'pause';
      this.clearVisualFx();
      this.state = applyBrickItCommand(this.state, { type: 'RESTART' });
      this.hideOverlay();
      this.syncHud();
      adultSound.playUiTap();
    });

    this.stageSelect?.addEventListener('change', () => {
      const lvl = Number(this.stageSelect?.value);
      if (!Number.isFinite(lvl) || lvl < 1 || lvl > BRICKIT_TOTAL_LEVELS) return;
      this.paused = false;
      this.pauseIcon.textContent = 'pause';
      this.clearVisualFx();
      this.state = applyBrickItCommand(this.state, { type: 'SET_LEVEL', level: Math.floor(lvl) });
      this.hideOverlay();
      this.syncHud();
      adultSound.playUiTap();
    });

    bindFullscreenButton(document.getElementById('btn-fullscreen'), {
      targetEl: document.getElementById('brickit-shell'),
      onToggle: () => adultSound.playUiTap(),
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !this.overlayVisible && this.state.phase === 'PLAYING') {
        this.togglePause(true);
      }
    });
  }

  private updateSoundIcon(): void {
    this.soundIcon.textContent = adultSound.isMuted() ? 'volume_off' : 'volume_up';
  }

  private togglePause(forcePause?: boolean): void {
    if (this.state.phase === 'GAME_OVER' || this.state.phase === 'VICTORY') return;
    this.paused = forcePause ?? !this.paused;
    this.pauseIcon.textContent = this.paused ? 'play_arrow' : 'pause';
    if (this.paused) {
      this.showOverlay('PAUSED', 'Stage Paused', 'Take a breather — your score and stage progress are saved.', 'RESUME', true);
    } else {
      this.hideOverlay();
    }
  }

  private showOverlay(kicker: string, title: string, desc: string, cta: string, showStats: boolean): void {
    this.overlayVisible = true;
    this.overlayKicker.textContent = kicker;
    this.overlayTitle.textContent = title;
    this.overlayDesc.textContent = desc;
    this.overlayCtaLabel.textContent = cta;
    this.overlayStats.classList.toggle('hidden', !showStats);
    this.statScore.textContent = String(this.state.score);
    this.statStage.textContent = `${this.state.level}/${DEFAULT_BRICKIT_CONFIG.totalLevels}`;
    this.statCombo.textContent = `×${Math.max(1, this.state.maxCombo)}`;
    this.overlay.hidden = false;
  }

  private hideOverlay(): void {
    this.overlayVisible = false;
    this.overlay.hidden = true;
  }

  private clearVisualFx(): void {
    this.trail = [];
    this.sparks = [];
    this.rings = [];
    this.beams = [];
    this.callouts = [];
  }

  private pushCallout(wx: number, wy: number, text: string, color: string): void {
    this.callouts.push({ x: wx, y: wy, text, color, ttl: 1.05, maxTtl: 1.05 });
  }

  private handleOverlayAction(): void {
    adultSound.playUiTap();
    if (this.paused) {
      this.paused = false;
      this.pauseIcon.textContent = 'pause';
      this.hideOverlay();
      return;
    }

    if (this.state.phase === 'LEVEL_CLEAR') {
      this.clearVisualFx();
      this.state = applyBrickItCommand(this.state, { type: 'NEXT_LEVEL' });
      this.hideOverlay();
      this.syncHud();
      return;
    }

    if (this.state.phase === 'GAME_OVER' || this.state.phase === 'VICTORY') {
      this.clearVisualFx();
      this.state = applyBrickItCommand(this.state, { type: 'RESTART' });
      this.hideOverlay();
      this.syncHud();
      return;
    }

    // Initial READY launch
    this.hideOverlay();
    this.state = applyBrickItCommand(this.state, { type: 'LAUNCH' });
    this.handleEvents();
  }

  private spawnSparks(wx: number, wy: number, color: string, count = 10): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 190;
      this.sparks.push({
        x: wx,
        y: wy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.42 + Math.random() * 0.2,
        color,
        size: 3 + Math.random() * 3.5,
      });
    }
  }

  private handleEvents(): void {
    for (const ev of this.state.lastEvents) {
      if (ev.type === 'paddle') {
        adultSound.playUiTap();
        haptics.step();
      } else if (ev.type === 'wall') {
        adultSound.playStep(0);
      } else if (ev.type === 'brick') {
        const note = MELODY_SEQUENCE[this.state.melodyIndex % MELODY_SEQUENCE.length] ?? 0;
        adultSound.playStep(note);
        haptics.step();
        if (ev.x !== undefined && ev.y !== undefined) {
          this.spawnSparks(ev.x, ev.y, '#FFC21C', 6);
        }
      } else if (ev.type === 'brick_break') {
        const note = MELODY_SEQUENCE[(this.state.melodyIndex + 1) % MELODY_SEQUENCE.length] ?? 2;
        adultSound.playStep(note);
        haptics.checkpoint();
        if (ev.x !== undefined && ev.y !== undefined) {
          this.spawnSparks(ev.x, ev.y, '#38F2FF', 10);
        }
      } else if (ev.type === 'magic_nova') {
        const len = Math.max(4, Math.min(8, ev.chainCount ?? 5));
        adultSound.playMelodyPhrase([0, 2, 4, 5, 7, 8, 10, 11].slice(0, len), 0.05);
        haptics.checkpoint();
        juice.shake(this.canvas, 0.35);
        if (ev.x !== undefined && ev.y !== undefined) {
          this.rings.push({ x: ev.x, y: ev.y, radius: 18, maxRadius: 175, color: '#F97316', alpha: 0.95 });
          this.spawnSparks(ev.x, ev.y, '#FDE047', 20);
          this.pushCallout(ev.x, ev.y - 12, 'NOVA PIERCE!', '#FDE047');
        }
      } else if (ev.type === 'magic_prism') {
        const len = Math.max(4, Math.min(6, ev.chainCount ?? 4));
        adultSound.playMelodyPhrase([2, 4, 7, 8, 10, 12].slice(0, len), 0.055);
        haptics.checkpoint();
        if (ev.x !== undefined && ev.y !== undefined) {
          this.rings.push({ x: ev.x, y: ev.y, radius: 14, maxRadius: 110, color: '#C084FC', alpha: 0.95 });
          this.spawnSparks(ev.x, ev.y, '#E879F9', 16);
          this.pushCallout(ev.x, ev.y - 12, 'PRISM SPLIT!', '#E879F9');
        }
      } else if (ev.type === 'magic_beam') {
        const len = Math.max(4, Math.min(8, ev.chainCount ?? 5));
        adultSound.playMelodyPhrase([0, 3, 5, 7, 8, 10, 12, 14].slice(0, len), 0.045);
        haptics.checkpoint();
        if (ev.rowY !== undefined) {
          this.beams.push({ y: ev.rowY, color: '#2BE4FF', ttl: 0.36 });
          this.pushCallout(DEFAULT_BRICKIT_CONFIG.worldWidth * 0.5, ev.rowY - 14, 'BEAM CLEAR!', '#2BE4FF');
        }
        if (ev.x !== undefined && ev.y !== undefined) {
          this.spawnSparks(ev.x, ev.y, '#38F2FF', 16);
        }
      } else if (ev.type === 'wing_pad_unlock') {
        adultSound.playMelodyPhrase([0, 2, 4, 7], 0.05);
        haptics.checkpoint();
        if (ev.x !== undefined && ev.y !== undefined) {
          this.pushCallout(ev.x, ev.y - 12, 'WING PADS (6)', '#34D399');
          this.spawnSparks(ev.x, ev.y, '#34D399', 14);
        }
      } else if (ev.type === 'wing_pad_bounce') {
        adultSound.playStep(7);
        haptics.step();
        if (ev.x !== undefined && ev.y !== undefined) {
          this.spawnSparks(ev.x, ev.y, '#34D399', 8);
        }
      } else if (ev.type === 'life_lost') {
        adultSound.playMismatch();
        haptics.error();
        juice.shake(this.canvas, 0.5);
        this.trail = [];
      } else if (ev.type === 'level_clear') {
        adultSound.playVictory();
        haptics.victory();
        juice.celebrate(this.stageWrap);
        const nextMeta = getBrickItStageMeta(this.state.level + 1);
        this.showOverlay(
          'STAGE CLEARED!',
          `${this.state.stageName} Shattered`,
          `+${ev.points ?? 0} bonus & +1 shield repaired. Next: ${nextMeta.name}!`,
          `NEXT: STAGE ${this.state.level + 1}`,
          true,
        );
      } else if (ev.type === 'victory') {
        adultSound.playVictory();
        haptics.victory();
        juice.celebrate(this.stageWrap);
        this.showOverlay(
          `ALL ${DEFAULT_BRICKIT_CONFIG.totalLevels} STAGES CLEARED!`,
          'BrickIt Champion!',
          'Every pixel-art neon citadel shattered with precision paddle mastery.',
          'PLAY AGAIN',
          true,
        );
        void reportGameScore({
          gameId: 'brickit',
          rawScore: this.state.score,
          won: true,
          mode: 'arcade',
          mountEl: this.overlay.querySelector('.overlay-card') as HTMLElement | null,
        });
      } else if (ev.type === 'game_over') {
        adultSound.playMismatch();
        haptics.error();
        this.showOverlay(
          'RUN COMPLETE',
          'Out of Lives',
          `Great run on Stage ${this.state.level} (${this.state.stageName})! Try again to conquer all ${DEFAULT_BRICKIT_CONFIG.totalLevels} stages.`,
          'TRY AGAIN',
          true,
        );
        if (this.state.score > 0) {
          void reportGameScore({
            gameId: 'brickit',
            rawScore: this.state.score,
            won: false,
            mode: 'arcade',
            mountEl: this.overlay.querySelector('.overlay-card') as HTMLElement | null,
          });
        }
      }
    }
    this.syncHud();
  }

  private syncHud(): void {
    this.hudLevel.textContent = `${this.state.level}/${DEFAULT_BRICKIT_CONFIG.totalLevels}`;
    this.hudScore.textContent = String(this.state.score);
    this.hudLives.textContent = String(this.state.lives);
    this.hudCombo.textContent = `×${Math.max(1, this.state.combo)}`;
    if (this.stageSelect && this.stageSelect.value !== String(this.state.level)) {
      this.stageSelect.value = String(this.state.level);
    }
  }

  private loop(ts: number): void {
    const dt = this.lastTs ? Math.min(0.032, (ts - this.lastTs) / 1000) : 0.016;
    this.lastTs = ts;

    if (!this.paused && !this.overlayVisible) {
      const dir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      if (dir !== 0) {
        this.state = applyBrickItCommand(this.state, { type: 'MOVE_PADDLE', dir: dir as -1 | 1, dt });
      }
      if (this.state.phase === 'PLAYING') {
        this.state = applyBrickItCommand(this.state, { type: 'TICK', dt });
        this.trail.push({ x: this.state.ball.x, y: this.state.ball.y });
        if (this.trail.length > 10) this.trail.shift();
        if (this.state.lastEvents.length > 0) {
          this.handleEvents();
        }
      }
    }

    // Update sparks, shockwave rings, beams, and floating callouts
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i]!;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 320 * dt;
      s.life -= dt;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const rg = this.rings[i]!;
      rg.radius += (rg.maxRadius - rg.radius) * Math.min(1, dt * 10);
      rg.alpha -= dt * 2.2;
      if (rg.alpha <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const bm = this.beams[i]!;
      bm.ttl -= dt;
      if (bm.ttl <= 0) this.beams.splice(i, 1);
    }
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const co = this.callouts[i]!;
      co.y -= 42 * dt;
      co.ttl -= dt;
      if (co.ttl <= 0) this.callouts.splice(i, 1);
    }

    this.draw();
    this.rafId = requestAnimationFrame((nextTs) => this.loop(nextTs));
  }

  private draw(): void {
    const ctx = this.ctx;
    const s = this.stage.scale;
    const ox = this.stage.offsetX;
    const oy = this.stage.offsetY;

    ctx.clearRect(0, 0, this.viewW, this.viewH);

    if (studioWorldOverride) {
      const elapsed = performance.now() * 0.001;
      renderStudioWorldSpec2D(ctx, this.viewW, this.viewH, studioWorldOverride, elapsed, elapsed * 10, 0);
    } else {
      // Subtle full-bleed neon blueprint grid backdrop
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.05)';
      ctx.lineWidth = 1;
      const step = 48;
      for (let gx = step; gx < this.viewW; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, this.viewH);
        ctx.stroke();
      }
      for (let gy = step; gy < this.viewH; gy += step) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(this.viewW, gy);
        ctx.stroke();
      }
    }

    // Subtle Cosmic Sapphire playfield frame keeping uniform world bounds legible
    ctx.save();
    ctx.fillStyle = 'rgba(7, 11, 30, 0.35)';
    ctx.strokeStyle = 'rgba(43, 228, 255, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(ox, oy, this.stage.drawW, this.stage.drawH, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const nowSec = performance.now() * 0.001;
    // Draw bricks (mixed shapes: rect, wide, circle, diamond + magic emblems)
    for (const b of this.state.bricks) {
      if (!b.alive) continue;
      const bx = ox + b.x * s;
      const by = oy + b.y * s;
      const bw = b.width * s;
      const bh = b.height * s;
      const bcx = bx + bw / 2;
      const bcy = by + bh / 2;
      const r = Math.min(7, bh * 0.3);

      let cTop: string;
      let cMid: string;
      let cBot: string;
      if (b.kind === 'gold') {
        cTop = '#FEF08A';
        cMid = '#FFC21C';
        cBot = '#B45309';
      } else if (b.kind === 'nova') {
        cTop = '#FED7AA';
        cMid = '#F97316';
        cBot = '#9A3412';
      } else if (b.kind === 'prism') {
        cTop = '#F5D0FE';
        cMid = '#A855F7';
        cBot = '#581C87';
      } else if (b.kind === 'beam') {
        cTop = '#CFFAFE';
        cMid = '#06B6D4';
        cBot = '#155E75';
      } else if (b.kind === 'pad') {
        cTop = '#D1FAE5';
        cMid = '#10B981';
        cBot = '#065F46';
      } else if (b.kind === 'bonus') {
        cTop = '#F5D0FE';
        cMid = '#C026D3';
        cBot = '#701A75';
      } else {
        const pal = ROW_PALETTE[b.colorIndex % ROW_PALETTE.length]!;
        [cTop, cMid, cBot] = pal;
      }

      const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
      grad.addColorStop(0, cTop);
      grad.addColorStop(0.45, cMid);
      grad.addColorStop(1, cBot);

      ctx.save();
      ctx.beginPath();
      if (b.shape === 'circle') {
        const cr = Math.min(bw, bh) * 0.5;
        ctx.arc(bcx, bcy, cr, 0, Math.PI * 2);
      } else if (b.shape === 'diamond') {
        ctx.moveTo(bcx, by - 2);
        ctx.lineTo(bx + bw + 2, bcy);
        ctx.lineTo(bcx, by + bh + 2);
        ctx.lineTo(bx - 2, bcy);
        ctx.closePath();
      } else {
        ctx.roundRect(bx, by, bw, bh, b.shape === 'wide' ? Math.min(10, bh * 0.42) : r);
      }
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.52)';
      ctx.lineWidth = b.kind === 'nova' || b.kind === 'prism' || b.kind === 'beam' || b.kind === 'pad' ? 1.8 : 1;
      ctx.stroke();

      // Magic brick pulsing emblems
      if (b.kind === 'nova' || b.kind === 'prism' || b.kind === 'beam' || b.kind === 'pad') {
        const pulse = 0.72 + 0.28 * Math.sin(nowSec * 6 + b.id);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 ${Math.max(9, Math.round(bh * 0.52))}px "DM Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const glyph = b.kind === 'nova' ? '✦' : b.kind === 'prism' ? '◈' : b.kind === 'beam' ? '═' : '⇄';
        ctx.fillText(glyph, bcx, bcy + 0.5);
        ctx.globalAlpha = 1;
      }

      // Damage crack for multi-HP armored bricks
      if (b.maxHp > 1 && b.hp < b.maxHp) {
        ctx.fillStyle = 'rgba(7, 11, 30, 0.35)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.moveTo(bx + bw * 0.3, by + 2);
        ctx.lineTo(bx + bw * 0.48, by + bh * 0.55);
        ctx.lineTo(bx + bw * 0.65, by + bh - 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Horizontal laser beam flashes
    for (const bm of this.beams) {
      const ratio = Math.max(0, bm.ttl / 0.36);
      const by = oy + bm.y * s;
      ctx.save();
      ctx.globalAlpha = ratio * 0.38;
      ctx.fillStyle = bm.color;
      ctx.fillRect(ox, by - 16 * ratio, this.stage.drawW, 32 * ratio);
      ctx.globalAlpha = ratio * 0.95;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(ox, by - 3 * ratio, this.stage.drawW, 6 * ratio);
      ctx.restore();
    }

    // Radial Nova / Prism shockwave rings
    for (const rg of this.rings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, rg.alpha * 0.35);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(ox + rg.x * s, oy + rg.y * s, rg.radius * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = Math.max(0, rg.alpha);
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    // Ball comet trail
    const pierceActive = this.state.pierceTimer > 0;
    for (let i = 0; i < this.trail.length; i++) {
      const pt = this.trail[i]!;
      const alpha = ((i + 1) / this.trail.length) * (pierceActive ? 0.58 : 0.42);
      const rad = this.state.ball.radius * s * ((i + 2) / (this.trail.length + 2));
      ctx.beginPath();
      ctx.arc(ox + pt.x * s, oy + pt.y * s, rad, 0, Math.PI * 2);
      ctx.fillStyle = pierceActive
        ? `rgba(251, 146, 60, ${alpha.toFixed(3)})`
        : `rgba(56, 242, 255, ${alpha.toFixed(3)})`;
      ctx.fill();
    }

    // Flanking Wing Pads (when active charges > 0)
    const p = this.state.paddle;
    const py = oy + (p.y - p.height / 2) * s;
    const ph = Math.max(8, p.height * s);
    if (this.state.wingPads.charges > 0) {
      const wp = getWingPadCenters(p, this.state.wingPads, DEFAULT_BRICKIT_CONFIG.worldWidth);
      const wpw = this.state.wingPads.width * s;
      const wph = Math.max(7, ph * 0.78);
      const wpy = oy + wp.y * s - wph / 2;
      for (const wxCenter of [wp.leftX, wp.rightX]) {
        const wpx = ox + wxCenter * s - wpw / 2;
        ctx.save();
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = '#34D399';
        ctx.beginPath();
        ctx.roundRect(wpx - 3, wpy - 3, wpw + 6, wph + 6, wph);
        ctx.fill();
        ctx.globalAlpha = 0.96;
        const wGrad = ctx.createLinearGradient(wpx, wpy, wpx, wpy + wph);
        wGrad.addColorStop(0, '#A7F3D0');
        wGrad.addColorStop(1, '#059669');
        ctx.fillStyle = wGrad;
        ctx.beginPath();
        ctx.roundRect(wpx, wpy, wpw, wph, wph / 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
      // Charge pips below main paddle
      const pipCount = this.state.wingPads.maxCharges;
      const pipGap = 8;
      const pipStartX = ox + p.x * s - ((pipCount - 1) * pipGap) / 2;
      const pipY = py + ph + 10;
      for (let i = 0; i < pipCount; i++) {
        ctx.fillStyle = i < this.state.wingPads.charges ? '#34D399' : 'rgba(148,163,184,0.28)';
        ctx.beginPath();
        ctx.arc(pipStartX + i * pipGap, pipY, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Main Paddle (fast additive halo — zero shadowBlur)
    const px = ox + (p.x - p.width / 2) * s;
    const pw = p.width * s;
    const pGrad = ctx.createLinearGradient(px, py, px, py + ph);
    pGrad.addColorStop(0, '#E0F2FE');
    pGrad.addColorStop(0.45, '#08BCEB');
    pGrad.addColorStop(1, '#1D4ED8');

    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = '#08BCEB';
    ctx.beginPath();
    ctx.roundRect(px - 4, py - 4, pw + 8, ph + 8, (ph + 8) / 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, ph / 2);
    ctx.fillStyle = pGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.78)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // Draw primary ball + extra twin balls (fast additive halo — zero shadowBlur)
    const drawBall = (ball: BrickItBall, isExtra: boolean) => {
      const bx = ox + ball.x * s;
      const by = oy + ball.y * s;
      const br = Math.max(5, ball.radius * s);
      const haloColor = pierceActive ? 'rgba(251, 146, 60, 0.36)' : isExtra ? 'rgba(217, 70, 239, 0.35)' : 'rgba(255, 194, 28, 0.32)';
      ctx.save();
      ctx.fillStyle = haloColor;
      ctx.beginPath();
      ctx.arc(bx, by, br * 1.75, 0, Math.PI * 2);
      ctx.fill();
      const bGrad = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.3, br * 0.1, bx, by, br);
      if (isExtra) {
        bGrad.addColorStop(0, '#FFFFFF');
        bGrad.addColorStop(0.45, '#F0ABFC');
        bGrad.addColorStop(1, '#A21CAF');
      } else {
        bGrad.addColorStop(0, '#FFFFFF');
        bGrad.addColorStop(0.45, pierceActive ? '#FB923C' : '#FDE047');
        bGrad.addColorStop(1, pierceActive ? '#DC2626' : '#F97316');
      }
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fillStyle = bGrad;
      ctx.fill();
      ctx.restore();
    };
    drawBall(this.state.ball, false);
    for (const eb of this.state.extraBalls) drawBall(eb, true);

    // Sparks
    for (const sp of this.sparks) {
      ctx.globalAlpha = Math.max(0, Math.min(1, sp.life * 2));
      ctx.fillStyle = studioFxOverride?.primary ?? sp.color;
      ctx.fillRect(ox + sp.x * s, oy + sp.y * s, sp.size * Math.max(0.7, s), sp.size * Math.max(0.7, s));
    }
    ctx.globalAlpha = 1;

    // Floating magic/reward callouts
    for (const co of this.callouts) {
      const ratio = Math.max(0, co.ttl / co.maxTtl);
      ctx.save();
      ctx.globalAlpha = ratio;
      ctx.font = '800 15px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(5, 8, 20, 0.85)';
      ctx.fillText(co.text, ox + co.x * s, oy + co.y * s + 1.5);
      ctx.fillStyle = co.color;
      ctx.fillText(co.text, ox + co.x * s, oy + co.y * s);
      ctx.restore();
    }

    // Ready prompt cue
    if (this.state.phase === 'READY' && !this.overlayVisible && !this.paused) {
      ctx.fillStyle = 'rgba(248, 250, 255, 0.85)';
      ctx.font = '700 13px "DM Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TAP OR PRESS SPACE TO LAUNCH', ox + this.stage.drawW / 2, py - 24);
    }
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    new BrickItApp();
  });
}
