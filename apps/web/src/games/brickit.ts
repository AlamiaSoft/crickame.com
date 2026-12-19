/**
 * BrickIt — 60 FPS Responsive Canvas Arcade Client
 * Dynamically fills available horizontal & vertical stage space at native DPR
 * with zero black-bar cramping or paddle clipping across desktop, mobile landscape, and portrait.
 */

import {
  AUDIO_SETTINGS_EVENT,
  adultSound,
  applyBrickItCommand,
  createInitialBrickItState,
  DEFAULT_BRICKIT_CONFIG,
  haptics,
  juice,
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
      menuSelectors: ['#btn-pause', '#btn-restart', '#btn-fullscreen'],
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

  constructor() {
    this.canvas = document.getElementById('brickit-canvas') as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.stageWrap = document.getElementById('stage-wrap')!;
    this.state = createInitialBrickItState(DEFAULT_BRICKIT_CONFIG, 1);

    this.resizeCanvas();
    this.bindEvents();
    this.syncHud();
    this.updateSoundIcon();
    this.rafId = requestAnimationFrame((ts) => this.loop(ts));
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
      this.trail = [];
      this.sparks = [];
      this.state = applyBrickItCommand(this.state, { type: 'RESTART' });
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

  private handleOverlayAction(): void {
    adultSound.playUiTap();
    if (this.paused) {
      this.paused = false;
      this.pauseIcon.textContent = 'pause';
      this.hideOverlay();
      return;
    }

    if (this.state.phase === 'LEVEL_CLEAR') {
      this.trail = [];
      this.state = applyBrickItCommand(this.state, { type: 'NEXT_LEVEL' });
      this.hideOverlay();
      this.syncHud();
      return;
    }

    if (this.state.phase === 'GAME_OVER' || this.state.phase === 'VICTORY') {
      this.trail = [];
      this.sparks = [];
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
        adultSound.playStep((ev.combo ?? 1) % 8);
        haptics.step();
        if (ev.x !== undefined && ev.y !== undefined) {
          this.spawnSparks(ev.x, ev.y, '#FFC21C', 6);
        }
      } else if (ev.type === 'brick_break') {
        adultSound.playMatch();
        haptics.checkpoint();
        if (ev.x !== undefined && ev.y !== undefined) {
          this.spawnSparks(ev.x, ev.y, '#38F2FF', 12);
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
        this.showOverlay(
          'STAGE CLEARED!',
          `Stage ${this.state.level} Shattered`,
          `+${ev.points ?? 0} bonus points & +1 shield repaired. Ready for Stage ${this.state.level + 1}?`,
          `NEXT: STAGE ${this.state.level + 1}`,
          true
        );
      } else if (ev.type === 'victory') {
        adultSound.playVictory();
        haptics.victory();
        juice.celebrate(this.stageWrap);
        this.showOverlay(
          'ALL 5 STAGES CLEARED!',
          'BrickIt Champion!',
          'Every neon citadel shattered with precision paddle mastery.',
          'PLAY AGAIN',
          true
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
          'Great run! Launch again to beat your high score and conquer all 5 stages.',
          'TRY AGAIN',
          true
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

    // Update sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i]!;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 320 * dt;
      s.life -= dt;
      if (s.life <= 0) this.sparks.splice(i, 1);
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

    // Draw bricks (uniform scale — zero aspect distortion)
    for (const b of this.state.bricks) {
      if (!b.alive) continue;
      const bx = ox + b.x * s;
      const by = oy + b.y * s;
      const bw = b.width * s;
      const bh = b.height * s;
      const r = Math.min(7, bh * 0.3);

      let cTop: string;
      let cMid: string;
      let cBot: string;
      if (b.kind === 'gold') {
        cTop = '#FEF08A';
        cMid = '#FFC21C';
        cBot = '#B45309';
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
      ctx.roundRect(bx, by, bw, bh, r);
      ctx.fillStyle = grad;
      ctx.fill();

      // Top glossy rim highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Damage indicator for multi-HP armored bricks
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

    // Ball comet trail
    for (let i = 0; i < this.trail.length; i++) {
      const pt = this.trail[i]!;
      const alpha = ((i + 1) / this.trail.length) * 0.42;
      const rad = this.state.ball.radius * s * ((i + 2) / (this.trail.length + 2));
      ctx.beginPath();
      ctx.arc(ox + pt.x * s, oy + pt.y * s, rad, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(56, 242, 255, ${alpha.toFixed(3)})`;
      ctx.fill();
    }

    // Paddle
    const p = this.state.paddle;
    const px = ox + (p.x - p.width / 2) * s;
    const py = oy + (p.y - p.height / 2) * s;
    const pw = p.width * s;
    const ph = Math.max(8, p.height * s);
    const pGrad = ctx.createLinearGradient(px, py, px, py + ph);
    pGrad.addColorStop(0, '#E0F2FE');
    pGrad.addColorStop(0.45, '#08BCEB');
    pGrad.addColorStop(1, '#1D4ED8');

    ctx.save();
    ctx.shadowColor = 'rgba(8, 188, 235, 0.55)';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, ph / 2);
    ctx.fillStyle = pGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // Ball
    const ball = this.state.ball;
    const bx = ox + ball.x * s;
    const by = oy + ball.y * s;
    const br = Math.max(5, ball.radius * s);
    const bGrad = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.3, br * 0.1, bx, by, br);
    bGrad.addColorStop(0, '#FFFFFF');
    bGrad.addColorStop(0.45, '#FDE047');
    bGrad.addColorStop(1, '#F97316');

    ctx.save();
    ctx.shadowColor = 'rgba(255, 194, 28, 0.75)';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fillStyle = bGrad;
    ctx.fill();
    ctx.restore();

    // Sparks
    for (const sp of this.sparks) {
      ctx.globalAlpha = Math.max(0, Math.min(1, sp.life * 2));
      ctx.fillStyle = studioFxOverride?.primary ?? sp.color;
      ctx.fillRect(ox + sp.x * s, oy + sp.y * s, sp.size * Math.max(0.7, s), sp.size * Math.max(0.7, s));
    }
    ctx.globalAlpha = 1;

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
